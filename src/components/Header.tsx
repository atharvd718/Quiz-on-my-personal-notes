import React from 'react';
import { PenTool, PlayCircle, BookOpen, Settings } from 'lucide-react';
import { QuizDeck } from '../types/quiz';

interface HeaderProps {
  activeTab: 'studio' | 'quiz' | 'vault';
  onTabChange: (tab: 'studio' | 'quiz' | 'vault') => void;
  activeDeck: QuizDeck | null;
  onOpenSettings: () => void;
  isQuizInProgress?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  activeDeck,
  onOpenSettings,
  isQuizInProgress = false,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-[#F9F7F4]/95 backdrop-blur-md border-b border-[#DCD5C7] px-4 py-2.5 transition-all">
      <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
        {/* Brand & Punchline */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-md bg-[#C84B31] text-[#F9F7F4] flex items-center justify-center font-serif font-bold text-lg hard-shadow-sm shrink-0">
            Q
          </div>
          <div className="min-w-0">
            <h1 className="font-serif font-bold text-base leading-tight tracking-tight text-[#1A1917] flex items-center gap-1.5">
              <span>Quiz on Notes</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EBF3EA] text-[#2D5A27] border border-[#2D5A27]/30 font-medium">
                Active Recall
              </span>
            </h1>
            <p className="text-[11px] text-[#5C5852] truncate font-serif italic">
              Quiz on personalized notes with tricks &amp; keeps
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onOpenSettings}
            title="Settings & API Key"
            aria-label="Open settings and API key"
            className="p-2 text-[#5C5852] hover:text-[#1A1917] hover:bg-[#F2ECE1] rounded-md transition-colors border border-transparent hover:border-[#DCD5C7] touch-press"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Navigation Tabs (Archival segmented pill) */}
      <div className="max-w-xl mx-auto mt-2 flex items-center justify-between border border-[#DCD5C7] rounded-lg bg-[#F2ECE1] p-0.5 hard-shadow-sm">
        <button
          onClick={() => onTabChange('studio')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-mono font-medium transition-all ${
            activeTab === 'studio'
              ? 'bg-[#F9F7F4] text-[#1A1917] hard-shadow-sm border border-[#1A1917]'
              : 'text-[#5C5852] hover:text-[#1A1917]'
          }`}
        >
          <PenTool className="w-3.5 h-3.5" />
          <span>Studio</span>
        </button>

        <button
          onClick={() => onTabChange('quiz')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-mono font-medium transition-all ${
            activeTab === 'quiz'
              ? 'bg-[#F9F7F4] text-[#1A1917] hard-shadow-sm border border-[#1A1917]'
              : 'text-[#5C5852] hover:text-[#1A1917]'
          }`}
        >
          <PlayCircle className="w-3.5 h-3.5" />
          <span>Live Quiz</span>
          {isQuizInProgress && (
            <span className="w-2 h-2 rounded-full bg-[#C84B31] animate-pulse" />
          )}
        </button>

        <button
          onClick={() => onTabChange('vault')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-mono font-medium transition-all ${
            activeTab === 'vault'
              ? 'bg-[#F9F7F4] text-[#1A1917] hard-shadow-sm border border-[#1A1917]'
              : 'text-[#5C5852] hover:text-[#1A1917]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Keeps Vault</span>
        </button>
      </div>

      {/* Active Deck Info Chip */}
      {activeDeck && (
        <div className="max-w-xl mx-auto mt-1.5 flex items-center justify-between text-[11px] text-[#5C5852] font-mono px-1">
          <div className="flex items-center gap-1.5 truncate">
            <span className="text-[#8E8980]">Deck:</span>
            <span className="font-semibold text-[#1A1917] truncate">{activeDeck.title}</span>
          </div>
          <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#F2ECE1] border border-[#DCD5C7] text-[#1A1917]">
            {activeDeck.questions.length} Qs
          </span>
        </div>
      )}
    </header>
  );
};
