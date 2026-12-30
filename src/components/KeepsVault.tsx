import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, Search, Copy, Trash2, Mic } from 'lucide-react';
import { RecallKeep, SemanticTag } from '../types/quiz';
import {
  getStoredKeeps,
  deleteKeep,
  formatKeepsAsMarkdown,
  getAudioBlob,
  getDurableAudioUrl,
} from '../services/storageService';

interface KeepsVaultProps {
  onShowToast: (text: string, type: 'success' | 'error' | 'info') => void;
  highlightedKeepId?: string | null;
  refreshKey?: number;
  onKeepsChanged?: () => void;
}

export const KeepsVault: React.FC<KeepsVaultProps> = ({
  onShowToast,
  highlightedKeepId = null,
  refreshKey = 0,
  onKeepsChanged,
}) => {
  const [keeps, setKeeps] = useState<RecallKeep[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTag, setSelectedTag] = useState<SemanticTag | 'ALL'>('ALL');
  const [audioUrlMap, setAudioUrlMap] = useState<Record<string, string>>({});
  const objectUrlsRef = useRef<string[]>([]);
  const isMountedRef = useRef(true);
  const keepRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const revokeAllAudioUrls = () => {
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current = [];
  };

  useEffect(() => {
    isMountedRef.current = true;
    loadKeeps();
    return () => {
      isMountedRef.current = false;
      revokeAllAudioUrls();
    };
  }, [refreshKey]);

  useEffect(() => {
    if (!highlightedKeepId) return;
    setSelectedTag('ALL');
    setSearchTerm('');
    const rafId = requestAnimationFrame(() => {
      const target = keepRefs.current.get(highlightedKeepId);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => cancelAnimationFrame(rafId);
  }, [highlightedKeepId, keeps.length]);

  const loadKeeps = () => {
    const list = getStoredKeeps();
    setKeeps(list);

    revokeAllAudioUrls();
    setAudioUrlMap({});

    list.forEach(async (keep) => {
      const hasDurableUrl = Boolean(getDurableAudioUrl(keep));
      if (!hasDurableUrl && keep.audioBlobId) {
        const blob = await getAudioBlob(keep.audioBlobId);
        if (blob) {
          const url = URL.createObjectURL(blob);
          if (!isMountedRef.current) {
            URL.revokeObjectURL(url);
            return;
          }
          objectUrlsRef.current.push(url);
          setAudioUrlMap((prev) => ({ ...prev, [keep.id]: url }));
        }
      }
    });
  };

  const handleDeleteKeep = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Delete this keep from your vault?')) {
      deleteKeep(id);
      loadKeeps();
      onKeepsChanged?.();
      onShowToast('Keep deleted from vault.', 'info');
    }
  };

  const handleCopyAll = async () => {
    const md = formatKeepsAsMarkdown(filteredKeeps);
    try {
      await navigator.clipboard.writeText(md);
      onShowToast('Copied filtered keeps as Markdown for Notion!', 'success');
    } catch {
      onShowToast('Could not copy', 'error');
    }
  };

  const filteredKeeps = keeps.filter((keep) => {
    const matchesTag = selectedTag === 'ALL' || keep.tag === selectedTag;
    const lowerSearch = searchTerm.toLowerCase();
    const matchesSearch =
      searchTerm.trim() === '' ||
      keep.transcriptText.toLowerCase().includes(lowerSearch) ||
      keep.questionText.toLowerCase().includes(lowerSearch) ||
      keep.deckTitle.toLowerCase().includes(lowerSearch);
    return matchesTag && matchesSearch;
  });

  const getTagClass = (tag: SemanticTag) => {
    switch (tag) {
      case 'TRICK':
        return 'bg-[var(--tag-trick-bg)] text-[var(--tag-trick-text)] border-[var(--tag-trick-text)]/50';
      case 'IMP':
        return 'bg-[var(--tag-imp-bg)] text-[var(--tag-imp-text)] border-[var(--tag-imp-text)]/50';
      case 'DEF':
        return 'bg-[var(--tag-def-bg)] text-[var(--tag-def-text)] border-[var(--tag-def-text)]/50';
      default:
        return 'bg-[var(--tag-concept-bg)] text-[var(--tag-concept-text)] border-[var(--tag-concept-text)]/50';
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-16">
      {/* Header Banner */}
      <div className="bg-[var(--bg-surface)] border-2 border-[var(--border-strong)] rounded-xl p-4 sm:p-5 hard-shadow flex flex-col gap-3 text-[var(--text-primary)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[var(--tag-trick-bg)] border border-[var(--tag-trick-text)] flex items-center justify-center text-[var(--tag-trick-text)] shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-xl leading-tight">
                Keeps Vault
              </h2>
              <p className="text-xs font-serif text-[var(--text-muted)] italic">
                Your spoken mental models, tricks, and active recall realization archive.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyAll}
            disabled={filteredKeeps.length === 0}
            className="px-3.5 py-2 bg-[var(--accent-primary)] text-[var(--text-on-accent)] rounded-md text-xs font-mono font-medium hard-shadow touch-press disabled:opacity-50 flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy as Markdown</span>
          </button>
        </div>

        {/* Search & Tag Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter keeps, concepts, or tricks..."
              aria-label="Filter keeps"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
            {(['ALL', 'TRICK', 'IMP', 'DEF', 'CONCEPT'] as const).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-medium border transition-all whitespace-nowrap shrink-0 ${
                  selectedTag === tag
                    ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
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
        <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)] px-1">
          <span>Showing {filteredKeeps.length} of {keeps.length} Keeps</span>
          <span>IndexedDB Audio Storage</span>
        </div>

        {filteredKeeps.length === 0 ? (
          <div className="p-8 rounded-xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)] text-center flex flex-col items-center gap-2 text-[var(--text-muted)]">
            <Mic className="w-8 h-8 opacity-60" />
            <h4 className="font-serif font-bold text-base text-[var(--text-primary)]">
              No Keeps Found
            </h4>
            <p className="text-xs font-sans max-w-sm">
              Press the <strong>V</strong> key or tap the mic button during any quiz session to store your spoken insights and mnemonics here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredKeeps.map((keep) => {
              const audioSrc = getDurableAudioUrl(keep) || audioUrlMap[keep.id];
              const isHighlighted = highlightedKeepId === keep.id;
              return (
                <div
                  key={keep.id}
                  ref={(el) => {
                    if (el) keepRefs.current.set(keep.id, el);
                    else keepRefs.current.delete(keep.id);
                  }}
                  className={`p-4 rounded-xl bg-[var(--bg-surface)] hard-shadow flex flex-col gap-2.5 transition-colors ${
                    isHighlighted
                      ? 'border-2 border-[var(--accent-secondary)] ring-2 ring-[var(--accent-secondary)]/30'
                      : 'border border-[var(--border-subtle)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${getTagClass(
                          keep.tag
                        )}`}
                      >
                        [{keep.tag}]
                      </span>
                      <span className="font-mono text-xs font-bold text-[var(--text-primary)] truncate">
                        {keep.deckTitle}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {new Date(keep.timestamp).toLocaleDateString()}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleDeleteKeep(keep.id, e)}
                      title="Delete keep"
                      aria-label="Delete keep"
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--status-danger)] rounded touch-press shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-xs font-serif text-[var(--text-muted)] italic border-l-2 border-[var(--border-subtle)] pl-2.5">
                    "Q{keep.questionId}: {keep.questionText}"
                  </p>

                  <div className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-sans text-[var(--text-primary)] leading-relaxed">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--tag-trick-text)] font-bold block mb-1">
                      {keep.phase === 'during_pause'
                        ? 'Pre-Answer Recall (Spoken Aloud)'
                        : 'Post-Answer Synthesis'}
                      {keep.recallPauseSeconds ? ` · ${keep.recallPauseSeconds}s Pause` : ''}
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
