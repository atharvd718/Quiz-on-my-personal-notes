import React, { useState, useEffect, useRef } from 'react';
import { Pause, Play, Mic, Clock, ArrowRight, CheckCircle2, XCircle, Lightbulb, AlertTriangle, Eye, ShieldAlert } from 'lucide-react';
import { QuizDeck, QuizQuestion, QuestionAttempt, RecallKeep, SessionReport } from '../types/quiz';
import { VoiceKeepRecorder } from './VoiceKeepRecorder';
import { computeQuestionTiming } from '../utils/quizTiming';

interface QuizPlayerProps {
  deck: QuizDeck;
  onFinishQuiz: (report: SessionReport) => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info') => void;
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({
  deck,
  onFinishQuiz,
  onShowToast,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const currentQuestion: QuizQuestion | undefined = deck.questions[currentIndex] || deck.questions[0];

  // Single source of truth for question timing (derived countdown & overtime prevent drift/flicker)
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

  // Main question elapsed timer (countdown & overtime derived cleanly from activeSeconds)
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
    onShowToast('Voice Keep recorded!', 'success');
  };

  const handleNextQuestion = () => {
    if (!currentQuestion || hasFinishedRef.current) return;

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
    togglePause,
    handleNextQuestion,
    handleSelectOption,
  });
  shortcutRef.current = {
    isPaused,
    isAnswered,
    isKeepModalOpen,
    togglePause,
    handleNextQuestion,
    handleSelectOption,
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing inside an input or textarea (like the voice keep modal)
      // or when browser modifier shortcuts (Ctrl/Cmd/Alt + key) are pressed
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      const state = shortcutRef.current;

      // Spacebar: Toggle Pause-to-Recall
      if (e.code === 'Space' && !state.isKeepModalOpen) {
        e.preventDefault();
        state.togglePause();
        return;
      }

      // V key: Trigger Voice Keep
      if ((e.key === 'v' || e.key === 'V') && !state.isKeepModalOpen) {
        e.preventDefault();
        setIsKeepModalOpen(true);
        return;
      }

      // Enter: Advance to Next Question (if answered)
      if (e.key === 'Enter' && state.isAnswered && !state.isKeepModalOpen) {
        e.preventDefault();
        state.handleNextQuestion();
        return;
      }

      // 1-4 or A-D: Select Option (if not answered and not paused)
      if (!state.isAnswered && !state.isPaused && !state.isKeepModalOpen) {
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
      <div className="p-8 text-center text-[#5C5852] font-serif text-sm">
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
        return 'bg-[#EBF3EA] text-[#2D5A27] border-[#2D5A27]';
      case 'IMP':
        return 'bg-[#F8EBE8] text-[#C84B31] border-[#C84B31]';
      case 'DEF':
        return 'bg-[#E9F1F7] text-[#1D5C8A] border-[#1D5C8A]';
      default:
        return 'bg-[#F4EEF7] text-[#674375] border-[#674375]';
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-16 animate-in fade-in">
      {/* HEADER TELEMETRY BAR */}
      <div className="bg-[#FAF8F5] border border-[#DCD5C7] rounded-xl p-3.5 hard-shadow flex items-center justify-between gap-2">
        {/* Progress pill & Tag */}
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-[#F2ECE1] border border-[#1A1917] text-[#1A1917] tabular-nums">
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
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F8EBE8] border border-[#C84B31] text-[#C84B31] font-mono font-bold text-xs tabular-nums animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>+{formatClock(overtimeSeconds)} Overtime</span>
            </div>
          ) : (
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono font-bold text-xs tabular-nums transition-colors ${
                timeRemaining <= 10
                  ? 'bg-[#F8EBE8] text-[#C84B31] border-[#C84B31]'
                  : 'bg-[#F2ECE1] text-[#1A1917] border-[#DCD5C7]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-[#5C5852]" />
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
                  ? 'bg-[#2D5A27] text-[#FAF8F5] border-[#2D5A27]'
                  : 'bg-[#FAF8F5] text-[#1A1917] border-[#1A1917] hover:bg-[#F2ECE1]'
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
        <div className="p-3 rounded-lg bg-[#EBF3EA] border border-[#2D5A27] text-[#2D5A27] flex items-center justify-between text-xs font-mono animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2D5A27] animate-ping" />
            <span>
              Recall Pause Active: <strong>{formatClock(recallPauseSeconds)}</strong>
            </span>
          </div>
          <button
            onClick={() => setIsKeepModalOpen(true)}
            className="px-2.5 py-1 bg-[#2D5A27] text-[#FAF8F5] rounded text-[11px] font-bold touch-press flex items-center gap-1"
          >
            <Mic className="w-3 h-3" />
            <span>Speak Aloud (V)</span>
          </button>
        </div>
      )}

      {/* QUESTION PROMPT CARD */}
      <div className="bg-[#FAF8F5] border-2 border-[#1A1917] rounded-xl p-5 hard-shadow flex flex-col gap-3">
        <div className="text-[11px] font-mono text-[#5C5852] flex items-center justify-between">
          <span>Active Retrieval Target</span>
          <span>Rec. Time: {recommendedSeconds}s</span>
        </div>
        <h3 className="font-serif font-bold text-lg text-[#1A1917] leading-relaxed select-text">
          {currentQuestion.question}
        </h3>
      </div>

      {/* MCQ OPTIONS & ANTI-HINT CURTAIN CONTAINER */}
      <div className="relative">
        {/* Anti-Hint Frosted Curtain when Paused */}
        {isPaused && (
          <div className="absolute inset-0 z-20 backdrop-blur-md bg-[#FAF8F5]/85 border-2 border-dashed border-[#2D5A27] rounded-xl flex flex-col items-center justify-center p-6 text-center animate-in fade-in">
            <div className="w-12 h-12 rounded-full bg-[#EBF3EA] border border-[#2D5A27] flex items-center justify-center text-[#2D5A27] mb-2 hard-shadow-sm">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h4 className="font-serif font-bold text-base text-[#1A1917] mb-1">
              Recall Mode Active
            </h4>
            <p className="text-xs text-[#5C5852] max-w-xs font-serif leading-relaxed mb-4">
              Reconstruct the concept, formulas, and your <strong>[{currentQuestion.tag}]</strong> purely from memory before looking at passive multiple-choice hints.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => setIsKeepModalOpen(true)}
                className="px-3.5 py-2 bg-[#2D5A27] text-[#FAF8F5] rounded-lg text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Dictate Thought (V)</span>
              </button>
              <button
                onClick={togglePause}
                className="px-3.5 py-2 bg-[#F9F7F4] border border-[#1A1917] text-[#1A1917] rounded-lg text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Reveal Options (Space)</span>
              </button>
            </div>
          </div>
        )}

        {/* 4 MCQ Option Cards */}
        <div
          aria-hidden={isPaused}
          className={`grid grid-cols-1 gap-2.5 transition-all ${
            isPaused ? 'filter blur-sm select-none pointer-events-none opacity-40' : ''
          }`}
        >
          {currentQuestion.options.map((option, idx) => {
            const letter = String.fromCharCode(65 + idx); // A, B, C, D
            const isSelected = selectedOption === idx;
            const isCorrect = idx === currentQuestion.correct_index;

            let cardStyle =
              'bg-[#FAF8F5] border-[#DCD5C7] text-[#1A1917] hover:border-[#1A1917] hover:bg-[#F2ECE1]';

            if (isAnswered) {
              if (isCorrect) {
                cardStyle =
                  'bg-[#EBF3EA] border-2 border-[#2D5A27] text-[#1A1917] font-semibold';
              } else if (isSelected && !isCorrect) {
                cardStyle =
                  'bg-[#F8EBE8] border-2 border-[#C84B31] text-[#1A1917]';
              } else {
                cardStyle = 'bg-[#FAF8F5] border-[#DCD5C7] text-[#8E8980] opacity-60';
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
                      ? 'bg-[#2D5A27] text-[#FAF8F5] border-[#2D5A27]'
                      : isAnswered && isSelected && !isCorrect
                      ? 'bg-[#C84B31] text-[#FAF8F5] border-[#C84B31]'
                      : 'bg-[#F2ECE1] text-[#1A1917] border-[#1A1917]'
                  }`}
                >
                  {letter}
                </span>

                <span className="flex-1 text-sm font-sans leading-relaxed pt-0.5">
                  {option}
                </span>

                {isAnswered && isCorrect && (
                  <CheckCircle2 className="w-5 h-5 text-[#2D5A27] shrink-0 mt-0.5" />
                )}
                {isAnswered && isSelected && !isCorrect && (
                  <XCircle className="w-5 h-5 text-[#C84B31] shrink-0 mt-0.5" />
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
            <div className="p-4 rounded-xl bg-[#EBF3EA] border-2 border-[#2D5A27] hard-shadow flex flex-col gap-1.5 text-[#1A1917]">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#2D5A27]">
                <Lightbulb className="w-4 h-4" />
                <span>AUTHOR'S [{currentQuestion.tag}] TRICK &amp; MNEMONIC</span>
              </div>
              <p className="font-serif text-sm leading-relaxed italic text-[#1A1917]">
                {currentQuestion.trick_hint}
              </p>
            </div>
          )}

          {/* Explanation Callout */}
          <div className="p-4 rounded-xl bg-[#F2ECE1] border border-[#1A1917] hard-shadow flex flex-col gap-1.5 text-[#1A1917]">
            <span className="text-xs font-mono font-bold text-[#5C5852]">
              PEDAGOGICAL EXPLANATION:
            </span>
            <p className="text-xs font-sans text-[#1A1917] leading-relaxed">
              {currentQuestion.explanation}
            </p>
          </div>

          {/* Spoken Keeps Recorded for this Q */}
          {currentQuestionKeeps.length > 0 && (
            <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#2D5A27] text-xs font-mono flex flex-col gap-1">
              <span className="font-bold text-[#2D5A27]">
                Captured Voice Keeps ({currentQuestionKeeps.length}):
              </span>
              {currentQuestionKeeps.map((k) => (
                <p key={k.id} className="text-[#5C5852] font-sans italic">
                  "{k.transcriptText}"
                </p>
              ))}
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              onClick={() => setIsKeepModalOpen(true)}
              className="px-3.5 py-2.5 rounded-lg bg-[#FAF8F5] border border-[#1A1917] text-[#1A1917] text-xs font-mono font-medium flex items-center gap-2 hard-shadow-sm touch-press hover:bg-[#F2ECE1]"
            >
              <Mic className="w-4 h-4 text-[#C84B31]" />
              <span>Record Post-Answer Keep (V)</span>
            </button>

            <button
              onClick={handleNextQuestion}
              className="px-5 py-2.5 rounded-lg bg-[#1A1917] text-[#FAF8F5] text-xs font-mono font-bold flex items-center gap-2 hard-shadow touch-press hover:bg-[#C84B31] transition-colors ml-auto"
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
      {!isKeepModalOpen && (
        <div className="fixed bottom-4 right-4 sm:right-8 z-30">
          <button
            onClick={() => setIsKeepModalOpen(true)}
            title="Speak & Store Keep (V key)"
            className="px-3.5 py-2.5 bg-[#C84B31] text-[#FAF8F5] rounded-full hard-shadow flex items-center gap-2 text-xs font-mono font-bold touch-press border border-[#1A1917] hover:scale-105 transition-transform"
          >
            <Mic className="w-4 h-4" />
            <span className="hidden sm:inline">Keep (V)</span>
          </button>
        </div>
      )}
    </div>
  );
};
