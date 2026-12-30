import React, { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Sparkles,
  Copy,
  RotateCcw,
  ArrowLeft,
  Volume2,
  CheckCircle2,
  XCircle,
  Check,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { QuizDeck, SessionReport } from '../types/quiz';
import { compareKeepsVsNotes } from '../services/geminiService';
import {
  saveReport,
  formatKeepsAsMarkdown,
  getAudioBlob,
  getDurableAudioUrl,
} from '../services/storageService';

interface SessionSummaryProps {
  report: SessionReport;
  deck: QuizDeck;
  onRetakeQuiz: () => void;
  onBackToStudio: () => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info') => void;
  onReportSaved?: () => void;
}

export const SessionSummary: React.FC<SessionSummaryProps> = ({
  report,
  deck,
  onRetakeQuiz,
  onBackToStudio,
  onShowToast,
  onReportSaved,
}) => {
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthesis, setSynthesis] = useState(report.aiSynthesis || null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [audioUrlMap, setAudioUrlMap] = useState<Record<string, string>>({});
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;

    if (report.accuracyPercentage >= 60 && Date.now() - report.completedAt < 5000) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 },
          colors: ['#693033', '#133A42', '#853526', '#D4888C', '#7BB4BE'],
        });
      } catch {
        // ignore if confetti fails
      }
    }

    saveReport(report);
    onReportSaved?.();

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
  }, [report.id]);

  const handleRunAiSynthesis = async () => {
    setIsSynthesizing(true);
    try {
      const result = await compareKeepsVsNotes(deck, report.allKeeps);
      setSynthesis(result);
      saveReport({ ...report, aiSynthesis: result });
      onReportSaved?.();
      onShowToast('AI Gap Analysis generated!', 'success');
    } catch (err: any) {
      console.error(err);
      onShowToast(
        err?.message || 'Failed to generate AI synthesis. Check your Gemini API Key.',
        'error'
      );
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
    } catch {
      onShowToast('Failed to copy', 'error');
    }
  };

  const handleCopyAllMarkdown = async () => {
    const md = formatKeepsAsMarkdown(report.allKeeps);
    try {
      await navigator.clipboard.writeText(md);
      onShowToast('Session Markdown copied for Notion / Google Docs!', 'success');
    } catch {
      onShowToast('Failed to copy', 'error');
    }
  };

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s}s`;
  };

  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col gap-6 pb-16">
      {/* Top Banner & Grade */}
      <div className="bg-[var(--bg-surface)] border-2 border-[var(--border-strong)] rounded-xl p-5 hard-shadow flex flex-col gap-4 text-[var(--text-primary)]">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-primary)] font-bold">
              Cognitive Session Report
            </span>
            <h2 className="font-serif font-bold text-xl leading-tight">
              {deck.title}
            </h2>
          </div>
          <div className="px-3.5 py-1.5 rounded-lg bg-[var(--status-success-bg)] border border-[var(--status-success)] text-[var(--status-success)] font-mono font-bold text-lg tabular-nums shrink-0">
            {report.accuracyPercentage}%
          </div>
        </div>

        {/* 4 Telemetry Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-col">
            <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase">Accuracy</span>
            <span className="font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
              {report.correctAnswers} / {report.totalQuestions}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-col">
            <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase">Active Time</span>
            <span className="font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
              {formatSec(report.totalActiveSeconds)}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-col">
            <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase">Recall Pause</span>
            <span className="font-mono text-base font-bold text-[var(--status-success)] tabular-nums">
              {formatSec(report.totalRecallPauseSeconds)}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-col">
            <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase">Overtime</span>
            <span className="font-mono text-base font-bold text-[var(--status-danger)] tabular-nums">
              {formatSec(report.totalOvertimeSeconds)}
            </span>
          </div>
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onBackToStudio}
            className="px-3 py-2 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-mono font-medium hover:border-[var(--border-strong)] touch-press flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Studio</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAllMarkdown}
              className="px-3 py-2 rounded-md bg-[var(--bg-base)] border border-[var(--border-strong)] text-xs font-mono font-medium hover:bg-[var(--bg-hover)] hard-shadow-sm touch-press flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy as Markdown</span>
            </button>

            <button
              type="button"
              onClick={onRetakeQuiz}
              className="px-4 py-2 rounded-md bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-mono font-bold hover:opacity-90 hard-shadow touch-press flex items-center gap-1.5 transition-opacity"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retake Quiz</span>
            </button>
          </div>
        </div>
      </div>

      {/* AI SYNTHESIS & GAP ANALYSIS */}
      <div className="bg-[var(--bg-surface)] border-2 border-[var(--border-strong)] rounded-xl p-5 hard-shadow flex flex-col gap-4 text-[var(--text-primary)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[var(--tag-concept-bg)] border border-[var(--tag-concept-text)] flex items-center justify-center text-[var(--tag-concept-text)]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base leading-tight">
                AI Gap Analysis: Spoken Keeps vs. Notes
              </h3>
              <p className="text-[11px] font-mono text-[var(--text-muted)]">
                Powered by Gemini 2.5 Flash
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunAiSynthesis}
            disabled={isSynthesizing}
            className="px-3.5 py-1.5 bg-[var(--accent-secondary)] text-[var(--text-on-accent)] rounded-md text-xs font-mono font-bold hard-shadow-sm touch-press disabled:opacity-50 flex items-center gap-1.5"
          >
            {isSynthesizing ? (
              <>
                <span className="w-3 h-3 border-2 border-[var(--text-on-accent)] border-t-transparent rounded-full animate-spin" />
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
          <div className="flex flex-col gap-3">
            <div className="p-3.5 rounded-lg bg-[var(--status-success-bg)] border border-[var(--status-success)] flex flex-col gap-1.5">
              <span className="text-xs font-mono font-bold text-[var(--status-success)] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                1. Unique Connections You Nailed:
              </span>
              <ul className="text-xs font-sans text-[var(--text-primary)] list-disc pl-5 space-y-1">
                {synthesis.nailedConnections.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger)] flex flex-col gap-1.5">
              <span className="text-xs font-mono font-bold text-[var(--status-danger)] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                2. Nuances or [TRICK] Steps Missed:
              </span>
              <ul className="text-xs font-sans text-[var(--text-primary)] list-disc pl-5 space-y-1">
                {synthesis.missedNuances.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-strong)] flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-[var(--text-primary)]">
                  3. Polished Revision Snippet (Paste into Notes):
                </span>
                <button
                  type="button"
                  onClick={() => handleCopySnippet(synthesis.polishedSnippet)}
                  className="px-2 py-1 bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded text-[11px] font-mono flex items-center gap-1 hard-shadow-sm touch-press shrink-0"
                >
                  {copiedSnippet ? (
                    <>
                      <Check className="w-3 h-3 text-[var(--status-success)]" />
                      <span className="text-[var(--status-success)]">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Snippet</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-2.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed select-all">
                {synthesis.polishedSnippet}
              </pre>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-[var(--bg-elevated)] border border-dashed border-[var(--border-subtle)] text-center text-xs font-mono text-[var(--text-muted)]">
            Click <strong>"Run Gap Analysis"</strong> to compare your spoken voice transcripts and mental models against the original study notes using Gemini!
          </div>
        )}
      </div>

      {/* SPOKEN KEEPS LOG */}
      {report.allKeeps.length > 0 && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 sm:p-5 hard-shadow flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif font-bold text-base text-[var(--text-primary)] flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[var(--accent-secondary)]" />
              Spoken Keeps Recorded This Session ({report.allKeeps.length})
            </h3>
            <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
              Archived in Vault
            </span>
          </div>

          <div className="space-y-2.5">
            {report.allKeeps.map((keep) => {
              const audioSrc = getDurableAudioUrl(keep) || audioUrlMap[keep.id];
              return (
                <div
                  key={keep.id}
                  className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-mono">
                    <span className="font-bold text-[var(--text-primary)]">
                      Q{keep.questionId} [{keep.tag}] —{' '}
                      {keep.phase === 'during_pause'
                        ? 'Pre-Answer Recall'
                        : 'Post-Answer Reflection'}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {new Date(keep.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  <p className="font-serif text-xs text-[var(--text-primary)] leading-relaxed italic bg-[var(--bg-surface)] p-2.5 rounded border border-[var(--border-subtle)]">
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

      {/* QUESTION-BY-QUESTION REVIEW */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 sm:p-5 hard-shadow flex flex-col gap-3">
        <h3 className="font-serif font-bold text-base text-[var(--text-primary)]">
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
                    ? 'bg-[var(--status-success-bg)]/60 border-[var(--status-success)]'
                    : 'bg-[var(--status-danger-bg)]/60 border-[var(--status-danger)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <div className="flex items-center gap-2">
                    {attempt.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--status-success)]" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[var(--status-danger)]" />
                    )}
                    <span className="font-bold">
                      Q{index + 1} [{q.tag}]
                    </span>
                  </div>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    Time: {attempt.activeSeconds}s
                    {attempt.overtimeSeconds > 0 && ` (+${attempt.overtimeSeconds}s OT)`}
                  </span>
                </div>

                <p className="font-serif text-sm font-semibold text-[var(--text-primary)]">
                  {q.question}
                </p>

                <div className="text-xs font-sans space-y-1">
                  <p>
                    <span className="text-[var(--text-muted)] font-mono">Your Answer: </span>
                    <span
                      className={`font-medium ${
                        attempt.isCorrect
                          ? 'text-[var(--status-success)]'
                          : 'text-[var(--status-danger)]'
                      }`}
                    >
                      {attempt.selectedOption !== null
                        ? q.options[attempt.selectedOption]
                        : 'Skipped'}
                    </span>
                  </p>
                  {!attempt.isCorrect && (
                    <p>
                      <span className="text-[var(--text-muted)] font-mono">Correct Answer: </span>
                      <span className="text-[var(--status-success)] font-medium">
                        {q.options[q.correct_index]}
                      </span>
                    </p>
                  )}
                </div>

                {q.trick_hint && (
                  <div className="p-2.5 rounded bg-[var(--bg-surface)] border border-[var(--tag-trick-text)] text-xs font-serif text-[var(--text-primary)] italic">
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
