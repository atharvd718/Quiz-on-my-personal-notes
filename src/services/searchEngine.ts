import { QuizDeck, RecallKeep, SemanticTag, SessionReport } from '../types/quiz';
import { UsageSignal } from './storageService';

export type SearchCategory =
  | 'all'
  | 'decks'
  | 'questions'
  | 'keeps'
  | 'pages'
  | 'tools'
  | 'reports';

export type SearchItemType =
  | 'deck'
  | 'question'
  | 'keep'
  | 'page'
  | 'tool'
  | 'report';

export type SearchActionPayload =
  | { kind: 'page'; tab: 'studio' | 'quiz' | 'vault' | 'settings' }
  | { kind: 'deck'; deckId: string }
  | { kind: 'question'; deckId: string; questionIndex: number; questionId: number }
  | { kind: 'keep'; keepId: string }
  | { kind: 'report'; reportId: string }
  | {
      kind: 'tool';
      toolId: 'paste_json' | 'direct_ai' | 'export_backup' | 'copy_keeps_md';
    };

export interface SearchIndexItem {
  id: string;
  signalId: string;
  type: SearchItemType;
  category: Exclude<SearchCategory, 'all'>;
  title: string;
  subtitle: string;
  snippet: string;
  keywords: string[];
  badge: string;
  meta?: string;
  tag?: SemanticTag;
  payload: SearchActionPayload;
}

export interface ScoredSearchResult extends SearchIndexItem {
  score: number;
  reason?: string;
}

export interface HighlightSegment {
  text: string;
  matched: boolean;
}

export const SEARCH_CATEGORIES: Array<{ id: SearchCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'decks', label: 'Decks' },
  { id: 'questions', label: 'Questions' },
  { id: 'keeps', label: 'Keeps' },
  { id: 'pages', label: 'Pages' },
  { id: 'tools', label: 'Tools' },
  { id: 'reports', label: 'Reports' },
];

