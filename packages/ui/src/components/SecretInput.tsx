import { Eye, EyeOff } from 'lucide-react';
import { motion } from 'motion/react';
import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
} from 'react';
import { SPRING_DETENT, SPRING_SNAPPY } from '../motion.js';

export interface SecretInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Allow toggling visibility via the inline eye button. Defaults to true. */
  showToggle?: boolean;
  /** Accessible label when secret is hidden. */
  revealLabel?: string;
  /** Accessible label when secret is visible. */
  hideLabel?: string;
  /** Target character count for the live hairline progress bar. Defaults to 16. */
  maxIndicatorLength?: number;
  /** Use compact sizing (e.g. browser extension popup or inline restore input). */
  compact?: boolean;
  /** Extra classes for the outer relative wrapper. */
  containerClassName?: string;
}

/**
 * Tactile monospace secret input with recessed well styling, spring eye toggle,
 * and a subtle brass hairline progress indicator along the bottom edge.
 */
export const SecretInput = forwardRef<HTMLInputElement, SecretInputProps>(function SecretInput(
  {
    showToggle = true,
    revealLabel = 'Show secret',
    hideLabel = 'Hide secret',
    maxIndicatorLength = 16,
    compact = false,
    containerClassName = '',
    className = '',
    value,
    onChange,
    ...rest
  },
  ref
) {
  const [revealed, setRevealed] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    setIsTyping(true);
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      setIsTyping(false);
    }, 190);

    onChange?.(e);
  };

  const strValue = typeof value === 'string' ? value : '';
  const hasValue = strValue.length > 0;
  const progressScale = Math.min(1, strValue.length / maxIndicatorLength);

  const baseSizing = compact
    ? `rounded-lg pl-2.5 ${showToggle ? 'pr-8' : 'pr-2.5'} py-1.5 text-xs`
    : `rounded-lg pl-3.5 ${showToggle ? 'pr-10' : 'pr-3.5'} py-2.5 text-sm`;

  return (
    <div
      className={`relative overflow-hidden ${compact ? 'rounded-lg' : 'rounded-lg'} ${containerClassName}`}
    >
      <input
        ref={ref}
        type={revealed ? 'text' : 'password'}
        value={value}
        onChange={handleInputChange}
        className={`tactile-well w-full font-secret text-[var(--text-primary)] placeholder:font-sans placeholder:text-[var(--text-muted)] placeholder:tracking-normal focus:outline-none ${baseSizing} ${
          !revealed && hasValue ? 'tracking-[0.18em]' : 'tracking-[0.01em]'
        } ${isTyping ? 'vault-typing-pulse' : ''} ${className}`}
        {...rest}
      />

      {showToggle && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          transition={SPRING_DETENT}
          onClick={() => setRevealed((prev) => !prev)}
          aria-label={revealed ? hideLabel : revealLabel}
          title={revealed ? hideLabel : revealLabel}
          className={`absolute top-1/2 -translate-y-1/2 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer ${
            compact ? 'right-1.5 p-0.5' : 'right-2 p-1'
          }`}
        >
          <motion.span
            key={revealed ? 'hide' : 'show'}
            initial={{ scale: 0.78, opacity: 0.35 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={SPRING_DETENT}
            className="inline-flex"
          >
            {revealed ? (
              <EyeOff className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            ) : (
              <Eye className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            )}
          </motion.span>
        </motion.button>
      )}

      {/* Subtle brass hairline progress track */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] bg-transparent overflow-hidden"
      >
        <motion.div
          initial={false}
          animate={{ scaleX: progressScale, opacity: hasValue ? 0.9 : 0 }}
          transition={SPRING_SNAPPY}
          style={{ transformOrigin: '0% 50%' }}
          className="h-full w-full bg-[var(--accent-primary)]"
        />
      </div>
    </div>
  );
});
