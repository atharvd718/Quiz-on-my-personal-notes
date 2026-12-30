import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, Sparkles, Copy, RotateCcw, ArrowLeft, Volume2, CheckCircle2, XCircle, Check } from 'lucide-react';
import confetti from 'canvas-confetti';
import { QuizDeck, SessionReport } from '../types/quiz';
import { compareKeepsVsNotes } from '../services/geminiService';
import { saveReport, formatKeepsAsMarkdown, getAudioBlob, getDurableAudioUrl } from '../services/storageService';

interface SessionSummaryProps {
  report: SessionReport;
  deck: QuizDeck;
  onRetakeQuiz: () => void;
  onBackToStudio: () => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info') => void;
}

export const SessionSummary: React.FC<SessionSummaryProps> = ({
  report,
  deck,
  onRetakeQuiz,
  onBackToStudio,
  onShowToast,
}) => {
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthesis, setSynthesis] = useState(report.aiSynthesis || null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [audioUrlMap, setAudioUrlMap] = useState<Record<string, string>>({});
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;

    // Fire celebratory confetti only on fresh completion when score is >= 60%
    if (report.accuracyPercentage >= 60 && Date.now() - report.completedAt < 5000) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 },
          colors: ['#C84B31', '#2D5A27', '#1D5C8A', '#DCD5C7'],
        });
      } catch (e) {
        // ignore if confetti fails
      }
    }

    // Persist this session report (idempotent upsert by report.id)
    saveReport(report);

    // Load durable audio URLs from IndexedDB (including keeps without a durable URL)
    report.allKeeps.forEach(async (keep) => {
      const hasDurableUrl = Boolean(getDurableAudioUrl(keep));
      if (!hasDurableUrl && keep.audioBlobId) {
        const blob = await getAudioBlob(keep.audioBlobId);
        if (blob) {
          const url = URL.createObjectURL(blob);
          if (cancelled) {
            URL.revokeObjectURL(url);
            return;
          }
          objectUrlsRef.current.push(url);
          setAudioUrlMap((prev) => ({ ...prev, [keep.id]: url }));
        }
      }
    });

    return () => {
      cancelled = true;
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current = [];
    };
  }, []);

  const handleRunAiSynthesis = async () => {
    setIsSynthesizing(true);
    try {
      const result = await compareKeepsVsNotes(deck, report.allKeeps);
      setSynthesis(result);
      saveReport({ ...report, aiSynthesis: result });
      onShowToast('AI Gap Analysis generated!', 'success');
    } catch (err: any) {
      console.error(err);
      onShowToast(err?.message || 'Failed to generate AI synthesis. Check your Gemini API Key.', 'error');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleCopySnippet = async (snippet: string) => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedSnippet(true);
      onShowToast('Refined study snippet copied!', 'success');
      setTimeout(() => setCopiedSnippet(false), 2000);
    } catch (e) {
      onShowToast('Failed to copy', 'error');
    }
  };

  const handleCopyAllMarkdown = async () => {
    const md = formatKeepsAsMarkdown(report.allKeeps);
    try {
      await navigator.clipboard.writeText(md);
      onShowToast('Session Markdown copied for Notion / Google Docs!', 'success');
    } catch (e) {
      onShowToast('Failed to copy', 'error');
    }
  };

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s}s`;
  };

  return (
    <div className="flex flex-col gap-6 pb-16 animate-in fade-in">
      {/* Top Banner & Grade */}
      <div className="bg-[#FAF8F5] border-2 border-[#1A1917] rounded-xl p-5 hard-shadow flex flex-col gap-4 text-[#1A1917]">
        <div className="flex items-center justify-between border-b border-[#DCD5C7] pb-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#C84B31] font-bold">
              Cognitive Session Report
            </span>
            <h2 className="font-serif font-bold text-xl leading-tight">
              {deck.title}
            </h2>
          </div>
          <div className="px-3.5 py-1.5 rounded-lg bg-[#EBF3EA] border border-[#2D5A27] text-[#2D5A27] font-mono font-bold text-lg tabular-nums">
            {report.accuracyPercentage}%
          </div>
        </div>

        {/* 4 Telemetry Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7] flex flex-col">
            <span className="text-[10px] font-mono text-[#5C5852] uppercase">Accuracy</span>
            <span className="font-mono text-base font-bold text-[#1A1917] tabular-nums">
              {report.correctAnswers} / {report.totalQuestions}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7] flex flex-col">
            <span className="text-[10px] font-mono text-[#5C5852] uppercase">Active Time</span>
            <span className="font-mono text-base font-bold text-[#1A1917] tabular-nums">
              {formatSec(report.totalActiveSeconds)}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7] flex flex-col">
            <span className="text-[10px] font-mono text-[#5C5852] uppercase">Recall Pause</span>
            <span className="font-mono text-base font-bold text-[#2D5A27] tabular-nums">
              {formatSec(report.totalRecallPauseSeconds)}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7] flex flex-col">
            <span className="text-[10px] font-mono text-[#5C5852] uppercase">Overtime</span>
            <span className="font-mono text-base font-bold text-[#C84B31] tabular-nums">
              {formatSec(report.totalOvertimeSeconds)}
            </span>
          </div>
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DCD5C7]">
          <button
            onClick={onBackToStudio}
            className="px-3 py-2 rounded-md bg-[#F2ECE1] border border-[#DCD5C7] text-xs font-mono font-medium hover:border-[#1A1917] touch-press flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Studio</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyAllMarkdown}
              className="px-3 py-2 rounded-md bg-[#FAF8F5] border border-[#1A1917] text-xs font-mono font-medium hover:bg-[#F2ECE1] hard-shadow-sm touch-press flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy as Markdown</span>
            </button>

            <button
              onClick={onRetakeQuiz}
              className="px-4 py-2 rounded-md bg-[#1A1917] text-[#FAF8F5] text-xs font-mono font-bold hover:bg-[#C84B31] hard-shadow touch-press flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retake Quiz</span>
            </button>
          </div>
        </div>
      </div>

      {/* AI SYNTHESIS & GAP ANALYSIS */}
      <div className="bg-[#FAF8F5] border-2 border-[#1A1917] rounded-xl p-5 hard-shadow flex flex-col gap-4 text-[#1A1917]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#F4EEF7] border border-[#674375] flex items-center justify-center text-[#674375]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base leading-tight">
                AI Gap Analysis: Spoken Keeps vs. Notes
              </h3>
              <p className="text-[11px] font-mono text-[#5C5852]">
                Powered by Gemini 2.5 Flash
              </p>
            </div>
          </div>

          <button
            onClick={handleRunAiSynthesis}
            disabled={isSynthesizing}
            className="px-3.5 py-1.5 bg-[#674375] text-[#FAF8F5] rounded-md text-xs font-mono font-bold hard-shadow-sm touch-press disabled:opacity-50 flex items-center gap-1.5"
          >
            {isSynthesizing ? (
              <>
                <span className="w-3 h-3 border-2 border-[#FAF8F5] border-t-transparent rounded-full animate-spin" />
                <span>Comparing...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{synthesis ? 'Re-Analyze' : 'Run Gap Analysis'}</span>
              </>
            )}
          </button>
        </div>

        {synthesis ? (
          <div className="flex flex-col gap-3 animate-in fade-in">
            {/* 1. Nailed Connections */}
            <div className="p-3.5 rounded-lg bg-[#EBF3EA] border border-[#2D5A27] flex flex-col gap-1.5">
              <span className="text-xs font-mono font-bold text-[#2D5A27] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                1. Unique Connections You Nailed:
              </span>
              <ul className="text-xs font-sans text-[#1A1917] list-disc pl-5 space-y-1">
                {synthesis.nailedConnections.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            {/* 2. Nuances Missed */}
            <div className="p-3.5 rounded-lg bg-[#F8EBE8] border border-[#C84B31] flex flex-col gap-1.5">
              <span className="text-xs font-mono font-bold text-[#C84B31] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                2. Nuances or [TRICK] Steps Missed:
              </span>
              <ul className="text-xs font-sans text-[#1A1917] list-disc pl-5 space-y-1">
                {synthesis.missedNuances.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            {/* 3. Polished Revision Snippet */}
            <div className="p-3.5 rounded-lg bg-[#F2ECE1] border border-[#1A1917] flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-[#1A1917]">
                  3. Polished Revision Snippet (Paste into Notes):
                </span>
                <button
                  onClick={() => handleCopySnippet(synthesis.polishedSnippet)}
                  className="px-2 py-1 bg-[#FAF8F5] border border-[#1A1917] rounded text-[11px] font-mono flex items-center gap-1 hard-shadow-sm touch-press"
                >
                  {copiedSnippet ? (
                    <>
                      <Check className="w-3 h-3 text-[#2D5A27]" />
                      <span className="text-[#2D5A27]">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Snippet</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-2.5 rounded bg-[#FAF8F5] border border-[#DCD5C7] text-xs font-mono text-[#1A1917] whitespace-pre-wrap leading-relaxed select-all">
                {synthesis.polishedSnippet}
              </pre>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-[#F2ECE1] border border-dashed border-[#DCD5C7] text-center text-xs font-mono text-[#5C5852]">
            Click <strong>"Run Gap Analysis"</strong> to compare your spoken voice transcripts and mental models against the original study notes using Gemini!
          </div>
        )}
      </div>

      {/* SPOKEN KEEPS LOG */}
      {report.allKeeps.length > 0 && (
        <div className="bg-[#FAF8F5] border border-[#DCD5C7] rounded-xl p-4.5 hard-shadow flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-base text-[#1A1917] flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#2D5A27]" />
              Spoken Keeps Recorded This Session ({report.allKeeps.length})
            </h3>
            <span className="text-[11px] font-mono text-[#5C5852]">
              Archived in Vault
            </span>
          </div>

          <div className="space-y-2.5">
            {report.allKeeps.map((keep) => {
              const audioSrc = getDurableAudioUrl(keep) || audioUrlMap[keep.id];
              return (
                <div
                  key={keep.id}
                  className="p-3 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7] flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-bold text-[#1A1917]">
                      Q{keep.questionId} [{keep.tag}] —{' '}
                      {keep.phase === 'during_pause'
                        ? 'Pre-Answer Recall'
                        : 'Post-Answer Reflection'}
                    </span>
                    <span className="text-[#8E8980]">
                      {new Date(keep.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  <p className="font-serif text-xs text-[#1A1917] leading-relaxed italic bg-[#FAF8F5] p-2.5 rounded border border-[#DCD5C7]">
                    "{keep.transcriptText}"
                  </p>

                  {audioSrc && (
                    <div className="pt-1">
                      <audio src={audioSrc} controls className="w-full h-8" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* QUESTION-BY-QUESTION REVIEW ACCORDION */}
      <div className="bg-[#FAF8F5] border border-[#DCD5C7] rounded-xl p-4.5 hard-shadow flex flex-col gap-3">
        <h3 className="font-serif font-bold text-base text-[#1A1917]">
          Question Breakdown &amp; Tricks Review
        </h3>

        <div className="space-y-3">
          {report.attempts.map((attempt, index) => {
            const q = deck.questions[index];
            if (!q) return null;

            return (
              <div
                key={`${q.id}-${index}`}
                className={`p-3.5 rounded-lg border flex flex-col gap-2 ${
                  attempt.isCorrect
                    ? 'bg-[#EBF3EA]/50 border-[#2D5A27]'
                    : 'bg-[#F8EBE8]/50 border-[#C84B31]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <div className="flex items-center gap-2">
                    {attempt.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-[#2D5A27]" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#C84B31]" />
                    )}
                    <span className="font-bold">
                      Q{index + 1} [{q.tag}]
                    </span>
                  </div>
                  <span className="text-[#5C5852]">
                    Time: {attempt.activeSeconds}s
                    {attempt.overtimeSeconds > 0 && ` (+${attempt.overtimeSeconds}s OT)`}
                  </span>
                </div>

                <p className="font-serif text-sm font-semibold text-[#1A1917]">
                  {q.question}
                </p>

                <div className="text-xs font-sans space-y-1">
                  <p>
                    <span className="text-[#5C5852] font-mono">Your Answer: </span>
                    <span
                      className={`font-medium ${
                        attempt.isCorrect ? 'text-[#2D5A27]' : 'text-[#C84B31]'
                      }`}
                    >
                      {attempt.selectedOption !== null
                        ? q.options[attempt.selectedOption]
                        : 'Skipped'}
                    </span>
                  </p>
                  {!attempt.isCorrect && (
                    <p>
                      <span className="text-[#5C5852] font-mono">Correct Answer: </span>
                      <span className="text-[#2D5A27] font-medium">
                        {q.options[q.correct_index]}
                      </span>
                    </p>
                  )}
                </div>

                {q.trick_hint && (
                  <div className="p-2.5 rounded bg-[#FAF8F5] border border-[#2D5A27] text-xs font-serif text-[#1A1917] italic">
                    <strong>Trick:</strong> {q.trick_hint}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