export function buildSearchIndex(params: {
  decks: QuizDeck[];
  keeps: RecallKeep[];
  reports: SessionReport[];
}): SearchIndexItem[] {
  const { decks, keeps, reports } = params;
  const items: SearchIndexItem[] = [];

  // 1. Pages / Views
  items.push(
    {
      id: 'page:studio',
      signalId: 'studio',
      type: 'page',
      category: 'pages',
      title: 'Studio',
      subtitle: 'Ingestion engine & deck gallery',
      snippet: 'Paste LLM JSON scripts, generate quizzes with Gemini, and browse all stored decks.',
      keywords: ['home', 'decks', 'gallery', 'create', 'import', 'notes', 'studio', 'ingest'],
      badge: 'PAGE',
      payload: { kind: 'page', tab: 'studio' },
    },
    {
      id: 'page:quiz',
      signalId: 'quiz',
      type: 'page',
      category: 'pages',
      title: 'Live Quiz',
      subtitle: 'Active recall player',
      snippet: 'Timed quiz session with Pause-to-Recall curtain, keyboard shortcuts, and voice keeps.',
      keywords: ['play', 'practice', 'test', 'recall', 'timer', 'active quiz', 'mcq', 'questions'],
      badge: 'PAGE',
      payload: { kind: 'page', tab: 'quiz' },
    },
    {
      id: 'page:vault',
      signalId: 'vault',
      type: 'page',
      category: 'pages',
      title: 'Keeps Vault',
      subtitle: 'Spoken insight & audio archive',
      snippet: 'Browse, filter, play back, and export your recorded recall keeps as Markdown.',
      keywords: ['vault', 'archive', 'voice', 'audio', 'transcripts', 'notes', 'keeps', 'mnemonics'],
      badge: 'PAGE',
      meta: keeps.length > 0 ? `${keeps.length} Keeps` : undefined,
      payload: { kind: 'page', tab: 'vault' },
    },
    {
      id: 'page:settings',
      signalId: 'settings',
      type: 'page',
      category: 'pages',
      title: 'Settings',
      subtitle: 'Gemini API key, storage & backups',
      snippet: 'Configure your Gemini API key override, check persistence status, and backup or restore data.',
      keywords: ['settings', 'preferences', 'api key', 'gemini', 'backup', 'restore', 'indexeddb'],
      badge: 'PAGE',
      payload: { kind: 'page', tab: 'settings' },
    }
  );

  // 2. Tools / Actions
  items.push(
    {
      id: 'tool:paste_json',
      signalId: 'paste_json',
      type: 'tool',
      category: 'tools',
      title: 'Paste LLM JSON',
      subtitle: 'Studio · Tab 1',
      snippet: 'Copy the master system prompt and paste structured JSON from ChatGPT, Claude, or Gemini.',
      keywords: ['paste', 'json', 'llm', 'script', 'prompt', 'chatgpt', 'claude', 'gemini', 'import'],
      badge: 'TOOL',
      payload: { kind: 'tool', toolId: 'paste_json' },
    },
    {
      id: 'tool:direct_ai',
      signalId: 'direct_ai',
      type: 'tool',
      category: 'tools',
      title: 'Direct AI Quiz Generator',
      subtitle: 'Studio · Tab 2',
      snippet: 'Convert raw study notes containing [IMP], [DEF], and [TRICK] markers directly into a quiz.',
      keywords: ['ai', 'generate', 'gemini', 'notes', 'direct', 'flash', 'create quiz', 'raw notes'],
      badge: 'TOOL',
      payload: { kind: 'tool', toolId: 'direct_ai' },
    },
    {
      id: 'tool:export_backup',
      signalId: 'export_backup',
      type: 'tool',
      category: 'tools',
      title: 'Export JSON Backup',
      subtitle: 'Download decks, keeps & reports',
      snippet: 'Save a full local JSON snapshot of all stored quiz decks, session reports, and keeps.',
      keywords: ['export', 'backup', 'download', 'json', 'save', 'archive', 'snapshot'],
      badge: 'TOOL',
      payload: { kind: 'tool', toolId: 'export_backup' },
    },
    {
      id: 'tool:copy_keeps_md',
      signalId: 'copy_keeps_md',
      type: 'tool',
      category: 'tools',
      title: 'Copy Keeps as Markdown',
      subtitle: 'Ready for Notion & Google Docs',
      snippet: 'Format all saved spoken keeps grouped by deck into clean Markdown and copy to clipboard.',
      keywords: ['copy', 'markdown', 'md', 'notion', 'docs', 'keeps', 'export', 'notes'],
      badge: 'TOOL',
      payload: { kind: 'tool', toolId: 'copy_keeps_md' },
    }
  );

  // 3. Decks & Questions
  for (const deck of decks) {
    items.push({
      id: `deck:${deck.id}`,
      signalId: deck.id,
      type: 'deck',
      category: 'decks',
      title: deck.title,
      subtitle: deck.isCustom ? 'Custom deck' : 'Study deck',
      snippet: deck.sourceSummary || `${deck.questions.length} active recall questions`,
      keywords: [
        deck.title,
        deck.sourceSummary,
        deck.isCustom ? 'custom' : 'sample verified',
        `${deck.questions.length} questions`,
      ],
      badge: 'DECK',
      meta: `${deck.questions.length} Qs${deck.isCustom ? ' · Custom' : ''}`,
      payload: { kind: 'deck', deckId: deck.id },
    });

    deck.questions.forEach((q, idx) => {
      const detailParts = [q.trick_hint ? `Trick: ${q.trick_hint}` : '', q.explanation].filter(Boolean);
      items.push({
        id: `question:${deck.id}:${q.id}:${idx}`,
        signalId: `${deck.id}:${q.id}`,
        type: 'question',
        category: 'questions',
        title: q.question,
        subtitle: `${deck.title} · Q${idx + 1}`,
        snippet: detailParts.join(' — ') || q.options.join(' · '),
        keywords: [
          q.tag,
          `[${q.tag}]`,
          deck.title,
          `Q${idx + 1}`,
          `Q${q.id}`,
          ...q.options,
          q.explanation,
          q.trick_hint || '',
        ],
        badge: q.tag,
        meta: `Q${idx + 1}`,
        tag: q.tag,
        payload: {
          kind: 'question',
          deckId: deck.id,
          questionIndex: idx,
          questionId: q.id,
        },
      });
    });
  }

  // 4. Keeps
  for (const keep of keeps) {
    const phaseLabel =
      keep.phase === 'during_pause' ? 'Pre-Answer Recall' : 'Post-Answer Reflection';
    items.push({
      id: `keep:${keep.id}`,
      signalId: keep.id,
      type: 'keep',
      category: 'keeps',
      title: keep.transcriptText || 'Spoken insight',
      subtitle: `${keep.deckTitle} · Q${keep.questionId} · ${phaseLabel}`,
      snippet: keep.questionText,
      keywords: [
        keep.transcriptText,
        keep.questionText,
        keep.deckTitle,
        keep.tag,
        `[${keep.tag}]`,
        keep.phase === 'during_pause' ? 'pause recall pre-answer' : 'post-answer reflection',
      ],
      badge: 'KEEP',
      meta: `[${keep.tag}]`,
      tag: keep.tag,
      payload: { kind: 'keep', keepId: keep.id },
    });
  }

  // 5. Session Reports
  for (const report of reports) {
    const dateStr = new Date(report.completedAt).toLocaleDateString();
    items.push({
      id: `report:${report.id}`,
      signalId: report.id,
      type: 'report',
      category: 'reports',
      title: report.deckTitle,
      subtitle: `Session Report · ${dateStr}`,
      snippet: `Accuracy ${report.accuracyPercentage}% (${report.correctAnswers}/${report.totalQuestions}) · Active ${report.totalActiveSeconds}s · Recall Pause ${report.totalRecallPauseSeconds}s`,
      keywords: [
        report.deckTitle,
        'report',
        'session',
        'history',
        'score',
        'accuracy',
        `${report.accuracyPercentage}%`,
        dateStr,
      ],
      badge: 'REPORT',
      meta: `${report.accuracyPercentage}%`,
      payload: { kind: 'report', reportId: report.id },
    });
  }

  return items;
}

