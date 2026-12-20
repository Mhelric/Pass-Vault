import type { DecryptedVaultItem, PinType } from '@vault/core';
import {
  CategoryBadge,
  CopyButton,
  SecretDisplay,
  SPRING_DETENT,
  triggerHaptic,
} from '@vault/ui';
import { CheckSquare, ExternalLink, Pencil, Square, Star, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';

export interface ItemInspectorProps {
  item: DecryptedVaultItem;
  onCopySecret: (label: string) => void;
  onEdit: (item: DecryptedVaultItem) => void;
  onToggleFavorite: (item: DecryptedVaultItem) => Promise<void>;
  onDelete: (item: DecryptedVaultItem) => Promise<void>;
  onToggleRecoveryCode?: (item: DecryptedVaultItem, codeIndex: number) => Promise<void>;
  onDeletePasswordHistoryEntry?: (item: DecryptedVaultItem, entryIndex: number) => Promise<void>;
  onClearPasswordHistory?: (item: DecryptedVaultItem) => Promise<void>;
  selectedTag?: string | null;
  onSelectTag?: (tag: string) => void;
}

const PIN_LABELS: Record<PinType, string> = {
  bank_atm: 'Bank / ATM / E-Wallet',
  device_phone: 'Device / Phone',
  sim_puk: 'SIM / PUK',
  door_alarm: 'Door / Alarm',
  gov_work_id: 'Gov / Work ID',
  other: 'Other',
};

function DetailField({
  label,
  value,
  secret = false,
  onCopy,
}: {
  label: string;
  value: string;
  secret?: boolean;
  onCopy?: (label: string) => void;
}) {
  return (
    <div className="tactile-card rounded-lg px-4 py-3 flex items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium text-[var(--text-muted)] mb-1">{label}</div>
        {secret ? (
          <SecretDisplay value={value} />
        ) : (
          <div className="text-sm text-[var(--text-primary)] break-all">{value}</div>
        )}
      </div>
      {onCopy && <CopyButton value={value} label={label} onCopied={onCopy} compact />}
    </div>
  );
}

export function ItemInspector({
  item,
  onCopySecret,
  onEdit,
  onToggleFavorite,
  onDelete,
  onToggleRecoveryCode,
  onDeletePasswordHistoryEntry,
  onClearPasswordHistory,
  selectedTag,
  onSelectTag,
}: ItemInspectorProps) {
  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <CategoryBadge category={item.category} />
            {item.tags.map((tag) => {
              const active = selectedTag?.toLowerCase() === tag.toLowerCase();
              return onSelectTag ? (
                <motion.button
                  key={tag}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_DETENT}
                  onClick={() => onSelectTag(tag)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-border)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  #{tag}
                </motion.button>
              ) : (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)]"
                >
                  #{tag}
                </span>
              );
            })}
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] break-words">
            {item.title}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={SPRING_DETENT}
            onClick={() => {
              triggerHaptic(8);
              void onToggleFavorite(item);
            }}
            aria-label={item.isFavorite ? 'Remove favorite' : 'Favorite item'}
            className={`tactile-key p-2 rounded-lg border cursor-pointer ${
              item.isFavorite
                ? 'bg-[var(--accent-tint)] border-[var(--accent-border)] text-[var(--accent-soft)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <motion.span
              key={item.isFavorite ? 'fav' : 'unfav'}
              initial={item.isFavorite ? { scale: 0.65, rotate: -20 } : { scale: 0.85 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 20 }}
              className="inline-flex"
            >
              <Star className={`w-4 h-4 ${item.isFavorite ? 'fill-[var(--accent-soft)]' : ''}`} />
            </motion.span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9, y: 1 }}
            transition={SPRING_DETENT}
            onClick={() => onEdit(item)}
            aria-label="Edit item"
            className="tactile-key p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.9, y: 1 }}
            transition={SPRING_DETENT}
            onClick={() => {
              triggerHaptic(10);
              void onDelete(item);
            }}
            aria-label="Delete item"
            className="tactile-key p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:border-[oklch(0.665_0.175_24/0.4)] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </motion.button>
        </div>
      </div>

      {/* Category Fields */}
      <div className="space-y-2.5">
        {item.category === 'login' && (
          <>
            {item.email && <DetailField label="Email" value={item.email} onCopy={onCopySecret} />}
            {item.username && (
              <DetailField label="Username" value={item.username} onCopy={onCopySecret} />
            )}
            {item.accountId && <DetailField label="ID" value={item.accountId} onCopy={onCopySecret} />}
            {item.pin && <DetailField label="PIN" value={item.pin} secret onCopy={onCopySecret} />}
            <DetailField
              label="Password"
              value={item.password}
              secret
              onCopy={onCopySecret}
            />
            {item.urls.length > 0 && (
              <div className="tactile-card rounded-lg px-4 py-3 space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">Websites</div>
                {item.urls.map((url) => (
                  <a
                    key={url}
                    href={url.startsWith('http') ? url : `https://${url}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-[var(--accent-soft)] hover:underline break-all"
                  >
                    <span>{url}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </>
        )}

        {item.category === 'pin' && (
          <>
            {item.pinCode && (
              <DetailField label="PIN" value={item.pinCode} secret onCopy={onCopySecret} />
            )}
            {item.passcode && (
              <DetailField label="Passcode" value={item.passcode} secret onCopy={onCopySecret} />
            )}
            <DetailField label="Type" value={PIN_LABELS[item.pinType]} />
            {item.associatedAccount && (
              <DetailField label="Account / Device" value={item.associatedAccount} />
            )}
          </>
        )}

        {item.category === 'card' && (
          <>
            <DetailField label="Cardholder" value={item.cardholderName} onCopy={onCopySecret} />
            <DetailField
              label="Card Number"
              value={item.cardNumber}
              secret
              onCopy={onCopySecret}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <DetailField
                label="Expiry"
                value={`${item.expiryMonth}/${item.expiryYear}`}
                onCopy={onCopySecret}
              />
              <DetailField label="CVV" value={item.cvv} secret onCopy={onCopySecret} />
            </div>
            {item.cardPin && (
              <DetailField label="Card PIN" value={item.cardPin} secret onCopy={onCopySecret} />
            )}
          </>
        )}

        {item.category === 'note' && (
          <>
            {item.accountId && <DetailField label="ID" value={item.accountId} onCopy={onCopySecret} />}
            <div className="tactile-card rounded-lg px-4 py-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">Note</span>
                <CopyButton value={item.content} label="Note" onCopied={onCopySecret} compact />
              </div>
              <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                {item.content}
              </p>
            </div>

            {item.recoveryCodes && item.recoveryCodes.length > 0 && (
              <div className="tactile-card rounded-lg px-4 py-3 space-y-2.5">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  Recovery codes
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {item.recoveryCodes.map((entry, idx) => (
                    <div
                      key={`${entry.code}-${idx}`}
                      className="tactile-well flex items-center justify-between rounded-lg px-3 py-2"
                    >
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_DETENT}
                        onClick={() => {
                          triggerHaptic(6);
                          void onToggleRecoveryCode?.(item, idx);
                        }}
                        className="inline-flex items-center gap-2 text-left min-w-0 cursor-pointer"
                      >
                        <motion.span
                          key={entry.used ? 'used' : 'open'}
                          initial={{ scale: 0.78 }}
                          animate={{ scale: 1 }}
                          transition={SPRING_DETENT}
                          className="inline-flex shrink-0"
                        >
                          {entry.used ? (
                            <CheckSquare className="w-4 h-4 text-[var(--accent-soft)]" />
                          ) : (
                            <Square className="w-4 h-4 text-[var(--text-muted)]" />
                          )}
                        </motion.span>
                        <span
                          className={`font-mono-secret text-xs transition-colors ${
                            entry.used
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {entry.code}
                        </span>
                      </motion.button>
                      <CopyButton
                        value={entry.code}
                        label="Recovery Code"
                        onCopied={onCopySecret}
                        compact
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {item.category !== 'note' && item.notes && (
          <div className="tactile-card rounded-lg px-4 py-3">
            <div className="text-[11px] font-medium text-[var(--text-muted)] mb-1">Notes</div>
            <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap">{item.notes}</p>
          </div>
        )}

        {item.category === 'login' && item.passwordHistory.length > 0 && (
          <div className="tactile-card rounded-lg px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Password history ({item.passwordHistory.length})
              </div>
              {onClearPasswordHistory && (
                <button
                  type="button"
                  onClick={() => void onClearPasswordHistory(item)}
                  className="text-[11px] font-medium text-[var(--status-danger)]/85 hover:text-[var(--status-danger)] cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>
            {item.passwordHistory.map((hist, idx) => (
              <div
                key={`${hist.changedAt}-${idx}`}
                className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]/60 first:border-t-0"
              >
                <SecretDisplay value={hist.password} />
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-secret text-[11px]">
                    {new Date(hist.changedAt).toLocaleDateString()}
                  </span>
                  {onDeletePasswordHistoryEntry && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.88 }}
                      transition={SPRING_DETENT}
                      onClick={() => void onDeletePasswordHistoryEntry(item, idx)}
                      aria-label="Delete password history entry"
                      title="Delete entry"
                      className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[oklch(0.665_0.175_24/0.12)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </motion.button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-1 text-[11px] text-[var(--text-muted)] font-mono-secret">
        Updated {new Date(item.updatedAt).toLocaleString()} · AES-256-GCM
      </div>
    </div>
  );
}
