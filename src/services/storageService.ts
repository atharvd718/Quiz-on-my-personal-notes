import { QuizDeck, RecallKeep, SessionReport } from '../types/quiz';
import { SAMPLE_DECKS } from '../data/sampleDecks';

const STORAGE_KEYS = {
  DECKS: 'quiz_on_notes_decks_v1',
  REPORTS: 'quiz_on_notes_reports_v1',
  KEEPS: 'quiz_on_notes_keeps_v1',
  ACTIVE_DECK_ID: 'quiz_on_notes_active_deck_v1',
  API_KEY_OVERRIDE: 'quiz_on_notes_gemini_key_override',
};

// --- IndexedDB for Audio Blobs ---
const DB_NAME = 'QuizOnNotes_AudioDB';
const DB_VERSION = 1;
const AUDIO_STORE = 'audio_blobs';

let audioDBPromise: Promise<IDBDatabase> | null = null;

function openAudioDB(): Promise<IDBDatabase> {
  if (audioDBPromise) return audioDBPromise;

  audioDBPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      audioDBPromise = null;
      return reject(new Error('IndexedDB not supported in this environment'));
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onclose = () => {
        audioDBPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      audioDBPromise = null;
      reject(request.error);
    };
  });

  return audioDBPromise;
}

export function getDurableAudioUrl(keep: Pick<RecallKeep, 'audioDataUrl'>): string | undefined {
  return keep.audioDataUrl && !keep.audioDataUrl.startsWith('blob:')
    ? keep.audioDataUrl
    : undefined;
}

function sanitizeKeepForStorage(keep: RecallKeep): RecallKeep {
  // Ephemeral blob: URLs become invalid after page reload and would block IndexedDB fallback.
  if (keep.audioDataUrl && keep.audioDataUrl.startsWith('blob:')) {
    const { audioDataUrl: _discarded, ...rest } = keep;
    return rest;
  }
  return keep;
}

export async function saveAudioBlob(key: string, blob: Blob): Promise<boolean> {
  try {
    const db = await openAudioDB();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      const store = tx.objectStore(AUDIO_STORE);
      const req = store.put(blob, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    console.warn('Could not store audio in IndexedDB:', e);
    return false;
  }
}

export async function getAudioBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openAudioDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const store = tx.objectStore(AUDIO_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    console.warn('Could not retrieve audio from IndexedDB:', e);
    return null;
  }
}

export async function deleteAudioBlob(key: string): Promise<void> {
  try {
    const db = await openAudioDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      const store = tx.objectStore(AUDIO_STORE);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    console.warn('Could not delete audio from IndexedDB:', e);
  }
}

// --- LocalStorage Decks Management ---

export function getStoredDecks(): QuizDeck[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DECKS);
    if (!raw) {
      // Seed with sample decks
      localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(SAMPLE_DECKS));
      return SAMPLE_DECKS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SAMPLE_DECKS;
  } catch (e) {
    console.error('Failed to read decks from storage', e);
    return SAMPLE_DECKS;
  }
}

export function saveDeck(deck: QuizDeck): boolean {
  try {
    const decks = getStoredDecks();
    const existingIndex = decks.findIndex(d => d.id === deck.id);
    if (existingIndex >= 0) {
      decks[existingIndex] = deck;
    } else {
      decks.unshift(deck);
    }
    localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(decks));
    return true;
  } catch (e) {
    console.error('Failed to save deck', e);
    return false;
  }
}

export function deleteDeck(deckId: string): void {
  try {
    const decks = getStoredDecks().filter(d => d.id !== deckId);
    localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(decks));
  } catch (e) {
    console.error('Failed to delete deck', e);
  }
}

export function getActiveDeckId(): string {
  return localStorage.getItem(STORAGE_KEYS.ACTIVE_DECK_ID) || SAMPLE_DECKS[0].id;
}

export function setActiveDeckId(id: string): void {
  localStorage.setItem(STORAGE_KEYS.ACTIVE_DECK_ID, id);
}

