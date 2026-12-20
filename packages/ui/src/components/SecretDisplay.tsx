import { Eye, EyeOff } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { SPRING_DETENT } from '../motion.js';

export interface SecretDisplayProps {
  value: string;
  defaultRevealed?: boolean;
  maskedCount?: number;
  className?: string;
  allowToggle?: boolean;
}

function classifyCharColor(ch: string): string {
  if (/\d/.test(ch)) {
    return 'var(--secret-digit)';
  }
  if (/[^a-zA-Z0-9\s]/.test(ch)) {
    return 'var(--secret-symbol)';
  }
  return 'var(--secret-letter)';
}

/**
 * Renders sensitive strings in crisp IBM Plex Mono with color-coded character classes
 * and spring-animated reveal/mask toggling.
 */
export function SecretDisplay({
  value,
  defaultRevealed = false,
  maskedCount = 10,
  className = '',
  allowToggle = true,
}: SecretDisplayProps) {
  const [revealed, setRevealed] = useState(defaultRevealed);

  return (
    <div className={`inline-flex items-center gap-2 min-w-0 ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={revealed ? 'revealed' : 'masked'}
          initial={{ opacity: 0, filter: 'blur(3px)', y: 1 }}
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
          exit={{ opacity: 0, filter: 'blur(3px)', y: -1 }}
          transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="font-mono-secret text-sm break-all select-all"
          aria-label={revealed ? value : 'Hidden secret'}
        >
          {revealed ? (
            Array.from(value).map((ch, idx) => (
              <span key={idx} style={{ color: classifyCharColor(ch) }}>
                {ch}
              </span>
            ))
          ) : (
            <span className="text-[var(--text-muted)] tracking-[0.18em]">
              {'•'.repeat(Math.min(Math.max(value.length || maskedCount, 4), 14))}
            </span>
          )}
        </motion.span>
      </AnimatePresence>

      {allowToggle && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          transition={SPRING_DETENT}
          onClick={() => setRevealed((prev) => !prev)}
          className="shrink-0 p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
          aria-label={revealed ? 'Hide secret' : 'Reveal secret'}
          title={revealed ? 'Hide' : 'Reveal'}
        >
          <motion.span
            key={revealed ? 'off' : 'on'}
            initial={{ scale: 0.78, opacity: 0.35 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={SPRING_DETENT}
            className="inline-flex"
          >
            {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </motion.span>
        </motion.button>
      )}
    </div>
  );
}
