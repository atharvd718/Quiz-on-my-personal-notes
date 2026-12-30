import React, { useState, useEffect, useRef } from 'react';
import {
  Pause,
  Play,
  Mic,
  Clock,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Lightbulb,
  AlertTriangle,
  Eye,
  ShieldAlert,
} from 'lucide-react';
import {
  QuizDeck,
  QuizQuestion,
  QuestionAttempt,
  RecallKeep,
  SessionReport,
} from '../types/quiz';
import { VoiceKeepRecorder } from './VoiceKeepRecorder';
import { computeQuestionTiming } from '../utils/quizTiming';

interface QuizPlayerProps {
  deck: QuizDeck;
  initialQuestionIndex?: number;
  isSearchOpen?: boolean;
  onFinishQuiz: (report: SessionReport) => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info') => void;
  onKeepPersisted?: () => void;
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({
  deck,
  initialQuestionIndex = 0,
  isSearchOpen = false,
  onFinishQuiz,
  onShowToast,
  onKeepPersisted,
}) => {
  const safeInitialIndex =
    initialQuestionIndex >= 0 && initialQuestionIndex < deck.questions.length
      ? initialQuestionIndex
      : 0;

  const [currentIndex, setCurrentIndex] = useState(safeInitialIndex);
  const currentQuestion: QuizQuestion | undefined =
    deck.questions[currentIndex] || deck.questions[0];

  // Single source of truth for question timing
  const [activeSeconds, setActiveSeconds] = useState(0);
  const { recommendedSeconds, timeRemaining, isOvertime, overtimeSeconds } =
    computeQuestionTiming(currentQuestion?.recommended_seconds || 45, activeSeconds);

  // Pause-to-Recall Mode
  const [isPaused, setIsPaused] = useState(false);
  const [recallPauseSeconds, setRecallPauseSeconds] = useState(0);

  // Answer states
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);

  // Voice Keep modal state
  const [isKeepModalOpen, setIsKeepModalOpen] = useState(false);
  const [currentQuestionKeeps, setCurrentQuestionKeeps] = useState<RecallKeep[]>([]);
  const [allSessionKeeps, setAllSessionKeeps] = useState<RecallKeep[]>([]);

