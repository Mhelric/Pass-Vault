import {
  changeCandidateCategory,
  parseGoogleKeepJson,
  parseRawTextToCandidates,
  type DecryptedVaultItem,
  type ParsedImportCandidate,
  type VaultCategory,
} from '@vault/core';
import { CategoryBadge, SPRING_DETENT, SPRING_SNAPPY, triggerHaptic } from '@vault/ui';
import {
  CheckSquare,
  FileUp,
  Merge,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';

export interface ImportViewProps {
  onImportItems: (items: DecryptedVaultItem[]) => Promise<void>;
}

const SAMPLE_MESSY_NOTES = `---
BDO ATM PIN: 0482
GCash MPIN: 8391
Phone Lock Passcode: 094128

[Netflix Family]
email: family+stream@gmail.com
password: TvNight!Stream#4491
url: netflix.com

GitHub: mhelric@gmail.com / harbor-cobalt-ember7

---
Visa Debit Card
Cardholder: MHELRIC USER
4111 1111 1111 1111
Exp: 08/29
CVV: 842

# Google 2FA Recovery Codes
Backup codes for primary gmail:
- 8492 1938
- 3301 7721
- 5190 6624`;

export function ImportView({ onImportItems }: ImportViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawText, setRawText] = useState('');
  const [candidates, setCandidates] = useState<ParsedImportCandidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const appendCandidates = (next: ParsedImportCandidate[], sourceNote: string) => {
    if (next.length === 0) {
      setStatusMessage(`No credential blocks found in ${sourceNote}.`);
      return;
    }
    setCandidates((prev) => [...prev, ...next]);
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      for (const c of next) copy.add(c.candidateId);
      return copy;
    });
    setStatusMessage(`Parsed ${next.length} item(s) locally from ${sourceNote}.`);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const collected: ParsedImportCandidate[] = [];

    for (const file of Array.from(files)) {
      const content = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          collected.push(...parseGoogleKeepJson(content, file.name));
        } catch (err) {
          setStatusMessage(err instanceof Error ? err.message : `Failed to parse ${file.name}`);
        }
      } else {
        collected.push(...parseRawTextToCandidates(content, file.name));
      }
    }

    appendCandidates(collected, `${files.length} file(s)`);
  };

  const handleParseText = () => {
    if (!rawText.trim()) return;
    const parsed = parseRawTextToCandidates(rawText, 'pasted-notes.txt');
    appendCandidates(parsed, 'pasted text');
    setRawText('');
  };

  const handleLoadSample = () => {
    triggerHaptic(6);
    const parsed = parseRawTextToCandidates(SAMPLE_MESSY_NOTES, 'old-passwords-2024.txt');
    appendCandidates(parsed, 'old-passwords-2024.txt');
  };

  const updateCandidateItem = (
    candidateId: string,
    updater: (item: DecryptedVaultItem) => DecryptedVaultItem
  ) => {
    setCandidates((prev) =>
      prev.map((c) => (c.candidateId === candidateId ? { ...c, item: updater(c.item) } : c))
    );
  };

  const handleSwitchCategory = (candidateId: string, category: VaultCategory) => {
    triggerHaptic(5);
    setCandidates((prev) =>
      prev.map((c) => (c.candidateId === candidateId ? changeCandidateCategory(c, category) : c))
    );
  };

  const handleMergeWithNext = (index: number) => {
    if (index >= candidates.length - 1) return;
    triggerHaptic(8);
    const current = candidates[index]!;
    const next = candidates[index + 1]!;
    const mergedRaw = `${current.rawSnippet}\n${next.rawSnippet}`;
    const [reclassified] = parseRawTextToCandidates(mergedRaw, current.sourceName);
    if (!reclassified) return;

    setCandidates((prev) => [
      ...prev.slice(0, index),
      reclassified,
      ...prev.slice(index + 2),
    ]);
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      copy.delete(current.candidateId);
      copy.delete(next.candidateId);
      copy.add(reclassified.candidateId);
      return copy;
    });
  };

  const handleRemoveCandidate = (candidateId: string) => {
    triggerHaptic(6);
    setCandidates((prev) => prev.filter((c) => c.candidateId !== candidateId));
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      copy.delete(candidateId);
      return copy;
    });
  };

  const toggleSelect = (candidateId: string) => {
    triggerHaptic(5);
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      if (copy.has(candidateId)) copy.delete(candidateId);
      else copy.add(candidateId);
      return copy;
    });
  };

  const selectedCandidates = useMemo(
    () => candidates.filter((c) => selectedIds.has(c.candidateId)),
    [candidates, selectedIds]
  );

  const handleImportSelected = async () => {
    if (selectedCandidates.length === 0) return;
    setIsImporting(true);
    try {
      await onImportItems(selectedCandidates.map((c) => c.item));
      setCandidates((prev) => prev.filter((c) => !selectedIds.has(c.candidateId)));
      setSelectedIds(new Set());
      setStatusMessage(`Encrypted and imported ${selectedCandidates.length} item(s).`);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-28 md:pb-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Import notes
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Parsed locally before encryption. Accepts .txt, .md, and Google Keep .json files.
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96, y: 1 }}
          transition={SPRING_DETENT}
          onClick={handleLoadSample}
          className="tactile-key px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
        >
          Load sample notes
        </motion.button>
      </div>

      {/* Dropzone & Paste Input */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <motion.div
          animate={{ scale: isDragging ? 1.015 : 1 }}
          transition={SPRING_SNAPPY}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`tactile-card rounded-xl border-2 border-dashed p-6 flex flex-col items-center justify-center text-center cursor-pointer min-h-[188px] transition-colors ${
            isDragging
              ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)]'
              : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".txt,.md,.json"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <motion.div
            animate={{ y: isDragging ? -3 : 0 }}
            transition={SPRING_SNAPPY}
            className="tactile-key w-11 h-11 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center mb-3"
          >
            <FileUp className="w-5 h-5 text-[var(--accent-soft)]" />
          </motion.div>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Drop .txt, .md, or Keep .json
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">Or click to browse files</p>
        </motion.div>

        <div className="tactile-card rounded-xl p-4 flex flex-col gap-3">
          <textarea
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={'Paste notes, PINs, or logins here\n\nBDO ATM PIN: 0482\nNetflix: me@gmail.com / MyPass!'}
            className="tactile-well w-full flex-1 font-mono-secret rounded-lg p-3 text-xs text-[var(--text-primary)] placeholder:font-sans placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <div className="flex justify-end">
            <motion.button
              type="button"
              disabled={!rawText.trim()}
              whileTap={{ scale: 0.96, y: 1 }}
              transition={SPRING_DETENT}
              onClick={handleParseText}
              className="tactile-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs cursor-pointer disabled:opacity-40"
            >
              <Upload className="w-3.5 h-3.5" />
              Parse notes
            </motion.button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {statusMessage && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SPRING_DETENT}
            className="tactile-card rounded-lg border-[var(--accent-border)] bg-[var(--accent-tint)] px-4 py-2.5 text-xs text-[var(--accent-soft)]"
          >
            {statusMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Staging Inbox */}
      {candidates.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Review ({candidates.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (selectedIds.size === candidates.length) {
                    setSelectedIds(new Set());
                  } else {
                    setSelectedIds(new Set(candidates.map((c) => c.candidateId)));
                  }
                }}
                className="text-xs text-[var(--accent-soft)] hover:underline cursor-pointer"
              >
                {selectedIds.size === candidates.length ? 'Clear selection' : 'Select all'}
              </button>
            </div>

            <motion.button
              type="button"
              disabled={selectedCandidates.length === 0 || isImporting}
              whileTap={{ scale: 0.96, y: 1 }}
              transition={SPRING_DETENT}
              onClick={() => void handleImportSelected()}
              className="tactile-primary px-4 py-2 rounded-lg text-xs cursor-pointer disabled:opacity-45"
            >
              {isImporting
                ? 'Encrypting…'
                : `Import ${selectedCandidates.length} selected`}
            </motion.button>
          </div>

          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {candidates.map((candidate, index) => {
                const isSelected = selectedIds.has(candidate.candidateId);
                const { item } = candidate;

                return (
                  <motion.div
                    layout
                    key={candidate.candidateId}
                    initial={{ opacity: 0, y: 10, scale: 0.985 }}
                    animate={{ opacity: isSelected ? 1 : 0.65, y: 0, scale: 1 }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0, scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    className={`tactile-panel rounded-xl p-4 overflow-hidden ${
                      isSelected ? 'border-[var(--accent-border)]' : 'border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-subtle)]">
                      <div className="flex items-center gap-2.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.86 }}
                          transition={SPRING_DETENT}
                          onClick={() => toggleSelect(candidate.candidateId)}
                          aria-label="Toggle item selection"
                          className="text-[var(--accent-soft)] cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-[var(--text-muted)]" />
                          )}
                        </motion.button>
                        <CategoryBadge category={item.category} />
                        <span className="text-[11px] text-[var(--text-muted)] font-mono-secret">
                          {candidate.sourceName} · {candidate.confidence}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {(['login', 'pin', 'card', 'note'] as const).map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => handleSwitchCategory(candidate.candidateId, cat)}
                            className={`px-2 py-1 rounded-md text-[11px] font-medium capitalize border cursor-pointer transition-colors ${
                              item.category === cat
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-border)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}

                        {index < candidates.length - 1 && (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            onClick={() => handleMergeWithNext(index)}
                            title="Merge with next block"
                            className="tactile-key p-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <Merge className="w-3.5 h-3.5" />
                          </motion.button>
                        )}

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => handleRemoveCandidate(candidate.candidateId)}
                          title="Discard"
                          className="tactile-key p-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--status-danger)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </motion.button>
                      </div>
                    </div>

                    {/* Side-by-Side Raw Snippet vs Structured Fields */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="tactile-well rounded-lg p-3">
                        <div className="text-[11px] font-medium text-[var(--text-muted)] mb-1.5">
                          Source text
                        </div>
                        <pre className="font-mono-secret text-xs text-[var(--text-secondary)] whitespace-pre-wrap break-words">
                          {candidate.rawSnippet}
                        </pre>
                      </div>

                      <div className="space-y-2.5">
                        <input
                          value={item.title}
                          onChange={(e) =>
                            updateCandidateItem(candidate.candidateId, (cur) => ({
                              ...cur,
                              title: e.target.value,
                            }))
                          }
                          placeholder="Title"
                          className="tactile-well w-full rounded-lg px-3 py-2 text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
                        />

                        {item.category === 'login' && (
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={item.email ?? item.username ?? ''}
                              onChange={(e) =>
                                updateCandidateItem(candidate.candidateId, (cur) =>
                                  cur.category === 'login'
                                    ? { ...cur, email: e.target.value }
                                    : cur
                                )
                              }
                              placeholder="Email / Username"
                              className="tactile-well rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
                            />
                            <input
                              value={item.password}
                              onChange={(e) =>
                                updateCandidateItem(candidate.candidateId, (cur) =>
                                  cur.category === 'login'
                                    ? { ...cur, password: e.target.value }
                                    : cur
                                )
                              }
                              placeholder="Password"
                              className="tactile-well font-mono-secret rounded-lg px-3 py-2 text-xs text-[var(--accent-soft)] focus:outline-none"
                            />
                          </div>
                        )}

                        {item.category === 'pin' && (
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={item.pinCode}
                              onChange={(e) =>
                                updateCandidateItem(candidate.candidateId, (cur) =>
                                  cur.category === 'pin'
                                    ? { ...cur, pinCode: e.target.value }
                                    : cur
                                )
                              }
                              placeholder="PIN"
                              className="tactile-well font-mono-secret rounded-lg px-3 py-2 text-xs text-[var(--accent-soft)] focus:outline-none"
                            />
                            <input
                              value={item.associatedAccount ?? ''}
                              onChange={(e) =>
                                updateCandidateItem(candidate.candidateId, (cur) =>
                                  cur.category === 'pin'
                                    ? { ...cur, associatedAccount: e.target.value }
                                    : cur
                                )
                              }
                              placeholder="Account / Device"
                              className="tactile-well rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
                            />
                          </div>
                        )}

                        {item.category === 'card' && (
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={item.cardNumber}
                              onChange={(e) =>
                                updateCandidateItem(candidate.candidateId, (cur) =>
                                  cur.category === 'card'
                                    ? { ...cur, cardNumber: e.target.value }
                                    : cur
                                )
                              }
                              placeholder="Card number"
                              className="tactile-well font-mono-secret rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
                            />
                            <input
                              value={item.cvv}
                              onChange={(e) =>
                                updateCandidateItem(candidate.candidateId, (cur) =>
                                  cur.category === 'card'
                                    ? { ...cur, cvv: e.target.value }
                                    : cur
                                )
                              }
                              placeholder="CVV"
                              className="tactile-well font-mono-secret rounded-lg px-3 py-2 text-xs text-[var(--accent-soft)] focus:outline-none"
                            />
                          </div>
                        )}

                        {item.category === 'note' && (
                          <textarea
                            rows={2}
                            value={item.content}
                            onChange={(e) =>
                              updateCandidateItem(candidate.candidateId, (cur) =>
                                cur.category === 'note'
                                  ? { ...cur, content: e.target.value }
                                  : cur
                              )
                            }
                            className="tactile-well w-full rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none"
                          />
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
}
