import { motion } from 'motion/react';
import { SPRING_SNAPPY, triggerHaptic } from '../motion.js';

export interface TactileSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  disabled?: boolean;
}

/**
 * Physical rocker-style toggle switch with damped spring thumb travel.
 */
export function TactileSwitch({
  checked,
  onChange,
  ariaLabel,
  disabled = false,
}: TactileSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        triggerHaptic(6);
        onChange(!checked);
      }}
      className={`relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-[7px] border p-[2px] transition-colors cursor-pointer disabled:opacity-45 ${
        checked
          ? 'bg-[var(--accent-primary)] border-[oklch(0.84_0.11_80/0.38)]'
          : 'bg-[var(--bg-inset)] border-[var(--border-subtle)]'
      }`}
      style={{
        boxShadow: checked
          ? 'inset 0 1px 2px oklch(0 0 0 / 0.2)'
          : 'inset 0 1px 3px oklch(0 0 0 / 0.45)',
      }}
    >
      <motion.span
        layout
        transition={SPRING_SNAPPY}
        animate={{ x: checked ? 16 : 0 }}
        className="block h-[16px] w-[16px] rounded-[5px]"
        style={{
          backgroundColor: checked ? 'var(--accent-ink)' : 'var(--text-secondary)',
          boxShadow: checked
            ? '0 1px 2px oklch(0 0 0 / 0.32)'
            : 'inset 0 1px 0 oklch(1 0 0 / 0.45), 0 1px 3px oklch(0 0 0 / 0.45)',
        }}
      />
    </button>
  );
}
