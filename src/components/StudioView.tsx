import React, { useState, useEffect } from 'react';
import { Copy, Sparkles, FileText, AlertCircle, Play, Trash2, ArrowRight, BookOpen, Layers } from 'lucide-react';
import { QuizDeck } from '../types/quiz';
import { parseQuizPayload } from '../utils/parseQuizPayload';
import { generateQuizFromRawNotes } from '../services/geminiService';
import { SAMPLE_DECKS, SAMPLE_RAW_NOTES } from '../data/sampleDecks';
import { saveDeck, deleteDeck } from '../services/storageService';
import { ToastOptions } from './Toast';

interface StudioViewProps {
  decks: QuizDeck[];
  onSelectDeck: (deck: QuizDeck) => void;
  onRefreshDecks: () => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info', options?: ToastOptions) => void;
  requestedSubTab?: { tab: 'paste' | 'direct_ai'; nonce: number } | null;
}

const MASTER_PROMPT_TEMPLATE = `Convert my study notes below into a strict JSON quiz object. Preserve my [IMP], [DEF], and [TRICK] markers as tags. Assign realistic recommended_seconds (20–90s) per question based on cognitive load. Output ONLY valid JSON matching this schema:
{
  "deck_title": string,
  "source_summary": string,
  "questions": [
    {
      "id": number,
      "tag": "IMP" | "DEF" | "TRICK" | "CONCEPT",
      "question": string,
      "options": [string, string, string, string],
      "correct_index": number,
      "recommended_seconds": number,
      "explanation": string,
      "trick_hint": string
    }
  ]
}`;

