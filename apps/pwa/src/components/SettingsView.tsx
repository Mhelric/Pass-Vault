import { Capacitor } from '@capacitor/core';
import {
  exportEncryptedVaultBackup,
  restoreEncryptedVaultBackup,
  serializeVaultBackup,
  type DecryptedVaultItem,
} from '@vault/core';
import { evaluateSecretStrength, isPlatformBiometricAvailable, randomBytes } from '@vault/crypto';
import { SecretInput, SPRING_DETENT, SPRING_SNAPPY, triggerHaptic } from '@vault/ui';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  Fingerprint,
  HardDriveUpload,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  Smartphone,
  Timer,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_BIO_SECRET_STORAGE_KEY } from '../demoSeed.js';
import { enrollNativeBiometric, isNativeBiometricAvailable } from '../nativeBiometric.js';
import { isSupabaseConfigured, pwaDb, saveUiPreferences, useVault } from '../vaultRuntime.js';

export interface SettingsViewProps {
  autoLockSeconds: number;
  onChangeAutoLock: (seconds: number) => void;
  aliasLabel: string | null;
  isDemoMode: boolean;
  canInstallApp?: boolean;
  onInstallApp?: () => Promise<boolean>;
}

export function SettingsView({
  autoLockSeconds,
  onChangeAutoLock,
  aliasLabel,
}: SettingsViewProps) {
  const userId = useVault((s) => s.userId);
  const items = useVault((s) => s.items);
  const hasPinConfigured = useVault((s) => s.hasPinConfigured);
  const hasBiometricsConfigured = useVault((s) => s.hasBiometricsConfigured);
  const enableQuickPin = useVault((s) => s.enableQuickPin);
  const enableBiometricUnlock = useVault((s) => s.enableBiometricUnlock);
  const unlockWithMasterPassword = useVault((s) => s.unlockWithMasterPassword);
  const lockVault = useVault((s) => s.lockVault);
  const signOut = useVault((s) => s.signOut);

  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [bioHardwareSupported, setBioHardwareSupported] = useState(false);

  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestoreJson, setPendingRestoreJson] = useState<string | null>(null);
  const [restoreMasterPassword, setRestoreMasterPassword] = useState('');
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [healthExpanded, setHealthExpanded] = useState(false);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      void isNativeBiometricAvailable().then(setBioHardwareSupported);
      return;
    }
    void isPlatformBiometricAvailable().then(setBioHardwareSupported);
  }, []);

  const healthAudit = useMemo(() => {
    const passwordCounts = new Map<string, number>();
    const weakItems: Array<{ item: DecryptedVaultItem; reason: string }> = [];

    for (const item of items) {
      if (item.category === 'login') {
        passwordCounts.set(item.password, (passwordCounts.get(item.password) ?? 0) + 1);
        const check = evaluateSecretStrength(item.password, 'password');
        if (check.isWeak) {
          weakItems.push({ item, reason: check.reasons[0] ?? 'Weak password' });
        }
      } else if (item.category === 'pin') {
        const check = evaluateSecretStrength(item.pinCode, 'pin');
        if (check.isWeak) {
          weakItems.push({ item, reason: check.reasons[0] ?? 'Predictable PIN' });
        }
      }
    }

    const reusedLogins = items.filter(
      (item) => item.category === 'login' && (passwordCounts.get(item.password) ?? 0) > 1
    );

    return { weakItems, reusedLogins };
  }, [items]);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (!/^\d{6}$/.test(newPin)) {
      setPinMsg('PIN must be 6 digits.');
      return;
    }
    await enableQuickPin(newPin);
    setNewPin('');
    setPinMsg('Quick PIN updated.');
  };

  const handleEnrollBiometrics = async () => {
    if (!userId) return;
    setPinMsg(null);
    const secret = randomBytes(32);
    try {
      if (Capacitor.isNativePlatform()) {
        await enrollNativeBiometric(userId, secret);
        await enableBiometricUnlock(secret, 'android-biometric-keystore');
        setPinMsg('Biometric unlock enabled.');
      } else {
        await enableBiometricUnlock(secret, 'local-platform-authenticator');
        sessionStorage.setItem(
          DEMO_BIO_SECRET_STORAGE_KEY,
          btoa(String.fromCharCode(...secret))
        );
        setPinMsg('Biometric unlock enabled for this session.');
      }
    } catch (err) {
      setPinMsg(err instanceof Error ? err.message : 'Biometric setup cancelled.');
    } finally {
      secret.fill(0);
    }
  };

  const handleExportBackup = async () => {
    if (!userId) return;
    setBackupError(null);
    setBackupMsg(null);
    try {
      const backup = await exportEncryptedVaultBackup(pwaDb, userId);
      const serialized = serializeVaultBackup(backup);
      const blob = new Blob([serialized], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const dateStr = new Date().toISOString().slice(0, 10);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pass-vault-backup-${dateStr}.vault`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupMsg(`Exported ${backup.items.length} encrypted items.`);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const handleSelectRestoreFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setBackupError(null);
    setBackupMsg(null);
    setPendingRestoreJson(await file.text());
  };

  const handleConfirmRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !pendingRestoreJson || !restoreMasterPassword) return;
    setBackupError(null);
    setBackupMsg(null);
    setIsRestoring(true);
    try {
      const result = await restoreEncryptedVaultBackup({
        backupJson: pendingRestoreJson,
        masterPassword: restoreMasterPassword,
        db: pwaDb,
        targetUserId: userId,
      });
      await unlockWithMasterPassword(userId, restoreMasterPassword);
      setPendingRestoreJson(null);
      setRestoreMasterPassword('');
      setBackupMsg(`Restored ${result.restoredCount} item(s).`);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Backup decryption failed.');
    } finally {
      setIsRestoring(false);
    }
  };

  const issueCount = healthAudit.weakItems.length + (healthAudit.reusedLogins.length > 0 ? 1 : 0);

  return (
    <div className="max-w-xl mx-auto space-y-5 pb-24 md:pb-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Security
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          {aliasLabel ?? 'Local vault'} · {isSupabaseConfigured ? 'Cloud sync on' : 'Local only'}
        </p>
      </div>

      {/* Unlock Controls */}
      <div className="tactile-panel rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <KeyRound className="w-4 h-4 text-[var(--accent-soft)]" />
          <span>Quick PIN</span>
          <span
            className={`ml-auto px-2 py-0.5 rounded-md border text-[11px] font-medium ${
              hasPinConfigured
                ? 'bg-[oklch(0.725_0.125_158/0.12)] text-[var(--status-success)] border-[oklch(0.725_0.125_158/0.3)]'
                : 'bg-[var(--accent-tint)] text-[var(--status-warning)] border-[var(--accent-border)]'
            }`}
          >
            {hasPinConfigured ? 'Active' : 'Not set'}
          </span>
        </div>

        <form onSubmit={(e) => void handleSavePin(e)} className="flex gap-2">
          <SecretInput
            inputMode="numeric"
            maxLength={6}
            maxIndicatorLength={6}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
            placeholder="6-digit PIN"
            revealLabel="Show PIN"
            hideLabel="Hide PIN"
            containerClassName="flex-1"
            className="!py-2"
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.96, y: 1 }}
            transition={SPRING_DETENT}
            className="tactile-primary px-4 py-2 rounded-lg text-xs cursor-pointer shrink-0"
          >
            {hasPinConfigured ? 'Update' : 'Enable'}
          </motion.button>
        </form>

        <AnimatePresence>
          {pinMsg && (
            <motion.p
              initial={{ opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-xs text-[var(--status-success)]"
            >
              {pinMsg}
            </motion.p>
          )}
        </AnimatePresence>

        {Capacitor.isNativePlatform() && (
          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                <Fingerprint className="w-4 h-4 text-[var(--accent-soft)]" />
                <span>Biometric unlock</span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {bioHardwareSupported ? 'Hardware keystore ready' : 'Not enrolled on this device'}
              </p>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => void handleEnrollBiometrics()}
              className={`tactile-key px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                hasBiometricsConfigured
                  ? 'bg-[oklch(0.725_0.125_158/0.12)] text-[var(--status-success)] border-[oklch(0.725_0.125_158/0.3)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)]'
              }`}
            >
              {hasBiometricsConfigured ? 'Enabled' : 'Enable'}
            </motion.button>
          </div>
        )}

        <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
            <Timer className="w-4 h-4 text-[var(--accent-soft)]" />
            <span>Auto-lock</span>
          </div>
          <select
            value={autoLockSeconds}
            onChange={(e) => onChangeAutoLock(Number(e.target.value))}
            className="tactile-well rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            <option value={0}>When hidden</option>
            <option value={60}>1 minute</option>
            <option value={120}>2 minutes</option>
            <option value={300}>5 minutes</option>
          </select>
        </div>
      </div>

      {/* Vault Health Audit */}
      <div className="tactile-panel rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-soft)]" />
            <span>Vault health</span>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              triggerHaptic(5);
              setHealthExpanded((prev) => !prev);
            }}
            className="tactile-key inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <span>{healthExpanded ? 'Hide' : 'Details'}</span>
            <motion.span
              animate={{ rotate: healthExpanded ? 180 : 0 }}
              transition={SPRING_SNAPPY}
              className="inline-flex"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </motion.span>
          </motion.button>
        </div>

        {issueCount === 0 ? (
          <div className="flex items-center gap-2 text-xs text-[var(--status-success)] bg-[oklch(0.725_0.125_158/0.1)] border border-[oklch(0.725_0.125_158/0.24)] rounded-lg px-3.5 py-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>All {items.length} items use unique, strong secrets.</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-[var(--status-warning)] bg-[var(--accent-tint)] border border-[var(--accent-border)] rounded-lg px-3.5 py-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{issueCount} issue(s) found across your vault.</span>
          </div>
        )}

        <AnimatePresence initial={false}>
          {healthExpanded && issueCount > 0 && (
            <motion.div
              key="health-details"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={SPRING_SNAPPY}
              className="overflow-hidden"
            >
              <div className="space-y-2 pt-1 text-xs">
                {healthAudit.reusedLogins.length > 0 && (
                  <div className="flex items-start gap-2 text-[var(--status-warning)] bg-[var(--bg-inset)] border border-[var(--border-subtle)] rounded-lg px-3.5 py-2.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      Reused password:{' '}
                      {healthAudit.reusedLogins.map((i) => i.title).join(', ')}
                    </span>
                  </div>
                )}
                {healthAudit.weakItems.map(({ item, reason }) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-2 text-[var(--text-secondary)] bg-[var(--bg-inset)] border border-[var(--border-subtle)] rounded-lg px-3.5 py-2.5"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--status-warning)]" />
                    <span>
                      <strong className="text-[var(--text-primary)]">{item.title}:</strong> {reason}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Direct APK Download (Web only) */}
      {!Capacitor.isNativePlatform() && (
        <div className="tactile-panel rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-4 h-4 text-[var(--accent-soft)] shrink-0" />
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">Android app</div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Install the native APK for biometric unlock.
                </p>
              </div>
            </div>
            <motion.a
              whileTap={{ scale: 0.96, y: 1 }}
              transition={SPRING_DETENT}
              href="https://github.com/Mhelric/password-manager/releases/download/android-latest/Pass-Vault.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-key inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download APK
            </motion.a>
          </div>
        </div>
      )}

      {/* Encrypted Backup */}
      <div className="tactile-panel rounded-xl p-5 space-y-3">
        <div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">Encrypted backup</div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Portable .vault archive encrypted with your Master Password.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96, y: 1 }}
            transition={SPRING_DETENT}
            onClick={() => void handleExportBackup()}
            className="tactile-primary flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export .vault
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96, y: 1 }}
            transition={SPRING_DETENT}
            onClick={() => restoreInputRef.current?.click()}
            className="tactile-key flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <HardDriveUpload className="w-4 h-4 text-[var(--accent-soft)]" />
            Restore file
          </motion.button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".vault,.json"
            onChange={(e) => {
              void handleSelectRestoreFile(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>

        <AnimatePresence>
          {pendingRestoreJson && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={SPRING_SNAPPY}
              onSubmit={(e) => void handleConfirmRestore(e)}
              className="flex gap-2 pt-1 overflow-hidden"
            >
              <SecretInput
                compact
                required
                value={restoreMasterPassword}
                onChange={(e) => setRestoreMasterPassword(e.target.value)}
                placeholder="Backup Master Password"
                revealLabel="Show backup master password"
                hideLabel="Hide backup master password"
                containerClassName="flex-1"
                className="!rounded-lg !py-2"
              />
              <motion.button
                type="submit"
                disabled={isRestoring}
                whileTap={{ scale: 0.96 }}
                className="tactile-primary px-3.5 py-2 rounded-lg text-xs cursor-pointer disabled:opacity-50"
              >
                {isRestoring ? 'Restoring…' : 'Restore'}
              </motion.button>
            </motion.form>
          )}
        </AnimatePresence>

        {backupMsg && <p className="text-xs text-[var(--status-success)]">{backupMsg}</p>}
        {backupError && <p className="text-xs text-[var(--status-danger)]">{backupError}</p>}
      </div>

      {/* Session Actions */}
      <div className="grid grid-cols-2 gap-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96, y: 1 }}
          transition={SPRING_DETENT}
          onClick={() => {
            triggerHaptic(8);
            lockVault();
          }}
          className="tactile-key flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
        >
          <Lock className="w-4 h-4 text-[var(--accent-soft)]" />
          Lock vault
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96, y: 1 }}
          transition={SPRING_DETENT}
          onClick={() => {
            saveUiPreferences({ lastUserId: null, aliasLabel: null, isDemoMode: false });
            void signOut();
          }}
          className="tactile-key flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[oklch(0.665_0.175_24/0.1)] border border-[oklch(0.665_0.175_24/0.32)] text-xs font-semibold text-[var(--status-danger)] cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </motion.button>
      </div>
    </div>
  );
}
