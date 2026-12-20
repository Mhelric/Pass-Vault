import { CreditCard, FileText, Hash, KeyRound } from 'lucide-react';

export type BadgeCategory = 'login' | 'pin' | 'card' | 'note';

export interface CategoryBadgeProps {
  category: BadgeCategory;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}

const CATEGORY_META: Record<
  BadgeCategory,
  { label: string; icon: typeof KeyRound; style: React.CSSProperties }
> = {
  login: {
    label: 'Login',
    icon: KeyRound,
    style: {
      color: 'var(--cat-login)',
      backgroundColor: 'oklch(0.76 0.075 232 / 0.1)',
      borderColor: 'oklch(0.76 0.075 232 / 0.24)',
    },
  },
  pin: {
    label: 'PIN',
    icon: Hash,
    style: {
      color: 'var(--cat-pin)',
      backgroundColor: 'oklch(0.8 0.108 76 / 0.1)',
      borderColor: 'oklch(0.8 0.108 76 / 0.26)',
    },
  },
  card: {
    label: 'Card',
    icon: CreditCard,
    style: {
      color: 'var(--cat-card)',
      backgroundColor: 'oklch(0.75 0.105 158 / 0.1)',
      borderColor: 'oklch(0.75 0.105 158 / 0.24)',
    },
  },
  note: {
    label: 'Note',
    icon: FileText,
    style: {
      color: 'var(--cat-note)',
      backgroundColor: 'oklch(0.77 0.075 46 / 0.1)',
      borderColor: 'oklch(0.77 0.075 46 / 0.24)',
    },
  },
};

export function CategoryBadge({
  category,
  showLabel = true,
  size = 'sm',
}: CategoryBadgeProps) {
  const meta = CATEGORY_META[category];
  const Icon = meta.icon;
  const sizing = showLabel
    ? size === 'sm'
      ? 'px-2 py-0.5 text-[11px]'
      : 'px-2.5 py-1 text-xs'
    : 'p-1.5';

  return (
    <span
      style={meta.style}
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium leading-none shrink-0 ${sizing}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {showLabel && <span>{meta.label}</span>}
    </span>
  );
}
