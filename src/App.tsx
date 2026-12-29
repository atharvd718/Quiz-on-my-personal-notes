import React, { Suspense, lazy, useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { StudioView } from './components/StudioView';
import { Toast, ToastMessage, ToastOptions } from './components/Toast';
import { QuizDeck, RecallKeep, SessionReport } from './types/quiz';
import {
  UsageSignal,
  addRecentSearch,
  clearRecentSearches,
  downloadTextFile,
  exportFullBackupJSONAsync,
  formatKeepsAsMarkdown,
  getActiveDeckId,
  getRecentSearches,
  getStoredDecks,
  getStoredKeeps,
  getStoredReports,
  getUsageSignals,
  recordUsageSignal,
  setActiveDeckId,
} from './services/storageService';
import { SearchIndexItem } from './services/searchEngine';

const QuizPlayer = lazy(() =>
  import('./components/QuizPlayer').then((m) => ({ default: m.QuizPlayer }))
);
const SessionSummary = lazy(() =>
  import('./components/SessionSummary').then((m) => ({ default: m.SessionSummary }))
);
const KeepsVault = lazy(() =>
  import('./components/KeepsVault').then((m) => ({ default: m.KeepsVault }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const UniversalSearch = lazy(() =>
  import('./components/UniversalSearch').then((m) => ({ default: m.UniversalSearch }))
);

const ViewLoadingFallback: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="p-8 text-center text-[var(--ink-muted)] font-mono text-xs flex items-center justify-center gap-2">
    <span className="w-3.5 h-3.5 border-2 border-[var(--border-strong)] border-t-transparent rounded-full animate-spin" />
    <span>{label}</span>
  </div>
);

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'studio' | 'quiz' | 'vault'>('studio');
  const [decks, setDecks] = useState<QuizDeck[]>([]);
  const [keeps, setKeeps] = useState<RecallKeep[]>([]);
  const [reports, setReports] = useState<SessionReport[]>([]);
  const [activeDeck, setActiveDeck] = useState<QuizDeck | null>(null);
  const [sessionReport, setSessionReport] = useState<SessionReport | null>(null);
  const [isHistoricalReport, setIsHistoricalReport] = useState(false);
  const [isQuizInProgress, setIsQuizInProgress] = useState(false);
  const [initialQuestionIndex, setInitialQuestionIndex] = useState(0);
  const [quizSessionKey, setQuizSessionKey] = useState(0);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [usageSignals, setUsageSignals] = useState<Record<string, UsageSignal>>({});

  const [studioSubTabRequest, setStudioSubTabRequest] = useState<{
    tab: 'paste' | 'direct_ai';
    nonce: number;
  } | null>(null);
  const [focusedKeepId, setFocusedKeepId] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const refreshSearchData = useCallback(() => {
    setKeeps(getStoredKeeps());
    setReports(getStoredReports());
    setRecentSearches(getRecentSearches());
    setUsageSignals(getUsageSignals());
  }, []);

  const refreshDecks = useCallback(() => {
    const loaded = getStoredDecks();
    setDecks(loaded);

    const activeId = getActiveDeckId();
    const matched = loaded.find((d) => d.id === activeId) || loaded[0] || null;
    setActiveDeck(matched);
    refreshSearchData();
  }, [refreshSearchData]);

  useEffect(() => {
    refreshDecks();
  }, [refreshDecks]);

  // Global Ctrl/Cmd+K shortcut to toggle Universal Search
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => {
          const next = !prev;
          if (next) {
            setIsSettingsOpen(false);
            refreshSearchData();
          }
          return next;
        });
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [refreshSearchData]);

  const dismissToast = useCallback((id: string) => {
    const timerId = toastTimersRef.current.get(id);
    if (timerId) {
      clearTimeout(timerId);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      text: string,
      type: 'success' | 'error' | 'info' = 'info',
      options?: ToastOptions
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
      const durationMs = options?.durationMs ?? 3500;
      setToasts((prev) => [...prev, { id, text, type, action: options?.action }]);
      const timerId = setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
      toastTimersRef.current.set(id, timerId);
    },
    []
  );

  const trackSignal = useCallback((id: string, type: UsageSignal['type']) => {
    setUsageSignals(recordUsageSignal(id, type));
  }, []);

  const handleOpenSearch = useCallback(() => {
    refreshSearchData();
    setIsSettingsOpen(false);
    setIsSearchOpen(true);
  }, [refreshSearchData]);

  const handleCloseSearch = useCallback(() => {
    setIsSearchOpen(false);
  }, []);

  const handleOpenSettings = useCallback(() => {
    setIsSearchOpen(false);
    setIsSettingsOpen(true);
    trackSignal('settings', 'page');
  }, [trackSignal]);

  const handleCloseSettings = useCallback(() => {
    setIsSettingsOpen(false);
  }, []);

  const handleSelectDeck = useCallback(
    (deck: QuizDeck, startQuestionIndex = 0) => {
      setActiveDeck(deck);
      setActiveDeckId(deck.id);
      setSessionReport(null);
      setIsHistoricalReport(false);
      setInitialQuestionIndex(startQuestionIndex);
      setQuizSessionKey((prev) => prev + 1);
      setIsQuizInProgress(true);
      setActiveTab('quiz');
      trackSignal(deck.id, 'deck');
      if (startQuestionIndex > 0) {
        const targetQ = deck.questions[startQuestionIndex];
        showToast(
          `Jumped to Q${startQuestionIndex + 1}${targetQ ? ` [${targetQ.tag}]` : ''} in "${deck.title}"`,
          'info'
        );
      } else {
        showToast(`Deck "${deck.title}" loaded for Live Quiz!`, 'info');
      }
    },
    [showToast, trackSignal]
  );

  const handleSelectDeckFromStart = useCallback(
    (deck: QuizDeck) => {
      handleSelectDeck(deck, 0);
    },
    [handleSelectDeck]
  );

  const handleFinishQuiz = useCallback(
    (report: SessionReport) => {
      setSessionReport(report);
      setIsHistoricalReport(false);
      setIsQuizInProgress(false);
      setReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)]);
      if (report.allKeeps.length > 0) {
        refreshSearchData();
      }
    },
    [refreshSearchData]
  );

  const handleReportUpdated = useCallback((updatedReport: SessionReport) => {
    setSessionReport(updatedReport);
    setReports((prev) =>
      prev.map((r) => (r.id === updatedReport.id ? updatedReport : r))
    );
  }, []);

  const handleBackToStudio = useCallback(() => {
    setIsQuizInProgress(false);
    setSessionReport(null);
    setIsHistoricalReport(false);
    setInitialQuestionIndex(0);
    setActiveTab('studio');
  }, []);

  const handleRetakeQuiz = useCallback(() => {
    if (!activeDeck || activeDeck.questions.length === 0) {
      showToast('Original deck is no longer available to retake.', 'error');
      handleBackToStudio();
      return;
    }
    setSessionReport(null);
    setIsHistoricalReport(false);
    setInitialQuestionIndex(0);
    setQuizSessionKey((prev) => prev + 1);
    setIsQuizInProgress(true);
  }, [activeDeck, handleBackToStudio, showToast]);

  const handleTabChange = useCallback(
    (tab: 'studio' | 'quiz' | 'vault') => {
      setActiveTab(tab);
      trackSignal(tab, 'page');
      if (tab === 'quiz' && !isQuizInProgress && !sessionReport && activeDeck) {
        setInitialQuestionIndex(0);
        setIsQuizInProgress(true);
      }
      if (tab === 'vault') {
        setKeeps(getStoredKeeps());
      }
    },
    [activeDeck, isQuizInProgress, sessionReport, trackSignal]
  );

  const handleExportBackupTool = useCallback(async () => {
    try {
      const json = await exportFullBackupJSONAsync();
      downloadTextFile(
        `quiz-on-notes-backup-${new Date().toISOString().slice(0, 10)}.json`,
        json,
        'application/json'
      );
      showToast('JSON backup downloaded (SHA-256 verified)!', 'success');
    } catch {
      showToast('Failed to export JSON backup.', 'error');
    }
  }, [showToast]);

  const handleCopyKeepsMarkdownTool = useCallback(async () => {
    const allKeeps = getStoredKeeps();
    const md = formatKeepsAsMarkdown(allKeeps);
    try {
      await navigator.clipboard.writeText(md);
      showToast(
        allKeeps.length > 0
          ? `Copied ${allKeeps.length} keep${allKeeps.length === 1 ? '' : 's'} as Markdown!`
          : 'Vault is empty — copied Markdown header.',
        'success'
      );
    } catch {
      showToast('Could not copy Markdown to clipboard.', 'error');
    }
  }, [showToast]);

  const handleSelectSearchResult = useCallback(
    (item: SearchIndexItem, executedQuery: string) => {
      if (executedQuery.trim()) {
        setRecentSearches(addRecentSearch(executedQuery));
        trackSignal(executedQuery.trim().toLowerCase(), 'search');
      }
      trackSignal(item.signalId, item.type);
      setIsSearchOpen(false);

      const { payload } = item;
      if (payload.kind === 'page') {
        if (payload.tab === 'settings') {
          setIsSettingsOpen(true);
        } else {
          handleTabChange(payload.tab);
        }
        return;
      }

      if (payload.kind === 'deck') {
        const targetDeck = decks.find((d) => d.id === payload.deckId);
        if (targetDeck) {
          handleSelectDeck(targetDeck, 0);
        } else {
          showToast('Deck not found.', 'error');
        }
        return;
      }

      if (payload.kind === 'question') {
        const targetDeck = decks.find((d) => d.id === payload.deckId);
        if (targetDeck) {
          handleSelectDeck(targetDeck, payload.questionIndex);
        } else {
          showToast('Deck for that question was not found.', 'error');
        }
        return;
      }

      if (payload.kind === 'keep') {
        setKeeps(getStoredKeeps());
        setFocusedKeepId(payload.keepId);
        setActiveTab('vault');
        return;
      }

      if (payload.kind === 'report') {
        const targetReport = getStoredReports().find((r) => r.id === payload.reportId);
        if (!targetReport) {
          showToast('Report not found.', 'error');
          return;
        }
        const matchedDeck = decks.find((d) => d.id === targetReport.deckId) || {
          id: targetReport.deckId,
          title: targetReport.deckTitle,
          sourceSummary: 'Archived session report',
          createdAt: new Date(targetReport.completedAt).toISOString(),
          questions: [],
        };
        setActiveDeck(matchedDeck);
        setActiveDeckId(matchedDeck.id);
        setSessionReport(targetReport);
        setIsHistoricalReport(true);
        setIsQuizInProgress(false);
        setActiveTab('quiz');
        showToast(`Opened report for "${targetReport.deckTitle}"`, 'info');
        return;
      }

      if (payload.kind === 'tool') {
        if (payload.toolId === 'paste_json') {
          setStudioSubTabRequest({ tab: 'paste', nonce: Date.now() });
          setActiveTab('studio');
        } else if (payload.toolId === 'direct_ai') {
          setStudioSubTabRequest({ tab: 'direct_ai', nonce: Date.now() });
          setActiveTab('studio');
        } else if (payload.toolId === 'export_backup') {
          void handleExportBackupTool();
        } else if (payload.toolId === 'copy_keeps_md') {
          void handleCopyKeepsMarkdownTool();
        }
      }
    },
    [
      decks,
      handleCopyKeepsMarkdownTool,
      handleExportBackupTool,
      handleSelectDeck,
      handleTabChange,
      showToast,
      trackSignal,
    ]
  );

  const handleExecuteRecentSearch = useCallback((query: string) => {
    setRecentSearches(addRecentSearch(query));
  }, []);

  const handleClearRecentSearches = useCallback(() => {
    clearRecentSearches();
    setRecentSearches([]);
    showToast('Search history cleared.', 'info');
  }, [showToast]);

  const handleClearFocusedKeep = useCallback(() => {
    setFocusedKeepId(null);
  }, []);

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)] flex flex-col justify-between selection:bg-[var(--selection-bg)] transition-colors">
      {/* 9:16 Mobile-First Container with Centered Desktop Archival Framing */}
      <div className="w-full max-w-[480px] mx-auto min-h-dvh bg-[var(--surface-card)] border-x border-[var(--border)] flex flex-col relative shadow-[var(--shell-shadow)] transition-colors">
        {/* Sticky Header (eager) */}
        <Header
          activeTab={activeTab}
          onTabChange={handleTabChange}
          activeDeck={activeDeck}
          onOpenSearch={handleOpenSearch}
          onOpenSettings={handleOpenSettings}
          isQuizInProgress={isQuizInProgress}
        />

        {/* Main Content Area (remains mounted when Search/Settings overlays are open) */}
        <main className="flex-1 px-4 py-4">
          {activeTab === 'studio' && (
            <StudioView
              decks={decks}
              onSelectDeck={handleSelectDeckFromStart}
              onRefreshDecks={refreshDecks}
              onShowToast={showToast}
              requestedSubTab={studioSubTabRequest}
            />
          )}

          {activeTab === 'quiz' && (
            <>
              {activeDeck ? (
                sessionReport ? (
                  <Suspense fallback={<ViewLoadingFallback label="Loading session report..." />}>
                    <SessionSummary
                      report={sessionReport}
                      deck={activeDeck}
                      onRetakeQuiz={handleRetakeQuiz}
                      onBackToStudio={handleBackToStudio}
                      onShowToast={showToast}
                      onReportUpdated={handleReportUpdated}
                      isHistoricalView={isHistoricalReport}
                    />
                  </Suspense>
                ) : (
                  <Suspense fallback={<ViewLoadingFallback label="Loading quiz player..." />}>
                    <QuizPlayer
                      key={`${activeDeck.id}-${quizSessionKey}`}
                      deck={activeDeck}
                      initialQuestionIndex={initialQuestionIndex}
                      disabled={isSearchOpen || isSettingsOpen}
                      onFinishQuiz={handleFinishQuiz}
                      onExitQuiz={handleBackToStudio}
                      onShowToast={showToast}
                    />
                  </Suspense>
                )
              ) : (
                <div className="p-8 text-center text-[var(--ink-muted)] flex flex-col items-center gap-3">
                  <p className="font-serif text-sm">No active deck selected.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('studio')}
                    className="px-4 py-2 bg-[var(--ink)] text-[var(--on-accent)] rounded-lg text-xs font-mono font-medium touch-press"
                  >
                    Go to Studio &amp; Choose Deck
                  </button>
                </div>
              )}
            </>
          )}

          {activeTab === 'vault' && (
            <Suspense fallback={<ViewLoadingFallback label="Loading Keeps Vault..." />}>
              <KeepsVault
                decks={decks}
                onSelectDeck={handleSelectDeckFromStart}
                onShowToast={showToast}
                focusedKeepId={focusedKeepId}
                onClearFocusedKeep={handleClearFocusedKeep}
              />
            </Suspense>
          )}
        </main>
      </div>

      {/* Lazy-mounted Global Overlays & Toasts */}
      {isSearchOpen && (
        <Suspense fallback={null}>
          <UniversalSearch
            isOpen={isSearchOpen}
            onClose={handleCloseSearch}
            decks={decks}
            keeps={keeps}
            reports={reports}
            activeDeckId={activeDeck?.id || null}
            recentSearches={recentSearches}
            usageSignals={usageSignals}
            onSelectResult={handleSelectSearchResult}
            onExecuteRecentSearch={handleExecuteRecentSearch}
            onClearRecentSearches={handleClearRecentSearches}
          />
        </Suspense>
      )}

      {isSettingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            isOpen={isSettingsOpen}
            onClose={handleCloseSettings}
            onShowToast={showToast}
          />
        </Suspense>
      )}

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
