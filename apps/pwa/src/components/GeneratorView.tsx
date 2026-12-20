import type { VaultCategory } from '@vault/core';
import {
  evaluateSecretStrength,
  generatePassphrase,
  generatePassword,
  generatePin,
} from '@vault/crypto';
import {
  CopyButton,
  SecretDisplay,
  SPRING_DETENT,
  SPRING_INDICATOR,
  SPRING_SNAPPY,
  TactileSwitch,
  triggerHaptic,
} from '@vault/ui';
import { Plus, RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';

export interface GeneratorViewProps {
  onCopySecret: (label: string) => void;
  onUseInNewItem: (secret: string, category: VaultCategory) => void;
}

type GeneratorMode = 'password' | 'passphrase' | 'pin';

export function GeneratorView({ onCopySecret, onUseInNewItem }: GeneratorViewProps) {
  const [mode, setMode] = useState<GeneratorMode>('password');
  const [spinCount, setSpinCount] = useState(0);

  // Password options
  const [pwLength, setPwLength] = useState(20);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [digits, setDigits] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true);

  // Passphrase options
  const [words, setWords] = useState(4);
  const [separator, setSeparator] = useState('-');
  const [capitalize, setCapitalize] = useState(false);
  const [includeNumber, setIncludeNumber] = useState(true);

  // PIN options
  const [pinLength, setPinLength] = useState(6);
  const [rejectWeakPin, setRejectWeakPin] = useState(true);

  const [generated, setGenerated] = useState('');

  const regenerate = useCallback(() => {
    setSpinCount((c) => c + 1);
    if (mode === 'password') {
      const hasAny = upper || lower || digits || symbols;
      setGenerated(
        generatePassword({
          length: pwLength,
          uppercase: hasAny ? upper : true,
          lowercase: lower,
          digits,
          symbols,
          excludeAmbiguous,
        })
      );
    } else if (mode === 'passphrase') {
      setGenerated(
        generatePassphrase({
          words,
          separator,
          capitalize,
          includeNumber,
        })
      );
    } else {
      setGenerated(
        generatePin({
          length: pinLength,
          rejectWeakPatterns: rejectWeakPin,
        })
      );
    }
  }, [
    mode,
    pwLength,
    upper,
    lower,
    digits,
    symbols,
    excludeAmbiguous,
    words,
    separator,
    capitalize,
    includeNumber,
    pinLength,
    rejectWeakPin,
  ]);

  useEffect(() => {
    regenerate();
  }, [regenerate]);

  const strength = evaluateSecretStrength(generated, mode === 'pin' ? 'pin' : 'password');

  const strengthColors = [
    'var(--status-danger)',
    'oklch(0.68 0.14 48)',
    'var(--status-warning)',
    'var(--accent-primary)',
    'var(--status-success)',
  ];

  return (
    <div className="max-w-xl mx-auto space-y-5 pb-24 md:pb-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          Generator
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Generated locally with Web Crypto CSPRNG.
        </p>
      </div>

      {/* Mode Selector with sliding spring thumb */}
      <div className="tactile-well grid grid-cols-3 gap-1 p-1 rounded-xl">
        {(['password', 'passphrase', 'pin'] as const).map((m) => {
          const active = mode === m;
          return (
            <button
              key={m}
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setMode(m);
              }}
              className={`relative py-2 rounded-lg text-xs font-medium capitalize cursor-pointer transition-colors ${
                active
                  ? 'text-[var(--accent-ink)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="gen-mode-thumb"
                  transition={SPRING_INDICATOR}
                  className="absolute inset-0 rounded-lg bg-[var(--accent-primary)] border border-[oklch(0.84_0.11_80/0.35)]"
                  style={{ boxShadow: 'var(--shadow-accent-keycap)' }}
                />
              )}
              <span className="relative z-10">{m}</span>
            </button>
          );
        })}
      </div>

      {/* Generated Output Card */}
      <div className="tactile-panel rounded-xl p-5 space-y-4">
        <div className="tactile-well min-h-[60px] flex items-center justify-between gap-3 rounded-lg px-4 py-3">
          <motion.div
            key={generated}
            initial={{ opacity: 0.45, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="min-w-0 flex-1"
          >
            <SecretDisplay
              value={generated}
              defaultRevealed
              allowToggle={false}
              className="text-base"
            />
          </motion.div>
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9, y: 1 }}
              transition={SPRING_DETENT}
              onClick={() => {
                triggerHaptic(8);
                regenerate();
              }}
              aria-label="Regenerate secret"
              className="tactile-key p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <motion.span
                animate={{ rotate: spinCount * 180 }}
                transition={{ type: 'spring', stiffness: 280, damping: 22 }}
                className="inline-flex"
              >
                <RefreshCw className="w-4 h-4" />
              </motion.span>
            </motion.button>
            <CopyButton
              value={generated}
              label={mode === 'pin' ? 'PIN' : 'Password'}
              onCopied={onCopySecret}
            />
          </div>
        </div>

        {/* Strength Meter */}
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1.5 h-1.5">
            {[1, 2, 3, 4].map((step) => {
              const filled = strength.score >= step;
              return (
                <div
                  key={step}
                  className="rounded-sm bg-[var(--bg-inset)] overflow-hidden"
                >
                  <motion.div
                    initial={false}
                    animate={{
                      scaleX: filled ? 1 : 0,
                      backgroundColor: filled ? strengthColors[strength.score] : 'transparent',
                    }}
                    transition={{ ...SPRING_SNAPPY, delay: filled ? (step - 1) * 0.035 : 0 }}
                    style={{ transformOrigin: '0% 50%' }}
                    className="h-full w-full"
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">
              {strength.isWeak ? 'Weak or predictable' : 'Strong'}
            </span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => onUseInNewItem(generated, mode === 'pin' ? 'pin' : 'login')}
              className="inline-flex items-center gap-1 font-medium text-[var(--accent-soft)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Save to vault
            </motion.button>
          </div>
        </div>
      </div>

      {/* Mode Controls */}
      <div className="tactile-panel rounded-xl p-5 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {mode === 'password' && (
            <motion.div
              key="ctrl-password"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING_DETENT}
              className="space-y-4"
            >
              <div>
                <div className="flex justify-between text-xs mb-2.5">
                  <span className="text-[var(--text-secondary)] font-medium">Length</span>
                  <span className="font-mono-secret text-[var(--accent-soft)] font-medium">
                    {pwLength} chars
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={64}
                  value={pwLength}
                  onChange={(e) => setPwLength(Number(e.target.value))}
                  className="tactile-slider w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  { label: 'Uppercase (A–Z)', checked: upper, set: setUpper },
                  { label: 'Lowercase (a–z)', checked: lower, set: setLower },
                  { label: 'Digits (0–9)', checked: digits, set: setDigits },
                  { label: 'Symbols (!@#$)', checked: symbols, set: setSymbols },
                ].map((opt) => (
                  <div
                    key={opt.label}
                    onClick={() => opt.set(!opt.checked)}
                    className="tactile-card flex items-center justify-between rounded-lg px-3.5 py-2.5 cursor-pointer hover:border-[var(--border-strong)]"
                  >
                    <span className="text-[var(--text-secondary)]">{opt.label}</span>
                    <TactileSwitch
                      checked={opt.checked}
                      onChange={opt.set}
                      ariaLabel={opt.label}
                    />
                  </div>
                ))}
              </div>

              <div
                onClick={() => setExcludeAmbiguous((v) => !v)}
                className="tactile-card flex items-center justify-between rounded-lg px-3.5 py-2.5 text-xs cursor-pointer hover:border-[var(--border-strong)]"
              >
                <span className="text-[var(--text-secondary)]">
                  Exclude ambiguous (0, O, 1, l, I)
                </span>
                <TactileSwitch
                  checked={excludeAmbiguous}
                  onChange={setExcludeAmbiguous}
                  ariaLabel="Exclude ambiguous characters"
                />
              </div>
            </motion.div>
          )}

          {mode === 'passphrase' && (
            <motion.div
              key="ctrl-passphrase"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING_DETENT}
              className="space-y-4"
            >
              <div>
                <div className="flex justify-between text-xs mb-2.5">
                  <span className="text-[var(--text-secondary)] font-medium">Word count</span>
                  <span className="font-mono-secret text-[var(--accent-soft)] font-medium">
                    {words} words
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={8}
                  value={words}
                  onChange={(e) => setWords(Number(e.target.value))}
                  className="tactile-slider w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="tactile-card rounded-lg px-3.5 py-2.5 flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Separator</span>
                  <select
                    value={separator}
                    onChange={(e) => setSeparator(e.target.value)}
                    className="tactile-well rounded-md px-2 py-1 text-[var(--accent-soft)] font-mono-secret text-xs focus:outline-none"
                  >
                    <option value="-">-</option>
                    <option value="_">_</option>
                    <option value=".">.</option>
                    <option value=" ">space</option>
                  </select>
                </div>
                <div
                  onClick={() => setCapitalize((v) => !v)}
                  className="tactile-card flex items-center justify-between rounded-lg px-3.5 py-2.5 cursor-pointer hover:border-[var(--border-strong)]"
                >
                  <span className="text-[var(--text-secondary)]">Capitalize</span>
                  <TactileSwitch
                    checked={capitalize}
                    onChange={setCapitalize}
                    ariaLabel="Capitalize words"
                  />
                </div>
              </div>

              <div
                onClick={() => setIncludeNumber((v) => !v)}
                className="tactile-card flex items-center justify-between rounded-lg px-3.5 py-2.5 text-xs cursor-pointer hover:border-[var(--border-strong)]"
              >
                <span className="text-[var(--text-secondary)]">Include trailing digit</span>
                <TactileSwitch
                  checked={includeNumber}
                  onChange={setIncludeNumber}
                  ariaLabel="Include trailing digit"
                />
              </div>
            </motion.div>
          )}

          {mode === 'pin' && (
            <motion.div
              key="ctrl-pin"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING_DETENT}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Length</span>
                <div className="tactile-well flex gap-1 p-1 rounded-lg">
                  {[4, 6, 8, 10].map((len) => {
                    const active = pinLength === len;
                    return (
                      <button
                        key={len}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          setPinLength(len);
                        }}
                        className={`relative px-3 py-1 rounded-md text-xs font-mono-secret font-medium cursor-pointer ${
                          active
                            ? 'text-[var(--accent-ink)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="pin-len-thumb"
                            transition={SPRING_INDICATOR}
                            className="absolute inset-0 rounded-md bg-[var(--accent-primary)]"
                            style={{ boxShadow: 'var(--shadow-accent-keycap)' }}
                          />
                        )}
                        <span className="relative z-10">{len}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                onClick={() => setRejectWeakPin((v) => !v)}
                className="tactile-card flex items-center justify-between rounded-lg px-3.5 py-2.5 text-xs cursor-pointer hover:border-[var(--border-strong)]"
              >
                <span className="text-[var(--text-secondary)]">
                  Block sequential or repeated digits (1234, 1111)
                </span>
                <TactileSwitch
                  checked={rejectWeakPin}
                  onChange={setRejectWeakPin}
                  ariaLabel="Block weak PIN patterns"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
