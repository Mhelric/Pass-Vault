import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  authenticateSupabaseVaultUser,
  type DecryptedVaultItem,
  type VaultCategory,
} from '@vault/core';
import {
  CategoryBadge,
  CopyButton,
  SecretInput,
  SPRING_DETENT,
  SPRING_GENTLE,
  SPRING_INDICATOR,
  SPRING_SHEET,
  SPRING_SNAPPY,
  triggerHaptic,
  VaultLogo,
} from '@vault/ui';
import {
  Command,
  CreditCard,
  Download,
  FileText,
  FileUp,
  Hash,
  KeyRound,
  Lock,
  PanelLeftClose,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Star,
  Wand2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APP_VERSION,
  isNewerVersion,
  VERSION_MANIFEST_URL,
  type RemoteVersionManifest,
} from './appVersion.js';
import { CommandPalette } from './components/CommandPalette.js';
import { GeneratorView } from './components/GeneratorView.js';
import { ImportView } from './components/ImportView.js';
import { ItemFormModal } from './components/ItemFormModal.js';
import { ItemInspector } from './components/ItemInspector.js';
import { LockOverlay } from './components/LockOverlay.js';
import { SettingsView } from './components/SettingsView.js';
import { VaultBackground } from './components/VaultBackground.js';
import {
  getItemSubtitle,
  getPrimarySecret,
  loadUiPreferences,
  pwaDb,
  remoteAdapter,
  saveUiPreferences,
  supabaseClient,
  useVault,
  vaultStore,
} from './vaultRuntime.js';

type ActiveTab = 'vault' | 'pins' | 'generator' | 'import' | 'settings';
type VaultFilter = 'all' | 'favorites' | VaultCategory;

