import { Delete, Fingerprint } from 'lucide-react';
import { motion, useAnimationControls } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SPRING_DETENT, SPRING_KEYPAD, triggerHaptic } from '../motion.js';

export interface PinKeypadProps {
  pinLength?: number;
  onComplete: (pin: string) => void | Promise<void>;
  onBiometric?: () => void | Promise<void>;
  biometricAvailable?: boolean;
  isSubmitting?: boolean;
  error?: string | null;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Tactile circular 6-digit hardware PIN keypad with spring press depth,
 * spring-pop dot indicators, damped shake on error, and keyboard support.
 */
export function PinKeypad({
  pinLength = 6,
  onComplete,
  onBiometric,
  biometricAvailable = false,
  isSubmitting = false,
  error = null,
}: PinKeypadProps) {
  const [digits, setDigits] = useState('');
  const digitsRef = useRef('');
  const submittingRef = useRef(false);
  const dotsControls = useAnimationControls();

  useEffect(() => {
    if (!error) return;
    triggerHaptic(22);
    void dotsControls.start({
      x: [0, -10, 9, -6, 4, -2, 0],
      transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
    });
  }, [error, dotsControls]);

  const handleDigit = useCallback(
    (digit: string) => {
      if (isSubmitting || submittingRef.current) return;
      if (digitsRef.current.length >= pinLength) return;

      triggerHaptic(8);
      const next = digitsRef.current + digit;
      digitsRef.current = next;
      setDigits(next);

      if (next.length === pinLength) {
        submittingRef.current = true;
        queueMicrotask(() => {
          void Promise.resolve(onComplete(next)).finally(() => {
            submittingRef.current = false;
            digitsRef.current = '';
            setDigits('');
          });
        });
      }
    },
    [isSubmitting, onComplete, pinLength]
  );

  const handleBackspace = useCallback(() => {
    if (isSubmitting || submittingRef.current) return;
    triggerHaptic(5);
    const next = digitsRef.current.slice(0, -1);
    digitsRef.current = next;
    setDigits(next);
  }, [isSubmitting]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        handleDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleBackspace]);

  const keyBaseClasses =
    'tactile-key h-[68px] w-[68px] mx-auto rounded-full bg-[var(--bg-elevated)]/90 backdrop-blur-md border border-[var(--border-strong)] font-mono-secret text-xl font-medium text-[var(--text-primary)] cursor-pointer disabled:opacity-45 flex items-center justify-center';

  return (
    <div className="flex flex-col items-center w-full max-w-[292px] mx-auto select-none">
      {/* 6-dot tactile PIN indicator */}
      <motion.div
        animate={dotsControls}
        className="flex items-center justify-center gap-3.5 mb-3"
        aria-label="PIN entry dots"
      >
        {Array.from({ length: pinLength }).map((_, idx) => {
          const filled = idx < digits.length;
          return (
            <motion.div
              key={idx}
              initial={false}
              animate={{
                scale: filled ? 1.18 : 1,
                backgroundColor: filled
                  ? 'var(--accent-primary)'
                  : error
                    ? 'oklch(0.665 0.175 24 / 0.12)'
                    : 'oklch(1 0 0 / 0.06)',
              }}
              transition={SPRING_DETENT}
              className={`w-3.5 h-3.5 rounded-full border ${
                filled
                  ? 'border-[oklch(0.86_0.1_80/0.55)]'
                  : error
                    ? 'border-[var(--status-danger)]'
                    : 'border-[var(--border-strong)]'
              }`}
              style={{
                boxShadow: filled
                  ? 'inset 0 1px 1px oklch(1 0 0 / 0.35), 0 1px 3px oklch(0 0 0 / 0.45)'
                  : 'inset 0 1px 2px oklch(0 0 0 / 0.4)',
              }}
            />
          );
        })}
      </motion.div>

      {/* Status or error prompt */}
      <div className="min-h-[22px] mb-5 text-center">
        {error ? (
          <motion.p
            key={error}
            initial={{ opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_DETENT}
            className="text-xs font-medium text-[var(--status-danger)]"
          >
            {error}
          </motion.p>
        ) : isSubmitting ? (
          <p className="text-xs font-medium text-[var(--accent-soft)]">Verifying PIN…</p>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">Enter {pinLength}-digit PIN</p>
        )}
      </div>

      {/* Circular hardware keypad */}
      <div className="grid grid-cols-3 gap-x-4 gap-y-3.5 w-full">
        {DIGITS.map((digit) => (
          <motion.button
            key={digit}
            type="button"
            disabled={isSubmitting}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.9, y: 2 }}
            transition={SPRING_KEYPAD}
            onClick={() => handleDigit(digit)}
            className={keyBaseClasses}
          >
            {digit}
          </motion.button>
        ))}

        {/* Bottom-left: Biometrics trigger beside 0 */}
        {biometricAvailable && onBiometric ? (
          <motion.button
            type="button"
            disabled={isSubmitting}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.9, y: 2 }}
            transition={SPRING_KEYPAD}
            onClick={() => {
              triggerHaptic(10);
              void onBiometric();
            }}
            aria-label="Unlock with FaceID or Fingerprint"
            title="Unlock with Biometrics"
            className="tactile-key h-[68px] w-[68px] mx-auto rounded-full bg-[var(--accent-tint)] backdrop-blur-md border border-[var(--accent-border)] text-[var(--accent-soft)] flex items-center justify-center cursor-pointer disabled:opacity-45"
          >
            <Fingerprint className="w-6 h-6" />
          </motion.button>
        ) : (
          <div className="h-[68px] w-[68px]" aria-hidden="true" />
        )}

        {/* Bottom-center: 0 */}
        <motion.button
          type="button"
          disabled={isSubmitting}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.9, y: 2 }}
          transition={SPRING_KEYPAD}
          onClick={() => handleDigit('0')}
          className={keyBaseClasses}
        >
          0
        </motion.button>

        {/* Bottom-right: Backspace */}
        <motion.button
          type="button"
          disabled={isSubmitting || digits.length === 0}
          whileHover={digits.length > 0 ? { scale: 1.04 } : undefined}
          whileTap={digits.length > 0 ? { scale: 0.88, x: -2 } : undefined}
          transition={SPRING_KEYPAD}
          onClick={handleBackspace}
          aria-label="Delete last digit"
          className="h-[68px] w-[68px] mx-auto rounded-full text-[var(--text-muted)] flex items-center justify-center hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/70 cursor-pointer disabled:opacity-25 disabled:cursor-default"
        >
          <Delete className="w-5 h-5" />
        </motion.button>
      </div>
    </div>
  );
}
