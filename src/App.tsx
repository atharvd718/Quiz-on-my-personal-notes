import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Header } from './components/Header';
import { StudioView } from './components/StudioView';
import { QuizPlayer } from './components/QuizPlayer';
import { SessionSummary } from './components/SessionSummary';
import { KeepsVault } from './components/KeepsVault';
import { SettingsModal } from './components/SettingsModal';
import { SearchModal } from './components/SearchModal';
import { Toast, ToastMessage } from './components/Toast';
import { QuizDeck, SessionReport } from './types/quiz';
import { AppTab, SearchIndexItem, StudioSubTab } from './types/search';
import {
  getStoredDecks,
  getStoredKeeps,
  getStoredReports,
  getActiveDeckId,
  setActiveDeckId,
} from './services/storageService';
import { SearchEngine } from './services/searchService';
import {
  DisplayMode,
  applyDisplayMode,
  getStoredDisplayMode,
  saveDisplayMode,
} from './utils/displayMode';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('studio');
  const [studioSubTabRequest, setStudioSubTabRequest] = useState<{
    tab: StudioSubTab;
    nonce: number;
  } | null>(null);
  const [decks, setDecks] = useState<QuizDeck[]>([]);
  const [activeDeck, setActiveDeck] = useState<QuizDeck | null>(null);
  const [initialQuestionIndex, setInitialQuestionIndex] = useState(0);
  const [quizSessionNonce, setQuizSessionNonce] = useState(0);
  const [sessionReport, setSessionReport] = useState<SessionReport | null>(null);
  const [isQuizInProgress, setIsQuizInProgress] = useState(false);
  const [highlightedKeepId, setHighlightedKeepId] = useState<string | null>(null);
  const [vaultRefreshKey, setVaultRefreshKey] = useState(0);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchIndexVersion, setSearchIndexVersion] = useState(0);

  const [displayMode, setDisplayMode] = useState<DisplayMode>(() => getStoredDisplayMode());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const searchButtonRef = useRef<HTMLButtonElement | null>(null);
  const searchEngineRef = useRef<SearchEngine | null>(null);

  const getSearchEngine = useCallback((): SearchEngine => {
    if (!searchEngineRef.current) {
      const engine = new SearchEngine();
      engine.syncAll({
        decks: getStoredDecks(),
        keeps: getStoredKeeps(),
        reports: getStoredReports(),
      });
      searchEngineRef.current = engine;
    }
    return searchEngineRef.current;
  }, []);

  const syncSearchPartition = useCallback(
    (partition: 'decks' | 'keeps' | 'reports' | 'all') => {
      const engine = searchEngineRef.current;
      if (engine) {
        if (partition === 'decks' || partition === 'all') {
          engine.updateDecks(getStoredDecks());
        }
        if (partition === 'keeps' || partition === 'all') {
          engine.updateKeeps(getStoredKeeps());
        }
        if (partition === 'reports' || partition === 'all') {
          engine.updateReports(getStoredReports());
        }
      }
      setSearchIndexVersion((v) => v + 1);
    },
    []
  );

  // Apply & persist display mode changes
  useEffect(() => {
    applyDisplayMode(displayMode);
    saveDisplayMode(displayMode);
  }, [displayMode]);

  useEffect(() => {
    refreshDecks();
    return () => {
      toastTimersRef.current.forEach((timerId) => clearTimeout(timerId));
      toastTimersRef.current.clear();
    };
  }, []);

  // Global keyboard shortcuts for Search (Ctrl+K, Cmd+K, or `/` outside editable inputs)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setIsSearchOpen((prev) => {
          if (!prev) getSearchEngine();
          return !prev;
        });
        return;
      }

      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const isEditable =
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement ||
          Boolean(target?.isContentEditable);
        if (!isEditable && !isSettingsOpen && !isSearchOpen) {
          e.preventDefault();
          getSearchEngine();
          setIsSearchOpen(true);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [getSearchEngine, isSettingsOpen, isSearchOpen]);

  const refreshDecks = () => {
    const loaded = getStoredDecks();
    setDecks(loaded);

    const activeId = getActiveDeckId();
    const matched = loaded.find((d) => d.id === activeId) || loaded[0] || null;
    setActiveDeck(matched);
    syncSearchPartition('decks');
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

  const handleOpenSearch = () => {
    getSearchEngine();
    setIsSearchOpen(true);
  };

  const handleSelectDeck = (deck: QuizDeck, startQuestionIndex = 0) => {
    setActiveDeck(deck);
    setActiveDeckId(deck.id);
    setSessionReport(null);
    setInitialQuestionIndex(startQuestionIndex);
    setQuizSessionNonce((n) => n + 1);
    setIsQuizInProgress(true);
    setActiveTab('quiz');
    showToast(`Deck "${deck.title}" loaded for Live Quiz!`, 'info');
  };

  const handleFinishQuiz = (report: SessionReport) => {
    setSessionReport(report);
    setIsQuizInProgress(false);
    syncSearchPartition('all');
  };

  const handleRetakeQuiz = () => {
    setSessionReport(null);
    setInitialQuestionIndex(0);
    setQuizSessionNonce((n) => n + 1);
    setIsQuizInProgress(true);
  };

  const handleBackToStudio = () => {
    setIsQuizInProgress(false);
    setSessionReport(null);
    setActiveTab('studio');
  };

  const handleSearchResultSelect = (item: SearchIndexItem) => {
    const meta = item.metadata;
    if (!meta) return;

    if (meta.openSettings) {
      setIsSettingsOpen(true);
      return;
    }

    if (item.type === 'deck' && meta.deckId) {
      const targetDeck = getStoredDecks().find((d) => d.id === meta.deckId);
      if (targetDeck) {
        handleSelectDeck(targetDeck, 0);
      } else {
        showToast('That deck is no longer available.', 'error');
        syncSearchPartition('decks');
      }
      return;
    }

    if (item.type === 'question' && meta.deckId) {
      const targetDeck = getStoredDecks().find((d) => d.id === meta.deckId);
      if (targetDeck) {
        const idx =
          typeof meta.questionIndex === 'number' &&
          meta.questionIndex >= 0 &&
          meta.questionIndex < targetDeck.questions.length
            ? meta.questionIndex
            : 0;
        handleSelectDeck(targetDeck, idx);
      } else {
        showToast('Parent deck for that question was deleted.', 'error');
        syncSearchPartition('decks');
      }
      return;
    }

    if (item.type === 'keep' && meta.keepId) {
      setHighlightedKeepId(meta.keepId);
      setVaultRefreshKey((k) => k + 1);
      setActiveTab('vault');
      return;
    }

    if (item.type === 'report' && meta.reportId) {
      const targetReport = getStoredReports().find((r) => r.id === meta.reportId);
      if (targetReport) {
        const targetDeck =
          getStoredDecks().find((d) => d.id === targetReport.deckId) || activeDeck;
        if (targetDeck) {
          setActiveDeck(targetDeck);
          setActiveDeckId(targetDeck.id);
        }
        setSessionReport(targetReport);
        setIsQuizInProgress(false);
        setActiveTab('quiz');
      } else {
        showToast('That report is no longer available.', 'error');
        syncSearchPartition('reports');
      }
      return;
    }

    if (meta.tab === 'studio' && meta.studioSubTab) {
      setStudioSubTabRequest({ tab: meta.studioSubTab, nonce: Date.now() });
    }

    if (meta.tab) {
      setActiveTab(meta.tab);
      if (meta.tab === 'quiz' && !isQuizInProgress && activeDeck && !sessionReport) {
        setIsQuizInProgress(true);
      }
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-base)] text-[var(--text-primary)] flex flex-col overflow-x-clip">
      {/* Persistent Utility Header */}
      <Header
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          if (tab !== 'vault') setHighlightedKeepId(null);
          if (tab === 'quiz' && !isQuizInProgress && activeDeck && !sessionReport) {
            setIsQuizInProgress(true);
          }
        }}
        activeDeck={activeDeck}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenSearch={handleOpenSearch}
        searchButtonRef={searchButtonRef}
        displayMode={displayMode}
        onDisplayModeChange={setDisplayMode}
        isQuizInProgress={isQuizInProgress}
      />

      {/* Responsive Centered Main Container (Portrait -> Landscape -> Desktop up to 1120px) */}
      <main className="flex-1 w-full max-w-[1120px] mx-auto safe-area-inline safe-area-bottom py-4 sm:py-5">
        {activeTab === 'studio' && (
          <StudioView
            decks={decks}
            onSelectDeck={(deck) => handleSelectDeck(deck, 0)}
            onRefreshDecks={refreshDecks}
            onShowToast={showToast}
            requestedSubTab={studioSubTabRequest}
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
                  onReportSaved={() => syncSearchPartition('all')}
                />
              ) : (
                <QuizPlayer
                  key={`${activeDeck.id}-${quizSessionNonce}`}
                  deck={activeDeck}
                  initialQuestionIndex={initialQuestionIndex}
                  isSearchOpen={isSearchOpen}
                  onFinishQuiz={handleFinishQuiz}
                  onShowToast={showToast}
                  onKeepPersisted={() => {
                    setVaultRefreshKey((k) => k + 1);
                    syncSearchPartition('keeps');
                  }}
                />
              )
            ) : (
              <div className="p-8 text-center text-[var(--text-muted)] flex flex-col items-center gap-3">
                <p className="font-serif text-sm">No active deck selected.</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('studio')}
                  className="px-4 py-2 bg-[var(--accent-primary)] text-[var(--text-on-accent)] rounded-lg text-xs font-mono font-medium touch-press"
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
            highlightedKeepId={highlightedKeepId}
            refreshKey={vaultRefreshKey}
            onKeepsChanged={() => syncSearchPartition('keeps')}
          />
        )}
      </main>

      {/* Global Search, Settings & Toasts */}
      <SearchModal
        isOpen={isSearchOpen}
        engine={getSearchEngine()}
        indexVersion={searchIndexVersion}
        returnFocusRef={searchButtonRef}
        onClose={() => setIsSearchOpen(false)}
        onSelectResult={handleSearchResultSelect}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onShowToast={showToast}
        onBackupRestored={() => {
          refreshDecks();
          setVaultRefreshKey((k) => k + 1);
          syncSearchPartition('all');
        }}
      />

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