function getUsageBoost(item: SearchIndexItem, signals: Record<string, UsageSignal>): number {
  const signal = signals[`${item.type}:${item.signalId}`];
  if (!signal) return 0;

  const frequencyBoost = Math.min(signal.count * 8, 48);
  const ageMs = Math.max(0, Date.now() - signal.lastAccessed);
  const ageHours = ageMs / (1000 * 60 * 60);

  let recencyBoost = 0;
  if (ageHours < 1) recencyBoost = 36;
  else if (ageHours < 24) recencyBoost = 28;
  else if (ageHours < 24 * 7) recencyBoost = 18;
  else if (ageHours < 24 * 30) recencyBoost = 8;

  return frequencyBoost + recencyBoost;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function scoreMatch(item: SearchIndexItem, rawQuery: string): number {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return 0;

  const title = item.title.toLowerCase();
  const subtitle = item.subtitle.toLowerCase();
  const snippet = item.snippet.toLowerCase();
  const badge = item.badge.toLowerCase();
  const keywordBlob = item.keywords.join(' ').toLowerCase();

  let score = 0;

  // Full phrase priority
  if (title === query) score += 1000;
  else if (title.startsWith(query)) score += 420;
  else if (new RegExp(`(^|\\s|[^a-z0-9])${escapeRegExp(query)}`).test(title)) score += 280;
  else if (title.includes(query)) score += 190;

  if (badge === query) score += 160;
  if (subtitle.includes(query)) score += 95;
  if (snippet.includes(query)) score += 65;
  else if (keywordBlob.includes(query)) score += 50;

  // Multi-token scoring
  const tokens = query.split(/\s+/).filter(Boolean);
  if (tokens.length > 0) {
    const combined = `${title} ${subtitle} ${snippet} ${badge} ${keywordBlob}`;
    let matchedTokenCount = 0;

    for (const token of tokens) {
      let tokenMatched = false;

      if (title.split(/\s+/).some((w) => w.replace(/[^a-z0-9]/g, '') === token)) {
        score += 90;
        tokenMatched = true;
      } else if (title.split(/\s+/).some((w) => w.startsWith(token))) {
        score += 65;
        tokenMatched = true;
      } else if (title.includes(token)) {
        score += 45;
        tokenMatched = true;
      }

      if (badge === token || badge.includes(token)) {
        score += 40;
        tokenMatched = true;
      }
      if (subtitle.includes(token)) {
        score += 28;
        tokenMatched = true;
      }
      if (snippet.includes(token)) {
        score += 18;
        tokenMatched = true;
      } else if (keywordBlob.includes(token)) {
        score += 14;
        tokenMatched = true;
      }

      if (tokenMatched || combined.includes(token)) {
        matchedTokenCount += 1;
      }
    }

    if (tokens.length > 1 && matchedTokenCount === tokens.length) {
      score += 120;
    } else if (tokens.length > 1 && matchedTokenCount === 0) {
      return 0;
    }
  }

  return score;
}

export function searchIndex(
  items: SearchIndexItem[],
  query: string,
  category: SearchCategory,
  signals: Record<string, UsageSignal>
): ScoredSearchResult[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const results: ScoredSearchResult[] = [];
  for (const item of items) {
    if (category !== 'all' && item.category !== category) continue;

    const matchScore = scoreMatch(item, trimmed);
    if (matchScore <= 0) continue;

    const boost = getUsageBoost(item, signals);
    results.push({
      ...item,
      score: matchScore + boost,
    });
  }

  return results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.title.localeCompare(b.title);
  });
}

