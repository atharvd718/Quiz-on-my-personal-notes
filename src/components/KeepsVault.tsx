import React, { useState, useEffect, useRef, useMemo, useDeferredValue } from 'react';
import { BookOpen, Search, Copy, Trash2, Mic } from 'lucide-react';
import { RecallKeep, SemanticTag, QuizDeck } from '../types/quiz';
import {
  getStoredKeeps,
  saveKeep,
  deleteKeep,
  deleteAudioBlob,
  formatKeepsAsMarkdown,
  getAudioBlob,
  isEphemeralBlobUrl,
} from '../services/storageService';
import { ToastOptions } from './Toast';

interface KeepsVaultProps {
  decks: QuizDeck[];
  onSelectDeck: (deck: QuizDeck) => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info', options?: ToastOptions) => void;
  focusedKeepId?: string | null;
  onClearFocusedKeep?: () => void;
}

const UNDO_WINDOW_MS = 6000;
// Module-scoped so Undo still cancels permanent audio deletion across tab switches
const pendingAudioDeletes = new Map<string, ReturnType<typeof setTimeout>>();

export const KeepsVault: React.FC<KeepsVaultProps> = ({
  onShowToast,
  focusedKeepId,
  onClearFocusedKeep,
}) => {
  const [keeps, setKeeps] = useState<RecallKeep[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const [selectedTag, setSelectedTag] = useState<SemanticTag | 'ALL'>('ALL');
  const [audioUrlMap, setAudioUrlMap] = useState<Record<string, string>>({});
  const [highlightedKeepId, setHighlightedKeepId] = useState<string | null>(null);
  const keepCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const createdUrlsRef = useRef<Record<string, string>>({});
  const isMountedRef = useRef(true);

  const revokeUrlForKeep = (keepId: string) => {
    const existing = createdUrlsRef.current[keepId];
    if (existing) {
      URL.revokeObjectURL(existing);
      delete createdUrlsRef.current[keepId];
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    loadKeeps();

    return () => {
      isMountedRef.current = false;
      Object.values(createdUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
      createdUrlsRef.current = {};
    };
  }, []);

  useEffect(() => {
    if (!focusedKeepId) return;

    setSearchTerm('');
    setSelectedTag('ALL');
    setHighlightedKeepId(focusedKeepId);
    loadKeeps();

    const scrollTimer = window.setTimeout(() => {
      const node = keepCardRefs.current[focusedKeepId];
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);

    const clearTimer = window.setTimeout(() => {
      setHighlightedKeepId(null);
      onClearFocusedKeep?.();
    }, 4000);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusedKeepId]);

  const loadKeeps = () => {
    const list = getStoredKeeps();
    setKeeps(list);

    const activeIds = new Set(list.map((k) => k.id));
    Object.keys(createdUrlsRef.current).forEach((id) => {
      if (!activeIds.has(id)) {
        revokeUrlForKeep(id);
      }
    });

    // Always prefer loading audio blob from IndexedDB when audioBlobId is present
    list.forEach(async (keep) => {
      if (!keep.audioBlobId) return;
      if (createdUrlsRef.current[keep.id]) return;

      const blob = await getAudioBlob(keep.audioBlobId);
      if (!blob) return;

      if (!isMountedRef.current) return;
      if (createdUrlsRef.current[keep.id]) return;

      const url = URL.createObjectURL(blob);
      createdUrlsRef.current[keep.id] = url;
      setAudioUrlMap((prev) => ({ ...prev, [keep.id]: url }));
    });
  };

  const handleDeleteKeep = (keep: RecallKeep, e: React.MouseEvent) => {
    e.stopPropagation();

    // Defer permanent audio deletion so Undo preserves the recording
    const res = deleteKeep(keep.id, { deleteAudio: false });
    if (!res.ok) {
      onShowToast(res.error || 'Could not delete keep.', 'error');
      return;
    }

    revokeUrlForKeep(keep.id);
    setAudioUrlMap((prev) => {
      if (!(keep.id in prev)) return prev;
      const next = { ...prev };
      delete next[keep.id];
      return next;
    });
    setKeeps(getStoredKeeps());

    if (keep.audioBlobId) {
      const existingTimer = pendingAudioDeletes.get(keep.id);
      if (existingTimer) clearTimeout(existingTimer);
      const blobId = keep.audioBlobId;
      const timer = setTimeout(() => {
        pendingAudioDeletes.delete(keep.id);
        void deleteAudioBlob(blobId);
      }, UNDO_WINDOW_MS + 500);
      pendingAudioDeletes.set(keep.id, timer);
    }

    onShowToast('Keep deleted from vault.', 'info', {
      durationMs: UNDO_WINDOW_MS,
      action: {
        label: 'Undo',
        onClick: () => {
          const timer = pendingAudioDeletes.get(keep.id);
          if (timer) {
            clearTimeout(timer);
            pendingAudioDeletes.delete(keep.id);
          }
          const restoreRes = saveKeep(keep);
          if (!restoreRes.ok) {
            onShowToast(restoreRes.error || 'Could not restore keep.', 'error');
            return;
          }
          if (isMountedRef.current) {
            loadKeeps();
          }
          onShowToast('Keep restored!', 'success');
        },
      },
    });
  };

  const filteredKeeps = useMemo(() => {
    const q = deferredSearchTerm.trim().toLowerCase();
    return keeps.filter((keep) => {
      const matchesTag = selectedTag === 'ALL' || keep.tag === selectedTag;
      if (!matchesTag) return false;
      if (!q) return true;
      return (
        keep.transcriptText.toLowerCase().includes(q) ||
        keep.questionText.toLowerCase().includes(q) ||
        keep.deckTitle.toLowerCase().includes(q)
      );
    });
  }, [keeps, selectedTag, deferredSearchTerm]);

  const handleCopyAll = async () => {
    const md = formatKeepsAsMarkdown(filteredKeeps);
    try {
      await navigator.clipboard.writeText(md);
      onShowToast('Copied filtered keeps as Markdown for Notion!', 'success');
    } catch {
      onShowToast('Could not copy', 'error');
    }
  };

  const getTagBadgeClasses = (tag: SemanticTag) => {
    switch (tag) {
      case 'TRICK':
        return 'bg-[var(--accent-forest-light)] text-[var(--accent-forest)] border-[var(--accent-forest)]';
      case 'IMP':
        return 'bg-[var(--accent-terracotta-light)] text-[var(--accent-terracotta)] border-[var(--accent-terracotta)]';
      case 'DEF':
        return 'bg-[var(--accent-sapphire-light)] text-[var(--accent-sapphire)] border-[var(--accent-sapphire)]';
      default:
        return 'bg-[var(--accent-plum-light)] text-[var(--accent-plum)] border-[var(--accent-plum)]';
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-16 animate-in fade-in">
      {/* Header Banner */}
      <div className="bg-[var(--surface-card)] border-2 border-[var(--border-strong)] rounded-xl p-5 hard-shadow flex flex-col gap-3 text-[var(--ink)]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[var(--accent-forest-light)] border border-[var(--accent-forest)] flex items-center justify-center text-[var(--accent-forest)] shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif font-bold text-xl leading-tight">
                Keeps Vault
              </h2>
              <p className="text-xs font-serif text-[var(--ink-muted)] italic">
                Your spoken mental models, tricks, and active recall realization archive.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyAll}
            disabled={filteredKeeps.length === 0}
            className="px-3.5 py-2 bg-[var(--ink)] text-[var(--on-accent)] rounded-md text-xs font-mono font-medium hard-shadow touch-press disabled:opacity-50 flex items-center gap-1.5 shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy as Markdown</span>
          </button>
        </div>

        {/* Search & Tag Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[var(--border)]">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search keeps, concepts, or tricks..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-mono text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
            {(['ALL', 'TRICK', 'IMP', 'DEF', 'CONCEPT'] as const).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-medium border transition-all whitespace-nowrap ${
                  selectedTag === tag
                    ? 'bg-[var(--ink)] text-[var(--on-accent)] border-[var(--border-strong)]'
                    : 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)] hover:border-[var(--border-strong)]'
                }`}
              >
                {tag === 'ALL' ? 'All Tags' : `[${tag}]`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Keeps List */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs font-mono text-[var(--ink-muted)] px-1">
          <span>Showing {filteredKeeps.length} of {keeps.length} Keeps</span>
          <span>Offline IndexedDB Audio Storage</span>
        </div>

        {filteredKeeps.length === 0 ? (
          <div className="p-8 rounded-xl bg-[var(--surface-card)] border border-dashed border-[var(--border)] text-center flex flex-col items-center gap-2 text-[var(--ink-muted)]">
            <Mic className="w-8 h-8 text-[var(--ink-faint)]" />
            <h4 className="font-serif font-bold text-base text-[var(--ink)]">
              No Keeps Found
            </h4>
            <p className="text-xs font-sans max-w-sm">
              Press the <strong>V</strong> key or tap the mic button during any quiz session to store your spoken insights and mnemonics here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredKeeps.map((keep) => {
              // Prefer IndexedDB blob URL; treat persisted blob: URLs as stale/invalid
              const safeInlineUrl = !isEphemeralBlobUrl(keep.audioDataUrl)
                ? keep.audioDataUrl
                : undefined;
              const audioSrc = audioUrlMap[keep.id] || safeInlineUrl;
              const isHighlighted = highlightedKeepId === keep.id;
              return (
                <div
                  key={keep.id}
                  ref={(el) => {
                    keepCardRefs.current[keep.id] = el;
                  }}
                  className={`p-4 rounded-xl bg-[var(--surface-card)] border hard-shadow flex flex-col gap-2.5 transition-all ${
                    isHighlighted
                      ? 'border-2 border-[var(--accent-terracotta)] ring-2 ring-[var(--accent-terracotta-border)]'
                      : 'border-[var(--border)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${getTagBadgeClasses(
                          keep.tag
                        )}`}
                      >
                        [{keep.tag}]
                      </span>
                      <span className="font-mono text-xs font-bold text-[var(--ink)]">
                        {keep.deckTitle}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--ink-faint)]">
                        {new Date(keep.timestamp).toLocaleDateString()}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleDeleteKeep(keep, e)}
                      title="Delete keep"
                      aria-label="Delete keep"
                      className="p-1 text-[var(--ink-faint)] hover:text-[var(--accent-terracotta)] rounded touch-press"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-xs font-serif text-[var(--ink-muted)] italic border-l-2 border-[var(--border)] pl-2.5">
                    "Q{keep.questionId}: {keep.questionText}"
                  </p>

                  <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-sans text-[var(--ink)] leading-relaxed">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-forest)] font-bold block mb-1">
                      {keep.phase === 'during_pause'
                        ? 'Pre-Answer Recall (Spoken Aloud)'
                        : 'Post-Answer Synthesis'}
                      {keep.recallPauseSeconds && ` · ${keep.recallPauseSeconds}s Pause`}
                    </span>
                    <p className="font-medium">{keep.transcriptText}</p>
                  </div>

                  {audioSrc && (
                    <div className="pt-1">
                      <audio src={audioSrc} controls className="w-full h-8" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
