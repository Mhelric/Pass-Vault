import { Capacitor } from '@capacitor/core';
import { MAX_PIN_ATTEMPTS } from '@vault/core';
import {
  PinKeypad,
  SecretInput,
  SPRING_DETENT,
  SPRING_GENTLE,
  VaultLogo,
} from '@vault/ui';
import { KeyRound, ShieldAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_BIO_SECRET_STORAGE_KEY } from '../demoSeed.js';
import { authenticateNativeBiometric } from '../nativeBiometric.js';
import { saveUiPreferences, useVault } from '../vaultRuntime.js';
import { VaultBackground } from './VaultBackground.js';

export interface LockOverlayProps {
  aliasLabel: string | null;
  isDemoMode: boolean;
  bgGifIndex?: number;
}

export function LockOverlay({ aliasLabel, bgGifIndex }: LockOverlayProps) {
  const userId = useVault((s) => s.userId);
  const lockState = useVault((s) => s.lockState);
  const failedPinAttempts = useVault((s) => s.failedPinAttempts);
  const hasPinConfigured = useVault((s) => s.hasPinConfigured);
  const hasBiometricsConfigured = useVault((s) => s.hasBiometricsConfigured);
  const lastError = useVault((s) => s.lastError);
  const unlockWithPin = useVault((s) => s.unlockWithPin);
  const unlockWithBiometrics = useVault((s) => s.unlockWithBiometrics);
  const unlockWithMasterPassword = useVault((s) => s.unlockWithMasterPassword);
  const signOut = useVault((s) => s.signOut);

  const [useMasterFallback, setUseMasterFallback] = useState(
    lockState === 'master_password_required' || !hasPinConfigured
  );
  const [masterPassword, setMasterPassword] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localBgIndex, setLocalBgIndex] = useState(0);

  useEffect(() => {
    if (bgGifIndex !== undefined) return;
    const id = window.setInterval(() => {
      setLocalBgIndex((prev) => (prev + 1) % 8);
    }, 3000);
    return () => window.clearInterval(id);
  }, [bgGifIndex]);

  const activeBgIndex = bgGifIndex ?? localBgIndex;

  const showMasterForm =
    useMasterFallback || lockState === 'master_password_required' || !hasPinConfigured;

  const handlePinComplete = async (pin: string) => {
    setLocalError(null);
    setIsBusy(true);
    try {
      const result = await unlockWithPin(pin);
      if (result.status === 'invalid_pin') {
        setLocalError(`Incorrect PIN — ${result.attemptsRemaining} of ${MAX_PIN_ATTEMPTS} tries left`);
      } else if (result.status === 'wiped') {
        setLocalError('5 failed attempts reached. Enter your Master Password to restore access.');
        setUseMasterFallback(true);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleBiometricTrigger = useCallback(async () => {
    setLocalError(null);
    if (Capacitor.isNativePlatform()) {
      if (!userId) return;
      setIsBusy(true);
      try {
        const bytes = await authenticateNativeBiometric(userId);
        await unlockWithBiometrics(bytes);
        bytes.fill(0);
      } catch (error) {
        setLocalError(error instanceof Error ? error.message : 'Biometric authentication failed');
      } finally {
        setIsBusy(false);
      }
      return;
    }

    const demoSecretB64 = sessionStorage.getItem(DEMO_BIO_SECRET_STORAGE_KEY);
    if (!demoSecretB64) {
      setLocalError('Biometrics unavailable in this session. Enter your PIN or Master Password.');
      return;
    }

    setIsBusy(true);
    try {
      const binary = atob(demoSecretB64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      await unlockWithBiometrics(bytes);
      bytes.fill(0);
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Biometric unlock failed');
    } finally {
      setIsBusy(false);
    }
  }, [unlockWithBiometrics, userId]);

  const autoBiometricTriggeredRef = useRef(false);
  useEffect(() => {
    if (
      autoBiometricTriggeredRef.current ||
      !Capacitor.isNativePlatform() ||
      !hasBiometricsConfigured ||
      showMasterForm ||
      lockState !== 'locked' ||
      !userId
    ) {
      return;
    }
    autoBiometricTriggeredRef.current = true;
    void handleBiometricTrigger();
  }, [handleBiometricTrigger, hasBiometricsConfigured, lockState, showMasterForm, userId]);

  const handleMasterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !masterPassword) return;
    setLocalError(null);
    setIsBusy(true);
    try {
      await unlockWithMasterPassword(userId, masterPassword);
      setMasterPassword('');
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Invalid Master Password');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className={`fixed inset-0 z-50 flex flex-col bg-[var(--bg-primary)] px-6 overflow-x-hidden ${
        showMasterForm ? 'justify-center py-8 overflow-y-auto' : 'justify-between pt-14 pb-6 overflow-hidden'
      }`}
    >
      <VaultBackground activeIndex={activeBgIndex} />

      {/* Vault Status Emblem */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING_GENTLE}
        className={`relative z-10 flex flex-col items-center text-center ${
          showMasterForm ? 'mb-6' : 'mt-2 mb-4'
        }`}
      >
        <motion.div
          animate={{ scale: isBusy ? [1, 0.96, 1] : 1 }}
          transition={isBusy ? { repeat: Infinity, duration: 1.4, ease: 'easeInOut' } : SPRING_DETENT}
          className="tactile-panel w-14 h-14 rounded-xl flex items-center justify-center mb-4"
        >
          {lockState === 'master_password_required' ? (
            <ShieldAlert className="w-7 h-7 text-[var(--status-warning)]" />
          ) : (
            <VaultLogo className="w-8 h-8" />
          )}
        </motion.div>

        <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
          Vault locked
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          {aliasLabel ?? 'Local vault'}
        </p>

        <AnimatePresence>
          {isBusy && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={SPRING_DETENT}
              className="mt-3 w-full max-w-[200px] space-y-1.5"
            >
              <p className="text-[11px] font-medium text-[var(--accent-soft)]">Decrypting…</p>
              <div className="h-[3px] w-full rounded-full vault-shimmer-bar" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* PIN Pad or Master Password Gate */}
      <div className={`relative z-10 w-full max-w-sm mx-auto ${showMasterForm ? 'mb-4' : 'mb-2'}`}>
        <AnimatePresence mode="wait" initial={false}>
          {!showMasterForm ? (
            <motion.div
              key="pin"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={SPRING_DETENT}
              className="space-y-4"
            >
              <PinKeypad
                onComplete={handlePinComplete}
                onBiometric={
                  Capacitor.isNativePlatform() && hasBiometricsConfigured
                    ? handleBiometricTrigger
                    : undefined
                }
                biometricAvailable={Capacitor.isNativePlatform() && hasBiometricsConfigured}
                isSubmitting={isBusy}
                error={
                  localError ??
                  (failedPinAttempts > 0
                    ? `${MAX_PIN_ATTEMPTS - failedPinAttempts} of ${MAX_PIN_ATTEMPTS} tries remaining`
                    : lastError)
                }
              />

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setUseMasterFallback(true)}
                  className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Use Master Password
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.form
              key="master"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={SPRING_DETENT}
              onSubmit={(e) => void handleMasterSubmit(e)}
              className="tactile-panel rounded-xl p-5 space-y-4 bg-[var(--bg-elevated)]/90 backdrop-blur-xl"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <KeyRound className="w-4 h-4 text-[var(--accent-soft)]" />
                <span>Master Password</span>
              </div>

              {(localError || lastError) && (
                <p className="text-xs text-[var(--status-danger)]">{localError ?? lastError}</p>
              )}

              <SecretInput
                required
                autoFocus
                value={masterPassword}
                onChange={(e) => setMasterPassword(e.target.value)}
                placeholder="Enter Master Password"
                revealLabel="Show master password"
                hideLabel="Hide master password"
              />

              <motion.button
                type="submit"
                disabled={isBusy}
                whileTap={{ scale: 0.975, y: 1 }}
                transition={SPRING_DETENT}
                className="tactile-primary w-full py-2.5 rounded-lg text-sm cursor-pointer disabled:opacity-55"
              >
                {isBusy ? 'Decrypting…' : 'Unlock vault'}
              </motion.button>

              {hasPinConfigured && lockState === 'locked' && (
                <button
                  type="button"
                  onClick={() => setUseMasterFallback(false)}
                  className="w-full text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Back to PIN keypad
                </button>
              )}
            </motion.form>
          )}
        </AnimatePresence>
      </div>

      <div className="relative z-10 text-center">
        <button
          type="button"
          onClick={() => {
            saveUiPreferences({ lastUserId: null, aliasLabel: null, isDemoMode: false });
            void signOut();
          }}
          className="text-xs text-[var(--text-muted)] hover:text-[var(--status-danger)] cursor-pointer"
        >
          Switch account
        </button>
      </div>
    </motion.div>
  );
}