export const StudioView: React.FC<StudioViewProps> = ({
  decks,
  onSelectDeck,
  onRefreshDecks,
  onShowToast,
  requestedSubTab,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'paste' | 'direct_ai'>('paste');

  useEffect(() => {
    if (requestedSubTab) {
      setActiveSubTab(requestedSubTab.tab);
    }
  }, [requestedSubTab]);

  // Tab 1 state
  const [pasteInput, setPasteInput] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseWarnings, setParseWarnings] = useState<string[] | null>(null);

  // Tab 2 state
  const [rawNotesInput, setRawNotesInput] = useState('');
  const [questionCount, setQuestionCount] = useState<number | 'Auto'>(5);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  const handleCopyMasterPrompt = async () => {
    try {
      await navigator.clipboard.writeText(MASTER_PROMPT_TEMPLATE);
      onShowToast('Master System Prompt copied to clipboard!', 'success');
    } catch {
      onShowToast('Could not copy automatically. Please copy manually.', 'error');
    }
  };

  const handleParseAndLaunch = () => {
    setParseError(null);
    setParseWarnings(null);

    const result = parseQuizPayload(pasteInput);
    if (!result.success || !result.deck) {
      setParseError(result.error || 'Failed to parse JSON.');
      return;
    }

    if (result.warnings && result.warnings.length > 0) {
      setParseWarnings(result.warnings);
    }

    const saveRes = saveDeck(result.deck);
    if (!saveRes.ok) {
      setParseError(saveRes.error || 'Could not save deck to local storage.');
      onShowToast(saveRes.error || 'Could not save deck to local storage.', 'error');
      return;
    }

    onRefreshDecks();
    onShowToast(`"${result.deck.title}" loaded successfully!`, 'success');
    onSelectDeck(result.deck);
  };

  const handleLoadSampleDeck = (sample: QuizDeck) => {
    const saveRes = saveDeck(sample);
    if (!saveRes.ok) {
      onShowToast(saveRes.error || 'Could not save sample deck.', 'error');
      return;
    }
    onRefreshDecks();
    onShowToast(`Loaded "${sample.title}"!`, 'info');
    onSelectDeck(sample);
  };

  const handleGenerateDirect = async () => {
    if (!rawNotesInput.trim()) {
      setGenerationError('Please paste your study notes first.');
      return;
    }

    setGenerationError(null);
    setIsGenerating(true);

    try {
      const generatedDeck = await generateQuizFromRawNotes(rawNotesInput, questionCount);
      const saveRes = saveDeck(generatedDeck);
      if (!saveRes.ok) {
        setGenerationError(saveRes.error || 'Quiz generated, but failed to persist locally.');
        onShowToast(saveRes.error || 'Quiz generated, but failed to persist locally.', 'error');
        return;
      }
      onRefreshDecks();
      onShowToast(`Quiz "${generatedDeck.title}" generated successfully!`, 'success');
      onSelectDeck(generatedDeck);
    } catch (err: any) {
      console.error(err);
      setGenerationError(err?.message || 'Failed to generate quiz with Gemini. Check your API key or connection.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteDeck = (deck: QuizDeck, e: React.MouseEvent) => {
    e.stopPropagation();
    const res = deleteDeck(deck.id);
    if (!res.ok) {
      onShowToast(res.error || 'Could not delete deck.', 'error');
      return;
    }
    onRefreshDecks();
    onShowToast(`Deleted "${deck.title}".`, 'info', {
      durationMs: 6000,
      action: {
        label: 'Undo',
        onClick: () => {
          const restoreRes = saveDeck(deck);
          if (!restoreRes.ok) {
            onShowToast(restoreRes.error || 'Could not restore deck.', 'error');
            return;
          }
          onRefreshDecks();
          onShowToast(`Restored "${deck.title}"!`, 'success');
        },
      },
    });
  };

  return (
    <div className="flex flex-col gap-6 pb-12 animate-in fade-in">
      {/* Studio Header Banner */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4.5 hard-shadow">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-terracotta)] font-bold">
              Active Recall Ingestion Engine
            </span>
            <h2 className="font-serif font-bold text-xl text-[var(--ink)] mt-0.5">
              Quiz Studio
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-1 font-serif leading-relaxed">
              Bridge your external LLM workflows (ChatGPT, Claude, Gemini) OR generate an instant high-retention quiz directly from your raw notes.
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[var(--surface-card)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--accent-terracotta)] hard-shadow-sm shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border border-[var(--border-strong)] rounded-lg mt-4 bg-[var(--surface-card)] p-1 hard-shadow-sm">
          <button
            onClick={() => setActiveSubTab('paste')}
            className={`flex-1 py-2 px-3 rounded-md text-xs font-mono font-medium flex items-center justify-center gap-1.5 transition-all ${
              activeSubTab === 'paste'
                ? 'bg-[var(--ink)] text-[var(--on-accent)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Tab 1: Paste LLM Script</span>
          </button>
          <button
            onClick={() => setActiveSubTab('direct_ai')}
            className={`flex-1 py-2 px-3 rounded-md text-xs font-mono font-medium flex items-center justify-center gap-1.5 transition-all ${
              activeSubTab === 'direct_ai'
                ? 'bg-[var(--ink)] text-[var(--on-accent)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-terracotta)]" />
            <span>Tab 2: Direct AI Note-to-Quiz</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: PASTE LLM SCRIPT */}
      {activeSubTab === 'paste' && (
        <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-xl p-4.5 hard-shadow flex flex-col gap-4">
          {/* Master Prompt Copy Box */}
          <div className="p-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-[var(--ink)] flex items-center gap-1.5">
                <Copy className="w-3.5 h-3.5 text-[var(--accent-terracotta)]" />
                Master External LLM Prompt
              </span>
              <button
                onClick={handleCopyMasterPrompt}
                className="px-2.5 py-1 bg-[var(--canvas)] border border-[var(--border-strong)] rounded-md text-[11px] font-mono font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] hard-shadow-sm touch-press flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                <span>Copy Prompt</span>
              </button>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)] font-mono bg-[var(--surface-card)] p-2.5 rounded border border-[var(--border)] select-all leading-relaxed max-h-24 overflow-y-auto">
              {MASTER_PROMPT_TEMPLATE}
            </p>
            <p className="text-[10px] text-[var(--ink-faint)] font-sans">
              Tip: Paste your raw notes into Claude, ChatGPT, or Gemini with this prompt, then paste the generated JSON block below!
            </p>
          </div>

          {/* Quick Sample Deck Buttons */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-mono font-semibold text-[var(--ink-muted)]">
              Or load Atharv's verified notes decks:
            </span>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_DECKS.map((sample) => (
                <button
                  key={sample.id}
                  onClick={() => handleLoadSampleDeck(sample)}
                  className="px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] rounded-md text-xs font-mono text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-all touch-press flex items-center gap-1.5"
                >
                  <BookOpen className="w-3 h-3 text-[var(--accent-forest)]" />
                  <span className="truncate max-w-[200px]">{sample.title.split(':')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Paste Textarea */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <label className="font-semibold text-[var(--ink)]">
                Paste LLM Script Output:
              </label>
              <button
                onClick={() => setPasteInput('')}
                className="text-[var(--ink-faint)] hover:text-[var(--accent-terracotta)] text-[11px]"
              >
                Clear
              </button>
            </div>
            <textarea
              value={pasteInput}
              onChange={(e) => setPasteInput(e.target.value)}
              placeholder="Paste raw JSON script here (markdown ```json fences and conversational text will be automatically stripped)..."
              rows={8}
              className="w-full p-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-mono text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none focus:border-[var(--border-strong)] leading-relaxed resize-y"
            />
          </div>

          {parseError && (
            <div className="p-3 rounded-md bg-[var(--accent-terracotta-light)] border border-[var(--accent-terracotta)] text-xs text-[var(--accent-terracotta)] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {parseWarnings && (
            <div className="p-3 rounded-md bg-[var(--accent-forest-light)] border border-[var(--accent-forest)] text-xs text-[var(--accent-forest)] flex flex-col gap-1">
              <span className="font-bold">Notice during schema normalization:</span>
              <ul className="list-disc pl-4 text-[11px]">
                {parseWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <button
            onClick={handleParseAndLaunch}
            disabled={!pasteInput.trim()}
            className="w-full py-3 bg-[var(--ink)] text-[var(--on-accent)] rounded-lg font-mono text-xs font-semibold flex items-center justify-center gap-2 hard-shadow touch-press disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <span>Parse &amp; Launch Live Quiz</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SUB-TAB 2: DIRECT AI NOTE-TO-QUIZ */}
      {activeSubTab === 'direct_ai' && (
        <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-xl p-4.5 hard-shadow flex flex-col gap-4">
          {/* Sample Raw Notes Quick Load */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-mono font-semibold text-[var(--ink-muted)]">
              Try with Atharv's personal study notes:
            </span>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_RAW_NOTES.map((sample, idx) => (
                <button
                  key={idx}
                  onClick={() => setRawNotesInput(sample.notes)}
                  className="px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] rounded-md text-xs font-mono text-[var(--ink)] hover:bg-[var(--surface-hover)] transition-all touch-press flex items-center gap-1.5"
                >
                  <Sparkles className="w-3 h-3 text-[var(--accent-terracotta)]" />
                  <span>{sample.title}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Raw Notes Input */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <label className="font-semibold text-[var(--ink)]">
                Raw Personal Notes (with [IMP], [DEF], [TRICK]):
              </label>
              <button
                onClick={() => setRawNotesInput('')}
                className="text-[var(--ink-faint)] hover:text-[var(--accent-terracotta)] text-[11px]"
              >
                Clear
              </button>
            </div>
            <textarea
              value={rawNotesInput}
              onChange={(e) => setRawNotesInput(e.target.value)}
              placeholder="Paste your raw study notes, markdown, formulas, or bullet points here... Include [IMP], [DEF], [TRICK] markers for maximum retention precision."
              rows={9}
              className="w-full p-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-sans text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none focus:border-[var(--border-strong)] leading-relaxed resize-y"
            />
          </div>

          {/* Controls: Question Count */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
            <div>
              <span className="font-mono text-xs font-bold text-[var(--ink)] block">
                Question Target
              </span>
              <span className="text-[10px] text-[var(--ink-muted)]">
                Cognitive length per session
              </span>
            </div>
            <div className="flex items-center gap-1">
              {[5, 10, 15, 'Auto'].map((count) => (
                <button
                  key={count}
                  onClick={() => setQuestionCount(count as any)}
                  className={`px-3 py-1 rounded text-xs font-mono font-medium border transition-all ${
                    questionCount === count
                      ? 'bg-[var(--ink)] text-[var(--on-accent)] border-[var(--border-strong)]'
                      : 'bg-[var(--surface-card)] text-[var(--ink-muted)] border-[var(--border)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          {generationError && (
            <div className="p-3 rounded-md bg-[var(--accent-terracotta-light)] border border-[var(--accent-terracotta)] text-xs text-[var(--accent-terracotta)] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{generationError}</span>
            </div>
          )}

          {/* Generate Button */}
          <button
            onClick={handleGenerateDirect}
            disabled={isGenerating || !rawNotesInput.trim()}
            className="w-full py-3 bg-[var(--accent-terracotta)] text-[var(--on-accent)] rounded-lg font-mono text-xs font-semibold flex items-center justify-center gap-2 hard-shadow touch-press disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {isGenerating ? (
              <>
                <span className="w-4 h-4 border-2 border-[var(--on-accent)] border-t-transparent rounded-full animate-spin" />
                <span>Synthesizing Active Recall Quiz (Gemini Flash)...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Quiz with Gemini Flash</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* SAVED QUIZ DECKS GALLERY */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--accent-forest)]" />
            <h3 className="font-serif font-bold text-base text-[var(--ink)]">
              Available Quiz Decks ({decks.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[var(--ink-muted)]">
            Offline-Persistent
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {decks.map((deck) => (
            <div
              key={deck.id}
              onClick={() => onSelectDeck(deck)}
              className="p-4 rounded-xl bg-[var(--surface-card)] border border-[var(--border)] hover:border-[var(--border-strong)] transition-all hard-shadow cursor-pointer flex flex-col gap-2 group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]">
                      {deck.questions.length} Questions
                    </span>
                    {deck.isCustom && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent-forest-light)] text-[var(--accent-forest)] border border-[var(--accent-forest-border)]">
                        Custom
                      </span>
                    )}
                  </div>
                  <h4 className="font-serif font-bold text-sm text-[var(--ink)] group-hover:text-[var(--accent-terracotta)] transition-colors leading-snug">
                    {deck.title}
                  </h4>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {deck.isCustom && (
                    <button
                      onClick={(e) => handleDeleteDeck(deck, e)}
                      title="Delete deck"
                      className="p-1.5 text-[var(--ink-faint)] hover:text-[var(--accent-terracotta)] rounded hover:bg-[var(--accent-terracotta-light)] touch-press"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="w-7 h-7 rounded-md bg-[var(--ink)] text-[var(--on-accent)] flex items-center justify-center hard-shadow-sm group-hover:bg-[var(--accent-terracotta)] transition-colors">
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </div>
                </div>
              </div>

              <p className="text-xs text-[var(--ink-muted)] font-sans line-clamp-2 leading-relaxed">
                {deck.sourceSummary}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
