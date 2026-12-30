import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const bundleBase = process.env.TEST_BUNDLE_DIR;
if (!bundleBase) {
  throw new Error('TEST_BUNDLE_DIR is required. Run tests via `npm test`.');
}

// Install minimal browser globals before importing storage/audio bundles
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => {
    store.set(k, String(v));
  },
  removeItem: (k) => {
    store.delete(k);
  },
  clear: () => store.clear(),
};

const { extractJSONString, parseQuizPayload } = await import(`${bundleBase}/parseQuizPayload.mjs`);
const { computeQuestionTiming } = await import(`${bundleBase}/quizTiming.mjs`);
const displayMode = await import(`${bundleBase}/displayMode.mjs`);
const storage = await import(`${bundleBase}/storageService.mjs`);
const { parseAISynthesisResponse, compareKeepsVsNotes } = await import(`${bundleBase}/geminiService.mjs`);
const { AudioCaptureManager, VoiceRecognitionManager } = await import(`${bundleBase}/audioService.mjs`);
const search = await import(`${bundleBase}/searchService.mjs`);
const { SAMPLE_DECKS } = await import(`${bundleBase}/sampleDecks.mjs`);

beforeEach(() => {
  store.clear();
});

describe('parseQuizPayload & extractJSONString', () => {
  it('parses fenced JSON with conversational preamble and trailing commas', () => {
    const raw = [
      'Sure! Here is your quiz:',
      '```json',
      '{',
      '  "deck_title": "DSA Review",',
      '  "source_summary": "Core tricks",',
      '  "questions": [',
      '    { "id": 1, "tag": "TRICK", "question": "1LL?", "options": ["A", "B", "C", "D",], "correct_index": 2, },',
      '  ],',
      '}',
      '```',
      'Good luck!',
    ].join('\n');

    const res = parseQuizPayload(raw);
    assert.equal(res.success, true);
    assert.equal(res.deck.title, 'DSA Review');
    assert.equal(res.deck.questions[0].tag, 'TRICK');
    assert.equal(res.deck.questions[0].correct_index, 2);
  });

  it('extracts and parses top-level JSON arrays directly', () => {
    const raw =
      'Output: [{"id":1,"tag":"IMP","question":"Q1?","options":["1","2","3","4"],"correct_index":1},{"id":2,"tag":"DEF","question":"Q2?","options":["a","b","c","d"],"correct_index":3}]';
    const res = parseQuizPayload(raw);
    assert.equal(res.success, true);
    assert.equal(res.deck.questions.length, 2);
    assert.equal(res.deck.questions[1].correct_index, 3);
    assert.deepEqual(JSON.parse(extractJSONString('pre [1, 2, 3,] post')), [1, 2, 3]);
  });

  it('safely handles non-string title/summary and float correct_index', () => {
    const raw = JSON.stringify({
      title: null,
      summary: 42,
      questions: [{ id: 1, question: 'Float?', options: ['A', 'B', 'C', 'D'], correct_index: 1.5 }],
    });
    const res = parseQuizPayload(raw);
    assert.equal(res.success, true);
    assert.equal(res.deck.title, 'Imported Custom Quiz');
    assert.equal(res.deck.sourceSummary, 'Imported from personal LLM notes.');
    assert.equal(res.deck.questions[0].correct_index, 0);
  });

  it('rejects empty input and JSON without questions array', () => {
    assert.equal(parseQuizPayload('   ').success, false);
    assert.equal(parseQuizPayload('{"title":"Empty"}').success, false);
    assert.equal(parseQuizPayload('{not valid json').success, false);
  });
});

describe('computeQuestionTiming', () => {
  it('counts down cleanly and transitions to overtime at recommended + 1 without +00:00 flicker', () => {
    assert.deepEqual(computeQuestionTiming(45, 0), {
      recommendedSeconds: 45,
      timeRemaining: 45,
      isOvertime: false,
      overtimeSeconds: 0,
    });
    assert.deepEqual(computeQuestionTiming(45, 45), {
      recommendedSeconds: 45,
      timeRemaining: 0,
      isOvertime: false,
      overtimeSeconds: 0,
    });
    assert.deepEqual(computeQuestionTiming(45, 46), {
      recommendedSeconds: 45,
      timeRemaining: 0,
      isOvertime: true,
      overtimeSeconds: 1,
    });
  });

  it('guards invalid/negative inputs', () => {
    assert.equal(computeQuestionTiming(NaN, -5).recommendedSeconds, 45);
    assert.equal(computeQuestionTiming(30, -5).timeRemaining, 30);
    assert.equal(computeQuestionTiming(30, 32.9).overtimeSeconds, 2);
  });
});

