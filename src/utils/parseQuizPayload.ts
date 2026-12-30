import { QuizDeck, QuizQuestion, SemanticTag } from '../types/quiz';

export interface ParseResult {
  success: boolean;
  deck?: QuizDeck;
  error?: string;
  warnings?: string[];
}

/**
 * Robust JSON extraction from LLM responses:
 * - Strips Markdown code blocks (```json ... ``` or ``` ...)
 * - Strips leading / trailing conversational chatter
 * - Cleans common JSON syntax issues like trailing commas
 */
export function extractJSONString(rawInput: string): string {
  let cleaned = rawInput.trim();

  // Strip code fences if present
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)\s*```/i;
  const match = cleaned.match(fenceRegex);
  if (match && match[1]) {
    cleaned = match[1].trim();
  }

  // Locate outer JSON container (object `{...}` or top-level array `[...]`)
  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');
  const useArray =
    firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace);

  if (useArray) {
    const lastBracket = cleaned.lastIndexOf(']');
    if (lastBracket > firstBracket) {
      cleaned = cleaned.substring(firstBracket, lastBracket + 1);
    }
  } else {
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    }
  }

  // Remove trailing commas before closing braces or brackets (common LLM JSON flaw)
  cleaned = cleaned.replace(/,\s*([\]}])/g, '$1');

  return cleaned;
}

function normalizeTag(rawTag: any): SemanticTag {
  if (typeof rawTag !== 'string') return 'CONCEPT';
  const upper = rawTag.toUpperCase().trim();
  if (upper.includes('TRICK')) return 'TRICK';
  if (upper.includes('IMP') || upper.includes('IMPORTANT')) return 'IMP';
  if (upper.includes('DEF') || upper.includes('DEFINITION')) return 'DEF';
  return 'CONCEPT';
}

function sanitizeQuestion(q: any, index: number, warnings: string[]): QuizQuestion {
  const id = typeof q.id === 'number' ? q.id : index + 1;
  const tag = normalizeTag(q.tag || q.marker || q.type);
  const questionText = typeof q.question === 'string' && q.question.trim().length > 0
    ? q.question.trim()
    : `Question ${index + 1}`;

  // Normalize options to 4 strings
  let options: [string, string, string, string] = ['', '', '', ''];
  if (Array.isArray(q.options) && q.options.length > 0) {
    const rawOpts = q.options.map((o: any) => String(o ?? '').trim()).filter(Boolean);
    while (rawOpts.length < 4) {
      rawOpts.push(`Option ${rawOpts.length + 1}`);
      warnings.push(`Padded missing option for Q${id}`);
    }
    options = [rawOpts[0], rawOpts[1], rawOpts[2], rawOpts[3]];
  } else {
    options = ['Option A', 'Option B', 'Option C', 'Option D'];
    warnings.push(`Generated fallback options for Q${id}`);
  }

  // Normalize correct_index
  let correctIndex = 0;
  if (typeof q.correct_index === 'number' && Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index <= 3) {
    correctIndex = q.correct_index;
  } else if (typeof q.correctIndex === 'number' && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3) {
    correctIndex = q.correctIndex;
  } else if (typeof q.answer === 'number' && Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3) {
    correctIndex = q.answer;
  } else if (typeof q.answer === 'string') {
    // If given "A", "B", "C", "D"
    const char = q.answer.trim().toUpperCase();
    if (char === 'A') correctIndex = 0;
    else if (char === 'B') correctIndex = 1;
    else if (char === 'C') correctIndex = 2;
    else if (char === 'D') correctIndex = 3;
  }

  // Normalize recommended_seconds (default 45s, bounds 15s - 180s)
  let recSec = 45;
  const parsedSec = Number(q.recommended_seconds ?? q.recommendedSeconds ?? q.duration);
  if (!isNaN(parsedSec) && parsedSec >= 15 && parsedSec <= 300) {
    recSec = Math.round(parsedSec);
  } else {
    // Estimate based on question text length
    recSec = Math.min(90, Math.max(30, Math.round(questionText.length / 4)));
  }

  const explanation = typeof q.explanation === 'string' && q.explanation.trim().length > 0
    ? q.explanation.trim()
    : 'No explanation provided.';

  const trickHint = typeof q.trick_hint === 'string' && q.trick_hint.trim().length > 0
    ? q.trick_hint.trim()
    : typeof q.trick === 'string' && q.trick.trim().length > 0
      ? q.trick.trim()
      : undefined;

  return {
    id,
    tag,
    question: questionText,
    options,
    correct_index: correctIndex,
    recommended_seconds: recSec,
    explanation,
    trick_hint: trickHint,
  };
}

export function parseQuizPayload(rawInput: string): ParseResult {
  if (!rawInput || typeof rawInput !== 'string' || rawInput.trim().length === 0) {
    return {
      success: false,
      error: 'Please paste a JSON quiz script or notes to parse.',
    };
  }

  const warnings: string[] = [];

  try {
    const jsonStr = extractJSONString(rawInput);
    const parsed = JSON.parse(jsonStr);

    // Support both { "questions": [...] } and direct array [...]
    let rawQuestions: any[] = [];
    let title = 'Imported Custom Quiz';
    let summary = 'Imported from personal LLM notes.';

    if (Array.isArray(parsed)) {
      rawQuestions = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const rawTitle = parsed.deck_title ?? parsed.title ?? parsed.deckTitle;
      const rawSummary = parsed.source_summary ?? parsed.sourceSummary ?? parsed.summary;
      if (typeof rawTitle === 'string' && rawTitle.trim().length > 0) {
        title = rawTitle.trim();
      }
      if (typeof rawSummary === 'string' && rawSummary.trim().length > 0) {
        summary = rawSummary.trim();
      }
      if (Array.isArray(parsed.questions)) {
        rawQuestions = parsed.questions;
      } else if (Array.isArray(parsed.quiz)) {
        rawQuestions = parsed.quiz;
      } else if (Array.isArray(parsed.items)) {
        rawQuestions = parsed.items;
      }
    }

    if (!rawQuestions || rawQuestions.length === 0) {
      return {
        success: false,
        error: 'JSON parsed successfully, but could not find a valid "questions" array.',
      };
    }

    const sanitizedQuestions: QuizQuestion[] = rawQuestions.map((q, idx) =>
      sanitizeQuestion(q, idx, warnings)
    );

    const deckId = `deck-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const deck: QuizDeck = {
      id: deckId,
      title: title.trim(),
      sourceSummary: summary.trim(),
      createdAt: new Date().toISOString(),
      questions: sanitizedQuestions,
      isCustom: true,
    };

    return {
      success: true,
      deck,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  } catch (err: any) {
    return {
      success: false,
      error: `Failed to parse JSON: ${err?.message || 'Invalid syntax'}. Ensure the LLM output conforms to the JSON schema.`,
    };
  }
}