// --- LocalStorage Keeps Management ---

export function getStoredKeeps(): RecallKeep[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.KEEPS);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to read keeps', e);
    return [];
  }
}

export function saveKeep(keep: RecallKeep): boolean {
  try {
    const cleanKeep = sanitizeKeepForStorage(keep);
    const keeps = getStoredKeeps();
    const existingIndex = keeps.findIndex(k => k.id === cleanKeep.id);
    if (existingIndex >= 0) {
      keeps[existingIndex] = cleanKeep;
    } else {
      keeps.unshift(cleanKeep);
    }
    localStorage.setItem(STORAGE_KEYS.KEEPS, JSON.stringify(keeps));
    return true;
  } catch (e) {
    console.error('Failed to save keep', e);
    return false;
  }
}

export function deleteKeep(keepId: string): void {
  try {
    const keeps = getStoredKeeps();
    const target = keeps.find(k => k.id === keepId);
    const remaining = keeps.filter(k => k.id !== keepId);
    localStorage.setItem(STORAGE_KEYS.KEEPS, JSON.stringify(remaining));
    if (target?.audioBlobId) {
      void deleteAudioBlob(target.audioBlobId);
    }
  } catch (e) {
    console.error('Failed to delete keep', e);
  }
}

// --- Session Reports Management ---

export function getStoredReports(): SessionReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REPORTS);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to read session reports', e);
    return [];
  }
}

export function saveReport(report: SessionReport): boolean {
  try {
    const sanitizedReport: SessionReport = {
      ...report,
      allKeeps: (report.allKeeps || []).map(sanitizeKeepForStorage),
      attempts: (report.attempts || []).map(attempt => ({
        ...attempt,
        keepsRecorded: (attempt.keepsRecorded || []).map(sanitizeKeepForStorage),
      })),
    };

    const reports = getStoredReports();
    const existingIndex = reports.findIndex(r => r.id === sanitizedReport.id);
    if (existingIndex >= 0) {
      reports[existingIndex] = sanitizedReport;
    } else {
      reports.unshift(sanitizedReport);
    }
    localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(reports));

    // Batch-upsert any keeps from this report into the keeps vault in one read/write
    if (sanitizedReport.allKeeps.length > 0) {
      const keeps = getStoredKeeps();
      for (const keep of sanitizedReport.allKeeps) {
        const idx = keeps.findIndex(k => k.id === keep.id);
        if (idx >= 0) {
          keeps[idx] = keep;
        } else {
          keeps.unshift(keep);
        }
      }
      localStorage.setItem(STORAGE_KEYS.KEEPS, JSON.stringify(keeps));
    }
    return true;
  } catch (e) {
    console.error('Failed to save session report', e);
    return false;
  }
}

// --- User API Key Override ---

export function getApiKeyOverride(): string {
  return localStorage.getItem(STORAGE_KEYS.API_KEY_OVERRIDE) || '';
}

export function setApiKeyOverride(key: string): void {
  if (key) {
    localStorage.setItem(STORAGE_KEYS.API_KEY_OVERRIDE, key.trim());
  } else {
    localStorage.removeItem(STORAGE_KEYS.API_KEY_OVERRIDE);
  }
}

// --- Markdown & JSON Export Helpers ---

