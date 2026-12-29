import React, { useState, useEffect, useRef } from 'react';
import { Pause, Play, Mic, Clock, ArrowRight, CheckCircle2, XCircle, Lightbulb, AlertTriangle, Eye, ShieldAlert } from 'lucide-react';
import { QuizDeck, QuizQuestion, QuestionAttempt, RecallKeep, SessionReport } from '../types/quiz';
import { VoiceKeepRecorder } from './VoiceKeepRecorder';

interface QuizPlayerProps {
  deck: QuizDeck;
  initialQuestionIndex?: number;
  disabled?: boolean;
  onFinishQuiz: (report: SessionReport) => void;
  onExitQuiz: () => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info') => void;
}

function getSafeIndex(index: number | undefined, length: number): number {
  if (length <= 0) return 0;
  if (typeof index !== 'number' || Number.isNaN(index)) return 0;
  return Math.min(Math.max(0, Math.floor(index)), length - 1);
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({
  deck,
  initialQuestionIndex = 0,
  disabled = false,
  onFinishQuiz,
  onShowToast,
}) => {
  const [currentIndex, setCurrentIndex] = useState(() =>
    getSafeIndex(initialQuestionIndex, deck.questions.length)
  );
  const currentQuestion: QuizQuestion = deck.questions[currentIndex] || deck.questions[0];

  // Timing states
  const [timeRemaining, setTimeRemaining] = useState(currentQuestion?.recommended_seconds || 45);
  const [isOvertime, setIsOvertime] = useState(false);
  const [overtimeSeconds, setOvertimeSeconds] = useState(0);
  const [activeSeconds, setActiveSeconds] = useState(0);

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

  // Timers
  const questionTimerRef = useRef<any>(null);
  const pauseTimerRef = useRef<any>(null);

  // Sync safely if deck or requested initialQuestionIndex changes without remount
  useEffect(() => {
    setCurrentIndex(getSafeIndex(initialQuestionIndex, deck.questions.length));
  }, [deck.id, deck.questions.length, initialQuestionIndex]);

  // Initialize per-question state
  useEffect(() => {
    if (!currentQuestion) return;

    setTimeRemaining(currentQuestion.recommended_seconds || 45);
    setIsOvertime(false);
    setOvertimeSeconds(0);
    setActiveSeconds(0);
    setIsPaused(false);
    setRecallPauseSeconds(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setCurrentQuestionKeeps([]);
  }, [currentIndex, currentQuestion]);

  // Main question countdown & overtime timer
  useEffect(() => {
    if (isPaused || isAnswered) {
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
      return;
    }

    questionTimerRef.current = setInterval(() => {
      setActiveSeconds((prev) => prev + 1);

      setTimeRemaining((prev) => {
        if (prev <= 1) {
          setIsOvertime(true);
          return 0;
        }
        return prev - 1;
      });

      if (isOvertime) {
        setOvertimeSeconds((prev) => prev + 1);
      }
    }, 1000);

    return () => {
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
    };
  }, [isPaused, isAnswered, isOvertime]);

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

  // Keyboard shortcut listener (disabled when Search or Settings overlay is open)
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Never intercept system/browser combos (e.g., Ctrl/Cmd+K, Ctrl/Cmd+V)
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      // Ignore if typing inside an input, textarea, select, or contentEditable
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable
      ) {
        return;
      }

      // Spacebar: Toggle Pause-to-Recall
      if (e.code === 'Space' && !isKeepModalOpen) {
        e.preventDefault();
        togglePause();
        return;
      }

      // V key: Trigger Voice Keep
      if ((e.key === 'v' || e.key === 'V') && !isKeepModalOpen) {
        e.preventDefault();
        setIsKeepModalOpen(true);
        return;
      }

      // Enter: Advance to Next Question (if answered)
      if (e.key === 'Enter' && isAnswered && !isKeepModalOpen) {
        e.preventDefault();
        handleNextQuestion();
        return;
      }

      // 1-4 or A-D: Select Option (if not answered and not paused)
      if (!isAnswered && !isPaused && !isKeepModalOpen) {
        if (e.key === '1' || e.key === 'a' || e.key === 'A') handleSelectOption(0);
        else if (e.key === '2' || e.key === 'b' || e.key === 'B') handleSelectOption(1);
        else if (e.key === '3' || e.key === 'c' || e.key === 'C') handleSelectOption(2);
        else if (e.key === '4' || e.key === 'd' || e.key === 'D') handleSelectOption(3);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, isPaused, isAnswered, isKeepModalOpen, selectedOption]);

  const togglePause = () => {
    if (isAnswered) return;
    setIsPaused((prev) => !prev);
  };

  const handleSelectOption = (index: number) => {
    if (isAnswered || isPaused) return;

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
    onShowToast('Voice Keep recorded!', 'success');
  };

  const handleNextQuestion = () => {
    // Record current attempt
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
      // Completed Quiz!
      finishSession(nextAttempts);
    }
  };

  const finishSession = (finalAttempts: QuestionAttempt[]) => {
    const correctCount = finalAttempts.filter((a) => a.isCorrect).length;
    const totalQ = deck.questions.length;
    const accuracy = Math.round((correctCount / totalQ) * 100);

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

  const formatClock = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getTagColorClass = (tag: string) => {
    switch (tag) {
      case 'TRICK':
        return 'bg-[var(--accent-forest-light)] text-[var(--accent-forest)] border-[var(--accent-forest)]';
      case 'IMP':
        return 'bg-[var(--accent-terracotta-light)] text-[var(--accent-terracotta)] border-[var(--accent-terracotta)]';
      case 'DEF':
        return 'bg-[var(--accent-sapphire-light)] text-[var(--accent-sapphire)] border-[var(--accent-sapphire)]';
      default:
        return 'bg-[var(--accent-plum-light)] text-[var(--accent-plum)] border-[var(--accent-plum)]';
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-16 animate-in fade-in">
      {/* HEADER TELEMETRY BAR */}
      <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-xl p-3.5 hard-shadow flex items-center justify-between gap-2">
        {/* Progress pill & Tag */}
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--ink)] tabular-nums">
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
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--accent-terracotta-light)] border border-[var(--accent-terracotta)] text-[var(--accent-terracotta)] font-mono font-bold text-xs tabular-nums animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>+{formatClock(overtimeSeconds)} Overtime</span>
            </div>
          ) : (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono font-bold text-xs tabular-nums transition-colors ${
                timeRemaining <= 10
                  ? 'bg-[var(--accent-terracotta-light)] text-[var(--accent-terracotta)] border-[var(--accent-terracotta)]'
                  : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--border)]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
              <span>{formatClock(timeRemaining)}</span>
            </div>
          )}

          {/* Pause-to-Recall Toggle */}
          {!isAnswered && (
            <button
              onClick={togglePause}
              title={isPaused ? 'Resume Quiz (Spacebar)' : 'Pause to Recall (Spacebar)'}
              className={`p-1.5 rounded-md border hard-shadow-sm touch-press transition-all flex items-center gap-1 text-xs font-mono font-medium ${
                isPaused
                  ? 'bg-[var(--accent-forest)] text-[var(--on-accent)] border-[var(--accent-forest)]'
                  : 'bg-[var(--surface-card)] text-[var(--ink)] border-[var(--border-strong)] hover:bg-[var(--surface)]'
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
        <div className="p-3 rounded-lg bg-[var(--accent-forest-light)] border border-[var(--accent-forest)] text-[var(--accent-forest)] flex items-center justify-between gap-2 text-xs font-mono animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-forest)] animate-ping" />
            <span>
              Recall Pause Active: <strong>{formatClock(recallPauseSeconds)}</strong>
            </span>
          </div>
          <button
            onClick={() => setIsKeepModalOpen(true)}
            className="px-2.5 py-1 bg-[var(--accent-forest)] text-[var(--on-accent)] rounded text-[11px] font-bold touch-press flex items-center gap-1 shrink-0"
          >
            <Mic className="w-3 h-3" />
            <span>Speak Aloud (V)</span>
          </button>
        </div>
      )}

      {/* QUESTION PROMPT CARD */}
      <div className="bg-[var(--surface-card)] border-2 border-[var(--border-strong)] rounded-xl p-5 hard-shadow flex flex-col gap-3">
        <div className="text-[11px] font-mono text-[var(--ink-muted)] flex items-center justify-between">
          <span>Active Retrieval Target</span>
          <span>Rec. Time: {currentQuestion.recommended_seconds}s</span>
        </div>
        <h3 className="font-serif font-bold text-lg text-[var(--ink)] leading-relaxed select-text">
          {currentQuestion.question}
        </h3>
      </div>

      {/* MCQ OPTIONS & ANTI-HINT CURTAIN CONTAINER */}
      <div className="relative">
        {/* Anti-Hint Frosted Curtain when Paused */}
        {isPaused && (
          <div className="absolute inset-0 z-20 backdrop-blur-md bg-[var(--card-translucent)] border-2 border-dashed border-[var(--accent-forest)] rounded-xl flex flex-col items-center justify-center p-6 text-center animate-in fade-in">
            <div className="w-12 h-12 rounded-full bg-[var(--accent-forest-light)] border border-[var(--accent-forest)] flex items-center justify-center text-[var(--accent-forest)] mb-2 hard-shadow-sm">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h4 className="font-serif font-bold text-base text-[var(--ink)] mb-1">
              Recall Mode Active
            </h4>
            <p className="text-xs text-[var(--ink-muted)] max-w-xs font-serif leading-relaxed mb-4">
              Reconstruct the concept, formulas, and your <strong>[{currentQuestion.tag}]</strong> purely from memory before looking at passive multiple-choice hints.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => setIsKeepModalOpen(true)}
                className="px-3.5 py-2 bg-[var(--accent-forest)] text-[var(--on-accent)] rounded-lg text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Dictate Thought (V)</span>
              </button>
              <button
                onClick={togglePause}
                className="px-3.5 py-2 bg-[var(--canvas)] border border-[var(--border-strong)] text-[var(--ink)] rounded-lg text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Reveal Options (Space)</span>
              </button>
            </div>
          </div>
        )}

        {/* 4 MCQ Option Cards */}
        <div
          className={`grid grid-cols-1 gap-2.5 transition-all ${
            isPaused ? 'filter blur-sm select-none pointer-events-none opacity-40' : ''
          }`}
        >
          {currentQuestion.options.map((option, idx) => {
            const letter = String.fromCharCode(65 + idx); // A, B, C, D
            const isSelected = selectedOption === idx;
            const isCorrect = idx === currentQuestion.correct_index;

            let cardStyle =
              'bg-[var(--surface-card)] border-[var(--border)] text-[var(--ink)] hover:border-[var(--border-strong)] hover:bg-[var(--surface)]';

            if (isAnswered) {
              if (isCorrect) {
                cardStyle =
                  'bg-[var(--accent-forest-light)] border-2 border-[var(--accent-forest)] text-[var(--ink)] font-semibold';
              } else if (isSelected && !isCorrect) {
                cardStyle =
                  'bg-[var(--accent-terracotta-light)] border-2 border-[var(--accent-terracotta)] text-[var(--ink)]';
              } else {
                cardStyle = 'bg-[var(--surface-card)] border-[var(--border)] text-[var(--ink-faint)] opacity-60';
              }
            }

            return (
              <button
                key={idx}
                disabled={isAnswered || isPaused}
                onClick={() => handleSelectOption(idx)}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all hard-shadow-sm touch-press ${cardStyle}`}
              >
                <span
                  className={`w-6 h-6 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 border ${
                    isAnswered && isCorrect
                      ? 'bg-[var(--accent-forest)] text-[var(--on-accent)] border-[var(--accent-forest)]'
                      : isAnswered && isSelected && !isCorrect
                      ? 'bg-[var(--accent-terracotta)] text-[var(--on-accent)] border-[var(--accent-terracotta)]'
                      : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--border-strong)]'
                  }`}
                >
                  {letter}
                </span>

                <span className="flex-1 text-sm font-sans leading-relaxed pt-0.5">
                  {option}
                </span>

                {isAnswered && isCorrect && (
                  <CheckCircle2 className="w-5 h-5 text-[var(--accent-forest)] shrink-0 mt-0.5" />
                )}
                {isAnswered && isSelected && !isCorrect && (
                  <XCircle className="w-5 h-5 text-[var(--accent-terracotta)] shrink-0 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* POST-ANSWER FEEDBACK CALLOUTS */}
      {isAnswered && (
        <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-bottom-2">
          {/* Author's Trick / Mnemonic Callout */}
          {currentQuestion.trick_hint && (
            <div className="p-4 rounded-xl bg-[var(--accent-forest-light)] border-2 border-[var(--accent-forest)] hard-shadow flex flex-col gap-1.5 text-[var(--ink)]">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[var(--accent-forest)]">
                <Lightbulb className="w-4 h-4" />
                <span>AUTHOR'S [{currentQuestion.tag}] TRICK &amp; MNEMONIC</span>
              </div>
              <p className="font-serif text-sm leading-relaxed italic text-[var(--ink)]">
                {currentQuestion.trick_hint}
              </p>
            </div>
          )}

          {/* Explanation Callout */}
          <div className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] hard-shadow flex flex-col gap-1.5 text-[var(--ink)]">
            <span className="text-xs font-mono font-bold text-[var(--ink-muted)]">
              PEDAGOGICAL EXPLANATION:
            </span>
            <p className="text-xs font-sans text-[var(--ink)] leading-relaxed">
              {currentQuestion.explanation}
            </p>
          </div>

          {/* Spoken Keeps Recorded for this Q */}
          {currentQuestionKeeps.length > 0 && (
            <div className="p-3 rounded-lg bg-[var(--surface-card)] border border-[var(--accent-forest)] text-xs font-mono flex flex-col gap-1">
              <span className="font-bold text-[var(--accent-forest)]">
                Captured Voice Keeps ({currentQuestionKeeps.length}):
              </span>
              {currentQuestionKeeps.map((k) => (
                <p key={k.id} className="text-[var(--ink-muted)] font-sans italic">
                  "{k.transcriptText}"
                </p>
              ))}
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              onClick={() => setIsKeepModalOpen(true)}
              className="px-3.5 py-2.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-strong)] text-[var(--ink)] text-xs font-mono font-medium flex items-center gap-2 hard-shadow-sm touch-press hover:bg-[var(--surface)]"
            >
              <Mic className="w-4 h-4 text-[var(--accent-terracotta)]" />
              <span>Record Post-Answer Keep (V)</span>
            </button>

            <button
              onClick={handleNextQuestion}
              className="px-5 py-2.5 rounded-lg bg-[var(--ink)] text-[var(--on-accent)] text-xs font-mono font-bold flex items-center gap-2 hard-shadow touch-press hover:bg-[var(--accent-terracotta)] transition-colors ml-auto"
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
          phase={isPaused ? 'during_pause' : 'post_answer'}
          recallPauseSeconds={recallPauseSeconds}
          onSaveKeep={handleSaveKeep}
          onClose={() => setIsKeepModalOpen(false)}
        />
      )}

      {/* Floating Bottom Mic Shortcut Pill */}
      {!isKeepModalOpen && (
        <div className="fixed bottom-4 right-4 sm:right-8 z-30">
          <button
            onClick={() => setIsKeepModalOpen(true)}
            title="Speak & Store Keep (V key)"
            className="px-3.5 py-2.5 bg-[var(--accent-terracotta)] text-[var(--on-accent)] rounded-full hard-shadow flex items-center gap-2 text-xs font-mono font-bold touch-press border border-[var(--border-strong)] hover:scale-105 transition-transform"
          >
            <Mic className="w-4 h-4" />
            <span className="hidden sm:inline">Keep (V)</span>
          </button>
        </div>
      )}
    </div>
  );
};
