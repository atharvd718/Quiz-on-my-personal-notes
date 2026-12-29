import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  History,
  Trash2,
  Compass,
  Sparkles,
  BookOpen,
  Layers,
  HelpCircle,
  Mic,
  Wrench,
  BarChart3,
  ArrowUpRight,
  PenTool,
  PlayCircle,
  Settings,
} from 'lucide-react';
import { QuizDeck, RecallKeep, SessionReport } from '../types/quiz';
import { UsageSignal } from '../services/storageService';
import {
  SEARCH_CATEGORIES,
  SearchCategory,
  SearchIndexItem,
  buildSearchIndex,
  createEmptyCategoryCounts,
  getHighlightSegments,
  getQuickAccessItems,
  getRecommendations,
  searchAndCount,
} from '../services/searchEngine';

const RESULTS_PAGE_SIZE = 40;

interface UniversalSearchProps {
  isOpen: boolean;
  onClose: () => void;
  decks: QuizDeck[];
  keeps: RecallKeep[];
  reports: SessionReport[];
  activeDeckId: string | null;
  recentSearches: string[];
  usageSignals: Record<string, UsageSignal>;
  onSelectResult: (item: SearchIndexItem, executedQuery: string) => void;
  onExecuteRecentSearch: (query: string) => void;
  onClearRecentSearches: () => void;
}