export function App() {
  const userId = useVault((s) => s.userId);
  const lockState = useVault((s) => s.lockState);
  const items = useVault((s) => s.items);
  const isSyncing = useVault((s) => s.isSyncing);
  const hydrateSession = useVault((s) => s.hydrateSession);
  const initializeNewVault = useVault((s) => s.initializeNewVault);
  const unlockWithMasterPassword = useVault((s) => s.unlockWithMasterPassword);
  const enableQuickPin = useVault((s) => s.enableQuickPin);
  const lockVault = useVault((s) => s.lockVault);
  const saveItem = useVault((s) => s.saveItem);
  const softDeleteItem = useVault((s) => s.softDeleteItem);
  const syncNow = useVault((s) => s.syncNow);

  const [prefs, setPrefs] = useState(loadUiPreferences);
  const [activeTab, setActiveTab] = useState<ActiveTab>('vault');
  const [filter, setFilter] = useState<VaultFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DecryptedVaultItem | null>(null);
  const [prefillCategory, setPrefillCategory] = useState<VaultCategory>('login');
  const [prefillSecret, setPrefillSecret] = useState<string | undefined>(undefined);

  // Command palette
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Onboarding state
  const [authMode, setAuthMode] = useState<'signin' | 'create'>('signin');
  const [aliasInput, setAliasInput] = useState('');
  const [masterInput, setMasterInput] = useState('');
  const [confirmMasterInput, setConfirmMasterInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authStepLabel, setAuthStepLabel] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isBooting, setIsBooting] = useState(true);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const navHistoryRef = useRef<Array<{ tab: ActiveTab; filter: VaultFilter }>>([]);
  const exitingRef = useRef(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => prefs.sidebarCollapsed);
  const [sidebarWidth, setSidebarWidth] = useState(() =>
    Math.min(360, Math.max(180, prefs.sidebarWidth))
  );
  const [listWidth, setListWidth] = useState(() =>
    Math.min(560, Math.max(260, prefs.listWidth))
  );
  const [resizingTarget, setResizingTarget] = useState<'sidebar' | 'list' | null>(null);

  useEffect(() => {
    if (resizingTarget !== null) return;
    saveUiPreferences({ sidebarCollapsed, sidebarWidth, listWidth });
  }, [sidebarCollapsed, sidebarWidth, listWidth, resizingTarget]);

  const [installPrompt, setInstallPrompt] = useState<
    (Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }) | null
  >(null);
  const [availableUpdate, setAvailableUpdate] = useState<RemoteVersionManifest | null>(null);
  const [bgGifIndex, setBgGifIndex] = useState(0);

  useEffect(() => {
    if (lockState === 'unlocked') return;
    const id = window.setInterval(() => {
      setBgGifIndex((prev) => (prev + 1) % 8);
    }, 3000);
    return () => window.clearInterval(id);
  }, [lockState]);

  useEffect(() => {
    if (isBooting) return;
    let cancelled = false;
    void fetch(`${VERSION_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<RemoteVersionManifest>) : null))
      .then((manifest) => {
        if (cancelled || !manifest?.version) return;
        const dismissed = sessionStorage.getItem('pass_vault_dismissed_update');
        if (dismissed === manifest.version) return;
        if (isNewerVersion(manifest.version, APP_VERSION)) {
          setAvailableUpdate(manifest);
        }
      })
      .catch(() => {
        // Offline or unreachable; silently skip update check
      });
    return () => {
      cancelled = true;
    };
  }, [isBooting]);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(
        e as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
      );
    };
    const onAppInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!resizingTarget) return;
    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    const onPointerMove = (e: PointerEvent) => {
      if (resizingTarget === 'sidebar') {
        if (e.clientX < 130) {
          setSidebarCollapsed(true);
        } else {
          setSidebarCollapsed(false);
          setSidebarWidth(Math.min(360, Math.max(180, e.clientX)));
        }
      } else {
        const mainLeft = sidebarCollapsed ? 64 : sidebarWidth;
        const next = e.clientX - mainLeft;
        setListWidth(Math.min(560, Math.max(260, next)));
      }
    };

    const stopResize = () => setResizingTarget(null);

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', stopResize);
    window.addEventListener('pointercancel', stopResize);
    return () => {
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stopResize);
      window.removeEventListener('pointercancel', stopResize);
    };
  }, [resizingTarget, sidebarCollapsed, sidebarWidth]);

  const navigateTab = useCallback(
    (nextTab: ActiveTab, nextFilter?: VaultFilter) => {
      const targetFilter = nextFilter ?? (nextTab === 'vault' ? filter : 'all');
      if (nextTab === activeTab && targetFilter === filter) return;
      triggerHaptic(5);
      navHistoryRef.current = [
        ...navHistoryRef.current.slice(-19),
        { tab: activeTab, filter },
      ];
      setActiveTab(nextTab);
      if (nextFilter !== undefined) {
        setFilter(nextFilter);
      }
    },
    [activeTab, filter]
  );

  // 30-second Clipboard Auto-Clear countdown
  const [clipboardTimer, setClipboardTimer] = useState<{ label: string; secondsLeft: number } | null>(
    null
  );

  // Smooth opening transition + restore last local session on mount if IndexedDB profile exists
  useEffect(() => {
    let cancelled = false;
    let timerId: number | null = null;
    const startedAt = Date.now();
    const savedPrefs = loadUiPreferences();

    const finishBoot = () => {
      if (cancelled) return;
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, 260 - elapsed);
      timerId = window.setTimeout(() => {
        if (!cancelled) setIsBooting(false);
      }, remaining);
    };

    if (savedPrefs.lastUserId && vaultStore.getState().lockState === 'unauthenticated') {
      void pwaDb.profiles
        .get(savedPrefs.lastUserId)
        .then(async (profile) => {
          if (!cancelled && profile) {
            await hydrateSession(savedPrefs.lastUserId!);
          }
        })
        .finally(finishBoot);
    } else {
      finishBoot();
    }

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [hydrateSession]);

  // Global Cmd/Ctrl + K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (lockState === 'unlocked') {
          e.preventDefault();
          setPaletteOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lockState]);

  // Intercept browser/mobile Back button
  const backHandlerRef = useRef<() => void>(() => {});
  backHandlerRef.current = () => {
    if (exitingRef.current) return;

    window.history.pushState({ passVaultGuard: true }, '');

    if (exitConfirmOpen) {
      setExitConfirmOpen(false);
      return;
    }

    if (lockState === 'unauthenticated' || !userId) {
      if (authMode === 'create') {
        setAuthMode('signin');
        setAuthError(null);
        return;
      }
      setExitConfirmOpen(true);
      return;
    }

    if (lockState !== 'unlocked') {
      setExitConfirmOpen(true);
      return;
    }

    if (formOpen) {
      setFormOpen(false);
      setEditingItem(null);
      setPrefillSecret(undefined);
      return;
    }
    if (paletteOpen) {
      setPaletteOpen(false);
      return;
    }
    if (mobileSheetOpen) {
      setMobileSheetOpen(false);
      return;
    }
    setExitConfirmOpen(true);
  };

  useEffect(() => {
    if (isBooting) return;
    if (Capacitor.isNativePlatform()) {
      const listenerPromise = CapApp.addListener('backButton', () => {
        backHandlerRef.current();
      });
      return () => {
        void listenerPromise.then((handle) => handle.remove());
      };
    }
    if (
      !(window.history.state as { passVaultRoot?: boolean; passVaultGuard?: boolean } | null)?.passVaultRoot &&
      !(window.history.state as { passVaultGuard?: boolean } | null)?.passVaultGuard
    ) {
      window.history.replaceState({ passVaultRoot: true }, '');
    }
    const armGuardOnGesture = () => {
      if (exitingRef.current) return;
      if (!(window.history.state as { passVaultGuard?: boolean } | null)?.passVaultGuard) {
        window.history.pushState({ passVaultGuard: true }, '');
      }
    };
    const onPopState = () => {
      backHandlerRef.current();
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('pointerdown', armGuardOnGesture, { passive: true });
    window.addEventListener('keydown', armGuardOnGesture, { passive: true });
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pointerdown', armGuardOnGesture);
      window.removeEventListener('keydown', armGuardOnGesture);
    };
  }, [isBooting]);

  // Background & idle Auto-Lock timer
  const idleTimerRef = useRef<number | null>(null);
  const resetIdleTimer = useCallback(() => {
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (lockState !== 'unlocked' || prefs.autoLockSeconds <= 0) {
      return;
    }
    idleTimerRef.current = window.setTimeout(() => {
      vaultStore.getState().lockVault();
    }, prefs.autoLockSeconds * 1000);
  }, [lockState, prefs.autoLockSeconds]);

  useEffect(() => {
    if (lockState !== 'unlocked') return;

    resetIdleTimer();
    const onActivity = () => resetIdleTimer();
    const onVisibility = () => {
      if (document.hidden && prefs.autoLockSeconds === 0) {
        vaultStore.getState().lockVault();
      }
    };

    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('keydown', onActivity);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [lockState, prefs.autoLockSeconds, resetIdleTimer]);

  // 30-second Clipboard Auto-Clear Countdown Effect
  useEffect(() => {
    if (!clipboardTimer) return;
    if (clipboardTimer.secondsLeft <= 0) {
      void navigator.clipboard.writeText('').catch(() => {});
      setClipboardTimer(null);
      return;
    }
    const id = window.setTimeout(() => {
      setClipboardTimer((prev) =>
        prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null
      );
    }, 1000);
    return () => window.clearTimeout(id);
  }, [clipboardTimer]);

  const triggerClipboardCountdown = useCallback((label: string) => {
    setClipboardTimer({ label, secondsLeft: 30 });
  }, []);

  const filteredItems = useMemo(() => {
    const effectiveCategory = activeTab === 'pins' ? 'pin' : filter;
    const q = searchQuery.trim().toLowerCase();
    const tagQuery = q.startsWith('#') ? q.slice(1) : q;

    return items
      .filter((item) => {
        if (effectiveCategory === 'favorites' && !item.isFavorite) return false;
        if (
          effectiveCategory !== 'all' &&
          effectiveCategory !== 'favorites' &&
          item.category !== effectiveCategory
        ) {
          return false;
        }

        if (!q) return true;
        const sub = getItemSubtitle(item).toLowerCase();
        const accountIdMatch =
          (item.category === 'login' || item.category === 'note') &&
          (item.accountId ?? '').toLowerCase().includes(q);
        const tagMatch =
          tagQuery.length > 0 && item.tags.some((t) => t.toLowerCase().includes(tagQuery));
        return (
          item.title.toLowerCase().includes(q) ||
          sub.includes(q) ||
          accountIdMatch ||
          tagMatch
        );
      })
      .sort((a, b) => {
        if (a.isFavorite !== b.isFavorite) {
          return a.isFavorite ? -1 : 1;
        }
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
  }, [items, activeTab, filter, searchQuery]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) ?? filteredItems[0] ?? null,
    [items, selectedId, filteredItems]
  );

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (masterInput.length < 8) {
      setAuthError('Master Password must be at least 8 characters.');
      return;
    }

    if (authMode === 'create') {
      if (masterInput !== confirmMasterInput) {
        setAuthError('Master Passwords do not match.');
        return;
      }
      if (pinInput && !/^\d{6}$/.test(pinInput)) {
        setAuthError('Quick PIN must be 6 digits (or leave blank).');
        return;
      }
    }

    const trimmedAlias = aliasInput.trim();
    if (supabaseClient && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedAlias)) {
      setAuthError('Enter a valid email address for cloud sync.');
      return;
    }

    setAuthBusy(true);
    setAuthError(null);
    setAuthStepLabel(
      authMode === 'signin' ? 'Connecting to vault…' : 'Registering vault…'
    );
    try {
      let resolvedUserId: string;
      let resolvedLabel: string;

      if (supabaseClient) {
        const cloudAuth = await authenticateSupabaseVaultUser(
          supabaseClient,
          trimmedAlias,
          masterInput,
          authMode === 'signin' ? 'signin' : 'signup'
        );
        resolvedUserId = cloudAuth.userId;
        resolvedLabel = cloudAuth.email;

        setAuthStepLabel(
          authMode === 'signin' ? 'Decrypting vault…' : 'Sealing new vault…'
        );

        const existingProfile =
          (await remoteAdapter.getProfile(resolvedUserId)) ??
          (await pwaDb.profiles.get(resolvedUserId));

        if (authMode === 'signin') {
          if (!existingProfile) {
            throw new Error('No vault found for this account. Create a vault first.');
          }
          await unlockWithMasterPassword(resolvedUserId, masterInput);
        } else {
          if (existingProfile) {
            throw new Error('A vault already exists for this email. Sign in instead.');
          }
          await initializeNewVault(resolvedUserId, masterInput, 'argon2id');
          await syncNow();
        }
      } else {
        setAuthStepLabel(
          authMode === 'signin' ? 'Decrypting vault…' : 'Sealing new vault…'
        );

        if (authMode === 'signin') {
          const profiles = await pwaDb.profiles.toArray();
          const localProfile = profiles[0];
          if (!localProfile) {
            throw new Error('No local vault found. Switch to Create vault.');
          }
          resolvedUserId = localProfile.user_id;
          resolvedLabel = trimmedAlias || 'Personal Vault';
          await unlockWithMasterPassword(resolvedUserId, masterInput);
        } else {
          resolvedUserId = globalThis.crypto.randomUUID();
          resolvedLabel = trimmedAlias || 'Personal Vault';
          await initializeNewVault(resolvedUserId, masterInput, 'argon2id');
        }
      }

      if (authMode === 'create' && pinInput) {
        await enableQuickPin(pinInput);
      }
      const nextPrefs = saveUiPreferences({
        lastUserId: resolvedUserId,
        aliasLabel: resolvedLabel,
        isDemoMode: false,
      });
      setPrefs(nextPrefs);
      setMasterInput('');
      setConfirmMasterInput('');
      setPinInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to unlock or create vault.');
    } finally {
      setAuthBusy(false);
      setAuthStepLabel(null);
    }
  };

  const handleToggleFavorite = async (item: DecryptedVaultItem) => {
    await saveItem({
      ...item,
      isFavorite: !item.isFavorite,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDelete = async (item: DecryptedVaultItem) => {
    await softDeleteItem(item.id);
    if (selectedId === item.id) {
      setSelectedId(null);
    }
    setMobileSheetOpen(false);
  };

  const handleToggleRecoveryCode = async (item: DecryptedVaultItem, idx: number) => {
    if (item.category !== 'note' || !item.recoveryCodes) return;
    const nextCodes = item.recoveryCodes.map((entry, i) =>
      i === idx ? { ...entry, used: !entry.used } : entry
    );
    await saveItem({
      ...item,
      recoveryCodes: nextCodes,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDeletePasswordHistoryEntry = async (item: DecryptedVaultItem, entryIndex: number) => {
    if (item.category !== 'login') return;
    await saveItem({
      ...item,
      passwordHistory: item.passwordHistory.filter((_, idx) => idx !== entryIndex),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleClearPasswordHistory = async (item: DecryptedVaultItem) => {
    if (item.category !== 'login') return;
    await saveItem({
      ...item,
      passwordHistory: [],
      updatedAt: new Date().toISOString(),
    });
  };

  const updateAvailableModal = (
    <AnimatePresence>
      {availableUpdate && (
        <motion.div
          key="update-modal-bg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[oklch(0_0_0/0.68)] backdrop-blur-sm px-4"
          onClick={() => {
            sessionStorage.setItem('pass_vault_dismissed_update', availableUpdate.version);
            setAvailableUpdate(null);
          }}
        >
          <motion.div
            key="update-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="update-vault-title"
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={SPRING_DETENT}
            className="tactile-panel w-full max-w-sm rounded-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="tactile-key w-10 h-10 rounded-lg bg-[var(--accent-tint)] border border-[var(--accent-border)] flex items-center justify-center shrink-0">
                <Download className="w-5 h-5 text-[var(--accent-soft)]" />
              </div>
              <div>
                <h2 id="update-vault-title" className="text-sm font-semibold text-[var(--text-primary)]">
                  Update available (v{availableUpdate.version})
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {availableUpdate.notes ?? `Current version is v${APP_VERSION}.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  sessionStorage.setItem('pass_vault_dismissed_update', availableUpdate.version);
                  setAvailableUpdate(null);
                }}
                className="tactile-key py-2 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                Later
              </motion.button>
              {Capacitor.isNativePlatform() ? (
                <motion.a
                  whileTap={{ scale: 0.96 }}
                  href={availableUpdate.apkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setAvailableUpdate(null)}
                  className="tactile-primary py-2 px-3 rounded-lg text-xs text-center cursor-pointer"
                >
                  Download
                </motion.a>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => window.location.reload()}
                  className="tactile-primary py-2 px-3 rounded-lg text-xs cursor-pointer"
                >
                  Reload
                </motion.button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const exitConfirmModal = (
    <AnimatePresence>
      {exitConfirmOpen && (
        <motion.div
          key="exit-modal-bg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[oklch(0_0_0/0.68)] backdrop-blur-sm px-4"
          onClick={() => setExitConfirmOpen(false)}
        >
          <motion.div
            key="exit-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-vault-title"
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={SPRING_DETENT}
            className="tactile-panel w-full max-w-sm rounded-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="tactile-key w-10 h-10 rounded-lg bg-[var(--accent-tint)] border border-[var(--accent-border)] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-[var(--accent-soft)]" />
              </div>
              <div>
                <h2 id="exit-vault-title" className="text-sm font-semibold text-[var(--text-primary)]">
                  Close Pass-Vault?
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {lockState === 'unlocked'
                    ? 'Your vault will lock and clear keys from memory.'
                    : 'Leave Pass-Vault now?'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setExitConfirmOpen(false)}
                className="tactile-key py-2 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  exitingRef.current = true;
                  setExitConfirmOpen(false);
                  if (lockState === 'unlocked') {
                    lockVault();
                  }
                  if (Capacitor.isNativePlatform()) {
                    void CapApp.exitApp();
                    return;
                  }
                  window.close();
                  window.history.go(-2);
                }}
                className="tactile-key py-2 px-3 rounded-lg bg-[oklch(0.665_0.175_24/0.14)] border border-[oklch(0.665_0.175_24/0.35)] text-xs font-semibold text-[var(--status-danger)] cursor-pointer"
              >
                {lockState === 'unlocked' ? 'Lock & exit' : 'Close'}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // 0. Boot splash
  if (isBooting) {
    return (
      <div className="min-h-dvh bg-[var(--bg-primary)] flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_GENTLE}
          className="flex flex-col items-center text-center gap-4"
        >
          <div className="tactile-panel w-14 h-14 rounded-xl flex items-center justify-center">
            <VaultLogo className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Pass-Vault
            </h1>
            <p className="text-xs text-[var(--text-muted)]">Loading local vault…</p>
          </div>
          <div className="h-[3px] w-36 rounded-full vault-shimmer-bar" />
        </motion.div>
      </div>
    );
  }

  // 1. Auth / Onboarding Gate
  if (lockState === 'unauthenticated' || !userId) {
    return (
      <div className="relative min-h-dvh w-full overflow-hidden bg-[var(--bg-primary)] flex items-center justify-center px-4 py-10">
        <VaultBackground activeIndex={bgGifIndex} />
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_GENTLE}
          className="relative z-10 w-full max-w-[380px] space-y-6"
        >
          <div className="flex flex-col items-center text-center space-y-2.5">
            <motion.div
              whileHover={{ scale: 1.04 }}
              transition={SPRING_DETENT}
              className="tactile-panel w-14 h-14 rounded-xl flex items-center justify-center"
            >
              <VaultLogo className="w-8 h-8" />
            </motion.div>
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Pass-Vault
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                Encrypted storage for passwords, PINs, cards, and notes.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleAuthSubmit(e)}
            className="tactile-panel relative overflow-hidden rounded-xl p-5 bg-[var(--bg-elevated)]/88 backdrop-blur-xl"
          >
            <AnimatePresence>
              {authBusy && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[var(--bg-elevated)]/94 backdrop-blur-sm px-6 text-center"
                >
                  <div className="tactile-key w-11 h-11 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center">
                    <VaultLogo className="w-6 h-6" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {authStepLabel ?? 'Unlocking…'}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] font-mono-secret">
                      Argon2id · AES-256-GCM
                    </p>
                  </div>
                  <div className="h-[3px] w-40 rounded-full vault-shimmer-bar" />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Segmented Sign In / Create switch */}
            <div className="tactile-well grid grid-cols-2 gap-1 p-1 rounded-lg mb-4">
              {(
                [
                  { id: 'signin', label: 'Sign in' },
                  { id: 'create', label: 'Create vault' },
                ] as const
              ).map((opt) => {
                const active = authMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(5);
                      setAuthMode(opt.id);
                      setAuthError(null);
                      setConfirmMasterInput('');
                      setPinInput('');
                    }}
                    className={`relative py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'text-[var(--accent-ink)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-mode-thumb"
                        transition={SPRING_INDICATOR}
                        className="absolute inset-0 rounded-md bg-[var(--accent-primary)]"
                        style={{ boxShadow: 'var(--shadow-accent-keycap)' }}
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={authMode}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={SPRING_DETENT}
                className="space-y-3.5"
              >
                {authError && (
                  <motion.p
                    initial={{ opacity: 0, y: -3 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-xs text-[var(--status-danger)]"
                  >
                    {authError}
                  </motion.p>
                )}

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Email or label
                  </label>
                  <input
                    value={aliasInput}
                    onChange={(e) => setAliasInput(e.target.value)}
                    placeholder="name@example.com"
                    className="tactile-well w-full rounded-lg px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Master Password
                  </label>
                  <SecretInput
                    required
                    value={masterInput}
                    onChange={(e) => setMasterInput(e.target.value)}
                    placeholder="At least 8 characters"
                    revealLabel="Show master password"
                    hideLabel="Hide master password"
                  />
                </div>

                {authMode === 'create' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                        Confirm Master Password
                      </label>
                      <SecretInput
                        required
                        value={confirmMasterInput}
                        onChange={(e) => setConfirmMasterInput(e.target.value)}
                        placeholder="Re-enter password"
                        revealLabel="Show confirm master password"
                        hideLabel="Hide confirm master password"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                        Quick PIN (optional)
                      </label>
                      <SecretInput
                        inputMode="numeric"
                        maxLength={6}
                        maxIndicatorLength={6}
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="6 digits"
                        revealLabel="Show Quick-Unlock PIN"
                        hideLabel="Hide Quick-Unlock PIN"
                      />
                    </div>
                  </>
                )}

                <motion.button
                  type="submit"
                  disabled={authBusy}
                  whileTap={{ scale: 0.975, y: 1 }}
                  transition={SPRING_DETENT}
                  className="tactile-primary w-full py-2.5 rounded-lg text-sm cursor-pointer disabled:opacity-55 mt-1"
                >
                  {authMode === 'signin' ? 'Sign in' : 'Create vault'}
                </motion.button>
              </motion.div>
            </AnimatePresence>
          </form>

          <p className="text-center text-[11px] text-[var(--text-muted)] font-mono-secret">
            Keys derived locally · Argon2id + AES-256-GCM
          </p>
        </motion.div>
        {updateAvailableModal}
        {exitConfirmModal}
      </div>
    );
  }

  // 2. Lock Screen Overlay
  if (lockState !== 'unlocked') {
    return (
      <>
        <LockOverlay
          aliasLabel={prefs.aliasLabel}
          isDemoMode={prefs.isDemoMode}
          bgGifIndex={bgGifIndex}
        />
        {updateAvailableModal}
        {exitConfirmModal}
      </>
    );
  }

  const categoryNav: Array<{ id: VaultFilter; label: string; icon: typeof Shield }> = [
    { id: 'all', label: 'All items', icon: Shield },
    { id: 'favorites', label: 'Favorites', icon: Star },
    { id: 'login', label: 'Logins', icon: KeyRound },
    { id: 'pin', label: 'PINs', icon: Hash },
    { id: 'card', label: 'Cards', icon: CreditCard },
    { id: 'note', label: 'Notes', icon: FileText },
  ];

  // 3. Unlocked Workspace
  return (
    <div className="h-dvh overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside
        style={{ ['--sidebar-w' as string]: `${sidebarCollapsed ? 64 : sidebarWidth}px` }}
        className={`hidden md:flex md:w-[var(--sidebar-w)] shrink-0 flex-col justify-between bg-[var(--bg-elevated)] ${
          sidebarCollapsed ? 'items-center py-4 px-2' : 'p-3.5'
        } ${resizingTarget === null ? 'transition-[width] duration-200 ease-out' : ''}`}
      >
        {sidebarCollapsed ? (
          <div className="flex flex-col items-center gap-3 w-full">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={SPRING_DETENT}
              onClick={() => setSidebarCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="tactile-key w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center cursor-pointer"
            >
              <VaultLogo className="w-5 h-5" />
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={SPRING_DETENT}
              onClick={() => setPaletteOpen(true)}
              title="Search (Ctrl/Cmd+K)"
              aria-label="Quick Search"
              className="tactile-key w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </motion.button>
          </div>
        ) : (
          <>
            <div className="space-y-5">
              <div className="flex items-center justify-between px-1.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="tactile-card w-8 h-8 rounded-lg flex items-center justify-center shrink-0">
                    <VaultLogo className="w-5 h-5" />
                  </div>
                  <span className="font-semibold tracking-tight text-sm truncate">Pass-Vault</span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() => setSidebarCollapsed(true)}
                    title="Collapse sidebar"
                    aria-label="Collapse sidebar"
                    className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                  >
                    <PanelLeftClose className="w-4 h-4" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() => {
                      triggerHaptic(8);
                      lockVault();
                    }}
                    title="Lock vault"
                    aria-label="Lock Vault"
                    className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                  </motion.button>
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.98, y: 1 }}
                transition={SPRING_DETENT}
                onClick={() => setPaletteOpen(true)}
                className="tactile-well w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Search className="w-3.5 h-3.5" />
                  Search
                </span>
                <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[10px] font-mono-secret border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <Command className="w-2.5 h-2.5" />K
                </kbd>
              </motion.button>

              <nav className="space-y-0.5" aria-label="Vault categories">
                <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                  Vault
                </div>
                {categoryNav.map((nav) => {
                  const Icon = nav.icon;
                  const isActive = activeTab === 'vault' && filter === nav.id;
                  return (
                    <button
                      key={nav.id}
                      type="button"
                      onClick={() => navigateTab('vault', nav.id)}
                      className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        isActive
                          ? 'text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/55'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="sidebar-active-bg"
                          transition={SPRING_INDICATOR}
                          className="absolute inset-0 rounded-lg bg-[var(--accent-tint)] border border-[var(--accent-border)]"
                        />
                      )}
                      <Icon
                        className={`relative z-10 w-4 h-4 shrink-0 ${
                          isActive ? 'text-[var(--accent-soft)]' : 'text-[var(--text-muted)]'
                        }`}
                      />
                      <span className="relative z-10 truncate">{nav.label}</span>
                    </button>
                  );
                })}
              </nav>

              <nav className="space-y-0.5" aria-label="Tools">
                <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                  Tools
                </div>
                {(
                  [
                    { id: 'generator', label: 'Generator', icon: Wand2 },
                    { id: 'import', label: 'Import notes', icon: FileUp },
                    { id: 'settings', label: 'Security', icon: Settings },
                  ] as const
                ).map((tool) => {
                  const Icon = tool.icon;
                  const isActive = activeTab === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => navigateTab(tool.id)}
                      className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        isActive
                          ? 'text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/55'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="sidebar-active-bg"
                          transition={SPRING_INDICATOR}
                          className="absolute inset-0 rounded-lg bg-[var(--accent-tint)] border border-[var(--accent-border)]"
                        />
                      )}
                      <Icon
                        className={`relative z-10 w-4 h-4 shrink-0 ${
                          isActive ? 'text-[var(--accent-soft)]' : 'text-[var(--text-muted)]'
                        }`}
                      />
                      <span className="relative z-10 truncate">{tool.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.965, y: 1 }}
              transition={SPRING_DETENT}
              onClick={() => {
                triggerHaptic(8);
                setEditingItem(null);
                setPrefillCategory(filter === 'pin' ? 'pin' : 'login');
                setPrefillSecret(undefined);
                setFormOpen(true);
              }}
              className="tactile-primary w-full py-2.5 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New item</span>
            </motion.button>
          </>
        )}
      </aside>

      {/* Desktop Sidebar Resize Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        onPointerDown={(e) => {
          e.preventDefault();
          setResizingTarget('sidebar');
        }}
        onDoubleClick={() => setSidebarCollapsed((c) => !c)}
        title="Drag to resize (double-click to toggle)"
        className="hidden md:flex items-center justify-center w-1.5 -mx-[2px] z-20 cursor-col-resize group select-none shrink-0"
      >
        <div
          className={`h-full transition-colors duration-150 ${
            resizingTarget === 'sidebar'
              ? 'w-[2px] bg-[var(--accent-primary)]'
              : 'w-px bg-[var(--border-subtle)] group-hover:w-[2px] group-hover:bg-[var(--accent-border)]'
          }`}
        />
      </div>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Mobile Header (< 768px) */}
        <header className="md:hidden shrink-0 z-30 bg-[var(--bg-primary)]/92 backdrop-blur-md border-b border-[var(--border-subtle)] px-4 pt-3 pb-2.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="tactile-card w-7 h-7 rounded-md flex items-center justify-center">
                <VaultLogo className="w-4 h-4" />
              </div>
              <span className="font-semibold text-sm tracking-tight">
                {activeTab === 'pins'
                  ? 'PINs'
                  : activeTab === 'generator'
                    ? 'Generator'
                    : activeTab === 'import'
                      ? 'Import notes'
                      : activeTab === 'settings'
                        ? 'Security'
                        : 'Vault'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => void syncNow().catch(() => {})}
                aria-label="Sync Vault"
                className="tactile-key p-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)] cursor-pointer"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isSyncing ? 'animate-spin text-[var(--accent-soft)]' : ''}`}
                />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  triggerHaptic(8);
                  lockVault();
                }}
                aria-label="Lock Vault"
                className="tactile-key inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-[var(--accent-soft)]" />
                <span>Lock</span>
              </motion.button>
            </div>
          </div>

          {(activeTab === 'vault' || activeTab === 'pins') && (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search items or #tags"
                  className="tactile-well w-full rounded-lg pl-9 pr-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </div>

              {activeTab === 'vault' && (
                <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                  {categoryNav.map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => navigateTab('vault', tab.id)}
                        className={`relative shrink-0 px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                          active
                            ? 'text-[var(--accent-ink)] border-[var(--accent-border)]'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="mobile-filter-thumb"
                            transition={SPRING_INDICATOR}
                            className="absolute inset-0 rounded-md bg-[var(--accent-primary)]"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </header>

        {/* Body Content with smooth spring transitions */}
        <AnimatePresence mode="wait" initial={false}>
          {activeTab === 'generator' ? (
            <motion.div
              key="tab-generator"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING_DETENT}
              className="p-4 pb-28 md:p-8 flex-1 overflow-y-auto"
            >
              <GeneratorView
                onCopySecret={triggerClipboardCountdown}
                onUseInNewItem={(secret, category) => {
                  setEditingItem(null);
                  setPrefillCategory(category);
                  setPrefillSecret(secret);
                  setFormOpen(true);
                }}
              />
            </motion.div>
          ) : activeTab === 'import' ? (
            <motion.div
              key="tab-import"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING_DETENT}
              className="p-4 pb-28 md:p-8 flex-1 overflow-y-auto"
            >
              <ImportView
                onImportItems={async (importedItems) => {
                  for (const item of importedItems) {
                    await saveItem(item);
                  }
                  if (importedItems[0]) {
                    setSelectedId(importedItems[0].id);
                  }
                  setActiveTab('vault');
                  setFilter('all');
                }}
              />
            </motion.div>
          ) : activeTab === 'settings' ? (
            <motion.div
              key="tab-settings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING_DETENT}
              className="p-4 pb-28 md:p-8 flex-1 overflow-y-auto"
            >
              <SettingsView
                autoLockSeconds={prefs.autoLockSeconds}
                onChangeAutoLock={(sec) => {
                  setPrefs(saveUiPreferences({ autoLockSeconds: sec }));
                }}
                aliasLabel={prefs.aliasLabel}
                isDemoMode={prefs.isDemoMode}
                canInstallApp={Boolean(installPrompt)}
                onInstallApp={async () => {
                  if (!installPrompt) return false;
                  await installPrompt.prompt();
                  const choice = await installPrompt.userChoice;
                  if (choice.outcome === 'accepted') {
                    setInstallPrompt(null);
                  }
                  return choice.outcome === 'accepted';
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              key="tab-vault"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="flex-1 flex min-h-0"
            >
              {/* Item List Column */}
              <section
                style={{ ['--list-w' as string]: `${listWidth}px` }}
                className="w-full md:w-[var(--list-w)] shrink-0 flex flex-col min-h-0"
              >
                {/* Desktop Search Header */}
                <div className="hidden md:flex items-center gap-2 p-3.5 border-b border-[var(--border-subtle)]">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter items or #tags"
                      className="tactile-well w-full rounded-lg pl-8 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                    />
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => void syncNow().catch(() => {})}
                    title="Sync now"
                    aria-label="Sync now"
                    className="tactile-key p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[var(--accent-soft)]' : ''}`}
                    />
                  </motion.button>
                </div>

                <div className="flex-1 overflow-y-auto p-3 pb-28 md:pb-4">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={`${activeTab}-${filter}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      transition={{ duration: 0.14 }}
                      className="space-y-1.5"
                    >
                      {filteredItems.length === 0 ? (
                        <div className="text-center py-14 px-4 space-y-1.5">
                          <p className="text-sm font-medium text-[var(--text-secondary)]">
                            No items found
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            Add a password, PIN, card, or note to get started.
                          </p>
                        </div>
                      ) : (
                        filteredItems.map((item, idx) => {
                          const isSelected = selectedItem?.id === item.id;
                          const primary = getPrimarySecret(item);
                          return (
                            <motion.div
                              key={item.id}
                              role="button"
                              tabIndex={0}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                ...SPRING_SNAPPY,
                                delay: Math.min(idx * 0.02, 0.16),
                              }}
                              whileTap={{ scale: 0.985 }}
                              onClick={() => {
                                triggerHaptic(5);
                                setSelectedId(item.id);
                                setMobileSheetOpen(true);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setSelectedId(item.id);
                                  setMobileSheetOpen(true);
                                }
                              }}
                              className={`relative group rounded-lg border p-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[var(--bg-surface)] border-[var(--border-strong)]'
                                  : 'bg-[var(--bg-elevated)] border-transparent hover:bg-[var(--bg-surface)]/65 hover:border-[var(--border-subtle)]'
                              }`}
                            >
                              {isSelected && (
                                <motion.span
                                  layoutId="item-selected-rail"
                                  transition={SPRING_INDICATOR}
                                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-sm bg-[var(--accent-primary)]"
                                />
                              )}

                              <div className="min-w-0 flex-1 space-y-1 pl-1">
                                <div className="flex items-center gap-2">
                                  <CategoryBadge category={item.category} showLabel={false} />
                                  <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                                    {item.title}
                                  </span>
                                  {item.isFavorite && (
                                    <Star className="w-3 h-3 text-[var(--accent-soft)] fill-[var(--accent-soft)] shrink-0" />
                                  )}
                                </div>
                                <div className="text-xs text-[var(--text-muted)] truncate pl-0.5">
                                  {getItemSubtitle(item)}
                                </div>
                              </div>

                              <CopyButton
                                value={primary.value}
                                label={primary.label}
                                onCopied={triggerClipboardCountdown}
                                compact
                              />
                            </motion.div>
                          );
                        })
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </section>

              {/* Desktop List / Detail Resize Handle */}
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize item list"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setResizingTarget('list');
                }}
                onDoubleClick={() => setListWidth(360)}
                title="Drag to resize (double-click to reset)"
                className="hidden md:flex items-center justify-center w-1.5 -mx-[2px] z-20 cursor-col-resize group select-none shrink-0"
              >
                <div
                  className={`h-full transition-colors duration-150 ${
                    resizingTarget === 'list'
                      ? 'w-[2px] bg-[var(--accent-primary)]'
                      : 'w-px bg-[var(--border-subtle)] group-hover:w-[2px] group-hover:bg-[var(--accent-border)]'
                  }`}
                />
              </div>

              {/* Desktop Right Detail Inspector */}
              <section className="hidden md:block flex-1 overflow-y-auto p-6 lg:p-8">
                <AnimatePresence mode="wait" initial={false}>
                  {selectedItem ? (
                    <motion.div
                      key={selectedItem.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      transition={SPRING_DETENT}
                      className="max-w-2xl"
                    >
                      <ItemInspector
                        item={selectedItem}
                        onCopySecret={triggerClipboardCountdown}
                        onEdit={(it) => {
                          setEditingItem(it);
                          setFormOpen(true);
                        }}
                        onToggleFavorite={handleToggleFavorite}
                        onDelete={handleDelete}
                        onToggleRecoveryCode={handleToggleRecoveryCode}
                        onDeletePasswordHistoryEntry={handleDeletePasswordHistoryEntry}
                        onClearPasswordHistory={handleClearPasswordHistory}
                        selectedTag={
                          searchQuery.trim().startsWith('#') ? searchQuery.trim().slice(1) : null
                        }
                        onSelectTag={(tag) => {
                          setActiveTab('vault');
                          setSearchQuery((prev) =>
                            prev.trim().toLowerCase() === `#${tag.toLowerCase()}` ? '' : `#${tag}`
                          );
                        }}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="empty-inspector"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="h-full flex items-center justify-center text-sm text-[var(--text-muted)]"
                    >
                      Select an item to view details
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Drag-to-Dismiss Bottom Sheet Inspector */}
      <AnimatePresence>
        {mobileSheetOpen && selectedItem && (activeTab === 'vault' || activeTab === 'pins') && (
          <motion.div
            key="mobile-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="md:hidden fixed inset-0 z-40 flex items-end bg-[oklch(0_0_0/0.68)] backdrop-blur-xs"
            onClick={() => setMobileSheetOpen(false)}
          >
            <motion.div
              key="mobile-sheet-panel"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={SPRING_SHEET}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.55 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 110 || info.velocity.y > 520) {
                  setMobileSheetOpen(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="tactile-panel w-full max-h-[88vh] overflow-y-auto rounded-t-2xl p-5 pb-8"
            >
              <div className="w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mb-3 cursor-grab active:cursor-grabbing" />
              <div className="flex justify-end mb-1">
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  className="p-1.5 rounded-md text-[var(--text-muted)] cursor-pointer"
                  aria-label="Close inspector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ItemInspector
                item={selectedItem}
                onCopySecret={triggerClipboardCountdown}
                onEdit={(it) => {
                  setMobileSheetOpen(false);
                  setEditingItem(it);
                  setFormOpen(true);
                }}
                onToggleFavorite={handleToggleFavorite}
                onDelete={handleDelete}
                onToggleRecoveryCode={handleToggleRecoveryCode}
                onDeletePasswordHistoryEntry={handleDeletePasswordHistoryEntry}
                onClearPasswordHistory={handleClearPasswordHistory}
                selectedTag={
                  searchQuery.trim().startsWith('#') ? searchQuery.trim().slice(1) : null
                }
                onSelectTag={(tag) => {
                  setMobileSheetOpen(false);
                  setActiveTab('vault');
                  setSearchQuery((prev) =>
                    prev.trim().toLowerCase() === `#${tag.toLowerCase()}` ? '' : `#${tag}`
                  );
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Floating Action Button */}
      <AnimatePresence>
        {(activeTab === 'vault' || activeTab === 'pins') && (
          <motion.button
            key="mobile-fab"
            type="button"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.7, opacity: 0 }}
            whileTap={{ scale: 0.9, y: 2 }}
            transition={SPRING_DETENT}
            onClick={() => {
              triggerHaptic(8);
              setEditingItem(null);
              setPrefillCategory(activeTab === 'pins' || filter === 'pin' ? 'pin' : 'login');
              setPrefillSecret(undefined);
              setFormOpen(true);
            }}
            aria-label="Add new vault item"
            className="tactile-primary md:hidden fixed right-5 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 w-13 h-13 rounded-xl flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-6 h-6" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-elevated)]/92 backdrop-blur-xl border-t border-[var(--border-subtle)] grid grid-cols-5 gap-1 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {[
          { id: 'vault' as const, label: 'Vault', icon: Shield },
          { id: 'pins' as const, label: 'PINs', icon: Hash },
          { id: 'generator' as const, label: 'Gen', icon: Wand2 },
          { id: 'import' as const, label: 'Import', icon: FileUp },
          { id: 'settings' as const, label: 'Security', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigateTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                active ? 'text-[var(--accent-soft)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-active"
                  transition={SPRING_INDICATOR}
                  className="absolute inset-0 rounded-lg bg-[var(--accent-tint)] border border-[var(--accent-border)]"
                />
              )}
              <Icon className="relative z-10 w-4 h-4" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* 30-Second Clipboard Auto-Clear Toast with live draining progress bar */}
      <AnimatePresence>
        {clipboardTimer && (
          <motion.div
            key="clipboard-toast"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={SPRING_DETENT}
            className="tactile-panel fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-5 left-1/2 -translate-x-1/2 z-50 overflow-hidden rounded-lg border-[var(--accent-border)] text-xs whitespace-nowrap"
          >
            <div className="flex items-center gap-3 px-4 py-2.5">
              <span className="text-[var(--text-primary)] font-medium">
                {clipboardTimer.label} copied
              </span>
              <span className="font-mono-secret text-[var(--accent-soft)]">
                {clipboardTimer.secondsLeft}s
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText('').catch(() => {});
                  setClipboardTimer(null);
                }}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] underline cursor-pointer"
              >
                Clear
              </button>
            </div>
            <div className="h-[2px] w-full bg-[var(--bg-inset)]">
              <motion.div
                initial={false}
                animate={{ scaleX: clipboardTimer.secondsLeft / 30 }}
                transition={{ duration: 0.95, ease: 'linear' }}
                style={{ transformOrigin: '0% 50%' }}
                className="h-full w-full bg-[var(--accent-primary)]"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create / Edit Modal */}
      <AnimatePresence>
        {formOpen && (
          <ItemFormModal
            initialItem={editingItem}
            defaultCategory={prefillCategory}
            prefillSecret={prefillSecret}
            onSave={async (next) => {
              await saveItem(next);
              setSelectedId(next.id);
            }}
            onClose={() => {
              setFormOpen(false);
              setEditingItem(null);
              setPrefillSecret(undefined);
            }}
          />
        )}
      </AnimatePresence>

      {/* Command Palette */}
      <CommandPalette
        open={paletteOpen}
        items={items}
        onClose={() => setPaletteOpen(false)}
        onSelectItem={(item) => setSelectedId(item.id)}
        onCopySecret={triggerClipboardCountdown}
      />

      {updateAvailableModal}
      {exitConfirmModal}
    </div>
  );
}
