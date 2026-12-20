import type {
  CardItem,
  DecryptedVaultItem,
  LoginItem,
  NoteItem,
  PinItem,
  PinType,
  VaultCategory,
} from '@vault/core';
import { generatePassword, generatePin } from '@vault/crypto';
import {
  SPRING_DETENT,
  SPRING_INDICATOR,
  SPRING_SHEET,
  TactileSwitch,
  triggerHaptic,
} from '@vault/ui';
import { Wand2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

export interface ItemFormModalProps {
  initialItem?: DecryptedVaultItem | null;
  defaultCategory?: VaultCategory;
  prefillSecret?: string;
  onSave: (item: DecryptedVaultItem) => Promise<void>;
  onClose: () => void;
}

const PIN_TYPE_OPTIONS: Array<{ value: PinType; label: string }> = [
  { value: 'bank_atm', label: 'Bank / ATM / E-Wallet' },
  { value: 'device_phone', label: 'Device / Phone' },
  { value: 'sim_puk', label: 'SIM / PUK' },
  { value: 'door_alarm', label: 'Door / Alarm' },
  { value: 'gov_work_id', label: 'Gov / Work ID' },
  { value: 'other', label: 'Other' },
];

const inputClass =
  'tactile-well w-full rounded-lg px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none';
const monoInputClass = `${inputClass} font-mono-secret`;

export function ItemFormModal({
  initialItem,
  defaultCategory = 'login',
  prefillSecret,
  onSave,
  onClose,
}: ItemFormModalProps) {
  const isEdit = Boolean(initialItem);
  const [category, setCategory] = useState<VaultCategory>(
    initialItem?.category ?? defaultCategory
  );
  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [isFavorite, setIsFavorite] = useState(initialItem?.isFavorite ?? false);
  const [tagsText, setTagsText] = useState(initialItem?.tags.join(', ') ?? '');
  const [isSaving, setIsSaving] = useState(false);

  // Login fields
  const [email, setEmail] = useState(
    initialItem?.category === 'login' ? (initialItem.email ?? '') : ''
  );
  const [username, setUsername] = useState(
    initialItem?.category === 'login' ? (initialItem.username ?? '') : ''
  );
  const [accountId, setAccountId] = useState(
    initialItem?.category === 'login' || initialItem?.category === 'note'
      ? (initialItem.accountId ?? '')
      : ''
  );
  const [loginPin, setLoginPin] = useState(
    initialItem?.category === 'login' ? (initialItem.pin ?? '') : ''
  );
  const [password, setPassword] = useState(
    initialItem?.category === 'login'
      ? initialItem.password
      : defaultCategory === 'login' && prefillSecret
        ? prefillSecret
        : ''
  );
  const [urlsText, setUrlsText] = useState(
    initialItem?.category === 'login' ? initialItem.urls.join(', ') : ''
  );

  // PIN fields
  const [pinCode, setPinCode] = useState(
    initialItem?.category === 'pin'
      ? initialItem.pinCode
      : defaultCategory === 'pin' && prefillSecret
        ? prefillSecret
        : ''
  );
  const [passcode, setPasscode] = useState(
    initialItem?.category === 'pin' ? (initialItem.passcode ?? '') : ''
  );
  const [pinType, setPinType] = useState<PinType>(
    initialItem?.category === 'pin' ? initialItem.pinType : 'bank_atm'
  );
  const [associatedAccount, setAssociatedAccount] = useState(
    initialItem?.category === 'pin' ? (initialItem.associatedAccount ?? '') : ''
  );

  // Card fields
  const [cardholderName, setCardholderName] = useState(
    initialItem?.category === 'card' ? initialItem.cardholderName : ''
  );
  const [cardNumber, setCardNumber] = useState(
    initialItem?.category === 'card' ? initialItem.cardNumber : ''
  );
  const [brand, setBrand] = useState(
    initialItem?.category === 'card' ? (initialItem.brand ?? '') : ''
  );
  const [expiryMonth, setExpiryMonth] = useState(
    initialItem?.category === 'card' ? initialItem.expiryMonth : ''
  );
  const [expiryYear, setExpiryYear] = useState(
    initialItem?.category === 'card' ? initialItem.expiryYear : ''
  );
  const [cvv, setCvv] = useState(initialItem?.category === 'card' ? initialItem.cvv : '');
  const [cardPin, setCardPin] = useState(
    initialItem?.category === 'card' ? (initialItem.cardPin ?? '') : ''
  );

  // Note / shared notes
  const [notes, setNotes] = useState(() => {
    if (!initialItem) return '';
    if (initialItem.category === 'note') return initialItem.content;
    return initialItem.notes ?? '';
  });
  const [recoveryText, setRecoveryText] = useState(
    initialItem?.category === 'note' && initialItem.recoveryCodes
      ? initialItem.recoveryCodes.map((r) => r.code).join('\n')
      : ''
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSaving(true);
    const now = new Date().toISOString();
    const id = initialItem?.id ?? globalThis.crypto.randomUUID();
    const createdAt = initialItem?.createdAt ?? now;
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      let nextItem: DecryptedVaultItem;
      if (category === 'login') {
        const previousHistory =
          initialItem?.category === 'login' ? [...initialItem.passwordHistory] : [];
        if (
          initialItem?.category === 'login' &&
          initialItem.password &&
          initialItem.password !== password
        ) {
          previousHistory.unshift({ password: initialItem.password, changedAt: now });
        }
        nextItem = {
          id,
          category: 'login',
          title: title.trim(),
          isFavorite,
          tags,
          createdAt,
          updatedAt: now,
          email: email.trim() || undefined,
          username: username.trim() || undefined,
          accountId: accountId.trim() || undefined,
          pin: loginPin.trim() || undefined,
          password,
          urls: urlsText
            .split(',')
            .map((u) => u.trim())
            .filter(Boolean),
          notes: notes.trim() || undefined,
          passwordHistory: previousHistory.slice(0, 10),
        } satisfies LoginItem;
      } else if (category === 'pin') {
        if (pinType !== 'sim_puk' && !pinCode.trim() && !passcode.trim()) {
          return;
        }
        nextItem = {
          id,
          category: 'pin',
          title: title.trim(),
          isFavorite,
          tags,
          createdAt,
          updatedAt: now,
          pinCode: pinCode.trim(),
          passcode: passcode.trim() || undefined,
          pinType,
          associatedAccount: associatedAccount.trim() || undefined,
          notes: notes.trim() || undefined,
        } satisfies PinItem;
      } else if (category === 'card') {
        nextItem = {
          id,
          category: 'card',
          title: title.trim(),
          isFavorite,
          tags,
          createdAt,
          updatedAt: now,
          cardholderName: cardholderName.trim(),
          cardNumber: cardNumber.trim(),
          brand: brand.trim() || undefined,
          expiryMonth: expiryMonth.trim(),
          expiryYear: expiryYear.trim(),
          cvv: cvv.trim(),
          cardPin: cardPin.trim() || undefined,
          notes: notes.trim() || undefined,
        } satisfies CardItem;
      } else {
        const codes = recoveryText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((code) => ({ code, used: false }));

        nextItem = {
          id,
          category: 'note',
          title: title.trim(),
          isFavorite,
          tags,
          createdAt,
          updatedAt: now,
          accountId: accountId.trim() || undefined,
          content: notes,
          recoveryCodes: codes.length > 0 ? codes : undefined,
        } satisfies NoteItem;
      }

      await onSave(nextItem);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[oklch(0_0_0/0.68)] backdrop-blur-sm p-0 md:p-4"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'Edit vault item' : 'New vault item'}
        initial={{ opacity: 0, y: 26, scale: 0.975 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.975 }}
        transition={SPRING_SHEET}
        onClick={(e) => e.stopPropagation()}
        className="tactile-panel w-full md:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl md:rounded-xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 bg-[var(--bg-elevated)]/95 backdrop-blur border-b border-[var(--border-subtle)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {isEdit ? 'Edit item' : 'New item'}
          </h2>
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </motion.button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          {!isEdit && (
            <div className="tactile-well grid grid-cols-4 gap-1 p-1 rounded-xl">
              {(['login', 'pin', 'card', 'note'] as const).map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setCategory(cat);
                    }}
                    className={`relative py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                      active
                        ? 'text-[var(--accent-ink)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="form-cat-thumb"
                        transition={SPRING_INDICATOR}
                        className="absolute inset-0 rounded-lg bg-[var(--accent-primary)]"
                        style={{ boxShadow: 'var(--shadow-accent-keycap)' }}
                      />
                    )}
                    <span className="relative z-10">{cat}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Title *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                category === 'pin'
                  ? 'e.g. BDO ATM Card PIN'
                  : category === 'card'
                    ? 'e.g. Visa Rewards Debit'
                    : category === 'note'
                      ? 'e.g. Google 2FA Backup Codes'
                      : 'e.g. Google Account'
              }
              className={inputClass}
            />
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={category}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={SPRING_DETENT}
              className="space-y-4"
            >
              {category === 'login' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        Email
                      </label>
                      <input
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you+vault@gmail.com"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        Username
                      </label>
                      <input
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="username"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        ID (optional)
                      </label>
                      <input
                        value={accountId}
                        onChange={(e) => setAccountId(e.target.value)}
                        placeholder="Account or Member ID"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        PIN (optional)
                      </label>
                      <input
                        value={loginPin}
                        onChange={(e) => setLoginPin(e.target.value)}
                        placeholder="0482"
                        className={monoInputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-[var(--text-muted)]">
                        Password *
                      </label>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => {
                          triggerHaptic(6);
                          setPassword(generatePassword({ length: 20 }));
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-soft)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        Generate
                      </motion.button>
                    </div>
                    <input
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter or generate password"
                      className={monoInputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      Websites (comma-separated)
                    </label>
                    <input
                      value={urlsText}
                      onChange={(e) => setUrlsText(e.target.value)}
                      placeholder="https://github.com"
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {category === 'pin' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-[var(--text-muted)]">PIN</label>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => setPinCode(generatePin({ length: 6 }))}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-soft)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          Random
                        </motion.button>
                      </div>
                      <input
                        required={pinType !== 'sim_puk' && !passcode.trim()}
                        value={pinCode}
                        onChange={(e) => setPinCode(e.target.value)}
                        placeholder="0482"
                        className={monoInputClass}
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-[var(--text-muted)]">
                          Passcode
                        </label>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => setPasscode(generatePin({ length: 6 }))}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-soft)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          Random
                        </motion.button>
                      </div>
                      <input
                        required={pinType !== 'sim_puk' && !pinCode.trim()}
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        placeholder="849201"
                        className={monoInputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      Category
                    </label>
                    <select
                      value={pinType}
                      onChange={(e) => setPinType(e.target.value as PinType)}
                      className={inputClass}
                    >
                      {PIN_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      Account / Device
                    </label>
                    <input
                      value={associatedAccount}
                      onChange={(e) => setAssociatedAccount(e.target.value)}
                      placeholder="BDO Savings, Primary Phone"
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {category === 'card' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        Cardholder *
                      </label>
                      <input
                        required
                        value={cardholderName}
                        onChange={(e) => setCardholderName(e.target.value)}
                        placeholder="Full name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        Brand
                      </label>
                      <input
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        placeholder="Visa / Mastercard"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      Card number *
                    </label>
                    <input
                      required
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder="4532 8910 4421 7782"
                      className={monoInputClass}
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        Month *
                      </label>
                      <input
                        required
                        value={expiryMonth}
                        onChange={(e) => setExpiryMonth(e.target.value)}
                        placeholder="08"
                        className={monoInputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        Year *
                      </label>
                      <input
                        required
                        value={expiryYear}
                        onChange={(e) => setExpiryYear(e.target.value)}
                        placeholder="2029"
                        className={monoInputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        CVV *
                      </label>
                      <input
                        required
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value)}
                        placeholder="842"
                        className={monoInputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                        PIN
                      </label>
                      <input
                        value={cardPin}
                        onChange={(e) => setCardPin(e.target.value)}
                        placeholder="9041"
                        className={monoInputClass}
                      />
                    </div>
                  </div>
                </>
              )}

              {category === 'note' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      ID (optional)
                    </label>
                    <input
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      placeholder="Reference ID"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                      Recovery codes (one per line)
                    </label>
                    <textarea
                      rows={3}
                      value={recoveryText}
                      onChange={(e) => setRecoveryText(e.target.value)}
                      placeholder={'8492 1938\n3301 7721'}
                      className={monoInputClass}
                    />
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              {category === 'note' ? 'Content' : 'Notes'}
            </label>
            <textarea
              rows={category === 'note' ? 4 : 2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Private notes…"
              className={inputClass}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div
              onClick={() => setIsFavorite((v) => !v)}
              className="inline-flex items-center gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer"
            >
              <TactileSwitch
                checked={isFavorite}
                onChange={setIsFavorite}
                ariaLabel="Pin to favorites"
              />
              <span>Favorite</span>
            </div>

            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Tags: bank, work…"
              className="tactile-well flex-1 max-w-[200px] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
            >
              Cancel
            </button>
            <motion.button
              type="submit"
              disabled={isSaving}
              whileTap={{ scale: 0.96, y: 1 }}
              transition={SPRING_DETENT}
              className="tactile-primary px-5 py-2 rounded-lg text-xs cursor-pointer disabled:opacity-55"
            >
              {isSaving ? 'Encrypting…' : isEdit ? 'Save changes' : 'Save item'}
            </motion.button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
