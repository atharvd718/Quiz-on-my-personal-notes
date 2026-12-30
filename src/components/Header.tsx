import React from 'react';
import { PenTool, PlayCircle, BookOpen, Settings, Search } from 'lucide-react';
import { QuizDeck } from '../types/quiz';
import { AppTab } from '../types/search';
import { DisplayMode } from '../utils/displayMode';
import { DisplayModeSwitcher } from './DisplayModeSwitcher';

interface HeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  activeDeck: QuizDeck | null;
  onOpenSettings: () => void;
  onOpenSearch: () => void;
  searchButtonRef: React.RefObject<HTMLButtonElement | null>;
  displayMode: DisplayMode;
  onDisplayModeChange: (mode: DisplayMode) => void;
  isQuizInProgress?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  activeDeck,
  onOpenSettings,
  onOpenSearch,
  searchButtonRef,
  displayMode,
  onDisplayModeChange,
  isQuizInProgress = false,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-[var(--bg-base)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] safe-area-top safe-area-inline pb-2.5 utility-header-compact transition-colors">
      <div className="max-w-[1120px] mx-auto flex flex-col gap-2">
        {/* Top Bar: Brand + Persistent Utility Controls [Search] [Display Mode] */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-md bg-[var(--accent-primary)] text-[var(--text-on-accent)] flex items-center justify-center font-serif font-bold text-lg hard-shadow-sm shrink-0">
              Q
            </div>
            <div className="min-w-0">
              <h1 className="font-serif font-bold text-base sm:text-lg leading-tight tracking-tight text-[var(--text-primary)] flex items-center gap-1.5 flex-wrap">
                <span className="truncate">Quiz on Notes</span>
                <span className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--tag-trick-bg)] text-[var(--tag-trick-text)] border border-[var(--tag-trick-text)]/30 font-medium">
                  Active Recall
                </span>
              </h1>
              <p className="utility-header-tagline text-[11px] text-[var(--text-muted)] truncate font-serif italic">
                Quiz on personalized notes with tricks &amp; keeps
              </p>
            </div>
          </div>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              title="Settings & API Key"
              aria-label="Open settings and API key"
              className="w-10 h-10 mr-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] rounded-lg transition-colors border border-transparent hover:border-[var(--border-subtle)] flex items-center justify-center touch-press shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Primary Utility Controls: Exact Order [ Search ] [ Display Mode ], 8px gap, 48x48px touch targets */}
            <div
              className="flex items-center gap-2 shrink-0"
              role="toolbar"
              aria-label="Primary utilities"
            >
              <button
                ref={searchButtonRef}
                type="button"
                onClick={onOpenSearch}
                title="Search (Ctrl+K or /)"
                aria-label="Search decks, questions, keeps, reports, and app features"
                className="w-12 h-12 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] flex items-center justify-center hard-shadow-sm touch-press transition-colors"
              >
                <Search className="w-5 h-5" />
              </button>

              <DisplayModeSwitcher
                mode={displayMode}
                onChangeMode={onDisplayModeChange}
              />
            </div>
          </div>
        </div>

        {/* Navigation Row: Segmented Tabs + Optional Active Deck Chip on Wide Screens */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-1.5">
          <nav
            aria-label="Primary navigation"
            className="w-full md:max-w-md flex items-center justify-between border border-[var(--border-subtle)] rounded-lg bg-[var(--bg-elevated)] p-0.5 hard-shadow-sm"
          >
            <button
              type="button"
              onClick={() => onTabChange('studio')}
              className={`flex-1 min-h-[36px] flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md text-xs font-mono font-medium transition-all ${
                activeTab === 'studio'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] hard-shadow-sm border border-[var(--border-strong)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5 shrink-0" />
              <span>Studio</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('quiz')}
              className={`flex-1 min-h-[36px] flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md text-xs font-mono font-medium transition-all ${
                activeTab === 'quiz'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] hard-shadow-sm border border-[var(--border-strong)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <PlayCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Live Quiz</span>
              {isQuizInProgress && (
                <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)] animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange('vault')}
              className={`flex-1 min-h-[36px] flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md text-xs font-mono font-medium transition-all ${
                activeTab === 'vault'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] hard-shadow-sm border border-[var(--border-strong)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Keeps Vault</span>
            </button>
          </nav>

          {/* Active Deck Info Chip */}
          {activeDeck && (
            <div className="flex items-center justify-between md:justify-end gap-2 text-[11px] text-[var(--text-muted)] font-mono px-1 min-w-0">
              <div className="flex items-center gap-1.5 truncate">
                <span>Deck:</span>
                <span className="font-semibold text-[var(--text-primary)] truncate">
                  {activeDeck.title}
                </span>
              </div>
              <span className="shrink-0 px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                {activeDeck.questions.length} Qs
              </span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