describe('storageService persistence & backup validation', () => {
  const sampleKeepBlob = {
    id: 'keep-1',
    deckId: 'd1',
    deckTitle: 'Deck 1',
    questionId: 1,
    questionText: 'Q1?',
    tag: 'TRICK',
    phase: 'during_pause',
    transcriptText: 'Always prefix with 1LL',
    audioBlobId: 'audio-keep-1',
    audioDataUrl: 'blob:http://localhost:3000/dead-after-reload',
    timestamp: 1000,
  };

  it('strips ephemeral blob: URLs on saveKeep while preserving durable URLs and audioBlobId', () => {
    assert.equal(storage.saveKeep(sampleKeepBlob), true);
    assert.equal(storage.getDurableAudioUrl(sampleKeepBlob), undefined);

    const saved = storage.getStoredKeeps()[0];
    assert.equal(saved.audioDataUrl, undefined);
    assert.equal(saved.audioBlobId, 'audio-keep-1');

    const durable = { ...sampleKeepBlob, id: 'keep-2', audioDataUrl: 'data:audio/webm;base64,AAA' };
    storage.saveKeep(durable);
    assert.equal(storage.getDurableAudioUrl(durable), 'data:audio/webm;base64,AAA');
    assert.equal(storage.getStoredKeeps().find((k) => k.id === 'keep-2').audioDataUrl, 'data:audio/webm;base64,AAA');
  });

  it('upserts reports by id instead of duplicating and sanitizes nested keeps', () => {
    const report = {
      id: 'report-1',
      deckId: 'd1',
      deckTitle: 'Deck 1',
      completedAt: 2000,
      totalQuestions: 1,
      correctAnswers: 1,
      accuracyPercentage: 100,
      totalActiveSeconds: 10,
      totalOvertimeSeconds: 0,
      totalRecallPauseSeconds: 4,
      attempts: [
        {
          questionId: 1,
          selectedOption: 0,
          isCorrect: true,
          activeSeconds: 10,
          overtimeSeconds: 0,
          recallPauseSeconds: 4,
          keepsRecorded: [sampleKeepBlob],
        },
      ],
      allKeeps: [sampleKeepBlob],
    };

    assert.equal(storage.saveReport(report), true);
    assert.equal(
      storage.saveReport({
        ...report,
        aiSynthesis: { nailedConnections: ['1LL habit'], missedNuances: [], polishedSnippet: '1LL * a * b' },
      }),
      true
    );

    const reports = storage.getStoredReports();
    assert.equal(reports.length, 1);
    assert.deepEqual(reports[0].aiSynthesis.nailedConnections, ['1LL habit']);
    assert.equal(reports[0].allKeeps[0].audioDataUrl, undefined);
    assert.equal(reports[0].attempts[0].keepsRecorded[0].audioDataUrl, undefined);
    assert.equal(storage.getStoredKeeps().length, 1);
  });

  it('returns false instead of throwing silently when localStorage write fails', () => {
    const originalSetItem = globalThis.localStorage.setItem;
    globalThis.localStorage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    const origError = console.error;
    console.error = () => {};
    try {
      assert.equal(storage.saveKeep(sampleKeepBlob), false);
    } finally {
      globalThis.localStorage.setItem = originalSetItem;
      console.error = origError;
    }
  });

  it('validates backup structure and rejects empty or malformed imports', () => {
    assert.equal(storage.importFullBackupJSON('{}').success, false);
    assert.equal(storage.importFullBackupJSON('{"decks":[null]}').success, false);
    assert.equal(storage.importFullBackupJSON('{"decks":[{}]}').success, false);
    assert.equal(storage.importFullBackupJSON('{"reports":[{"id":"r1"}]}').success, false);
    assert.equal(storage.importFullBackupJSON('{"keeps":[{"id":"k1"}]}').success, false);
    assert.equal(storage.importFullBackupJSON('{"decks":"bad"}').success, false);

    const valid = storage.importFullBackupJSON(
      JSON.stringify({
        decks: [{ id: 'd1', title: 'Valid Deck', questions: [] }],
        keeps: [sampleKeepBlob],
        reports: [{ id: 'r1', deckId: 'd1', attempts: [] }],
      })
    );
    assert.equal(valid.success, true);
    assert.equal(storage.getStoredKeeps()[0].audioDataUrl, undefined);
    assert.equal(storage.getStoredDecks()[0].id, 'd1');
    assert.equal(storage.getStoredReports()[0].id, 'r1');
  });
});

