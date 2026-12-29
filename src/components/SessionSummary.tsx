import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, Sparkles, Copy, RotateCcw, ArrowLeft, Volume2, CheckCircle2, XCircle, Check } from 'lucide-react';
import { QuizDeck, SessionReport } from '../types/quiz';
import { compareKeepsVsNotes } from '../services/geminiService';
import {
  saveReport,
  formatKeepsAsMarkdown,
  getAudioBlob,
  isEphemeralBlobUrl,
} from '../services/storageService';
import { ToastOptions } from './Toast';

interface SessionSummaryProps {
  report: SessionReport;
  deck: QuizDeck;
  onRetakeQuiz: () => void;
  onBackToStudio: () => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info', options?: ToastOptions) => void;
  onReportUpdated?: (updatedReport: SessionReport) => void;
  isHistoricalView?: boolean;
}

export const SessionSummary: React.FC<SessionSummaryProps> = ({
  report,
  deck,
  onRetakeQuiz,
  onBackToStudio,
  onShowToast,
  onReportUpdated,
  isHistoricalView = false,
}) => {
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthesis, setSynthesis] = useState(report.aiSynthesis || null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [audioUrlMap, setAudioUrlMap] = useState<Record<string, string>>({});
  const createdUrlsRef = useRef<Record<string, string>>({});
  const snippetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSynthesis(report.aiSynthesis || null);
  }, [report.id, report.aiSynthesis]);

  useEffect(() => {
    return () => {
      if (snippetTimerRef.current) clearTimeout(snippetTimerRef.current);
      Object.values(createdUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
      createdUrlsRef.current = {};
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    // Dynamically import canvas-confetti only when celebrating a fresh >=60% session
    if (!isHistoricalView && report.accuracyPercentage >= 60) {
      void (async () => {
        try {
          const { default: confetti } = await import('canvas-confetti');
          if (cancelled) return;
          const styles = getComputedStyle(document.documentElement);
          const colors = [
            styles.getPropertyValue('--accent-terracotta').trim(),
            styles.getPropertyValue('--accent-forest').trim(),
            styles.getPropertyValue('--accent-sapphire').trim(),
            styles.getPropertyValue('--border').trim(),
          ].filter(Boolean);

          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.6 },
            colors: colors.length > 0 ? colors : undefined,
          });
        } catch {
          // ignore if confetti fails to load
        }
      })();
    }

    // Persist this session report (upserted by report.id)
    if (!isHistoricalView) {
      const saveRes = saveReport(report);
      if (!saveRes.ok) {
        onShowToast(saveRes.error || 'Could not save session report to local storage.', 'error');
      }
    }

    // Revoke any previous report's URLs before loading new ones
    Object.values(createdUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
    createdUrlsRef.current = {};
    setAudioUrlMap({});

    // Always prefer loading audio blobs from IndexedDB when audioBlobId is present
    report.allKeeps.forEach(async (keep) => {
      if (!keep.audioBlobId) return;
      const blob = await getAudioBlob(keep.audioBlobId);
      if (!blob || cancelled) return;
      const url = URL.createObjectURL(blob);
      createdUrlsRef.current[keep.id] = url;
      setAudioUrlMap((prev) => ({ ...prev, [keep.id]: url }));
    });

    return () => {
      cancelled = true;
    };
  }, [report.id, isHistoricalView]);

  const handleRunAiSynthesis = async () => {
    setIsSynthesizing(true);
    try {
      const result = await compareKeepsVsNotes(deck, report, report.allKeeps);
      setSynthesis(result);
      // Avoid mutating the incoming report prop directly
      const updatedReport: SessionReport = { ...report, aiSynthesis: result };
      const saveRes = saveReport(updatedReport);
      onReportUpdated?.(updatedReport);
      if (!saveRes.ok) {
        onShowToast(
          saveRes.error || 'AI analysis generated, but failed to persist locally.',
          'error'
        );
      } else {
        onShowToast('AI Gap Analysis generated!', 'success');
      }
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
      if (snippetTimerRef.current) clearTimeout(snippetTimerRef.current);
      snippetTimerRef.current = setTimeout(() => setCopiedSnippet(false), 2000);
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
    <div className="flex flex-col gap-6 pb-16 animate-in fade-in">
      {/* Top Banner & Grade */}
      <div className="bg-[var(--surface-card)] border-2 border-[var(--border-strong)] rounded-xl p-5 hard-shadow flex flex-col gap-4 text-[var(--ink)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3 gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-terracotta)] font-bold">
              {isHistoricalView ? 'Archived Session Report' : 'Cognitive Session Report'}
            </span>
            <h2 className="font-serif font-bold text-xl leading-tight">
              {deck.title}
            </h2>
          </div>
          <div className="px-3.5 py-1.5 rounded-lg bg-[var(--accent-forest-light)] border border-[var(--accent-forest)] text-[var(--accent-forest)] font-mono font-bold text-lg tabular-nums shrink-0">
            {report.accuracyPercentage}%
          </div>
        </div>

        {/* 4 Telemetry Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex flex-col">
            <span className="text-[10px] font-mono text-[var(--ink-muted)] uppercase">Accuracy</span>
            <span className="font-mono text-base font-bold text-[var(--ink)] tabular-nums">
              {report.correctAnswers} / {report.totalQuestions}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex flex-col">
            <span className="text-[10px] font-mono text-[var(--ink-muted)] uppercase">Active Time</span>
            <span className="font-mono text-base font-bold text-[var(--ink)] tabular-nums">
              {formatSec(report.totalActiveSeconds)}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex flex-col">
            <span className="text-[10px] font-mono text-[var(--ink-muted)] uppercase">Recall Pause</span>
            <span className="font-mono text-base font-bold text-[var(--accent-forest)] tabular-nums">
              {formatSec(report.totalRecallPauseSeconds)}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex flex-col">
            <span className="text-[10px] font-mono text-[var(--ink-muted)] uppercase">Overtime</span>
            <span className="font-mono text-base font-bold text-[var(--accent-terracotta)] tabular-nums">
              {formatSec(report.totalOvertimeSeconds)}
            </span>
          </div>
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={onBackToStudio}
            className="px-3 py-2 rounded-md bg-[var(--surface)] border border-[var(--border)] text-xs font-mono font-medium hover:border-[var(--border-strong)] touch-press flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Studio</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAllMarkdown}
              className="px-3 py-2 rounded-md bg-[var(--surface-card)] border border-[var(--border-strong)] text-xs font-mono font-medium hover:bg-[var(--surface)] hard-shadow-sm touch-press flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy as Markdown</span>
            </button>

            <button
              type="button"
              onClick={onRetakeQuiz}
              className="px-4 py-2 rounded-md bg-[var(--ink)] text-[var(--on-accent)] text-xs font-mono font-bold hover:bg-[var(--accent-terracotta)] hard-shadow touch-press flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retake Quiz</span>
            </button>
          </div>
        </div>
      </div>

      {/* AI SYNTHESIS & GAP ANALYSIS */}
      <div className="bg-[var(--surface-card)] border-2 border-[var(--border-strong)] rounded-xl p-5 hard-shadow flex flex-col gap-4 text-[var(--ink)]">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[var(--accent-plum-light)] border border-[var(--accent-plum)] flex items-center justify-center text-[var(--accent-plum)] shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base leading-tight">
                AI Gap Analysis: Spoken Keeps vs. Notes
              </h3>
              <p className="text-[11px] font-mono text-[var(--ink-muted)]">
                Powered by Gemini 2.5 Flash
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunAiSynthesis}
            disabled={isSynthesizing}
            className="px-3.5 py-1.5 bg-[var(--accent-plum)] text-[var(--on-accent)] rounded-md text-xs font-mono font-bold hard-shadow-sm touch-press disabled:opacity-50 flex items-center gap-1.5"
          >
            {isSynthesizing ? (
              <>
                <span className="w-3 h-3 border-2 border-[var(--on-accent)] border-t-transparent rounded-full animate-spin" />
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
            <div className="p-3.5 rounded-lg bg-[var(--accent-forest-light)] border border-[var(--accent-forest)] flex flex-col gap-1.5">
              <span className="text-xs font-mono font-bold text-[var(--accent-forest)] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                1. Unique Connections You Nailed:
              </span>
              <ul className="text-xs font-sans text-[var(--ink)] list-disc pl-5 space-y-1">
                {synthesis.nailedConnections.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            {/* 2. Nuances Missed */}
            <div className="p-3.5 rounded-lg bg-[var(--accent-terracotta-light)] border border-[var(--accent-terracotta)] flex flex-col gap-1.5">
              <span className="text-xs font-mono font-bold text-[var(--accent-terracotta)] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                2. Nuances or [TRICK] Steps Missed:
              </span>
              <ul className="text-xs font-sans text-[var(--ink)] list-disc pl-5 space-y-1">
                {synthesis.missedNuances.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            {/* 3. Polished Revision Snippet */}
            <div className="p-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border-strong)] flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-[var(--ink)]">
                  3. Polished Revision Snippet (Paste into Notes):
                </span>
                <button
                  type="button"
                  onClick={() => handleCopySnippet(synthesis.polishedSnippet)}
                  className="px-2 py-1 bg-[var(--surface-card)] border border-[var(--border-strong)] rounded text-[11px] font-mono flex items-center gap-1 hard-shadow-sm touch-press shrink-0"
                >
                  {copiedSnippet ? (
                    <>
                      <Check className="w-3 h-3 text-[var(--accent-forest)]" />
                      <span className="text-[var(--accent-forest)]">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Snippet</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-2.5 rounded bg-[var(--surface-card)] border border-[var(--border)] text-xs font-mono text-[var(--ink)] whitespace-pre-wrap leading-relaxed select-all">
                {synthesis.polishedSnippet}
              </pre>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-[var(--surface)] border border-dashed border-[var(--border)] text-center text-xs font-mono text-[var(--ink-muted)]">
            Click <strong>"Run Gap Analysis"</strong> to compare your spoken voice transcripts and mental models against the original study notes using Gemini!
          </div>
        )}
      </div>

      {/* SPOKEN KEEPS LOG */}
      {report.allKeeps.length > 0 && (
        <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-xl p-4.5 hard-shadow flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-base text-[var(--ink)] flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[var(--accent-forest)]" />
              Spoken Keeps Recorded This Session ({report.allKeeps.length})
            </h3>
            <span className="text-[11px] font-mono text-[var(--ink-muted)]">
              Archived in Vault
            </span>
          </div>

          <div className="space-y-2.5">
            {report.allKeeps.map((keep) => {
              const safeInlineUrl = !isEphemeralBlobUrl(keep.audioDataUrl)
                ? keep.audioDataUrl
                : undefined;
              const audioSrc = audioUrlMap[keep.id] || safeInlineUrl;
              return (
                <div
                  key={keep.id}
                  className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-bold text-[var(--ink)]">
                      Q{keep.questionId} [{keep.tag}] —{' '}
                      {keep.phase === 'during_pause'
                        ? 'Pre-Answer Recall'
                        : 'Post-Answer Reflection'}
                    </span>
                    <span className="text-[var(--ink-faint)]">
                      {new Date(keep.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  <p className="font-serif text-xs text-[var(--ink)] leading-relaxed italic bg-[var(--surface-card)] p-2.5 rounded border border-[var(--border)]">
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
      <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-xl p-4.5 hard-shadow flex flex-col gap-3">
        <h3 className="font-serif font-bold text-base text-[var(--ink)]">
          Question Breakdown &amp; Tricks Review
        </h3>

        <div className="space-y-3">
          {report.attempts.map((attempt, index) => {
            const q = deck.questions.find((item) => item.id === attempt.questionId) || deck.questions[index];
            if (!q) return null;

            return (
              <div
                key={q.id}
                className={`p-3.5 rounded-lg border flex flex-col gap-2 ${
                  attempt.isCorrect
                    ? 'bg-[var(--accent-forest-wash)] border-[var(--accent-forest)]'
                    : 'bg-[var(--accent-terracotta-wash)] border-[var(--accent-terracotta)]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <div className="flex items-center gap-2">
                    {attempt.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-forest)]" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[var(--accent-terracotta)]" />
                    )}
                    <span className="font-bold text-[var(--ink)]">
                      Q{index + 1} [{q.tag}]
                    </span>
                  </div>
                  <span className="text-[var(--ink-muted)]">
                    Time: {attempt.activeSeconds}s
                    {attempt.overtimeSeconds > 0 && ` (+${attempt.overtimeSeconds}s OT)`}
                  </span>
                </div>

                <p className="font-serif text-sm font-semibold text-[var(--ink)]">
                  {q.question}
                </p>

                <div className="text-xs font-sans space-y-1">
                  <p>
                    <span className="text-[var(--ink-muted)] font-mono">Your Answer: </span>
                    <span
                      className={`font-medium ${
                        attempt.isCorrect
                          ? 'text-[var(--accent-forest)]'
                          : 'text-[var(--accent-terracotta)]'
                      }`}
                    >
                      {attempt.selectedOption !== null
                        ? q.options[attempt.selectedOption]
                        : 'Skipped'}
                    </span>
                  </p>
                  {!attempt.isCorrect && (
                    <p>
                      <span className="text-[var(--ink-muted)] font-mono">Correct Answer: </span>
                      <span className="text-[var(--accent-forest)] font-medium">
                        {q.options[q.correct_index]}
                      </span>
                    </p>
                  )}
                </div>

                {q.trick_hint && (
                  <div className="p-2.5 rounded bg-[var(--surface-card)] border border-[var(--accent-forest)] text-xs font-serif text-[var(--ink)] italic">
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
