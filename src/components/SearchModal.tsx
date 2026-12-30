import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  X,
  Clock,
  Layers,
  HelpCircle,
  BookOpen,
  FileBarChart2,
  Compass,
  Settings,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import {
  SearchIndexItem,
  SearchItemType,
  SearchResult,
  SearchScope,
} from '../types/search';
import {
  SEARCH_SCOPES,
  SearchEngine,
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  highlightMatches,
} from '../services/searchService';

interface SearchModalProps {
  isOpen: boolean;
  engine: SearchEngine;
  indexVersion: number;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onSelectResult: (item: SearchIndexItem) => void;
}

const TYPE_ICONS: Record<SearchItemType, React.FC<{ className?: string }>> = {
  deck: Layers,
  question: HelpCircle,
  keep: BookOpen,
  report: FileBarChart2,
  page: Compass,
  section: Compass,
  tool: Settings,
};

const SEARCH_HISTORY_STATE_KEY = 'qonSearchOverlay';

function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = useMemo(() => highlightMatches(text, query), [text, query]);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.matched ? (
          <mark
            key={idx}
            className="bg-[var(--highlight-bg)] text-[var(--highlight-text)] rounded-xs px-0.5 font-semibold"
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  engine,
  indexVersion,
  returnFocusRef,
  onClose,
  onSelectResult,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pushedHistoryRef = useRef(false);
  const closingViaPopStateRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Load recent searches and manage scroll lock, focus, and browser Back dismissal
  useEffect(() => {
    if (!isOpen) return;

    setRecentSearches(getRecentSearches());
    setActiveIndex(0);
    closingViaPopStateRef.current = false;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus search input after mount
    const rafId = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    // Push a single lightweight history entry so browser Back dismisses the overlay cleanly
    if (
      typeof window !== 'undefined' &&
      (!window.history.state || !window.history.state[SEARCH_HISTORY_STATE_KEY])
    ) {
      const nextState = {
        ...(window.history.state && typeof window.history.state === 'object'
          ? window.history.state
          : {}),
        [SEARCH_HISTORY_STATE_KEY]: true,
      };
      window.history.pushState(nextState, '');
      pushedHistoryRef.current = true;
    }

    const handlePopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        closingViaPopStateRef.current = true;
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('popstate', handlePopState);
      document.body.style.overflow = previousOverflow;

      // Pop the synthetic history entry only if closed via UI/Escape (not via Back button)
      if (pushedHistoryRef.current && !closingViaPopStateRef.current) {
        pushedHistoryRef.current = false;
        if (window.history.state && window.history.state[SEARCH_HISTORY_STATE_KEY]) {
          window.history.back();
        }
      }

      // Restore focus to the trigger button
      requestAnimationFrame(() => {
        returnFocusRef.current?.focus();
      });
    };
  }, [isOpen, returnFocusRef]);

  const searchOutput = useMemo(() => {
    if (!isOpen) {
      return { scope, query: '', totalCount: 0, latencyMs: 0, groups: [] };
    }
    return engine.search({ text: query, scope, limit: 40 });
    // indexVersion ensures immediate recalculation after deck/keep/report/backup changes
  }, [engine, isOpen, query, scope, indexVersion]);

  const quickSuggestions = useMemo(
    () => (isOpen ? engine.getQuickSuggestions() : []),
    [engine, isOpen, indexVersion]
  );

  // Flattened ordered list for ArrowUp / ArrowDown / Enter keyboard navigation
  const flatItems: SearchIndexItem[] = useMemo(() => {
    if (query.trim().length === 0) {
      return quickSuggestions;
    }
    const items: SearchIndexItem[] = [];
    for (const group of searchOutput.groups) {
      for (const r of group.results) {
        items.push(r.item);
      }
    }
    return items;
  }, [query, quickSuggestions, searchOutput.groups]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      // Focus trap within the search dialog
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }

      if (e.key === 'ArrowDown' && flatItems.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % flatItems.length);
        return;
      }

      if (e.key === 'ArrowUp' && flatItems.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
        return;
      }

      if (e.key === 'Enter' && document.activeElement === inputRef.current && flatItems.length > 0) {
        e.preventDefault();
        const chosen = flatItems[activeIndex] || flatItems[0];
        if (chosen) handleChoose(chosen);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, flatItems, activeIndex]);

  const handleChoose = (item: SearchIndexItem) => {
    if (query.trim()) {
      setRecentSearches(addRecentSearch(query));
    }
    onSelectResult(item);
    onClose();
  };

  const handleClearRecent = () => {
    clearRecentSearches();
    setRecentSearches([]);
  };

  if (!isOpen) return null;

  let runningIndex = -1;

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--bg-scrim)] backdrop-blur-xs flex items-start sm:items-center justify-center p-2 pt-3 sm:p-4 safe-area-top safe-area-bottom"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Global hybrid search"
        className="w-full max-w-2xl bg-[var(--bg-surface)] border-2 border-[var(--border-strong)] rounded-xl hard-shadow-lg flex flex-col max-h-[90dvh] sm:max-h-[82dvh] overflow-hidden text-[var(--text-primary)]"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-2 p-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          <Search className="w-5 h-5 text-[var(--accent-primary)] shrink-0 ml-1" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search decks, questions, answers, [TRICK], keeps, reports..."
            aria-label="Search query"
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-sans text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none py-1"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="w-9 h-9 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] touch-press shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="px-2.5 h-9 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] shrink-0"
          >
            Esc
          </button>
        </div>

        {/* Scope Filter Pills */}
        <div
          role="tablist"
          aria-label="Search scope"
          className="flex items-center gap-1.5 px-3 py-2 border-b border-[var(--border-subtle)] overflow-x-auto bg-[var(--bg-surface)] shrink-0"
        >
          {SEARCH_SCOPES.map((s) => {
            const active = scope === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setScope(s.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono font-medium border whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        {/* Live screen reader status */}
        <div className="sr-only" role="status" aria-live="polite">
          {query.trim().length === 0
            ? 'Showing quick navigation suggestions'
            : `${searchOutput.totalCount} results found in ${searchOutput.latencyMs.toFixed(1)} milliseconds`}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-4">
          {query.trim().length === 0 ? (
            <>
              {/* Recent Searches */}
              {recentSearches.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-bold flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Recent Searches
                    </span>
                    <button
                      type="button"
                      onClick={handleClearRecent}
                      className="text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--accent-primary)] flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((recent) => (
                      <button
                        key={recent}
                        type="button"
                        onClick={() => {
                          setQuery(recent);
                          inputRef.current?.focus();
                        }}
                        className="px-2.5 py-1.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs font-mono text-[var(--text-primary)] transition-colors"
                      >
                        {recent}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Navigation Suggestions */}
              <div className="flex flex-col gap-1.5">
                <span className="px-1 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-bold">
                  Quick Navigation
                </span>
                {quickSuggestions.map((item) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const Icon = TYPE_ICONS[item.type];
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleChoose(item)}
                      className={`w-full p-3 rounded-lg border text-left flex items-center gap-3 transition-colors ${
                        selected
                          ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)]'
                          : 'bg-[var(--bg-base)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-secondary)] shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-serif font-bold text-[var(--text-primary)] truncate">
                          {item.title}
                        </span>
                        <span className="block text-xs text-[var(--text-muted)] truncate">
                          {item.summary}
                        </span>
                      </span>
                      <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    </button>
                  );
                })}
              </div>

              <div className="px-2 py-1 text-[11px] font-mono text-[var(--text-muted)] flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--border-subtle)] pt-2">
                <span>Try: <strong>1LL</strong>, <strong>polymorphism</strong>, <strong>diamond inheritance</strong>, <strong>[TRICK]</strong></span>
              </div>
            </>
          ) : searchOutput.totalCount === 0 ? (
            <div className="p-8 text-center flex flex-col items-center gap-2 text-[var(--text-muted)]">
              <Search className="w-7 h-7 opacity-60" />
              <p className="font-serif font-bold text-base text-[var(--text-primary)]">
                No matches for "{query.trim()}"
              </p>
              <p className="text-xs font-sans max-w-sm">
                {scope !== 'all'
                  ? 'Try switching scope back to All or check your spelling.'
                  : 'Search spans decks, questions, answers, explanations, semantic markers, keeps, reports, and app workflows.'}
              </p>
              {scope !== 'all' && (
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className="mt-2 px-3 py-1.5 rounded-md bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-mono font-medium"
                >
                  Search All Scopes
                </button>
              )}
            </div>
          ) : (
            searchOutput.groups.map((group) => (
              <div key={group.type} className="flex flex-col gap-1.5">
                <div className="px-1 flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-bold">
                  <span>{group.label}</span>
                  <span>{group.results.length}</span>
                </div>
                {group.results.map((result: SearchResult) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const Icon = TYPE_ICONS[result.item.type];
                  const selected = idx === activeIndex;

                  return (
                    <button
                      key={result.item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleChoose(result.item)}
                      className={`w-full p-3 rounded-lg border text-left flex items-start gap-3 transition-colors ${
                        selected
                          ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)]'
                          : 'bg-[var(--bg-base)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-secondary)] shrink-0 mt-0.5">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <span className="text-sm font-serif font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
                          <HighlightedText text={result.item.title} query={query} />
                        </span>
                        <span className="text-xs text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                          <HighlightedText text={result.item.summary} query={query} />
                        </span>
                        {result.item.tags.length > 0 && (
                          <span className="flex flex-wrap gap-1 mt-1">
                            {result.item.tags.slice(0, 4).map((tag) => (
                              <span
                                key={tag}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]"
                              >
                                {tag}
                              </span>
                            ))}
                          </span>
                        )}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-1" />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-3 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          {query.trim().length > 0 && (
            <span className="tabular-nums">
              {searchOutput.totalCount} hit{searchOutput.totalCount === 1 ? '' : 's'} · {searchOutput.latencyMs.toFixed(1)}ms
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
