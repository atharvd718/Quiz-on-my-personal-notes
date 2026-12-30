import React, { useState, useEffect } from 'react';
import { Copy, Sparkles, FileText, AlertCircle, Play, Trash2, ArrowRight, BookOpen, Layers } from 'lucide-react';
import { QuizDeck } from '../types/quiz';
import { StudioSubTab } from '../types/search';
import { parseQuizPayload } from '../utils/parseQuizPayload';
import { generateQuizFromRawNotes } from '../services/geminiService';
import { SAMPLE_DECKS, SAMPLE_RAW_NOTES } from '../data/sampleDecks';
import { saveDeck, deleteDeck } from '../services/storageService';

interface StudioViewProps {
  decks: QuizDeck[];
  onSelectDeck: (deck: QuizDeck) => void;
  onRefreshDecks: () => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info') => void;
  requestedSubTab?: { tab: StudioSubTab; nonce: number } | null;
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
  const [activeSubTab, setActiveSubTab] = useState<StudioSubTab>('paste');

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

    const saved = saveDeck(result.deck);
    if (!saved) {
      setParseError('Could not save deck to local storage (storage may be full).');
      return;
    }
    onRefreshDecks();
    onShowToast(`"${result.deck.title}" loaded successfully!`, 'success');
    onSelectDeck(result.deck);
  };

  const handleLoadSampleDeck = (sample: QuizDeck) => {
    saveDeck(sample);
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
      const saved = saveDeck(generatedDeck);
      if (!saved) {
        setGenerationError('Quiz generated, but could not save to local storage (storage may be full).');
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

  const handleDeleteDeck = (deckId: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Delete deck "${title}"?`)) {
      deleteDeck(deckId);
      onRefreshDecks();
      onShowToast(`Deleted "${title}".`, 'info');
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Studio Header Banner */}
      <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-4 sm:p-5 hard-shadow">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-primary)] font-bold">
              Active Recall Ingestion Engine
            </span>
            <h2 className="font-serif font-bold text-xl text-[var(--text-primary)] mt-0.5">
              Quiz Studio
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 font-serif leading-relaxed max-w-2xl">
              Bridge your external LLM workflows (ChatGPT, Claude, Gemini) OR generate an instant high-retention quiz directly from your raw notes.
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--accent-primary)] hard-shadow-sm shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-col sm:flex-row border border-[var(--border-strong)] rounded-lg mt-4 bg-[var(--bg-surface)] p-1 gap-1 hard-shadow-sm">
          <button
            type="button"
            onClick={() => setActiveSubTab('paste')}
            className={`flex-1 py-2 px-3 rounded-md text-xs font-mono font-medium flex items-center justify-center gap-1.5 transition-all ${
              activeSubTab === 'paste'
                ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Tab 1: Paste LLM Script</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('direct_ai')}
            className={`flex-1 py-2 px-3 rounded-md text-xs font-mono font-medium flex items-center justify-center gap-1.5 transition-all ${
              activeSubTab === 'direct_ai'
                ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tab 2: Direct AI Note-to-Quiz</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: PASTE LLM SCRIPT */}
      {activeSubTab === 'paste' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 sm:p-5 hard-shadow flex flex-col gap-4">
          {/* Master Prompt Copy Box */}
          <div className="p-3.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <Copy className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                Master External LLM Prompt
              </span>
              <button
                type="button"
                onClick={handleCopyMasterPrompt}
                className="px-2.5 py-1 bg-[var(--bg-base)] border border-[var(--border-strong)] rounded-md text-[11px] font-mono font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] hard-shadow-sm touch-press flex items-center gap-1 shrink-0"
              >
                <Copy className="w-3 h-3" />
                <span>Copy Prompt</span>
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] font-mono bg-[var(--bg-surface)] p-2.5 rounded border border-[var(--border-subtle)] select-all leading-relaxed max-h-24 overflow-y-auto">
              {MASTER_PROMPT_TEMPLATE}
            </p>
            <p className="text-[10px] text-[var(--text-muted)] font-sans">
              Tip: Paste your raw notes into Claude, ChatGPT, or Gemini with this prompt, then paste the generated JSON block below!
            </p>
          </div>

          {/* Quick Sample Deck Buttons */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-mono font-semibold text-[var(--text-muted)]">
              Or load Atharv's verified notes decks:
            </span>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_DECKS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSampleDeck(sample)}
                  className="px-2.5 py-1.5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] rounded-md text-xs font-mono text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-all touch-press flex items-center gap-1.5"
                >
                  <BookOpen className="w-3 h-3 text-[var(--accent-secondary)]" />
                  <span className="truncate max-w-[200px]">{sample.title.split(':')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Paste Textarea */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <label className="font-semibold text-[var(--text-primary)]">
                Paste LLM Script Output:
              </label>
              <button
                type="button"
                onClick={() => setPasteInput('')}
                className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] text-[11px]"
              >
                Clear
              </button>
            </div>
            <textarea
              value={pasteInput}
              onChange={(e) => setPasteInput(e.target.value)}
              placeholder="Paste raw JSON script here (markdown ```json fences and conversational text will be automatically stripped)..."
              rows={7}
              className="w-full p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)] leading-relaxed resize-y"
            />
          </div>

          {parseError && (
            <div className="p-3 rounded-md bg-[var(--status-danger-bg)] border border-[var(--status-danger)] text-xs text-[var(--status-danger)] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {parseWarnings && (
            <div className="p-3 rounded-md bg-[var(--status-success-bg)] border border-[var(--status-success)] text-xs text-[var(--status-success)] flex flex-col gap-1">
              <span className="font-bold">Notice during schema normalization:</span>
              <ul className="list-disc pl-4 text-[11px]">
                {parseWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            onClick={handleParseAndLaunch}
            disabled={!pasteInput.trim()}
            className="w-full py-3 bg-[var(--accent-primary)] text-[var(--text-on-accent)] rounded-lg font-mono text-xs font-semibold flex items-center justify-center gap-2 hard-shadow touch-press disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <span>Parse &amp; Launch Live Quiz</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SUB-TAB 2: DIRECT AI NOTE-TO-QUIZ */}
      {activeSubTab === 'direct_ai' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 sm:p-5 hard-shadow flex flex-col gap-4">
          {/* Sample Raw Notes Quick Load */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-mono font-semibold text-[var(--text-muted)]">
              Try with Atharv's personal study notes:
            </span>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_RAW_NOTES.map((sample, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setRawNotesInput(sample.notes)}
                  className="px-2.5 py-1.5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] rounded-md text-xs font-mono text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-all touch-press flex items-center gap-1.5"
                >
                  <Sparkles className="w-3 h-3 text-[var(--accent-primary)]" />
                  <span>{sample.title}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Raw Notes Input */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <label className="font-semibold text-[var(--text-primary)]">
                Raw Personal Notes (with [IMP], [DEF], [TRICK]):
              </label>
              <button
                type="button"
                onClick={() => setRawNotesInput('')}
                className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] text-[11px]"
              >
                Clear
              </button>
            </div>
            <textarea
              value={rawNotesInput}
              onChange={(e) => setRawNotesInput(e.target.value)}
              placeholder="Paste your raw study notes, markdown, formulas, or bullet points here... Include [IMP], [DEF], [TRICK] markers for maximum retention precision."
              rows={8}
              className="w-full p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-sans text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)] leading-relaxed resize-y"
            />
          </div>

          {/* Controls: Question Count */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <div>
              <span className="font-mono text-xs font-bold text-[var(--text-primary)] block">
                Question Target
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">
                Cognitive length per session
              </span>
            </div>
            <div className="flex items-center gap-1">
              {([5, 10, 15, 'Auto'] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setQuestionCount(count)}
                  className={`px-3 py-1.5 rounded text-xs font-mono font-medium border transition-all ${
                    questionCount === count
                      ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          {generationError && (
            <div className="p-3 rounded-md bg-[var(--status-danger-bg)] border border-[var(--status-danger)] text-xs text-[var(--status-danger)] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{generationError}</span>
            </div>
          )}

          {/* Generate Button */}
          <button
            type="button"
            onClick={handleGenerateDirect}
            disabled={isGenerating || !rawNotesInput.trim()}
            className="w-full py-3 bg-[var(--accent-primary)] text-[var(--text-on-accent)] rounded-lg font-mono text-xs font-semibold flex items-center justify-center gap-2 hard-shadow touch-press disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {isGenerating ? (
              <>
                <span className="w-4 h-4 border-2 border-[var(--text-on-accent)] border-t-transparent rounded-full animate-spin" />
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
            <Layers className="w-4 h-4 text-[var(--accent-secondary)]" />
            <h3 className="font-serif font-bold text-base text-[var(--text-primary)]">
              Available Quiz Decks ({decks.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            Local Storage
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {decks.map((deck) => (
            <div
              key={deck.id}
              onClick={() => onSelectDeck(deck)}
              className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-all hard-shadow cursor-pointer flex flex-col gap-2 group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                      {deck.questions.length} Questions
                    </span>
                    {deck.isCustom && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--tag-trick-bg)] text-[var(--tag-trick-text)] border border-[var(--tag-trick-text)]/30">
                        Custom
                      </span>
                    )}
                  </div>
                  <h4 className="font-serif font-bold text-sm text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors leading-snug">
                    {deck.title}
                  </h4>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {deck.isCustom && (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteDeck(deck.id, deck.title, e)}
                      title="Delete deck"
                      aria-label={`Delete deck ${deck.title}`}
                      className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-danger)] rounded hover:bg-[var(--status-danger-bg)] touch-press"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="w-7 h-7 rounded-md bg-[var(--accent-primary)] text-[var(--text-on-accent)] flex items-center justify-center hard-shadow-sm group-hover:opacity-90 transition-opacity">
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </div>
                </div>
              </div>

              <p className="text-xs text-[var(--text-muted)] font-sans line-clamp-2 leading-relaxed">
                {deck.sourceSummary}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
