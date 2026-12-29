import { AISynthesis, QuizDeck, RecallKeep, SessionReport } from '../types/quiz';
import { getApiKeyOverride } from './storageService';
import { extractJSONString, parseQuizPayload } from '../utils/parseQuizPayload';

const REQUEST_TIMEOUT_MS = 25000;
const NON_RETRYABLE_STATUSES = new Set([400, 401, 403]);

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

/**
 * Direct REST invocation of Gemini 2.5 Flash with fallback models,
 * 25s AbortController timeout, header auth, and fast-fail on 400/401/403.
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

  const models = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-2.0-flash'];
  let lastError: Error | null = null;

  for (const model of models) {
    const controller = new AbortController();
    const timeoutId = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

      const payload: Record<string, unknown> = {
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          topP: 0.95,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      };

      if (systemInstruction) {
        payload.systemInstruction = {
          parts: [{ text: systemInstruction }],
        };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errorBody = await res.text();
        console.warn(`Model ${model} returned ${res.status}:`, errorBody);
        const err = new Error(`Gemini API (${model}) failed: ${res.status} - ${errorBody}`);
        if (NON_RETRYABLE_STATUSES.has(res.status)) {
          throw err;
        }
        lastError = err;
        continue;
      }

      const data = await res.json();
      const textOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textOutput) {
        throw new Error('Gemini API returned an empty candidate.');
      }

      return textOutput;
    } catch (err: unknown) {
      if (err instanceof Error && err.message.startsWith('Gemini API (')) {
        const statusMatch = err.message.match(/failed: (\d{3})\b/);
        if (statusMatch && NON_RETRYABLE_STATUSES.has(Number(statusMatch[1]))) {
          throw err;
        }
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        lastError = new Error(`Gemini API (${model}) timed out after ${REQUEST_TIMEOUT_MS / 1000}s.`);
        console.warn(lastError.message);
      } else {
        console.warn(`Attempt with ${model} failed:`, err);
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    } finally {
      globalThis.clearTimeout(timeoutId);
    }
  }

  throw lastError || new Error('All Gemini API model attempts failed.');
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
  _report: SessionReport,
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

  try {
    const cleaned = extractJSONString(responseText);
    const parsed = JSON.parse(cleaned);
    return {
      nailedConnections: Array.isArray(parsed.nailedConnections)
        ? parsed.nailedConnections
        : ['Strong conceptual grasp of the core problem.'],
      missedNuances: Array.isArray(parsed.missedNuances)
        ? parsed.missedNuances
        : ['Verify 64-bit bounds and boundary conditions.'],
      polishedSnippet:
        typeof parsed.polishedSnippet === 'string'
          ? parsed.polishedSnippet
          : `// Refined revision snippet\n// ${deck.title}`,
    };
  } catch {
    return {
      nailedConnections: ['Completed the quiz and articulated thoughts clearly.'],
      missedNuances: ['Review edge cases in the question explanations.'],
      polishedSnippet: `// Key takeaways from ${deck.title}\n// Remember your [TRICK] and safe habits!`,
    };
  }
}
