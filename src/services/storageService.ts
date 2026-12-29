import { QuizDeck, RecallKeep, SessionReport } from '../types/quiz';
import { SAMPLE_DECKS } from '../data/sampleDecks';

export const STORAGE_KEYS = {
  DECKS: 'quiz_on_notes_decks_v1',
  REPORTS: 'quiz_on_notes_reports_v1',
  KEEPS: 'quiz_on_notes_keeps_v1',
  ACTIVE_DECK_ID: 'quiz_on_notes_active_deck_v1',
  API_KEY_OVERRIDE: 'quiz_on_notes_gemini_key_override',
  DISPLAY_MODE: 'quiz_on_notes_display_mode_v1',
  RECENT_SEARCHES: 'quiz_on_notes_recent_searches_v1',
  USAGE_SIGNALS: 'quiz_on_notes_usage_v1',
};

export type DisplayMode = 'light' | 'dark' | 'eye';

export type UsageSignalType =
  | 'deck'
  | 'question'
  | 'keep'
  | 'page'
  | 'tool'
  | 'report'
  | 'search';

export interface UsageSignal {
  id: string;
  type: UsageSignalType;
  count: number;
  lastAccessed: number;
}

const MAX_RECENT_SEARCHES = 12;

// --- IndexedDB for Audio Blobs ---
const DB_NAME = 'QuizOnNotes_AudioDB';
const DB_VERSION = 1;
const AUDIO_STORE = 'audio_blobs';

function openAudioDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported in this environment'));
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAudioBlob(key: string, blob: Blob): Promise<void> {
  try {
    const db = await openAudioDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      const store = tx.objectStore(AUDIO_STORE);
      const req = store.put(blob, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    console.warn('Could not store audio in IndexedDB:', e);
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

export function saveDeck(deck: QuizDeck): void {
  try {
    const decks = getStoredDecks();
    const existingIndex = decks.findIndex(d => d.id === deck.id);
    if (existingIndex >= 0) {
      decks[existingIndex] = deck;
    } else {
      decks.unshift(deck);
    }
    localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(decks));
  } catch (e) {
    console.error('Failed to save deck', e);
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

export function saveKeep(keep: RecallKeep): void {
  try {
    const keeps = getStoredKeeps();
    const existingIndex = keeps.findIndex(k => k.id === keep.id);
    if (existingIndex >= 0) {
      keeps[existingIndex] = keep;
    } else {
      keeps.unshift(keep);
    }
    localStorage.setItem(STORAGE_KEYS.KEEPS, JSON.stringify(keeps));
  } catch (e) {
    console.error('Failed to save keep', e);
  }
}

export function deleteKeep(keepId: string): void {
  try {
    const keeps = getStoredKeeps().filter(k => k.id !== keepId);
    localStorage.setItem(STORAGE_KEYS.KEEPS, JSON.stringify(keeps));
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

export function saveReport(report: SessionReport): void {
  try {
    const reports = getStoredReports();
    const existingIndex = reports.findIndex(r => r.id === report.id);
    if (existingIndex >= 0) {
      reports[existingIndex] = report;
    } else {
      reports.unshift(report);
    }
    localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(reports));

    // Also persist any keeps from this report into the keeps vault
    if (report.allKeeps && report.allKeeps.length > 0) {
      report.allKeeps.forEach(k => saveKeep(k));
    }
  } catch (e) {
    console.error('Failed to save session report', e);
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
    if (Array.isArray(data.decks)) {
      localStorage.setItem(STORAGE_KEYS.DECKS, JSON.stringify(data.decks));
    }
    if (Array.isArray(data.reports)) {
      localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(data.reports));
    }
    if (Array.isArray(data.keeps)) {
      localStorage.setItem(STORAGE_KEYS.KEEPS, JSON.stringify(data.keeps));
    }
    return { success: true, message: 'Backup successfully restored!' };
  } catch (e: any) {
    return { success: false, message: e?.message || 'Failed to parse backup JSON' };
  }
}

// --- Display Mode Persistence ---

export function getStoredDisplayMode(): DisplayMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DISPLAY_MODE);
    if (raw === 'light' || raw === 'dark' || raw === 'eye') {
      return raw;
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveDisplayMode(mode: DisplayMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.DISPLAY_MODE, mode);
  } catch (e) {
    console.warn('Failed to save display mode', e);
  }
}

// --- Universal Search Persistence ---

export function getRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RECENT_SEARCHES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function addRecentSearch(query: string): string[] {
  const cleaned = query.trim();
  if (!cleaned) return getRecentSearches();
  try {
    const current = getRecentSearches();
    const deduped = current.filter(
      (item) => item.toLowerCase() !== cleaned.toLowerCase()
    );
    const updated = [cleaned, ...deduped].slice(0, MAX_RECENT_SEARCHES);
    localStorage.setItem(STORAGE_KEYS.RECENT_SEARCHES, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.warn('Failed to save recent search', e);
    return getRecentSearches();
  }
}

export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.RECENT_SEARCHES);
  } catch (e) {
    console.warn('Failed to clear recent searches', e);
  }
}

export function getUsageSignals(): Record<string, UsageSignal> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USAGE_SIGNALS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, UsageSignal>;
  } catch {
    return {};
  }
}

export function recordUsageSignal(id: string, type: UsageSignalType): Record<string, UsageSignal> {
  const trimmedId = id.trim();
  if (!trimmedId) return getUsageSignals();
  try {
    const signals = getUsageSignals();
    const key = `${type}:${trimmedId}`;
    const existing = signals[key];
    signals[key] = {
      id: trimmedId,
      type,
      count: (existing?.count || 0) + 1,
      lastAccessed: Date.now(),
    };
    localStorage.setItem(STORAGE_KEYS.USAGE_SIGNALS, JSON.stringify(signals));
    return signals;
  } catch (e) {
    console.warn('Failed to record usage signal', e);
    return getUsageSignals();
  }
}