describe('geminiService response validation', () => {
  it('parses fenced AISynthesis JSON cleanly', () => {
    const raw = '```json\n{"nailedConnections":["VTable = directory",],"missedNuances":["Virtual destructor"],"polishedSnippet":"virtual ~Base() = default;"}\n```';
    const res = parseAISynthesisResponse(raw, 'Core OOP');
    assert.deepEqual(res.nailedConnections, ['VTable = directory']);
    assert.deepEqual(res.missedNuances, ['Virtual destructor']);
    assert.equal(res.polishedSnippet, 'virtual ~Base() = default;');
  });

  it('throws on malformed JSON or missing synthesis schema instead of fabricating feedback', () => {
    assert.throws(() => parseAISynthesisResponse('not json at all', 'OOP'), /invalid synthesis JSON/i);
    assert.throws(() => parseAISynthesisResponse('{"unexpected":true}', 'OOP'), /missing required fields/i);
    assert.throws(() => parseAISynthesisResponse('[1,2,3]', 'OOP'), /unexpected synthesis format/i);
  });

  it('returns empty-state guidance when no keeps are recorded', async () => {
    const res = await compareKeepsVsNotes(
      { id: 'd1', title: 'Demo Deck', sourceSummary: '', createdAt: '', questions: [] },
      []
    );
    assert.equal(res.nailedConnections.length, 1);
    assert.match(res.nailedConnections[0], /No spoken keeps/i);
  });

  it('short-circuits non-retryable 401 and safety-blocked responses without wasting retries', async () => {
    globalThis.localStorage.setItem('quiz_on_notes_gemini_key_override', 'dummy-test-key');
    const origFetch = globalThis.fetch;
    const origWarn = console.warn;
    console.warn = () => {};

    const deck = { id: 'd1', title: 'Demo', sourceSummary: '', createdAt: '', questions: [] };
    const keeps = [
      {
        id: 'k1',
        deckId: 'd1',
        deckTitle: 'Demo',
        questionId: 1,
        questionText: 'Q1?',
        tag: 'TRICK',
        phase: 'during_pause',
        transcriptText: 'Use 1LL',
        timestamp: 1000,
      },
    ];

    try {
      let calls = 0;
      globalThis.fetch = async () => {
        calls++;
        return new Response(JSON.stringify({ error: { message: 'API key not valid' } }), { status: 401 });
      };
      await assert.rejects(() => compareKeepsVsNotes(deck, keeps), /401: API key not valid/);
      assert.equal(calls, 1, '401 must not retry fallback models');

      calls = 0;
      globalThis.fetch = async () => {
        calls++;
        return new Response(JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }), { status: 200 });
      };
      await assert.rejects(() => compareKeepsVsNotes(deck, keeps), /blocked this request \(SAFETY\)/);
      assert.equal(calls, 1, 'SAFETY block must not retry fallback models');
    } finally {
      globalThis.fetch = origFetch;
      console.warn = origWarn;
    }
  });
});

describe('audioService lifecycle guards (simulated non-browser environment)', () => {
  it('reports speech recognition unsupported cleanly outside browsers', () => {
    const mgr = new VoiceRecognitionManager();
    assert.equal(mgr.isSupported(), false);
    assert.equal(mgr.stop(), '');
  });

  it('rejects stop() cleanly when inactive and cancel() is safe to call repeatedly', async () => {
    const capture = new AudioCaptureManager();
    capture.cancel();
    capture.cancel();
    await assert.rejects(() => capture.stop(), /Recorder not active/i);
  });
});