export function formatKeepsAsMarkdown(keeps: RecallKeep[]): string {
  if (!keeps || keeps.length === 0) {
    return '# Quiz on Notes — Keeps Vault\n\nNo spoken keeps recorded yet.';
  }

  let md = `# Quiz on Notes — Spoken "Keeps" & Recall Vault\n`;
  md += `*Exported on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}*\n\n`;

  // Group by deck
  const grouped: Record<string, RecallKeep[]> = {};
  keeps.forEach(k => {
    const deck = k.deckTitle || 'General Notes';
    if (!grouped[deck]) grouped[deck] = [];
    grouped[deck].push(k);
  });

  Object.entries(grouped).forEach(([deckTitle, list]) => {
    md += `## 📚 Deck: ${deckTitle}\n\n`;
    list.forEach((keep, idx) => {
      const tagEmoji = keep.tag === 'TRICK' ? '💡 [TRICK]' : keep.tag === 'IMP' ? '🚨 [IMP]' : keep.tag === 'DEF' ? '📖 [DEF]' : '🧠 [CONCEPT]';
      const phaseBadge = keep.phase === 'during_pause' ? 'Thinking Aloud (Pause Mode)' : 'Post-Answer Reflection';
      md += `### ${idx + 1}. ${tagEmoji} Q${keep.questionId}: ${keep.questionText}\n`;
      md += `> **Phase:** ${phaseBadge} | **Time:** ${new Date(keep.timestamp).toLocaleString()}\n\n`;
      md += `**My Spoken Keep / Insight:**\n\n`;
      md += `${keep.transcriptText || '*(Empty transcript)*'}\n\n`;
      if (keep.recallPauseSeconds) {
        md += `*Spent ${keep.recallPauseSeconds}s in deep recall pause before answering.*\n\n`;
      }
      md += `---\n\n`;
    });
  });

  return md;
}

export function exportFullBackupJSON(): string {
  const data = {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    decks: getStoredDecks(),
    reports: getStoredReports(),
    keeps: getStoredKeeps(),
  };
  return JSON.stringify(data, null, 2);
}

export function importFullBackupJSON(jsonStr: string): { success: boolean; message: string } {
  try {
    const data = JSON.parse(jsonStr);
    if (!data || typeof data !== 'object') {
      return { success: false, message: 'Invalid JSON backup format' };
    }

    const isPlainRecord = (item: unknown): item is Record<string, unknown> =>
      item !== null && typeof item === 'object' && !Array.isArray(item);

    const isValidDeckArray = (val: unknown): val is Record<string, unknown>[] =>
      Array.isArray(val) &&
      val.every(
        item =>
          isPlainRecord(item) &&
          typeof item.id === 'string' &&
          item.id.trim().length > 0 &&
          typeof item.title === 'string' &&
          Array.isArray(item.questions)
      );

    const isValidReportArray = (val: unknown): val is Record<string, unknown>[] =>
      Array.isArray(val) &&
      val.every(
        item =>
          isPlainRecord(item) &&
          typeof item.id === 'string' &&
          item.id.trim().length > 0 &&
          typeof item.deckId === 'string' &&
          Array.isArray(item.attempts)
      );

    const isValidKeepArray = (val: unknown): val is Record<string, unknown>[] =>
      Array.isArray(val) &&
      val.every(
        item =>
          isPlainRecord(item) &&
          typeof item.id === 'string' &&
          item.id.trim().length > 0 &&
          typeof item.transcriptText === 'string'
      );

    let restoredCount = 0;

    if (data.decks !== undefined) {
      if (!isValidDeckArray(data.decks)) {
        return { success: false, message: 'Backup "decks" entries must include id, title, and questions array.' };
      }
      localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(data.decks));
      restoredCount++;
    }
    if (data.reports !== undefined) {
      if (!isValidReportArray(data.reports)) {
        return { success: false, message: 'Backup "reports" entries must include id, deckId, and attempts array.' };
      }
      localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(data.reports));
      restoredCount++;
    }
    if (data.keeps !== undefined) {
      if (!isValidKeepArray(data.keeps)) {
        return { success: false, message: 'Backup "keeps" entries must include id and transcriptText.' };
      }
      localStorage.setItem(
        STORAGE_KEYS.KEEPS,
        JSON.stringify(data.keeps.map((k: Record<string, unknown>) => sanitizeKeepForStorage(k as unknown as RecallKeep)))
      );
      restoredCount++;
    }

    if (restoredCount === 0) {
      return { success: false, message: 'No valid backup sections (decks, reports, keeps) found in JSON.' };
    }

    return { success: true, message: 'Backup successfully restored!' };
  } catch (e: any) {
    return { success: false, message: e?.message || 'Failed to parse backup JSON' };
  }
}
