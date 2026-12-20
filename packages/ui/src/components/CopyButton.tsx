import { Check, Copy } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { SPRING_DETENT, triggerHaptic } from '../motion.js';

export interface CopyButtonProps {
  value: string;
  label?: string;
  onCopied?: (label: string) => void;
  compact?: boolean;
  className?: string;
}

/**
 * 1-tap tactile copy trigger with spring detent and icon morph.
 * Emits `onCopied` so the host app starts the 30-second clipboard auto-clear timer.
 */
export function CopyButton({
  value,
  label = 'Secret',
  onCopied,
  compact = false,
  className = '',
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (event: React.MouseEvent) => {
    event.stopPropagation();
    triggerHaptic(8);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.(label);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      onCopied?.(label);
    }
  };

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.93, y: 1 }}
      transition={SPRING_DETENT}
      onClick={(e) => void handleCopy(e)}
      className={`tactile-key inline-flex items-center gap-1.5 rounded-lg font-medium border cursor-pointer shrink-0 ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
      } ${
        copied
          ? 'bg-[oklch(0.725_0.125_158/0.14)] text-[var(--status-success)] border-[oklch(0.725_0.125_158/0.38)]'
          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
      } ${className}`}
      aria-label={`Copy ${label}`}
      title={`Copy ${label}`}
    >
      <span className="relative flex w-3.5 h-3.5 items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          {copied ? (
            <motion.span
              key="check"
              initial={{ scale: 0.5, opacity: 0, rotate: -20 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={SPRING_DETENT}
              className="inline-flex"
            >
              <Check className="w-3.5 h-3.5" />
            </motion.span>
          ) : (
            <motion.span
              key="copy"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={SPRING_DETENT}
              className="inline-flex"
            >
              <Copy className="w-3.5 h-3.5" />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </motion.button>
  );
}
