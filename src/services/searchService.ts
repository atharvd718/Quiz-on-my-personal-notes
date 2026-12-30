import { QuizDeck, RecallKeep, SessionReport } from '../types/quiz';
import {
  SearchGroupedResults,
  SearchHighlightSegment,
  SearchIndexItem,
  SearchItemType,
  SearchQuery,
  SearchRankingMetadata,
  SearchResult,
  SearchScope,
} from '../types/search';

export const RECENT_SEARCHES_STORAGE_KEY = 'quiz_on_notes_recent_searches_v1';
export const MAX_RECENT_SEARCHES = 5;
const MAX_RECENT_QUERY_LENGTH = 120;

export const SEARCH_SCOPES: { id: SearchScope; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'decks', label: 'Decks' },
  { id: 'questions', label: 'Questions' },
  { id: 'keeps', label: 'Keeps' },
  { id: 'reports', label: 'Reports' },
  { id: 'application', label: 'App' },
];

const GROUP_ORDER: SearchItemType[] = [
  'deck',
  'question',
  'keep',
  'report',
  'page',
  'section',
  'tool',
];

const GROUP_LABELS: Record<SearchItemType, string> = {
  deck: 'Study Decks',
  question: 'Questions & Tricks',
  keep: 'Keeps Vault',
  report: 'Session Reports',
  page: 'Views',
  section: 'Workflows',
  tool: 'Tools & Settings',
};

// Tuned deterministic ranking weights
const WEIGHTS = {
  EXACT_TITLE: 120,
  EXACT_PHRASE: 100,
  TITLE_PREFIX: 85,
  TITLE_WORD_START: 70,
  EXACT_KEYWORD: 60,
  QUESTION_MATCH: 55,
  BODY_MATCH: 40,
  TAG_MATCH: 35,
  FUZZY_MATCH: 15,
  PINNED: 10,
  RECENCY_MAX: 5,
};

