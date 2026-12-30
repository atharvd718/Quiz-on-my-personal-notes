import { AISynthesis, QuizDeck, RecallKeep } from '../types/quiz';
import { getApiKeyOverride } from './storageService';
import { extractJSONString, parseQuizPayload } from '../utils/parseQuizPayload';

const SYSTEM_INSTRUCTION_QUIZ = `You are an expert cognitive learning architect and technical quiz generator.
Your objective: Convert the user's personal study notes into a rigorous, active-recall multiple-choice quiz.

CRITICAL INSTRUCTIONS:
1. Scan for custom semantic markers in the notes:
   - [IMP] -> Mark tag as "IMP" (Core invariant, memory foundation, critical exam anchor)
   - [DEF] -> Mark tag as "DEF" (Precise technical definition, terminology)
   - [TRICK] -> Mark tag as "TRICK" (Mnemonic, cognitive rhythm, interview trap, OA speed technique)
   - If not marked, use "CONCEPT".
2. Assign realistic "recommended_seconds" (between 25 and 90 seconds) based on question complexity.
3. Every question must have exactly 4 plausible, high-quality options.
4. "correct_index" must be the zero-based index (0, 1, 2, or 3) of the correct option.
5. "explanation" must provide clear pedagogical reasoning.
6. "trick_hint" must extract or reconstruct the key mnemonic, shortcut, or mental model from the notes.
7. Output ONLY a valid JSON object matching this schema with NO markdown code fences or conversational text:
{
  "deck_title": "Descriptive Deck Title",
  "source_summary": "1-2 line summary of notes covered",
  "questions": [
    {
      "id": 1,
      "tag": "IMP" | "DEF" | "TRICK" | "CONCEPT",
      "question": "Question text here",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_index": 0,
      "recommended_seconds": 40,
      "explanation": "Detailed explanation",
      "trick_hint": "Author's trick or mnemonic"
    }
  ]
}`;

function getApiKey(): string {
  const override = getApiKeyOverride();
  if (override) return override;
  return import.meta.env.VITE_GEMINI_API_KEY || '';
}

const GEMINI_TIMEOUT_MS = 45_000;

function formatGeminiErrorMessage(rawBody: string, status: number): string {
  try {
    const parsed = JSON.parse(rawBody);
    const msg = parsed?.error?.message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return `${status}: ${msg.trim()}`;
    }
  } catch {
    // plain text body
  }
  const compact = rawBody.trim().slice(0, 220);
  return compact ? `${status} - ${compact}` : `HTTP ${status}`;
}

/**
 * Direct REST invocation of Gemini 2.5 Flash with fallback models and timeout protection.
 */
async function callGeminiREST(
  prompt: string,
  systemInstruction: string,
  jsonMode = true
): Promise<string> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error(
      'Gemini API Key missing. Please ensure VITE_GEMINI_API_KEY is configured or add your key in Settings.'
    );
  }

  // Primary model and fallback
  const models = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-2.0-flash'];

  let lastError: any = null;

  for (const model of models) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const payload: any = {
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          topP: 0.95,
        },
      };

      if (systemInstruction) {
        payload.systemInstruction = {
          parts: [{ text: systemInstruction }],
        };
      }

      if (jsonMode) {
        payload.generationConfig.responseMimeType = 'application/json';
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errorBody = await res.text();
        console.warn(`Model ${model} returned ${res.status}:`, errorBody);
        lastError = new Error(`Gemini API (${model}) failed: ${formatGeminiErrorMessage(errorBody, res.status)}`);
        // Don't retry fallback models on non-retryable auth/client errors
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          break;
        }
        continue; // Try fallback model
      }

      const data = await res.json();
      const blockReason = data?.promptFeedback?.blockReason;
      if (blockReason) {
        lastError = new Error(`Gemini API blocked this request (${blockReason}).`);
        break;
      }

      const candidate = data?.candidates?.[0];
      const textOutput = candidate?.content?.parts?.[0]?.text;
      if (!textOutput) {
        const finishReason = candidate?.finishReason;
        lastError = new Error(
          finishReason
            ? `Gemini API returned no content (reason: ${finishReason}).`
            : 'Gemini API returned an empty candidate.'
        );
        if (finishReason === 'SAFETY' || finishReason === 'RECITATION') {
          break;
        }
        continue;
      }

      return textOutput;
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        lastError = new Error(`Gemini API request timed out after ${GEMINI_TIMEOUT_MS / 1000}s. Please try again.`);
        break;
      }
      console.warn(`Attempt with ${model} failed:`, err);
      lastError = err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw lastError || new Error('All Gemini API model attempts failed.');
}

