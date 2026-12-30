import React, { useState } from 'react';
import { Copy, Sparkles, FileText, AlertCircle, Play, Trash2, ArrowRight, BookOpen, Layers } from 'lucide-react';
import { QuizDeck } from '../types/quiz';
import { parseQuizPayload } from '../utils/parseQuizPayload';
import { generateQuizFromRawNotes } from '../services/geminiService';
import { SAMPLE_DECKS, SAMPLE_RAW_NOTES } from '../data/sampleDecks';
import { saveDeck, deleteDeck } from '../services/storageService';

interface StudioViewProps {
  decks: QuizDeck[];
  onSelectDeck: (deck: QuizDeck) => void;
  onRefreshDecks: () => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info') => void;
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
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'paste' | 'direct_ai'>('paste');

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
    } catch (e) {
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

    saveDeck(result.deck);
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
      saveDeck(generatedDeck);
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
    <div className="flex flex-col gap-6 pb-12 animate-in fade-in">
      {/* Studio Header Banner */}
      <div className="bg-[#F2ECE1] border border-[#DCD5C7] rounded-xl p-4.5 hard-shadow">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#C84B31] font-bold">
              Active Recall Ingestion Engine
            </span>
            <h2 className="font-serif font-bold text-xl text-[#1A1917] mt-0.5">
              Quiz Studio
            </h2>
            <p className="text-xs text-[#5C5852] mt-1 font-serif leading-relaxed">
              Bridge your external LLM workflows (ChatGPT, Claude, Gemini) OR generate an instant high-retention quiz directly from your raw notes.
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#FAF8F5] border border-[#1A1917] flex items-center justify-center text-[#C84B31] hard-shadow-sm shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border border-[#1A1917] rounded-lg mt-4 bg-[#FAF8F5] p-1 hard-shadow-sm">
          <button
            onClick={() => setActiveSubTab('paste')}
            className={`flex-1 py-2 px-3 rounded-md text-xs font-mono font-medium flex items-center justify-center gap-1.5 transition-all ${
              activeSubTab === 'paste'
                ? 'bg-[#1A1917] text-[#FAF8F5]'
                : 'text-[#5C5852] hover:text-[#1A1917]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Tab 1: Paste LLM Script</span>
          </button>
          <button
            onClick={() => setActiveSubTab('direct_ai')}
            className={`flex-1 py-2 px-3 rounded-md text-xs font-mono font-medium flex items-center justify-center gap-1.5 transition-all ${
              activeSubTab === 'direct_ai'
                ? 'bg-[#1A1917] text-[#FAF8F5]'
                : 'text-[#5C5852] hover:text-[#1A1917]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C84B31]" />
            <span>Tab 2: Direct AI Note-to-Quiz</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: PASTE LLM SCRIPT */}
      {activeSubTab === 'paste' && (
        <div className="bg-[#FAF8F5] border border-[#DCD5C7] rounded-xl p-4.5 hard-shadow flex flex-col gap-4">
          {/* Master Prompt Copy Box */}
          <div className="p-3.5 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7] flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-[#1A1917] flex items-center gap-1.5">
                <Copy className="w-3.5 h-3.5 text-[#C84B31]" />
                Master External LLM Prompt
              </span>
              <button
                onClick={handleCopyMasterPrompt}
                className="px-2.5 py-1 bg-[#F9F7F4] border border-[#1A1917] rounded-md text-[11px] font-mono font-medium text-[#1A1917] hover:bg-[#FAF8F5] hard-shadow-sm touch-press flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                <span>Copy Prompt</span>
              </button>
            </div>
            <p className="text-[11px] text-[#5C5852] font-mono bg-[#FAF8F5] p-2.5 rounded border border-[#DCD5C7] select-all leading-relaxed max-h-24 overflow-y-auto">
              {MASTER_PROMPT_TEMPLATE}
            </p>
            <p className="text-[10px] text-[#8E8980] font-sans">
              Tip: Paste your raw notes into Claude, ChatGPT, or Gemini with this prompt, then paste the generated JSON block below!
            </p>
          </div>

          {/* Quick Sample Deck Buttons */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-mono font-semibold text-[#5C5852]">
              Or load Atharv's verified notes decks:
            </span>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_DECKS.map((sample) => (
                <button
                  key={sample.id}
                  onClick={() => handleLoadSampleDeck(sample)}
                  className="px-2.5 py-1.5 bg-[#F2ECE1] border border-[#DCD5C7] hover:border-[#1A1917] rounded-md text-xs font-mono text-[#1A1917] hover:bg-[#FAF8F5] transition-all touch-press flex items-center gap-1.5"
                >
                  <BookOpen className="w-3 h-3 text-[#2D5A27]" />
                  <span className="truncate max-w-[200px]">{sample.title.split(':')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Paste Textarea */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <label className="font-semibold text-[#1A1917]">
                Paste LLM Script Output:
              </label>
              <button
                onClick={() => setPasteInput('')}
                className="text-[#8E8980] hover:text-[#C84B31] text-[11px]"
              >
                Clear
              </button>
            </div>
            <textarea
              value={pasteInput}
              onChange={(e) => setPasteInput(e.target.value)}
              placeholder="Paste raw JSON script here (markdown ```json fences and conversational text will be automatically stripped)..."
              rows={8}
              className="w-full p-3 rounded-lg border border-[#DCD5C7] bg-[#F2ECE1] text-xs font-mono text-[#1A1917] focus:outline-none focus:border-[#1A1917] leading-relaxed resize-y"
            />
          </div>

          {parseError && (
            <div className="p-3 rounded-md bg-[#F8EBE8] border border-[#C84B31] text-xs text-[#C84B31] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {parseWarnings && (
            <div className="p-3 rounded-md bg-[#EBF3EA] border border-[#2D5A27] text-xs text-[#2D5A27] flex flex-col gap-1">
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
            className="w-full py-3 bg-[#1A1917] text-[#FAF8F5] rounded-lg font-mono text-xs font-semibold flex items-center justify-center gap-2 hard-shadow touch-press disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <span>Parse &amp; Launch Live Quiz</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SUB-TAB 2: DIRECT AI NOTE-TO-QUIZ */}
      {activeSubTab === 'direct_ai' && (
        <div className="bg-[#FAF8F5] border border-[#DCD5C7] rounded-xl p-4.5 hard-shadow flex flex-col gap-4">
          {/* Sample Raw Notes Quick Load */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-mono font-semibold text-[#5C5852]">
              Try with Atharv's personal study notes:
            </span>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_RAW_NOTES.map((sample, idx) => (
                <button
                  key={idx}
                  onClick={() => setRawNotesInput(sample.notes)}
                  className="px-2.5 py-1.5 bg-[#F2ECE1] border border-[#DCD5C7] hover:border-[#1A1917] rounded-md text-xs font-mono text-[#1A1917] hover:bg-[#FAF8F5] transition-all touch-press flex items-center gap-1.5"
                >
                  <Sparkles className="w-3 h-3 text-[#C84B31]" />
                  <span>{sample.title}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Raw Notes Input */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <label className="font-semibold text-[#1A1917]">
                Raw Personal Notes (with [IMP], [DEF], [TRICK]):
              </label>
              <button
                onClick={() => setRawNotesInput('')}
                className="text-[#8E8980] hover:text-[#C84B31] text-[11px]"
              >
                Clear
              </button>
            </div>
            <textarea
              value={rawNotesInput}
              onChange={(e) => setRawNotesInput(e.target.value)}
              placeholder="Paste your raw study notes, markdown, formulas, or bullet points here... Include [IMP], [DEF], [TRICK] markers for maximum retention precision."
              rows={9}
              className="w-full p-3 rounded-lg border border-[#DCD5C7] bg-[#F2ECE1] text-xs font-sans text-[#1A1917] focus:outline-none focus:border-[#1A1917] leading-relaxed resize-y"
            />
          </div>

          {/* Controls: Question Count */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7]">
            <div>
              <span className="font-mono text-xs font-bold text-[#1A1917] block">
                Question Target
              </span>
              <span className="text-[10px] text-[#5C5852]">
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
                      ? 'bg-[#1A1917] text-[#FAF8F5] border-[#1A1917]'
                      : 'bg-[#FAF8F5] text-[#5C5852] border-[#DCD5C7] hover:border-[#1A1917]'
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          {generationError && (
            <div className="p-3 rounded-md bg-[#F8EBE8] border border-[#C84B31] text-xs text-[#C84B31] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{generationError}</span>
            </div>
          )}

          {/* Generate Button */}
          <button
            onClick={handleGenerateDirect}
            disabled={isGenerating || !rawNotesInput.trim()}
            className="w-full py-3 bg-[#C84B31] text-[#FAF8F5] rounded-lg font-mono text-xs font-semibold flex items-center justify-center gap-2 hard-shadow touch-press disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {isGenerating ? (
              <>
                <span className="w-4 h-4 border-2 border-[#FAF8F5] border-t-transparent rounded-full animate-spin" />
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
            <Layers className="w-4 h-4 text-[#2D5A27]" />
            <h3 className="font-serif font-bold text-base text-[#1A1917]">
              Available Quiz Decks ({decks.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[#5C5852]">
            Offline-Persistent
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {decks.map((deck) => (
            <div
              key={deck.id}
              onClick={() => onSelectDeck(deck)}
              className="p-4 rounded-xl bg-[#FAF8F5] border border-[#DCD5C7] hover:border-[#1A1917] transition-all hard-shadow cursor-pointer flex flex-col gap-2 group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F2ECE1] border border-[#DCD5C7] text-[#1A1917]">
                      {deck.questions.length} Questions
                    </span>
                    {deck.isCustom && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EBF3EA] text-[#2D5A27] border border-[#2D5A27]/30">
                        Custom
                      </span>
                    )}
                  </div>
                  <h4 className="font-serif font-bold text-sm text-[#1A1917] group-hover:text-[#C84B31] transition-colors leading-snug">
                    {deck.title}
                  </h4>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {deck.isCustom && (
                    <button
                      onClick={(e) => handleDeleteDeck(deck.id, deck.title, e)}
                      title="Delete deck"
                      aria-label={`Delete deck ${deck.title}`}
                      className="p-1.5 text-[#8E8980] hover:text-[#C84B31] rounded hover:bg-[#F8EBE8] touch-press"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="w-7 h-7 rounded-md bg-[#1A1917] text-[#FAF8F5] flex items-center justify-center hard-shadow-sm group-hover:bg-[#C84B31] transition-colors">
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#5C5852] font-sans line-clamp-2 leading-relaxed">
                {deck.sourceSummary}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
