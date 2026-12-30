import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { StudioView } from './components/StudioView';
import { QuizPlayer } from './components/QuizPlayer';
import { SessionSummary } from './components/SessionSummary';
import { KeepsVault } from './components/KeepsVault';
import { SettingsModal } from './components/SettingsModal';
import { Toast, ToastMessage } from './components/Toast';
import { QuizDeck, SessionReport } from './types/quiz';
import { getStoredDecks, getActiveDeckId, setActiveDeckId } from './services/storageService';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'studio' | 'quiz' | 'vault'>('studio');
  const [decks, setDecks] = useState<QuizDeck[]>([]);
  const [activeDeck, setActiveDeck] = useState<QuizDeck | null>(null);
  const [sessionReport, setSessionReport] = useState<SessionReport | null>(null);
  const [isQuizInProgress, setIsQuizInProgress] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    refreshDecks();
    return () => {
      toastTimersRef.current.forEach((timerId) => clearTimeout(timerId));
      toastTimersRef.current.clear();
    };
  }, []);

  const refreshDecks = () => {
    const loaded = getStoredDecks();
    setDecks(loaded);

    const activeId = getActiveDeckId();
    const matched = loaded.find((d) => d.id === activeId) || loaded[0] || null;
    setActiveDeck(matched);
  };

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    setToasts((prev) => [...prev, { id, text, type }]);
    const timerId = setTimeout(() => {
      toastTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
    toastTimersRef.current.set(id, timerId);
  };

  const dismissToast = (id: string) => {
    const timerId = toastTimersRef.current.get(id);
    if (timerId) {
      clearTimeout(timerId);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSelectDeck = (deck: QuizDeck) => {
    setActiveDeck(deck);
    setActiveDeckId(deck.id);
    setSessionReport(null);
    setIsQuizInProgress(true);
    setActiveTab('quiz');
    showToast(`Deck "${deck.title}" loaded for Live Quiz!`, 'info');
  };

  const handleFinishQuiz = (report: SessionReport) => {
    setSessionReport(report);
    setIsQuizInProgress(false);
  };

  const handleRetakeQuiz = () => {
    setSessionReport(null);
    setIsQuizInProgress(true);
  };

  const handleBackToStudio = () => {
    setIsQuizInProgress(false);
    setSessionReport(null);
    setActiveTab('studio');
  };

  return (
    <div className="min-h-dvh bg-[#F9F7F4] flex flex-col justify-between selection:bg-[#C84B31]/15">
      {/* 9:16 Mobile-First Container with Centered Desktop Archival Framing */}
      <div className="w-full max-w-[480px] mx-auto min-h-dvh bg-[#FAF8F5] border-x border-[#DCD5C7] flex flex-col relative shadow-[0_0_30px_rgba(26,25,23,0.04)]">
        {/* Sticky Header */}
        <Header
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab === 'quiz' && !isQuizInProgress && activeDeck) {
              setIsQuizInProgress(true);
            }
          }}
          activeDeck={activeDeck}
          onOpenSettings={() => setIsSettingsOpen(true)}
          isQuizInProgress={isQuizInProgress}
        />

        {/* Main Content Area */}
        <main className="flex-1 px-4 py-4">
          {activeTab === 'studio' && (
            <StudioView
              decks={decks}
              onSelectDeck={handleSelectDeck}
              onRefreshDecks={refreshDecks}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'quiz' && (
            <>
              {activeDeck ? (
                sessionReport ? (
                  <SessionSummary
                    report={sessionReport}
                    deck={activeDeck}
                    onRetakeQuiz={handleRetakeQuiz}
                    onBackToStudio={handleBackToStudio}
                    onShowToast={showToast}
                  />
                ) : (
                  <QuizPlayer
                    key={activeDeck.id}
                    deck={activeDeck}
                    onFinishQuiz={handleFinishQuiz}
                    onShowToast={showToast}
                  />
                )
              ) : (
                <div className="p-8 text-center text-[#5C5852] flex flex-col items-center gap-3">
                  <p className="font-serif text-sm">No active deck selected.</p>
                  <button
                    onClick={() => setActiveTab('studio')}
                    className="px-4 py-2 bg-[#1A1917] text-[#FAF8F5] rounded-lg text-xs font-mono font-medium touch-press"
                  >
                    Go to Studio &amp; Choose Deck
                  </button>
                </div>
              )}
            </>
          )}

          {activeTab === 'vault' && (
            <KeepsVault
              onShowToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Global Modals & Toasts */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onShowToast={showToast}
      />

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