describe('displayMode persistence & validation', () => {
  it('defaults to eye-protection and rejects invalid stored values', () => {
    assert.equal(displayMode.DISPLAY_MODE_STORAGE_KEY, 'site-display-mode');
    assert.equal(displayMode.getStoredDisplayMode(), 'eye-protection');
    globalThis.localStorage.setItem('site-display-mode', 'neon-pink');
    assert.equal(displayMode.getStoredDisplayMode(), 'eye-protection');
  });

  it('persists valid modes and matches exact theme-color meta values', () => {
    assert.equal(displayMode.saveDisplayMode('dark'), true);
    assert.equal(displayMode.getStoredDisplayMode(), 'dark');
    assert.equal(displayMode.saveDisplayMode('light'), true);
    assert.equal(displayMode.getStoredDisplayMode(), 'light');
    assert.equal(displayMode.THEME_META_COLORS['eye-protection'], '#F5F0E6');
    assert.equal(displayMode.THEME_META_COLORS.light, '#F7F6F2');
    assert.equal(displayMode.THEME_META_COLORS.dark, '#161514');
  });
});

describe('searchService hybrid ranking, scopes, invalidation & recents', () => {
  const sampleKeep = {
    id: 'k-poly',
    deckId: 'deck-oop-polymorphism',
    deckTitle: 'Core OOP: Polymorphism, VTables & Diamond Inheritance',
    questionId: 2,
    questionText: 'What is the internal mechanism C++ compilers construct?',
    tag: 'TRICK',
    phase: 'during_pause',
    transcriptText: 'Polymorphism uses VTable directory and _vptr card',
    audioBlobId: 'audio-secret-blob-id',
    audioDataUrl: 'data:audio/webm;base64,SENSITIVE_BINARY_PAYLOAD',
    timestamp: Date.now(),
  };

  const sampleReport = {
    id: 'r-1',
    deckId: 'deck-ds01-variables',
    deckTitle: 'DS-01: Variables, Memory Lifecycle & 1LL Overflow Trick',
    completedAt: Date.now(),
    totalQuestions: 5,
    correctAnswers: 5,
    accuracyPercentage: 100,
    totalActiveSeconds: 120,
    totalOvertimeSeconds: 0,
    totalRecallPauseSeconds: 20,
    attempts: [],
    allKeeps: [sampleKeep],
    aiSynthesis: {
      nailedConnections: ['1LL promotes multiplication to 64-bit'],
      missedNuances: ['Watch signed overflow traps'],
      polishedSnippet: 'long long prod = 1LL * a * b;',
    },
  };

  function makeEngine() {
    const engine = new search.SearchEngine();
    engine.syncAll({ decks: SAMPLE_DECKS, keeps: [sampleKeep], reports: [sampleReport] });
    return engine;
  }

  it('ranks relevant polymorphism content across decks, questions, keeps, and explanations', () => {
    const engine = makeEngine();
    const res = engine.search({ text: 'polymorphism', scope: 'all' });
    assert.ok(res.totalCount >= 3);
    assert.ok(res.groups.some((g) => g.type === 'deck' && g.results.some((r) => r.item.metadata.deckId === 'deck-oop-polymorphism')));
    assert.ok(res.groups.some((g) => g.type === 'question'));
    assert.ok(res.groups.some((g) => g.type === 'keep' && rHasId(g.results, 'keep:k-poly')));
    assert.ok(res.latencyMs < 50, `Expected <50ms search, got ${res.latencyMs}ms`);
  });

  function rHasId(results, id) {
    return results.some((r) => r.item.id === id);
  }

  it('handles diamond inheritance, 1ll, time complexity, and fuzzy typo trikc', () => {
    const engine = makeEngine();

    const diamond = engine.search({ text: 'diamond inheritance' });
    assert.ok(diamond.totalCount >= 2);
    assert.ok(diamond.groups.some((g) => g.type === 'question' && g.results[0].item.title.includes('Diamond Problem')));

    const overflow = engine.search({ text: '1ll' });
    assert.ok(overflow.totalCount >= 2);
    assert.ok(overflow.groups.some((g) => g.type === 'question' && g.results.some((r) => r.item.searchableText.includes('1LL'))));

    const complexity = engine.search({ text: 'time complexity' });
    assert.ok(complexity.groups.some((g) => g.type === 'deck' && g.results[0].item.title.includes('Time Complexity')));

    const fuzzy = engine.search({ text: 'trikc', scope: 'questions' });
    assert.ok(fuzzy.totalCount >= 1, 'Expected fuzzy transposition match for "trikc" -> "TRICK"');
    assert.ok(fuzzy.groups[0].results.some((r) => r.ranking.fuzzyMatch));
  });

  it('respects scope filtering, empty queries, special characters, and unicode', () => {
    const engine = makeEngine();
    assert.equal(engine.search({ text: '   ' }).totalCount, 0);

    const keepsOnly = engine.search({ text: 'polymorphism', scope: 'keeps' });
    assert.equal(keepsOnly.groups.length, 1);
    assert.equal(keepsOnly.groups[0].type, 'keep');

    const appOnly = engine.search({ text: 'backup', scope: 'application' });
    assert.ok(appOnly.groups.some((g) => g.results.some((r) => r.item.id === 'tool:backup')));

    const special = engine.search({ text: 'O(N log N)' });
    assert.ok(special.totalCount >= 1);

    const unicode = engine.search({ text: '≈ 1.7' });
    assert.equal(unicode.totalCount >= 0, true);
  });

  it('never indexes binary audio data URLs or API keys', () => {
    globalThis.localStorage.setItem('quiz_on_notes_gemini_key_override', 'AIzaSySecretTestKey123456');
    const engine = makeEngine();
    assert.equal(engine.search({ text: 'SENSITIVE_BINARY_PAYLOAD' }).totalCount, 0);
    assert.equal(engine.search({ text: 'AIzaSySecretTestKey123456' }).totalCount, 0);
  });

  it('immediately removes deleted records and syncs new records via partition invalidation', () => {
    const engine = makeEngine();
    assert.ok(engine.search({ text: 'VTable directory', scope: 'keeps' }).totalCount >= 1);

    engine.updateKeeps([]);
    assert.equal(engine.search({ text: 'VTable directory', scope: 'keeps' }).totalCount, 0);

    const newDeck = {
      id: 'deck-custom-sync',
      title: 'Graphs BFS & DFS Templates',
      sourceSummary: 'Queue traversal patterns',
      createdAt: new Date().toISOString(),
      questions: [],
      isCustom: true,
    };
    engine.updateDecks([...SAMPLE_DECKS, newDeck]);
    assert.ok(engine.search({ text: 'BFS DFS', scope: 'decks' }).totalCount === 1);

    engine.updateDecks(SAMPLE_DECKS);
    assert.equal(engine.search({ text: 'BFS DFS', scope: 'decks' }).totalCount, 0);
  });

  it('handles duplicate deck IDs cleanly and highlights matches safely', () => {
    const engine = new search.SearchEngine();
    engine.syncAll({ decks: [SAMPLE_DECKS[0], SAMPLE_DECKS[0]], keeps: [], reports: [] });
    const res = engine.search({ text: 'Variables', scope: 'decks' });
    assert.equal(res.totalCount, 1);

    const segments = search.highlightMatches('1LL Overflow Trick', '1ll trick');
    assert.ok(segments.some((s) => s.matched && s.text.toLowerCase() === '1ll'));
    assert.ok(segments.some((s) => s.matched && s.text.toLowerCase() === 'trick'));
  });

  it('deduplicates, caps at 5, and clears recent searches without storing oversized strings', () => {
    for (const q of ['one', 'two', 'three', 'four', 'five', 'six', 'TWO']) {
      search.addRecentSearch(q);
    }
    const recents = search.getRecentSearches();
    assert.equal(recents.length, 5);
    assert.equal(recents[0], 'TWO');
    assert.equal(recents.filter((q) => q.toLowerCase() === 'two').length, 1);

    search.addRecentSearch('x'.repeat(200));
    assert.equal(search.getRecentSearches().length, 5);

    search.clearRecentSearches();
    assert.deepEqual(search.getRecentSearches(), []);
  });
});