interface NormalizedDoc {
  item: SearchIndexItem;
  titleNorm: string;
  titleTokens: string[];
  summaryNorm: string;
  bodyNorm: string;
  bodyTokens: string[];
  bodyTokenSet: Set<string>;
  tagsNorm: string[];
  timestampMs: number;
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[`'"“”‘’()[\]{}:;,.!?/\\|<>+=*~^_#-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(input: string): string[] {
  const norm = normalizeText(input);
  return norm ? norm.split(' ') : [];
}

/**
 * Bounded Damerau-Levenshtein distance for lightweight typo tolerance.
 * Returns maxDist + 1 immediately when distance exceeds maxDist.
 */
function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  let prev2 = new Array<number>(lenB + 1);
  let prev = new Array<number>(lenB + 1);
  let curr = new Array<number>(lenB + 1);

  for (let j = 0; j <= lenB; j++) prev[j] = j;

  for (let i = 1; i <= lenA; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      // Transposition check (handles e.g. "trikc" -> "trick" as distance 1)
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, prev2[j - 2] + 1);
      }
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev2;
    prev2 = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[lenB];
}

function isFuzzyTokenMatch(queryToken: string, candidateToken: string): boolean {
  if (queryToken.length < 4 || candidateToken.length < 3) return false;
  const maxDist = queryToken.length <= 5 ? 1 : 2;
  if (Math.abs(queryToken.length - candidateToken.length) > maxDist) return false;
  return boundedEditDistance(queryToken, candidateToken, maxDist) <= maxDist;
}

function buildNormalizedDoc(item: SearchIndexItem): NormalizedDoc {
  const titleNorm = normalizeText(item.title);
  const titleTokens = titleNorm ? titleNorm.split(' ') : [];
  const summaryNorm = normalizeText(item.summary);
  const bodyNorm = normalizeText(item.searchableText);
  const bodyTokens = bodyNorm ? bodyNorm.split(' ') : [];
  const bodyTokenSet = new Set(bodyTokens);
  const tagsNorm = item.tags.map((t) => normalizeText(t)).filter(Boolean);
  const parsedTime = item.updated ? Date.parse(item.updated) : 0;

  return {
    item,
    titleNorm,
    titleTokens,
    summaryNorm,
    bodyNorm,
    bodyTokens,
    bodyTokenSet,
    tagsNorm,
    timestampMs: Number.isFinite(parsedTime) ? parsedTime : 0,
  };
}

function matchesScope(item: SearchIndexItem, scope: SearchScope): boolean {
  switch (scope) {
    case 'all':
      return true;
    case 'decks':
      return item.type === 'deck';
    case 'questions':
      return item.type === 'question';
    case 'keeps':
      return item.type === 'keep';
    case 'reports':
      return item.type === 'report';
    case 'application':
      return item.type === 'page' || item.type === 'section' || item.type === 'tool';
  }
}

export function buildStaticApplicationIndex(): SearchIndexItem[] {
  return [
    {
      id: 'app:studio',
      title: 'Quiz Studio',
      type: 'page',
      summary: 'Create, paste, generate, and launch active recall quiz decks.',
      searchableText: 'studio home ingestion decks gallery launch quiz start',
      tags: ['navigation', 'studio'],
      pinned: true,
      metadata: { tab: 'studio' },
    },
    {
      id: 'app:live-quiz',
      title: 'Live Quiz Player',
      type: 'page',
      summary: 'Run timed active recall sessions with overtime and Pause-to-Recall.',
      searchableText: 'live quiz player timer overtime pause recall spacebar shortcuts mcq',
      tags: ['navigation', 'quiz'],
      pinned: true,
      metadata: { tab: 'quiz' },
    },
    {
      id: 'app:vault',
      title: 'Keeps Vault',
      type: 'page',
      summary: 'Browse, filter, replay audio, and export spoken study keeps.',
      searchableText: 'keeps vault archive audio playback transcripts markdown export',
      tags: ['navigation', 'vault', 'keeps'],
      pinned: true,
      metadata: { tab: 'vault' },
    },
    {
      id: 'section:paste-json',
      title: 'Paste LLM Script',
      type: 'section',
      summary: 'Copy the master prompt and import JSON generated by ChatGPT, Claude, or Gemini.',
      searchableText: 'paste json llm script prompt import chatgpt claude gemini parser',
      tags: ['studio', 'json', 'import'],
      metadata: { tab: 'studio', studioSubTab: 'paste' },
    },
    {
      id: 'section:direct-ai',
      title: 'Direct AI Note-to-Quiz',
      type: 'section',
      summary: 'Convert raw notes with [IMP], [DEF], and [TRICK] markers via Gemini.',
      searchableText: 'direct ai note to quiz gemini generate flash raw notes imp def trick',
      tags: ['studio', 'gemini', 'ai'],
      metadata: { tab: 'studio', studioSubTab: 'direct_ai' },
    },
    {
      id: 'tool:settings',
      title: 'Engine Settings & API Key',
      type: 'tool',
      summary: 'Configure Gemini API key override, check IndexedDB status, and manage backups.',
      searchableText: 'settings api key gemini override backup restore json export import indexeddb',
      tags: ['settings', 'backup', 'gemini'],
      metadata: { openSettings: true },
    },
    {
      id: 'tool:backup',
      title: 'JSON Backup & Restore',
      type: 'tool',
      summary: 'Export or restore decks, reports, and keeps metadata in Settings.',
      searchableText: 'backup restore export import json decks reports keeps',
      tags: ['backup', 'restore', 'settings'],
      metadata: { openSettings: true },
    },
    {
      id: 'tool:markdown-export',
      title: 'Markdown Export (Keeps)',
      type: 'tool',
      summary: 'Copy filtered spoken keeps as formatted Markdown inside Keeps Vault.',
      searchableText: 'markdown export notion docs copy keeps vault',
      tags: ['export', 'markdown', 'vault'],
      metadata: { tab: 'vault' },
    },
  ];
}

export function buildDeckIndex(decks: QuizDeck[]): SearchIndexItem[] {
  const seen = new Set<string>();
  const items: SearchIndexItem[] = [];

  for (const deck of decks) {
    if (!deck || !deck.id || seen.has(`deck:${deck.id}`)) continue;
    seen.add(`deck:${deck.id}`);

    const questionTags = Array.from(
      new Set((deck.questions || []).map((q) => q.tag).filter(Boolean))
    );
    const tags = deck.isCustom ? [...questionTags, 'custom'] : questionTags;

    items.push({
      id: `deck:${deck.id}`,
      title: deck.title || 'Untitled Deck',
      type: 'deck',
      summary: deck.sourceSummary || `${deck.questions?.length ?? 0} questions`,
      searchableText: [
        deck.id,
        deck.title,
        deck.sourceSummary,
        `${deck.questions?.length ?? 0} questions`,
        ...questionTags,
        ...(deck.questions || []).map((q) => q.question),
      ]
        .filter(Boolean)
        .join(' '),
      tags,
      updated: deck.createdAt,
      metadata: { deckId: deck.id, tab: 'quiz' },
    });
  }

  return items;
}

export function buildQuestionIndex(decks: QuizDeck[]): SearchIndexItem[] {
  const seen = new Set<string>();
  const items: SearchIndexItem[] = [];

  for (const deck of decks) {
    if (!deck || !deck.id || !Array.isArray(deck.questions)) continue;

    deck.questions.forEach((q, idx) => {
      if (!q) return;
      const itemId = `question:${deck.id}:${idx}:${q.id}`;
      if (seen.has(itemId)) return;
      seen.add(itemId);

      const correctAnswer =
        Array.isArray(q.options) && q.options[q.correct_index]
          ? q.options[q.correct_index]
          : '';
      const optionsText = Array.isArray(q.options) ? q.options.join(' ') : '';

      items.push({
        id: itemId,
        title: q.question || `Question ${idx + 1}`,
        type: 'question',
        summary: `${deck.title} · Q${idx + 1} [${q.tag}]${correctAnswer ? ` · Answer: ${correctAnswer}` : ''}`,
        searchableText: [
          `Q${q.id}`,
          q.tag,
          deck.title,
          q.question,
          optionsText,
          correctAnswer,
          q.explanation,
          q.trick_hint || '',
        ]
          .filter(Boolean)
          .join(' '),
        tags: [q.tag, `Q${q.id}`],
        updated: deck.createdAt,
        metadata: {
          deckId: deck.id,
          questionId: q.id,
          questionIndex: idx,
          tab: 'quiz',
        },
      });
    });
  }

  return items;
}

export function buildKeepIndex(keeps: RecallKeep[]): SearchIndexItem[] {
  const seen = new Set<string>();
  const items: SearchIndexItem[] = [];

  for (const keep of keeps) {
    if (!keep || !keep.id || seen.has(`keep:${keep.id}`)) continue;
    seen.add(`keep:${keep.id}`);

    // Never index binary audio blobs or ephemeral/data audio URLs
    items.push({
      id: `keep:${keep.id}`,
      title:
        keep.transcriptText.length > 90
          ? `${keep.transcriptText.slice(0, 87)}...`
          : keep.transcriptText || 'Spoken Keep',
      type: 'keep',
      summary: `${keep.deckTitle} · Q${keep.questionId} [${keep.tag}] · ${
        keep.phase === 'during_pause' ? 'Pre-Answer Recall' : 'Post-Answer Reflection'
      }`,
      searchableText: [
        keep.transcriptText,
        keep.questionText,
        keep.deckTitle,
        keep.tag,
        `Q${keep.questionId}`,
        keep.phase === 'during_pause' ? 'pause pre-answer recall' : 'post-answer reflection',
      ]
        .filter(Boolean)
        .join(' '),
      tags: [keep.tag, keep.phase === 'during_pause' ? 'pre-answer' : 'post-answer'],
      updated: new Date(keep.timestamp).toISOString(),
      metadata: {
        keepId: keep.id,
        deckId: keep.deckId,
        questionId: keep.questionId,
        tab: 'vault',
      },
    });
  }

  return items;
}

export function buildReportIndex(reports: SessionReport[]): SearchIndexItem[] {
  const seen = new Set<string>();
  const items: SearchIndexItem[] = [];

  for (const report of reports) {
    if (!report || !report.id || seen.has(`report:${report.id}`)) continue;
    seen.add(`report:${report.id}`);

    const synthText = report.aiSynthesis
      ? [
          ...(report.aiSynthesis.nailedConnections || []),
          ...(report.aiSynthesis.missedNuances || []),
          report.aiSynthesis.polishedSnippet || '',
        ].join(' ')
      : '';

    const tags = ['report'];
    if (report.aiSynthesis) tags.push('ai-synthesis');

    items.push({
      id: `report:${report.id}`,
      title: `${report.deckTitle} — ${report.accuracyPercentage}%`,
      type: 'report',
      summary: `Session Report · ${report.correctAnswers}/${report.totalQuestions} correct · ${new Date(
        report.completedAt
      ).toLocaleDateString()}`,
      searchableText: [
        report.deckTitle,
        `${report.accuracyPercentage}%`,
        `${report.correctAnswers}/${report.totalQuestions}`,
        synthText,
        ...(report.allKeeps || []).map((k) => k.transcriptText),
      ]
        .filter(Boolean)
        .join(' '),
      tags,
      updated: new Date(report.completedAt).toISOString(),
      metadata: {
        reportId: report.id,
        deckId: report.deckId,
        tab: 'quiz',
      },
    });
  }

  return items;
}

function computeRecencyBoost(timestampMs: number, referenceMs: number): number {
  if (!timestampMs || timestampMs > referenceMs) return 0;
  const ageDays = (referenceMs - timestampMs) / (1000 * 60 * 60 * 24);
  if (ageDays <= 1) return WEIGHTS.RECENCY_MAX;
  if (ageDays <= 7) return 3;
  if (ageDays <= 30) return 1;
  return 0;
}

function scoreDocument(
  doc: NormalizedDoc,
  queryNorm: string,
  queryTokens: string[],
  referenceMs: number
): SearchResult | null {
  const ranking: SearchRankingMetadata = {
    exactTitle: false,
    exactPhrase: false,
    titlePrefix: false,
    titleWordStart: false,
    exactKeyword: false,
    questionMatch: false,
    bodyMatch: false,
    tagMatch: false,
    fuzzyMatch: false,
    pinnedBoost: 0,
    recencyBoost: 0,
  };

  let score = 0;

  if (doc.titleNorm === queryNorm) {
    ranking.exactTitle = true;
    score += WEIGHTS.EXACT_TITLE;
  } else if (doc.titleNorm.startsWith(queryNorm)) {
    ranking.titlePrefix = true;
    score += WEIGHTS.TITLE_PREFIX;
  }

  if (doc.titleNorm.includes(queryNorm) || doc.bodyNorm.includes(queryNorm)) {
    ranking.exactPhrase = true;
    score += WEIGHTS.EXACT_PHRASE;
  }

  let matchedTokenCount = 0;

  for (const qt of queryTokens) {
    let tokenMatched = false;

    if (doc.titleTokens.some((tt) => tt === qt)) {
      ranking.exactKeyword = true;
      score += WEIGHTS.EXACT_KEYWORD;
      tokenMatched = true;
    } else if (doc.titleTokens.some((tt) => tt.startsWith(qt))) {
      ranking.titleWordStart = true;
      score += WEIGHTS.TITLE_WORD_START;
      tokenMatched = true;
    } else if (doc.titleNorm.includes(qt)) {
      ranking.questionMatch = true;
      score += WEIGHTS.QUESTION_MATCH;
      tokenMatched = true;
    }

    if (doc.tagsNorm.some((tag) => tag === qt || tag.includes(qt))) {
      ranking.tagMatch = true;
      score += WEIGHTS.TAG_MATCH;
      tokenMatched = true;
    }

    if (doc.bodyTokenSet.has(qt)) {
      if (doc.item.type === 'question') {
        ranking.questionMatch = true;
        score += WEIGHTS.QUESTION_MATCH;
      } else {
        ranking.bodyMatch = true;
        score += WEIGHTS.BODY_MATCH;
      }
      tokenMatched = true;
    } else if (doc.bodyNorm.includes(qt)) {
      ranking.bodyMatch = true;
      score += Math.round(WEIGHTS.BODY_MATCH * 0.75);
      tokenMatched = true;
    }

    if (!tokenMatched) {
      // Bounded fuzzy match across title, tags, then body tokens
      const fuzzyHit =
        doc.titleTokens.some((tt) => isFuzzyTokenMatch(qt, tt)) ||
        doc.tagsNorm.some((tag) => isFuzzyTokenMatch(qt, tag)) ||
        doc.bodyTokens.some((bt) => isFuzzyTokenMatch(qt, bt));
      if (fuzzyHit) {
        ranking.fuzzyMatch = true;
        score += WEIGHTS.FUZZY_MATCH;
        tokenMatched = true;
      }
    }

    if (tokenMatched) {
      matchedTokenCount++;
    }
  }

  // Require all tokens to match for multi-word queries (unless full phrase matched)
  if (matchedTokenCount === 0) return null;
  if (queryTokens.length > 1 && matchedTokenCount < queryTokens.length && !ranking.exactPhrase) {
    // Allow partial multi-word hits only if at least half the tokens matched, heavily penalized
    if (matchedTokenCount < Math.ceil(queryTokens.length / 2)) return null;
    score = Math.round(score * 0.45);
  }

  // Slight type priority nudge for decks/questions when scores otherwise tie on exact hits
  if (doc.item.pinned) {
    ranking.pinnedBoost = WEIGHTS.PINNED;
    score += WEIGHTS.PINNED;
  }

  ranking.recencyBoost = computeRecencyBoost(doc.timestampMs, referenceMs);
  score += ranking.recencyBoost;

  return { item: doc.item, score, ranking };
}

/**
 * Pure, XSS-safe match highlighter returning segmented text slices.
 */
export function highlightMatches(text: string, query: string): SearchHighlightSegment[] {
  if (!text) return [];
  const terms = tokenize(query)
    .filter((t) => t.length >= 2)
    .sort((a, b) => b.length - a.length);

  if (terms.length === 0) {
    return [{ text, matched: false }];
  }

  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      matched: terms.some((t) => part.toLowerCase() === t.toLowerCase()),
    }));
}

/**
 * Reusable cached search engine partitioned by domain so updates invalidate only the changed slice.
 */
export class SearchEngine {
  private staticDocs: NormalizedDoc[] = [];
  private deckDocs: NormalizedDoc[] = [];
  private questionDocs: NormalizedDoc[] = [];
  private keepDocs: NormalizedDoc[] = [];
  private reportDocs: NormalizedDoc[] = [];
  private initializedStatic = false;
  private allDocsCache: NormalizedDoc[] | null = null;

  private ensureStatic(): void {
    if (!this.initializedStatic) {
      this.staticDocs = buildStaticApplicationIndex().map(buildNormalizedDoc);
      this.initializedStatic = true;
      this.allDocsCache = null;
    }
  }

  public updateDecks(decks: QuizDeck[]): void {
    this.deckDocs = buildDeckIndex(decks).map(buildNormalizedDoc);
    this.questionDocs = buildQuestionIndex(decks).map(buildNormalizedDoc);
    this.allDocsCache = null;
  }

  public updateKeeps(keeps: RecallKeep[]): void {
    this.keepDocs = buildKeepIndex(keeps).map(buildNormalizedDoc);
    this.allDocsCache = null;
  }

  public updateReports(reports: SessionReport[]): void {
    this.reportDocs = buildReportIndex(reports).map(buildNormalizedDoc);
    this.allDocsCache = null;
  }

  public syncAll(data: {
    decks: QuizDeck[];
    keeps: RecallKeep[];
    reports: SessionReport[];
  }): void {
    this.ensureStatic();
    this.updateDecks(data.decks);
    this.updateKeeps(data.keeps);
    this.updateReports(data.reports);
  }

  private getAllDocs(): NormalizedDoc[] {
    this.ensureStatic();
    if (!this.allDocsCache) {
      this.allDocsCache = [
        ...this.deckDocs,
        ...this.questionDocs,
        ...this.keepDocs,
        ...this.reportDocs,
        ...this.staticDocs,
      ];
    }
    return this.allDocsCache;
  }

  public getIndexSize(): number {
    return this.getAllDocs().length;
  }

  public getQuickSuggestions(): SearchIndexItem[] {
    this.ensureStatic();
    return this.staticDocs.filter((d) => d.item.pinned).map((d) => d.item);
  }

  public search(input: SearchQuery): SearchGroupedResults {
    const start = nowMs();
    const scope: SearchScope = input.scope ?? 'all';
    const rawQuery = input.text ?? '';
    const queryNorm = normalizeText(rawQuery);
    const queryTokens = queryNorm ? queryNorm.split(' ') : [];

    if (queryTokens.length === 0) {
      return {
        scope,
        query: rawQuery,
        totalCount: 0,
        latencyMs: Math.max(0, nowMs() - start),
        groups: [],
      };
    }

    const docs = this.getAllDocs();
    const referenceMs = Date.now();
    const matched: SearchResult[] = [];
    const seenIds = new Set<string>();

    for (const doc of docs) {
      if (!matchesScope(doc.item, scope)) continue;
      if (seenIds.has(doc.item.id)) continue;

      const scored = scoreDocument(doc, queryNorm, queryTokens, referenceMs);
      if (scored) {
        seenIds.add(doc.item.id);
        matched.push(scored);
      }
    }

    matched.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.title.localeCompare(b.item.title);
    });

    const limit = input.limit && input.limit > 0 ? input.limit : 40;
    const limited = matched.slice(0, limit);

    const bucket = new Map<SearchItemType, SearchResult[]>();
    for (const result of limited) {
      const list = bucket.get(result.item.type);
      if (list) list.push(result);
      else bucket.set(result.item.type, [result]);
    }

    const groups = GROUP_ORDER.filter((type) => bucket.has(type)).map((type) => ({
      type,
      label: GROUP_LABELS[type],
      results: bucket.get(type)!,
    }));

    return {
      scope,
      query: rawQuery,
      totalCount: matched.length,
      latencyMs: Math.max(0, nowMs() - start),
      groups,
    };
  }
}

// --- Recent Searches Persistence (max 5, deduplicated, length-bounded) ---

export function getRecentSearches(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0 && item.length <= MAX_RECENT_QUERY_LENGTH)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function addRecentSearch(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > MAX_RECENT_QUERY_LENGTH) {
    return getRecentSearches();
  }
  const lower = trimmed.toLowerCase();
  const existing = getRecentSearches().filter((q) => q.toLowerCase() !== lower);
  const updated = [trimmed, ...existing].slice(0, MAX_RECENT_SEARCHES);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    // ignore storage errors
  }
  return updated;
}

export function clearRecentSearches(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}