export function getCategoryCounts(
  items: SearchIndexItem[],
  query: string
): Record<SearchCategory, number> {
  const counts: Record<SearchCategory, number> = {
    all: 0,
    decks: 0,
    questions: 0,
    keeps: 0,
    pages: 0,
    tools: 0,
    reports: 0,
  };

  if (!query.trim()) return counts;

  for (const item of items) {
    if (scoreMatch(item, query) > 0) {
      counts.all += 1;
      counts[item.category] += 1;
    }
  }

  return counts;
}

export function getHighlightSegments(text: string, query: string): HighlightSegment[] {
  const trimmed = query.trim();
  if (!trimmed || !text) {
    return [{ text, matched: false }];
  }

  const tokens = Array.from(
    new Set(
      [trimmed, ...trimmed.split(/\s+/)]
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
    )
  ).sort((a, b) => b.length - a.length);

  if (tokens.length === 0) {
    return [{ text, matched: false }];
  }

  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);

  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      matched: tokens.some((t) => part.toLowerCase() === t.toLowerCase()),
    }));
}

export function getQuickAccessItems(
  items: SearchIndexItem[],
  activeDeckId: string | null,
  signals: Record<string, UsageSignal>
): SearchIndexItem[] {
  const selected: SearchIndexItem[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: SearchIndexItem | undefined) => {
    if (!item || seen.has(item.id)) return;
    seen.add(item.id);
    selected.push(item);
  };

  // Primary navigation views
  pushUnique(items.find((i) => i.id === 'page:studio'));
  pushUnique(items.find((i) => i.id === 'page:quiz'));
  pushUnique(items.find((i) => i.id === 'page:vault'));

  // Active deck
  if (activeDeckId) {
    pushUnique(items.find((i) => i.id === `deck:${activeDeckId}`));
  }

  // Top most-used decks or keeps based on real usage signals
  const frequentItems = items
    .filter((i) => i.type === 'deck' || i.type === 'keep')
    .map((item) => ({ item, boost: getUsageBoost(item, signals) }))
    .filter(({ boost }) => boost > 0)
    .sort((a, b) => b.boost - a.boost)
    .map(({ item }) => item);

  for (const item of frequentItems) {
    if (selected.length >= 6) break;
    pushUnique(item);
  }

  // Fill remaining slot(s) with real tools if under 6
  if (selected.length < 6) {
    pushUnique(items.find((i) => i.id === 'tool:paste_json'));
  }
  if (selected.length < 6) {
    pushUnique(items.find((i) => i.id === 'tool:direct_ai'));
  }

  return selected.slice(0, 6);
}

export function getRecommendations(
  items: SearchIndexItem[],
  reports: SessionReport[],
  keeps: RecallKeep[],
  signals: Record<string, UsageSignal>
): ScoredSearchResult[] {
  const candidates: ScoredSearchResult[] = [];
  const seen = new Set<string>();

  const triedDeckIds = new Set(reports.map((r) => r.deckId));

  const addCandidate = (item: SearchIndexItem, score: number, reason: string) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    candidates.push({ ...item, score, reason });
  };

  // 1. Real frequently / recently accessed decks, questions, or keeps
  for (const item of items) {
    if (item.type === 'page') continue;
    const signal = signals[`${item.type}:${item.signalId}`];
    if (signal) {
      const boost = getUsageBoost(item, signals);
      const reason = signal.count >= 2 ? `Opened ${signal.count} times` : 'Recently accessed';
      addCandidate(item, 80 + boost, reason);
    }
  }

  // 2. Untried decks (real decks without any session report)
  for (const item of items) {
    if (item.type === 'deck' && !triedDeckIds.has(item.signalId)) {
      addCandidate(item, 74, 'Untried deck');
    }
  }

  // 3. Most recent saved keeps
  const recentKeeps = [...keeps].sort((a, b) => b.timestamp - a.timestamp).slice(0, 2);
  for (const keep of recentKeeps) {
    const found = items.find((i) => i.id === `keep:${keep.id}`);
    if (found) {
      addCandidate(found, 72, 'Saved keep');
    }
  }

  // 4. High-yield TRICK / IMP questions from real decks
  let trickImpCount = 0;
  for (const item of items) {
    if (item.type === 'question' && (item.tag === 'TRICK' || item.tag === 'IMP')) {
      if (trickImpCount >= 3) break;
      addCandidate(
        item,
        item.tag === 'TRICK' ? 66 : 62,
        item.tag === 'TRICK' ? 'High-yield [TRICK]' : 'High-yield [IMP]'
      );
      trickImpCount += 1;
    }
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, 6);
}