/**
 * Parse and validate an AISynthesis JSON response from Gemini.
 * Never fabricates positive feedback on malformed responses.
 */
export function parseAISynthesisResponse(responseText: string, deckTitle: string): AISynthesis {
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJSONString(responseText));
  } catch (err: any) {
    throw new Error(
      `Gemini returned invalid synthesis JSON: ${err?.message || 'Parse error'}. Please retry Gap Analysis.`
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gemini returned an unexpected synthesis format. Please retry Gap Analysis.');
  }

  const record = parsed as Record<string, unknown>;
  const hasAnyExpectedKey =
    'nailedConnections' in record ||
    'missedNuances' in record ||
    'polishedSnippet' in record;

  if (!hasAnyExpectedKey) {
    throw new Error(
      'Gemini synthesis response was missing required fields (nailedConnections, missedNuances, polishedSnippet).'
    );
  }

  const toStringArray = (val: unknown): string[] =>
    Array.isArray(val)
      ? val.map(item => String(item ?? '').trim()).filter(Boolean)
      : [];

  return {
    nailedConnections: toStringArray(record.nailedConnections),
    missedNuances: toStringArray(record.missedNuances),
    polishedSnippet:
      typeof record.polishedSnippet === 'string' && record.polishedSnippet.trim().length > 0
        ? record.polishedSnippet.trim()
        : `// Key takeaways from ${deckTitle}`,
  };
}

/**
 * Generate a full QuizDeck directly from raw notes using Gemini.
 */
export async function generateQuizFromRawNotes(
  rawNotes: string,
  questionCount: number | 'Auto' = 5
): Promise<QuizDeck> {
  const countInstruction =
    questionCount === 'Auto'
      ? 'Generate an optimal number of questions (typically 5 to 8) to comprehensively cover all core markers.'
      : `Generate exactly ${questionCount} questions.`;

  const userPrompt = `Here are my raw personal study notes. ${countInstruction}\n\n=== NOTES BEGIN ===\n${rawNotes}\n=== NOTES END ===`;

  const responseText = await callGeminiREST(userPrompt, SYSTEM_INSTRUCTION_QUIZ, true);

  const parseResult = parseQuizPayload(responseText);
  if (!parseResult.success || !parseResult.deck) {
    throw new Error(parseResult.error || 'Failed to parse generated quiz schema from Gemini.');
  }

  return parseResult.deck;
}

/**
 * Compare Spoken Keeps vs. Original Notes / Questions to identify retention gaps.
 */
export async function compareKeepsVsNotes(
  deck: QuizDeck,
  keeps: RecallKeep[]
): Promise<AISynthesis> {
  if (!keeps || keeps.length === 0) {
    return {
      nailedConnections: ['No spoken keeps recorded for this session.'],
      missedNuances: ['Try recording a voice keep during pause mode or after answering to capture your mental models.'],
      polishedSnippet: `// ${deck.title}\n// Retake quiz and speak aloud your [TRICK] to enable AI gap analysis!`,
    };
  }

  const prompt = `You are Atharv's active recall coach and cognitive synthesis engine.
Compare the user's spoken "Keeps" (recorded during pause or post-answer) against the actual quiz questions, explanations, and tricks.

=== QUIZ DECK: ${deck.title} ===
Summary: ${deck.sourceSummary}

QUESTIONS & EXPLANATIONS:
${deck.questions
  .map(
    (q) =>
      `Q${q.id} [${q.tag}]: ${q.question}\nCorrect Answer: ${q.options[q.correct_index]}\nExplanation: ${q.explanation}\nTrick/Hint: ${q.trick_hint || 'None'}`
  )
  .join('\n\n')}

=== USER'S SPOKEN KEEPS & TRANSCRIPTS ===
${keeps
  .map(
    (k) =>
      `- For Q${k.questionId} (${k.tag}, phase: ${k.phase}): "${k.transcriptText}"`
  )
  .join('\n')}

INSTRUCTIONS:
Produce a strict JSON object with exactly three fields:
1. "nailedConnections": array of 2-3 concise strings identifying unique mental models, analogies, or correct realizations the user clearly articulated in their own voice.
2. "missedNuances": array of 2-3 concise strings identifying technical traps, missing formula parts, or unmentioned [TRICK] steps from the source notes.
3. "polishedSnippet": a clean, compact markdown/code snippet (3-6 lines) summarizing the exact refined mental trigger the user should paste back into their permanent notes.

Output ONLY valid JSON.`;

  const systemPrompt = `You are a precision technical revision coach. Return valid JSON only with keys: "nailedConnections", "missedNuances", "polishedSnippet".`;

  const responseText = await callGeminiREST(prompt, systemPrompt, true);

  return parseAISynthesisResponse(responseText, deck.title);
}