const HighlightedText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const segments = useMemo(() => getHighlightSegments(text, query), [text, query]);
  return (
    <>
      {segments.map((seg, i) =>
        seg.matched ? (
          <mark
            key={i}
            className="bg-[var(--highlight-bg)] text-[var(--ink)] rounded-[2px] px-0.5 font-semibold"
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
};

function renderItemIcon(item: SearchIndexItem, className = 'w-4 h-4') {
  if (item.type === 'page') {
    if (item.signalId === 'studio') return <PenTool className={className} />;
    if (item.signalId === 'quiz') return <PlayCircle className={className} />;
    if (item.signalId === 'vault') return <BookOpen className={className} />;
    if (item.signalId === 'settings') return <Settings className={className} />;
    return <Compass className={className} />;
  }
  switch (item.type) {
    case 'deck':
      return <Layers className={className} />;
    case 'question':
      return <HelpCircle className={className} />;
    case 'keep':
      return <Mic className={className} />;
    case 'tool':
      return <Wrench className={className} />;
    case 'report':
      return <BarChart3 className={className} />;
    default:
      return <Compass className={className} />;
  }
}

function getBadgeStyle(item: SearchIndexItem): string {
  if (item.tag === 'TRICK') {
    return 'bg-[var(--accent-forest-light)] text-[var(--accent-forest)] border-[var(--accent-forest-border)]';
  }
  if (item.tag === 'IMP') {
    return 'bg-[var(--accent-terracotta-light)] text-[var(--accent-terracotta)] border-[var(--accent-terracotta-border)]';
  }
  if (item.tag === 'DEF') {
    return 'bg-[var(--accent-sapphire-light)] text-[var(--accent-sapphire)] border-[var(--accent-sapphire-border)]';
  }
  if (item.tag === 'CONCEPT') {
    return 'bg-[var(--accent-plum-light)] text-[var(--accent-plum)] border-[var(--accent-plum-border)]';
  }
  switch (item.type) {
    case 'deck':
      return 'bg-[var(--accent-terracotta-light)] text-[var(--accent-terracotta)] border-[var(--accent-terracotta-border)]';
    case 'keep':
      return 'bg-[var(--accent-forest-light)] text-[var(--accent-forest)] border-[var(--accent-forest-border)]';
    case 'report':
      return 'bg-[var(--accent-plum-light)] text-[var(--accent-plum)] border-[var(--accent-plum-border)]';
    case 'tool':
      return 'bg-[var(--accent-sapphire-light)] text-[var(--accent-sapphire)] border-[var(--accent-sapphire-border)]';
    default:
      return 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)]';
  }
}

function getIconBoxStyle(item: SearchIndexItem): string {
  switch (item.type) {
    case 'deck':
      return 'bg-[var(--accent-terracotta-light)] text-[var(--accent-terracotta)] border-[var(--accent-terracotta-border)]';
    case 'question':
      if (item.tag === 'TRICK')
        return 'bg-[var(--accent-forest-light)] text-[var(--accent-forest)] border-[var(--accent-forest-border)]';
      if (item.tag === 'IMP')
        return 'bg-[var(--accent-terracotta-light)] text-[var(--accent-terracotta)] border-[var(--accent-terracotta-border)]';
      if (item.tag === 'DEF')
        return 'bg-[var(--accent-sapphire-light)] text-[var(--accent-sapphire)] border-[var(--accent-sapphire-border)]';
      return 'bg-[var(--accent-plum-light)] text-[var(--accent-plum)] border-[var(--accent-plum-border)]';
    case 'keep':
      return 'bg-[var(--accent-forest-light)] text-[var(--accent-forest)] border-[var(--accent-forest-border)]';
    case 'report':
      return 'bg-[var(--accent-plum-light)] text-[var(--accent-plum)] border-[var(--accent-plum-border)]';
    case 'tool':
      return 'bg-[var(--accent-sapphire-light)] text-[var(--accent-sapphire)] border-[var(--accent-sapphire-border)]';
    default:
      return 'bg-[var(--surface)] text-[var(--ink)] border-[var(--border)]';
  }
}

export const UniversalSearch: React.FC<UniversalSearchProps> = ({
  isOpen,
  onClose,
  decks,
  keeps,
  reports,
  activeDeckId,
  recentSearches,
  usageSignals,
  onSelectResult,
  onExecuteRecentSearch,
  onClearRecentSearches,
}) => {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [category, setCategory] = useState<SearchCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [visibleLimit, setVisibleLimit] = useState(RESULTS_PAGE_SIZE);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const indexItems = useMemo(
    () => (isOpen ? buildSearchIndex({ decks, keeps, reports }) : []),
    [isOpen, decks, keeps, reports]
  );

  const hasQuery = deferredQuery.trim().length > 0;

  // Single scoring pass computes both results and category counts
  const { results, categoryCounts } = useMemo(() => {
    if (!isOpen || !hasQuery) {
      return { results: [], categoryCounts: createEmptyCategoryCounts() };
    }
    return searchAndCount(indexItems, deferredQuery, category, usageSignals);
  }, [isOpen, hasQuery, indexItems, deferredQuery, category, usageSignals]);

  const visibleResults = useMemo(
    () => results.slice(0, visibleLimit),
    [results, visibleLimit]
  );

  const remainingCount = Math.max(0, results.length - visibleResults.length);

  const quickAccess = useMemo(
    () => (isOpen ? getQuickAccessItems(indexItems, activeDeckId, usageSignals) : []),
    [isOpen, indexItems, activeDeckId, usageSignals]
  );

  const recommendations = useMemo(
    () => (isOpen ? getRecommendations(indexItems, reports, keeps, usageSignals) : []),
    [isOpen, indexItems, reports, keeps, usageSignals]
  );

  // Auto-focus immediately on open & reset transient state cleanly
  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setCategory('all');
    setActiveIndex(0);
    setVisibleLimit(RESULTS_PAGE_SIZE);
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  // Reset active highlight & result window when query or category changes
  useEffect(() => {
    setActiveIndex(0);
    setVisibleLimit(RESULTS_PAGE_SIZE);
  }, [deferredQuery, category]);

  // Prevent background scrolling while full-screen search is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Keyboard navigation within Search overlay
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (!hasQuery || visibleResults.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % visibleResults.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + visibleResults.length) % visibleResults.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const target = visibleResults[activeIndex] || visibleResults[0];
        if (target) {
          onSelectResult(target, query);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, hasQuery, visibleResults, activeIndex, query, onClose, onSelectResult]);

  if (!isOpen) return null;

  const handleRunRecent = (term: string) => {
    setQuery(term);
    setCategory('all');
    onExecuteRecentSearch(term);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Universal Search"
      className="fixed inset-0 z-50 bg-[var(--canvas)] text-[var(--ink)] flex flex-col animate-in fade-in"
    >
      {/* Top Search Bar */}
      <div className="w-full max-w-[480px] mx-auto px-4 pt-3 pb-3 border-b border-[var(--border)] bg-[var(--canvas)] shrink-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search decks, questions, keeps, tools..."
              aria-label="Search decks, questions, keeps, pages, tools, and reports"
              className="w-full pl-9 pr-8 py-2.5 rounded-lg bg-[var(--surface-card)] border-2 border-[var(--border-strong)] text-sm font-sans text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none hard-shadow-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="absolute right-2 p-1 rounded text-[var(--ink-muted)] hover:text-[var(--accent-terracotta)] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="px-2.5 py-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--surface-hover)] hard-shadow-sm touch-press flex items-center gap-1 shrink-0"
          >
            <X className="w-4 h-4" />
            <span className="text-[11px] font-mono font-semibold hidden sm:inline">Esc</span>
          </button>
        </div>

        {/* Category Filter Pills (shown when searching) */}
        {hasQuery && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-2.5 pb-0.5">
            {SEARCH_CATEGORIES.map((cat) => {
              const count = categoryCounts[cat.id];
              const isActive = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-medium border whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
                    isActive
                      ? 'bg-[var(--ink)] text-[var(--on-accent)] border-[var(--border-strong)] hard-shadow-sm'
                      : 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      isActive ? 'opacity-85' : 'text-[var(--ink-faint)]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="w-full max-w-[480px] mx-auto px-4 py-4 flex flex-col gap-6 pb-10">
          {!hasQuery ? (
            <>
              {/* 1. QUICK ACCESS */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-[var(--accent-terracotta)]" />
                  <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Quick Access
                  </h2>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {quickAccess.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectResult(item, '')}
                      className="p-2.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface)] transition-all hard-shadow-sm touch-press flex items-center gap-2.5 text-left min-w-0"
                    >
                      <div
                        className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 ${getIconBoxStyle(
                          item
                        )}`}
                      >
                        {renderItemIcon(item, 'w-3.5 h-3.5')}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-serif font-bold text-[var(--ink)] truncate">
                          {item.title}
                        </p>
                        <p className="text-[10px] font-mono text-[var(--ink-faint)] truncate">
                          {item.meta || item.subtitle}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* 2. RECENT SEARCHES */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[var(--accent-sapphire)]" />
                    <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Recent Searches
                    </h2>
                  </div>
                  {recentSearches.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearRecentSearches}
                      className="text-[11px] font-mono text-[var(--ink-faint)] hover:text-[var(--accent-terracotta)] flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear History</span>
                    </button>
                  )}
                </div>

                {recentSearches.length === 0 ? (
                  <div className="p-3 rounded-lg bg-[var(--surface)] border border-dashed border-[var(--border)] text-xs font-mono text-[var(--ink-faint)]">
                    No recent searches yet. Queries you open will appear here.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => handleRunRecent(term)}
                        className="px-2.5 py-1.5 rounded-md bg-[var(--surface-card)] border border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface)] text-xs font-mono text-[var(--ink)] transition-all touch-press flex items-center gap-1.5 max-w-full"
                      >
                        <History className="w-3 h-3 text-[var(--ink-faint)] shrink-0" />
                        <span className="truncate">{term}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* 3. FOR YOU / RECOMMENDED */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent-forest)]" />
                  <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    For You
                  </h2>
                </div>

                {recommendations.length === 0 ? (
                  <div className="p-3 rounded-lg bg-[var(--surface)] border border-dashed border-[var(--border)] text-xs font-mono text-[var(--ink-faint)]">
                    Start practicing decks or saving keeps to see tailored picks here.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {recommendations.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectResult(item, '')}
                        className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface)] transition-all hard-shadow-sm touch-press flex items-start gap-3 text-left group"
                      >
                        <div
                          className={`w-8 h-8 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${getIconBoxStyle(
                            item
                          )}`}
                        >
                          {renderItemIcon(item, 'w-4 h-4')}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center flex-wrap gap-1.5 mb-0.5">
                            <span
                              className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${getBadgeStyle(
                                item
                              )}`}
                            >
                              {item.badge}
                            </span>
                            {item.reason && (
                              <span className="text-[10px] font-mono text-[var(--ink-faint)]">
                                {item.reason}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-serif font-bold text-[var(--ink)] group-hover:text-[var(--accent-terracotta)] transition-colors line-clamp-1">
                            {item.title}
                          </p>
                          <p className="text-[11px] font-sans text-[var(--ink-muted)] line-clamp-1 mt-0.5">
                            {item.subtitle}
                          </p>
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--ink-faint)] group-hover:text-[var(--ink)] shrink-0 mt-1" />
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : (
            /* LIVE SEARCH RESULTS */
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-muted)]">
                <span>
                  {results.length} {results.length === 1 ? 'result' : 'results'}
                  {category !== 'all' ? ` in ${category}` : ''}
                </span>
                <span className="text-[var(--ink-faint)]">↑↓ navigate · Enter open</span>
              </div>

              {results.length === 0 ? (
                <div className="p-8 rounded-xl bg-[var(--surface-card)] border border-dashed border-[var(--border)] text-center flex flex-col items-center gap-2.5">
                  <Search className="w-7 h-7 text-[var(--ink-faint)]" />
                  <h3 className="font-serif font-bold text-base text-[var(--ink)]">
                    No matches for &ldquo;{query.trim()}&rdquo;
                  </h3>
                  <p className="text-xs font-sans text-[var(--ink-muted)] max-w-xs">
                    Try a shorter keyword, a tag like <span className="font-mono">TRICK</span> or{' '}
                    <span className="font-mono">IMP</span>, or switch to another category.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    {category !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setCategory('all')}
                        className="px-3 py-1.5 rounded-md bg-[var(--surface)] border border-[var(--border-strong)] text-xs font-mono font-medium text-[var(--ink)] touch-press"
                      >
                        Show All Categories
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        inputRef.current?.focus();
                      }}
                      className="px-3 py-1.5 rounded-md bg-[var(--ink)] text-[var(--on-accent)] text-xs font-mono font-medium touch-press"
                    >
                      Clear Query
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {visibleResults.map((item, idx) => {
                    const isHighlighted = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => onSelectResult(item, query)}
                        className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all touch-press ${
                          isHighlighted
                            ? 'bg-[var(--surface)] border-[var(--border-strong)] hard-shadow'
                            : 'bg-[var(--surface-card)] border-[var(--border)] hover:border-[var(--border-strong)] hard-shadow-sm'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${getIconBoxStyle(
                            item
                          )}`}
                        >
                          {renderItemIcon(item, 'w-4 h-4')}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center flex-wrap gap-1.5 mb-0.5">
                            <span
                              className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${getBadgeStyle(
                                item
                              )}`}
                            >
                              {item.badge}
                            </span>
                            {item.meta && (
                              <span className="text-[10px] font-mono text-[var(--ink-faint)]">
                                {item.meta}
                              </span>
                            )}
                          </div>

                          <p className="text-sm font-serif font-bold text-[var(--ink)] leading-snug line-clamp-2">
                            <HighlightedText text={item.title} query={deferredQuery} />
                          </p>

                          <p className="text-[11px] font-mono text-[var(--ink-muted)] truncate mt-0.5">
                            <HighlightedText text={item.subtitle} query={deferredQuery} />
                          </p>

                          {item.snippet && (
                            <p className="text-[11px] font-sans text-[var(--ink-faint)] line-clamp-2 mt-1 leading-relaxed">
                              <HighlightedText text={item.snippet} query={deferredQuery} />
                            </p>
                          )}
                        </div>

                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--ink-faint)] shrink-0 mt-1" />
                      </button>
                    );
                  })}

                  {remainingCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + RESULTS_PAGE_SIZE)}
                      className="mt-1 py-2.5 px-4 rounded-lg bg-[var(--surface)] border border-[var(--border-strong)] hover:bg-[var(--surface-hover)] text-xs font-mono font-semibold text-[var(--ink)] hard-shadow-sm touch-press"
                    >
                      Show more ({remainingCount} remaining)
                    </button>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
