import type { DecryptedVaultItem } from '@vault/core';
import { CategoryBadge, SPRING_DETENT, SPRING_INDICATOR, triggerHaptic } from '@vault/ui';
import { Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { getItemSubtitle, getPrimarySecret } from '../vaultRuntime.js';

export interface CommandPaletteProps {
  open: boolean;
  items: DecryptedVaultItem[];
  onClose: () => void;
  onSelectItem: (item: DecryptedVaultItem) => void;
  onCopySecret: (label: string) => void;
}

export function CommandPalette({
  open,
  items,
  onClose,
  onSelectItem,
  onCopySecret,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 8);
    return items
      .filter((item) => {
        const sub = getItemSubtitle(item).toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          sub.includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .slice(0, 8);
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        const target = filtered[selectedIndex]!;
        triggerHaptic(8);
        if (e.shiftKey && target.category === 'login') {
          const userVal = target.email || target.username;
          if (userVal) {
            void navigator.clipboard.writeText(userVal);
            onCopySecret('Username / Email');
          }
        } else {
          const primary = getPrimarySecret(target);
          void navigator.clipboard.writeText(primary.value);
          onCopySecret(primary.label);
        }
        onSelectItem(target);
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, selectedIndex, onClose, onSelectItem, onCopySecret]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-[oklch(0_0_0/0.66)] backdrop-blur-sm px-4"
          onClick={onClose}
        >
          <motion.div
            key="palette-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Quick search"
            initial={{ opacity: 0, y: -12, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={SPRING_DETENT}
            className="tactile-panel w-full max-w-xl rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-inset)]/60">
              <Search className="w-4 h-4 text-[var(--accent-soft)] shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search vault… Enter copies secret, Shift+Enter copies email"
                className="flex-1 bg-transparent text-sm text-[var(--text-primary)] focus:outline-none focus:!shadow-none placeholder:text-[var(--text-muted)]"
              />
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={onClose}
                aria-label="Close quick search"
                className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>

            <div className="max-h-[340px] overflow-y-auto p-2 space-y-0.5">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                  No matching items
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        triggerHaptic(8);
                        const primary = getPrimarySecret(item);
                        void navigator.clipboard.writeText(primary.value);
                        onCopySecret(primary.label);
                        onSelectItem(item);
                        onClose();
                      }}
                      className="relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-left cursor-pointer"
                    >
                      {active && (
                        <motion.span
                          layoutId="palette-active-row"
                          transition={SPRING_INDICATOR}
                          className="absolute inset-0 rounded-lg bg-[var(--accent-tint)] border border-[var(--accent-border)]"
                        />
                      )}
                      <div className="relative z-10 min-w-0">
                        <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {getItemSubtitle(item)}
                        </div>
                      </div>
                      <span className="relative z-10">
                        <CategoryBadge category={item.category} />
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