  // Attempts accumulator
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);

  // Timers & guards
  const questionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pauseTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hasFinishedRef = useRef(false);

  // Initialize per-question state
  useEffect(() => {
    if (!currentQuestion) return;
    setActiveSeconds(0);
    setIsPaused(false);
    setRecallPauseSeconds(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setCurrentQuestionKeeps([]);
  }, [currentIndex, currentQuestion]);

  // Main question elapsed timer
  useEffect(() => {
    if (isPaused || isAnswered || !currentQuestion) {
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
      return;
    }

    questionTimerRef.current = setInterval(() => {
      setActiveSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
    };
  }, [isPaused, isAnswered, currentQuestion]);

  // Pause-to-Recall stopwatch
  useEffect(() => {
    if (!isPaused) {
      if (pauseTimerRef.current) clearInterval(pauseTimerRef.current);
      return;
    }

    pauseTimerRef.current = setInterval(() => {
      setRecallPauseSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      if (pauseTimerRef.current) clearInterval(pauseTimerRef.current);
    };
  }, [isPaused]);

  const togglePause = () => {
    if (isAnswered) return;
    setIsPaused((prev) => !prev);
  };

  const handleSelectOption = (index: number) => {
    if (isAnswered || isPaused || !currentQuestion) return;

    setSelectedOption(index);
    setIsAnswered(true);

    const isCorrect = index === currentQuestion.correct_index;
    if (isCorrect) {
      onShowToast('Correct recall! 🎯', 'success');
    } else {
      onShowToast('Nuance missed — review the [TRICK] below!', 'error');
    }
  };

  const handleSaveKeep = (keep: RecallKeep) => {
    setCurrentQuestionKeeps((prev) => [...prev, keep]);
    setAllSessionKeeps((prev) => [...prev, keep]);
    onKeepPersisted?.();
    onShowToast('Voice Keep recorded!', 'success');
  };

  const handleNextQuestion = () => {
    if (!currentQuestion || hasFinishedRef.current) return;

    const attempt: QuestionAttempt = {
      questionId: currentQuestion.id,
      selectedOption,
      isCorrect: selectedOption === currentQuestion.correct_index,
      activeSeconds,
      overtimeSeconds,
      recallPauseSeconds,
      keepsRecorded: currentQuestionKeeps,
    };

    const nextAttempts = [...attempts, attempt];
    setAttempts(nextAttempts);

    if (currentIndex + 1 < deck.questions.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      hasFinishedRef.current = true;
      finishSession(nextAttempts);
    }
  };

  const finishSession = (finalAttempts: QuestionAttempt[]) => {
    const correctCount = finalAttempts.filter((a) => a.isCorrect).length;
    const totalQ = deck.questions.length;
    const accuracy = totalQ > 0 ? Math.round((correctCount / totalQ) * 100) : 0;

    const totalActive = finalAttempts.reduce((acc, a) => acc + a.activeSeconds, 0);
    const totalOvertime = finalAttempts.reduce((acc, a) => acc + a.overtimeSeconds, 0);
    const totalPause = finalAttempts.reduce((acc, a) => acc + a.recallPauseSeconds, 0);

    const report: SessionReport = {
      id: `report-${Date.now()}`,
      deckId: deck.id,
      deckTitle: deck.title,
      completedAt: Date.now(),
      totalQuestions: totalQ,
      correctAnswers: correctCount,
      accuracyPercentage: accuracy,
      totalActiveSeconds: totalActive,
      totalOvertimeSeconds: totalOvertime,
      totalRecallPauseSeconds: totalPause,
      attempts: finalAttempts,
      allKeeps: allSessionKeeps,
    };

    onFinishQuiz(report);
  };

  // Ref holds latest shortcut handlers so keydown listener attaches once with zero stale closures
  const shortcutRef = useRef({
    isPaused,
    isAnswered,
    isKeepModalOpen,
    isSearchOpen,
    togglePause,
    handleNextQuestion,
    handleSelectOption,
  });
  shortcutRef.current = {
    isPaused,
    isAnswered,
    isKeepModalOpen,
    isSearchOpen,
    togglePause,
    handleNextQuestion,
    handleSelectOption,
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const state = shortcutRef.current;
      if (state.isSearchOpen || state.isKeepModalOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        state.togglePause();
        return;
      }

      if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        setIsKeepModalOpen(true);
        return;
      }

      if (e.key === 'Enter' && state.isAnswered) {
        e.preventDefault();
        state.handleNextQuestion();
        return;
      }

      if (!state.isAnswered && !state.isPaused) {
        if (e.key === '1' || e.key === 'a' || e.key === 'A') state.handleSelectOption(0);
        else if (e.key === '2' || e.key === 'b' || e.key === 'B') state.handleSelectOption(1);
        else if (e.key === '3' || e.key === 'c' || e.key === 'C') state.handleSelectOption(2);
        else if (e.key === '4' || e.key === 'd' || e.key === 'D') state.handleSelectOption(3);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!currentQuestion) {
    return (
      <div className="p-8 text-center text-[var(--text-muted)] font-serif text-sm">
        This deck has no questions yet.
      </div>
    );
  }

  const formatClock = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getTagColorClass = (tag: string) => {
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
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-4 pb-20">
      {/* HEADER TELEMETRY BAR */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-3.5 hard-shadow flex flex-wrap items-center justify-between gap-2">
        {/* Progress pill & Tag */}
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)] tabular-nums">
            Q {String(currentIndex + 1).padStart(2, '0')} / {String(deck.questions.length).padStart(2, '0')}
          </span>
          <span
            className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded border ${getTagColorClass(
              currentQuestion.tag
            )}`}
          >
            [{currentQuestion.tag}]
          </span>
        </div>

        {/* Dual-State Clock */}
        <div className="flex items-center gap-2">
          {isOvertime ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--status-danger-bg)] border border-[var(--status-danger)] text-[var(--status-danger)] font-mono font-bold text-xs tabular-nums animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>+{formatClock(overtimeSeconds)} Overtime</span>
            </div>
          ) : (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono font-bold text-xs tabular-nums transition-colors ${
                timeRemaining <= 10
                  ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-subtle)]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>{formatClock(timeRemaining)}</span>
            </div>
          )}

          {/* Pause-to-Recall Toggle */}
          {!isAnswered && (
            <button
              type="button"
              onClick={togglePause}
              title={isPaused ? 'Resume Quiz (Spacebar)' : 'Pause to Recall (Spacebar)'}
              className={`px-2.5 py-1.5 rounded-md border hard-shadow-sm touch-press transition-all flex items-center gap-1 text-xs font-mono font-medium ${
                isPaused
                  ? 'bg-[var(--status-success)] text-[var(--text-on-accent)] border-[var(--status-success)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span className="hidden sm:inline">Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span className="hidden sm:inline">Pause</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* PAUSE STATUS BANNER */}
      {isPaused && (
        <div className="p-3 rounded-lg bg-[var(--tag-trick-bg)] border border-[var(--tag-trick-text)] text-[var(--tag-trick-text)] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--tag-trick-text)] animate-ping" />
            <span>
              Recall Pause Active: <strong>{formatClock(recallPauseSeconds)}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsKeepModalOpen(true)}
            className="px-2.5 py-1 bg-[var(--tag-trick-text)] text-[var(--text-on-accent)] rounded text-[11px] font-bold touch-press flex items-center gap-1"
          >
            <Mic className="w-3 h-3" />
            <span>Speak Aloud (V)</span>
          </button>
        </div>
      )}

      {/* QUESTION PROMPT CARD */}
      <div className="bg-[var(--bg-surface)] border-2 border-[var(--border-strong)] rounded-xl p-5 hard-shadow flex flex-col gap-3">
        <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center justify-between">
          <span>Active Retrieval Target</span>
          <span>Rec. Time: {recommendedSeconds}s</span>
        </div>
        <h3 className="font-serif font-bold text-lg sm:text-xl text-[var(--text-primary)] leading-relaxed select-text">
          {currentQuestion.question}
        </h3>
      </div>

      {/* MCQ OPTIONS & ANTI-HINT CURTAIN CONTAINER */}
      <div className="relative">
        {isPaused && (
          <div className="absolute inset-0 z-20 backdrop-blur-md bg-[var(--bg-surface)]/85 border-2 border-dashed border-[var(--tag-trick-text)] rounded-xl flex flex-col items-center justify-center p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-[var(--tag-trick-bg)] border border-[var(--tag-trick-text)] flex items-center justify-center text-[var(--tag-trick-text)] mb-2 hard-shadow-sm">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h4 className="font-serif font-bold text-base text-[var(--text-primary)] mb-1">
              Recall Mode Active
            </h4>
            <p className="text-xs text-[var(--text-muted)] max-w-xs font-serif leading-relaxed mb-4">
              Reconstruct the concept, formulas, and your <strong>[{currentQuestion.tag}]</strong> purely from memory before looking at passive multiple-choice hints.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setIsKeepModalOpen(true)}
                className="px-3.5 py-2 bg-[var(--tag-trick-text)] text-[var(--text-on-accent)] rounded-lg text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Dictate Thought (V)</span>
              </button>
              <button
                type="button"
                onClick={togglePause}
                className="px-3.5 py-2 bg-[var(--bg-base)] border border-[var(--border-strong)] text-[var(--text-primary)] rounded-lg text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Reveal Options (Space)</span>
              </button>
            </div>
          </div>
        )}

        <div
          aria-hidden={isPaused}
          className={`grid grid-cols-1 gap-2.5 transition-all ${
            isPaused ? 'filter blur-sm select-none pointer-events-none opacity-40' : ''
          }`}
        >
          {currentQuestion.options.map((option, idx) => {
            const letter = String.fromCharCode(65 + idx);
            const isSelected = selectedOption === idx;
            const isCorrect = idx === currentQuestion.correct_index;

            let cardStyle =
              'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]';

            if (isAnswered) {
              if (isCorrect) {
                cardStyle =
                  'bg-[var(--status-success-bg)] border-2 border-[var(--status-success)] text-[var(--text-primary)] font-semibold';
              } else if (isSelected && !isCorrect) {
                cardStyle =
                  'bg-[var(--status-danger-bg)] border-2 border-[var(--status-danger)] text-[var(--text-primary)]';
              } else {
                cardStyle =
                  'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)] opacity-65';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={isAnswered || isPaused}
                onClick={() => handleSelectOption(idx)}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all hard-shadow-sm touch-press ${cardStyle}`}
              >
                <span
                  className={`w-6 h-6 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 border ${
                    isAnswered && isCorrect
                      ? 'bg-[var(--status-success)] text-[var(--text-on-accent)] border-[var(--status-success)]'
                      : isAnswered && isSelected && !isCorrect
                      ? 'bg-[var(--status-danger)] text-[var(--text-on-accent)] border-[var(--status-danger)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-strong)]'
                  }`}
                >
                  {letter}
                </span>

                <span className="flex-1 text-sm font-sans leading-relaxed pt-0.5">
                  {option}
                </span>

                {isAnswered && isCorrect && (
                  <CheckCircle2 className="w-5 h-5 text-[var(--status-success)] shrink-0 mt-0.5" />
                )}
                {isAnswered && isSelected && !isCorrect && (
                  <XCircle className="w-5 h-5 text-[var(--status-danger)] shrink-0 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* POST-ANSWER FEEDBACK CALLOUTS */}
      {isAnswered && (
        <div className="flex flex-col gap-3">
          {currentQuestion.trick_hint && (
            <div className="p-4 rounded-xl bg-[var(--tag-trick-bg)] border-2 border-[var(--tag-trick-text)] hard-shadow flex flex-col gap-1.5 text-[var(--text-primary)]">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[var(--tag-trick-text)]">
                <Lightbulb className="w-4 h-4" />
                <span>AUTHOR'S [{currentQuestion.tag}] TRICK &amp; MNEMONIC</span>
              </div>
              <p className="font-serif text-sm leading-relaxed italic text-[var(--text-primary)]">
                {currentQuestion.trick_hint}
              </p>
            </div>
          )}

          <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] hard-shadow flex flex-col gap-1.5 text-[var(--text-primary)]">
            <span className="text-xs font-mono font-bold text-[var(--text-muted)]">
              PEDAGOGICAL EXPLANATION:
            </span>
            <p className="text-xs sm:text-sm font-sans text-[var(--text-primary)] leading-relaxed">
              {currentQuestion.explanation}
            </p>
          </div>

          {currentQuestionKeeps.length > 0 && (
            <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--tag-trick-text)] text-xs font-mono flex flex-col gap-1">
              <span className="font-bold text-[var(--tag-trick-text)]">
                Captured Voice Keeps ({currentQuestionKeeps.length}):
              </span>
              {currentQuestionKeeps.map((k) => (
                <p key={k.id} className="text-[var(--text-muted)] font-sans italic">
                  "{k.transcriptText}"
                </p>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsKeepModalOpen(true)}
              className="px-3.5 py-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-mono font-medium flex items-center gap-2 hard-shadow-sm touch-press hover:bg-[var(--bg-elevated)]"
            >
              <Mic className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>Record Post-Answer Keep (V)</span>
            </button>

            <button
              type="button"
              onClick={handleNextQuestion}
              className="px-5 py-2.5 rounded-lg bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-mono font-bold flex items-center gap-2 hard-shadow touch-press hover:opacity-90 transition-opacity ml-auto"
            >
              <span>
                {currentIndex + 1 < deck.questions.length
                  ? 'Next Question (Enter)'
                  : 'Complete & View Synthesis'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* VOICE KEEP RECORDER MODAL */}
      {isKeepModalOpen && (
        <VoiceKeepRecorder
          deckId={deck.id}
          deckTitle={deck.title}
          questionId={currentQuestion.id}
          questionText={currentQuestion.question}
          tag={currentQuestion.tag}
          phase={isAnswered ? 'post_answer' : 'during_pause'}
          recallPauseSeconds={recallPauseSeconds}
          onSaveKeep={handleSaveKeep}
          onClose={() => setIsKeepModalOpen(false)}
        />
      )}

      {/* Floating Bottom Mic Shortcut Pill */}
      {!isKeepModalOpen && !isSearchOpen && (
        <div className="fixed bottom-4 right-4 sm:right-8 z-30 safe-area-bottom">
          <button
            type="button"
            onClick={() => setIsKeepModalOpen(true)}
            title="Speak & Store Keep (V key)"
            aria-label="Record spoken voice keep"
            className="min-h-[48px] px-4 py-2.5 bg-[var(--accent-primary)] text-[var(--text-on-accent)] rounded-full hard-shadow flex items-center gap-2 text-xs font-mono font-bold touch-press border border-[var(--border-strong)] hover:scale-105 transition-transform"
          >
            <Mic className="w-4 h-4" />
            <span className="hidden sm:inline">Keep (V)</span>
          </button>
        </div>
      )}
    </div>
  );
};
