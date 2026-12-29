import React, { useEffect, useRef, useState } from 'react';
import {
  PenTool,
  PlayCircle,
  BookOpen,
  Settings,
  Search,
  Eye,
  Check,
} from 'lucide-react';
import { QuizDeck } from '../types/quiz';
import { DISPLAY_MODE_OPTIONS, useTheme } from '../theme/ThemeContext';

interface HeaderProps {
  activeTab: 'studio' | 'quiz' | 'vault';
  onTabChange: (tab: 'studio' | 'quiz' | 'vault') => void;
  activeDeck: QuizDeck | null;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  isQuizInProgress?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  activeDeck,
  onOpenSearch,
  onOpenSettings,
  isQuizInProgress = false,
}) => {
  const { displayMode, setDisplayMode } = useTheme();
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isThemeMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        themeMenuRef.current &&
        !themeMenuRef.current.contains(e.target as Node)
      ) {
        setIsThemeMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsThemeMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isThemeMenuOpen]);

  return (
    <header className="sticky top-0 z-40 bg-[var(--canvas-translucent)] backdrop-blur-md border-b border-[var(--border)] px-3.5 py-2.5 transition-colors">
      <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
        {/* Brand & Punchline */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-md bg-[var(--accent-terracotta)] text-[var(--on-accent)] flex items-center justify-center font-serif font-bold text-lg hard-shadow-sm shrink-0">
            Q
          </div>
          <div className="min-w-0">
            <h1 className="font-serif font-bold text-[15px] leading-tight tracking-tight text-[var(--ink)] flex items-center gap-1.5 whitespace-nowrap">
              <span className="truncate">Quiz on Notes</span>
              <span className="hidden min-[380px]:inline-block text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent-forest-light)] text-[var(--accent-forest)] border border-[var(--accent-forest-border)] font-medium shrink-0">
                Active Recall
              </span>
            </h1>
            <p className="text-[11px] text-[var(--ink-muted)] truncate font-serif italic">
              Quiz on personalized notes with tricks &amp; keeps
            </p>
          </div>
        </div>

        {/* Action Controls: Search, Display Mode (Eye), Settings */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            title="Universal Search (Ctrl/Cmd+K)"
            aria-label="Open universal search"
            className="w-[34px] h-[34px] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] rounded-md transition-colors border border-transparent hover:border-[var(--border)] touch-press"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Display Mode Popover Trigger */}
          <div className="relative" ref={themeMenuRef}>
            <button
              type="button"
              onClick={() => setIsThemeMenuOpen((prev) => !prev)}
              title="Display Mode"
              aria-label="Display Mode"
              aria-haspopup="menu"
              aria-expanded={isThemeMenuOpen}
              className={`w-[34px] h-[34px] flex items-center justify-center rounded-md transition-colors border touch-press ${
                isThemeMenuOpen
                  ? 'bg-[var(--surface)] text-[var(--ink)] border-[var(--border-strong)] hard-shadow-sm'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] border-transparent hover:border-[var(--border)]'
              }`}
            >
              <Eye className="w-4 h-4" />
            </button>

            {isThemeMenuOpen && (
              <div
                role="menu"
                aria-label="Display Mode Options"
                className="absolute right-0 mt-2 w-60 rounded-xl bg-[var(--surface-card)] border-2 border-[var(--border-strong)] hard-shadow p-1.5 z-50 animate-in fade-in"
              >
                <div className="px-2.5 py-1.5 border-b border-[var(--border)] mb-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Display Mode
                  </span>
                </div>

                {DISPLAY_MODE_OPTIONS.map((option) => {
                  const isActive = displayMode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isActive}
                      onClick={() => {
                        setDisplayMode(option.id);
                        setIsThemeMenuOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center gap-2.5 transition-colors border ${
                        isActive
                          ? 'bg-[var(--surface)] border-[var(--border-strong)] text-[var(--ink)]'
                          : 'border-transparent text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-4 h-4 rounded-full shrink-0 border-2"
                        style={{
                          backgroundColor: option.swatchBg,
                          borderColor: option.swatchBorder,
                        }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-mono font-semibold leading-tight text-[var(--ink)]">
                          {option.label}
                        </span>
                        <span className="block text-[10px] font-sans text-[var(--ink-muted)] leading-snug mt-0.5">
                          {option.description}
                        </span>
                      </span>
                      {isActive && (
                        <Check className="w-3.5 h-3.5 text-[var(--accent-forest)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings & API Key"
            aria-label="Open settings"
            className="w-[34px] h-[34px] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] rounded-md transition-colors border border-transparent hover:border-[var(--border)] touch-press"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Navigation Tabs (Archival segmented pill) */}
      <div className="max-w-xl mx-auto mt-2 flex items-center justify-between border border-[var(--border)] rounded-lg bg-[var(--surface)] p-0.5 hard-shadow-sm">
        <button
          type="button"
          onClick={() => onTabChange('studio')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md text-xs font-mono font-medium transition-all ${
            activeTab === 'studio'
              ? 'bg-[var(--canvas)] text-[var(--ink)] hard-shadow-sm border border-[var(--border-strong)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          <PenTool className="w-3.5 h-3.5 shrink-0" />
          <span>Studio</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('quiz')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md text-xs font-mono font-medium transition-all ${
            activeTab === 'quiz'
              ? 'bg-[var(--canvas)] text-[var(--ink)] hard-shadow-sm border border-[var(--border-strong)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          <PlayCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Live Quiz</span>
          {isQuizInProgress && (
            <span className="w-2 h-2 rounded-full bg-[var(--accent-terracotta)] animate-pulse" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onTabChange('vault')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md text-xs font-mono font-medium transition-all ${
            activeTab === 'vault'
              ? 'bg-[var(--canvas)] text-[var(--ink)] hard-shadow-sm border border-[var(--border-strong)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>Keeps Vault</span>
        </button>
      </div>

      {/* Active Deck Info Chip */}
      {activeDeck && (
        <div className="max-w-xl mx-auto mt-1.5 flex items-center justify-between text-[11px] text-[var(--ink-muted)] font-mono px-1 gap-2">
          <div className="flex items-center gap-1.5 truncate min-w-0">
            <span className="text-[var(--ink-faint)]">Deck:</span>
            <span className="font-semibold text-[var(--ink)] truncate">
              {activeDeck.title}
            </span>
          </div>
          <span className="shrink-0 px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]">
            {activeDeck.questions.length} Qs
          </span>
        </div>
      )}
    </header>
  );
};
