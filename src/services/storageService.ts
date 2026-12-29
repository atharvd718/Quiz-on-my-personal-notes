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
  PRE_RESTORE_SNAPSHOT: 'quiz_on_notes_pre_restore_v1',
};

const BACKUP_PREFERENCE_KEYS = [
  STORAGE_KEYS.ACTIVE_DECK_ID,
  STORAGE_KEYS.DISPLAY_MODE,
  STORAGE_KEYS.RECENT_SEARCHES,
  STORAGE_KEYS.USAGE_SIGNALS,
] as const;

const RESTORABLE_KEYS = [
  STORAGE_KEYS.DECKS,
  STORAGE_KEYS.REPORTS,
  STORAGE_KEYS.KEEPS,
  ...BACKUP_PREFERENCE_KEYS,
] as const;

export const BACKUP_SCHEMA_VERSION = 2;

export type DisplayMode = 'light' | 'dark' | 'eye';

export interface StorageResult {
  ok: boolean;
  error?: string;
}

export interface BackupRecordCounts {
  decks: number;
  reports: number;
  keeps: number;
  recentSearches: number;
  usageSignals: number;
}

export interface BackupPreferences {
  activeDeckId?: string;
  displayMode?: DisplayMode;
  recentSearches?: string[];
  usageSignals?: Record<string, UsageSignal>;
}

export interface BackupPayload {
  schemaVersion: number;
  version: string;
  exportedAt: string;
  audioIncluded: boolean;
  recordCounts: BackupRecordCounts;
  decks: QuizDeck[];
  reports: SessionReport[];
  keeps: RecallKeep[];
  preferences: BackupPreferences;
  checksumSha256?: string;
}

export interface ImportBackupResult {
  success: boolean;
  message: string;
  warning?: string;
}

export interface BackupInspectionResult {
  valid: boolean;
  error?: string;
  warning?: string;
  schemaVersion?: number;
  exportedAt?: string;
  checksumStatus: 'verified' | 'mismatch' | 'absent' | 'unverified';
  counts?: {
    decks: number;
    reports: number;
    keeps: number;
    hasPreferences: boolean;
  };
}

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

// --- Shared Utility Helpers ---

function formatStorageError(err: unknown, fallback: string): string {
  if (err instanceof DOMException && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
    return 'Storage quota exceeded. Export a backup and remove old decks or keeps to free space.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function safeSetItem(key: string, value: string): StorageResult {
  try {
    localStorage.setItem(key, value);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: formatStorageError(e, `Failed to write ${key}`) };
  }
}

export function isEphemeralBlobUrl(url?: string): boolean {
  return typeof url === 'string' && url.trim().startsWith('blob:');
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Defer revocation so browsers finish initiating the download stream
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

// --- IndexedDB for Audio Blobs ---
const DB_NAME = 'QuizOnNotes_AudioDB';
const DB_VERSION = 1;
const AUDIO_STORE = 'audio_blobs';

let audioDbPromise: Promise<IDBDatabase> | null = null;

function openAudioDB(): Promise<IDBDatabase> {
  if (audioDbPromise) return audioDbPromise;

  audioDbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      audioDbPromise = null;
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
      const resetCache = () => {
        audioDbPromise = null;
      };
      db.onclose = resetCache;
      db.onerror = resetCache;
      db.onversionchange = () => {
        db.close();
        resetCache();
      };
      resolve(db);
    };
    request.onerror = () => {
      audioDbPromise = null;
      reject(request.error || new Error('Failed to open IndexedDB'));
    };
    request.onblocked = () => {
      audioDbPromise = null;
      reject(new Error('IndexedDB open request was blocked'));
    };
  });

  return audioDbPromise;
}

export async function saveAudioBlob(key: string, blob: Blob): Promise<StorageResult> {
  try {
    const db = await openAudioDB();
    return await new Promise<StorageResult>((resolve) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      const store = tx.objectStore(AUDIO_STORE);
      const req = store.put(blob, key);
      req.onsuccess = () => resolve({ ok: true });
      req.onerror = () =>
        resolve({ ok: false, error: formatStorageError(req.error, 'Could not save audio blob.') });
    });
  } catch (e) {
    console.warn('Could not store audio in IndexedDB:', e);
    return { ok: false, error: formatStorageError(e, 'Could not store audio in IndexedDB.') };
  }
}

export async function getAudioBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openAudioDB();
    return await new Promise((resolve, reject) => {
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

export async function deleteAudioBlob(key: string): Promise<StorageResult> {
  if (!key) return { ok: true };
  try {
    const db = await openAudioDB();
    return await new Promise<StorageResult>((resolve) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      const store = tx.objectStore(AUDIO_STORE);
      const req = store.delete(key);
      req.onsuccess = () => resolve({ ok: true });
      req.onerror = () =>
        resolve({ ok: false, error: formatStorageError(req.error, 'Could not delete audio blob.') });
    });
  } catch (e) {
    console.warn('Could not delete audio from IndexedDB:', e);
    return { ok: false, error: formatStorageError(e, 'Could not delete audio from IndexedDB.') };
  }
}

// --- LocalStorage Decks Management ---

export function getStoredDecks(): QuizDeck[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DECKS);
    if (!raw) {
      safeSetItem(STORAGE_KEYS.DECKS, JSON.stringify(SAMPLE_DECKS));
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

export function saveDeck(deck: QuizDeck): StorageResult {
  try {
    const decks = getStoredDecks();
    const existingIndex = decks.findIndex((d) => d.id === deck.id);
    if (existingIndex >= 0) {
      decks[existingIndex] = deck;
    } else {
      decks.unshift(deck);
    }
    const res = safeSetItem(STORAGE_KEYS.DECKS, JSON.stringify(decks));
    if (!res.ok) {
      console.error('Failed to save deck:', res.error);
    }
    return res;
  } catch (e) {
    console.error('Failed to save deck', e);
    return { ok: false, error: formatStorageError(e, 'Failed to save deck.') };
  }
}

export function deleteDeck(deckId: string): StorageResult {
  try {
    const decks = getStoredDecks().filter((d) => d.id !== deckId);
    const res = safeSetItem(STORAGE_KEYS.DECKS, JSON.stringify(decks));
    if (!res.ok) {
      console.error('Failed to delete deck:', res.error);
    }
    return res;
  } catch (e) {
    console.error('Failed to delete deck', e);
    return { ok: false, error: formatStorageError(e, 'Failed to delete deck.') };
  }
}

export function getActiveDeckId(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_DECK_ID) || SAMPLE_DECKS[0].id;
  } catch {
    return SAMPLE_DECKS[0].id;
  }
}

export function setActiveDeckId(id: string): StorageResult {
  return safeSetItem(STORAGE_KEYS.ACTIVE_DECK_ID, id);
}

// --- LocalStorage Keeps Management ---

export function getStoredKeeps(): RecallKeep[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.KEEPS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Failed to read keeps', e);
    return [];
  }
}

export function saveKeep(keep: RecallKeep): StorageResult {
  try {
    const keeps = getStoredKeeps();
    const sanitizedKeep: RecallKeep =
      keep.audioBlobId && isEphemeralBlobUrl(keep.audioDataUrl)
        ? { ...keep, audioDataUrl: undefined }
        : keep;
    const existingIndex = keeps.findIndex((k) => k.id === sanitizedKeep.id);
    if (existingIndex >= 0) {
      keeps[existingIndex] = sanitizedKeep;
    } else {
      keeps.unshift(sanitizedKeep);
    }
    const res = safeSetItem(STORAGE_KEYS.KEEPS, JSON.stringify(keeps));
    if (!res.ok) {
      console.error('Failed to save keep:', res.error);
    }
    return res;
  } catch (e) {
    console.error('Failed to save keep', e);
    return { ok: false, error: formatStorageError(e, 'Failed to save keep.') };
  }
}

export function deleteKeep(
  keepId: string,
  options: { deleteAudio?: boolean } = {}
): StorageResult {
  const { deleteAudio = true } = options;
  try {
    const current = getStoredKeeps();
    const target = current.find((k) => k.id === keepId);
    const updated = current.filter((k) => k.id !== keepId);
    const res = safeSetItem(STORAGE_KEYS.KEEPS, JSON.stringify(updated));
    if (!res.ok) {
      console.error('Failed to delete keep:', res.error);
      return res;
    }
    if (deleteAudio && target?.audioBlobId) {
      void deleteAudioBlob(target.audioBlobId);
    }
    return { ok: true };
  } catch (e) {
    console.error('Failed to delete keep', e);
    return { ok: false, error: formatStorageError(e, 'Failed to delete keep.') };
  }
}

// --- Session Reports Management ---

export function getStoredReports(): SessionReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REPORTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Failed to read session reports', e);
    return [];
  }
}

export function saveReport(report: SessionReport): StorageResult {
  try {
    const reports = getStoredReports();
    const existingIndex = reports.findIndex((r) => r.id === report.id);
    if (existingIndex >= 0) {
      reports[existingIndex] = report;
    } else {
      reports.unshift(report);
    }
    const reportRes = safeSetItem(STORAGE_KEYS.REPORTS, JSON.stringify(reports));
    if (!reportRes.ok) {
      console.error('Failed to save session report:', reportRes.error);
      return reportRes;
    }

    // Batch-persist any keeps from this report in a single localStorage write
    if (Array.isArray(report.allKeeps) && report.allKeeps.length > 0) {
      const keeps = getStoredKeeps();
      const indexById = new Map<string, number>();
      keeps.forEach((k, idx) => indexById.set(k.id, idx));

      const toUnshift: RecallKeep[] = [];
      for (const rawKeep of report.allKeeps) {
        const sanitizedKeep: RecallKeep =
          rawKeep.audioBlobId && isEphemeralBlobUrl(rawKeep.audioDataUrl)
            ? { ...rawKeep, audioDataUrl: undefined }
            : rawKeep;
        const existingIdx = indexById.get(sanitizedKeep.id);
        if (existingIdx !== undefined) {
          keeps[existingIdx] = sanitizedKeep;
        } else {
          indexById.set(sanitizedKeep.id, -1);
          toUnshift.push(sanitizedKeep);
        }
      }

      const merged = toUnshift.length > 0 ? [...toUnshift.reverse(), ...keeps] : keeps;
      const keepsRes = safeSetItem(STORAGE_KEYS.KEEPS, JSON.stringify(merged));
      if (!keepsRes.ok) {
        console.error('Failed to persist keeps from report:', keepsRes.error);
        return keepsRes;
      }
    }

    return { ok: true };
  } catch (e) {
    console.error('Failed to save session report', e);
    return { ok: false, error: formatStorageError(e, 'Failed to save session report.') };
  }
}

// --- User API Key Override ---

export function getApiKeyOverride(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.API_KEY_OVERRIDE) || '';
  } catch {
    return '';
  }
}

export function setApiKeyOverride(key: string): StorageResult {
  try {
    if (key) {
      localStorage.setItem(STORAGE_KEYS.API_KEY_OVERRIDE, key.trim());
    } else {
      localStorage.removeItem(STORAGE_KEYS.API_KEY_OVERRIDE);
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: formatStorageError(e, 'Failed to save API key override.') };
  }
}

// --- Markdown, CSV & JSON Export Helpers ---

export function formatKeepsAsMarkdown(keeps: RecallKeep[]): string {
  if (!keeps || keeps.length === 0) {
    return '# Quiz on Notes — Keeps Vault\n\nNo spoken keeps recorded yet.';
  }

  let md = `# Quiz on Notes — Spoken "Keeps" & Recall Vault\n`;
  md += `*Exported on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}*\n\n`;

  const grouped: Record<string, RecallKeep[]> = {};
  keeps.forEach((k) => {
    const deck = k.deckTitle || 'General Notes';
    if (!grouped[deck]) grouped[deck] = [];
    grouped[deck].push(k);
  });

  Object.entries(grouped).forEach(([deckTitle, list]) => {
    md += `## 📚 Deck: ${deckTitle}\n\n`;
    list.forEach((keep, idx) => {
      const tagEmoji =
        keep.tag === 'TRICK'
          ? '💡 [TRICK]'
          : keep.tag === 'IMP'
          ? '🚨 [IMP]'
          : keep.tag === 'DEF'
          ? '📖 [DEF]'
          : '🧠 [CONCEPT]';
      const phaseBadge =
        keep.phase === 'during_pause'
          ? 'Thinking Aloud (Pause Mode)'
          : 'Post-Answer Reflection';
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

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportKeepsCsv(keeps: RecallKeep[] = getStoredKeeps()): string {
  const headers = [
    'id',
    'deckId',
    'deckTitle',
    'questionId',
    'tag',
    'phase',
    'questionText',
    'transcriptText',
    'durationSeconds',
    'recallPauseSeconds',
    'hasAudioBlob',
    'timestampIso',
  ];
  const rows = keeps.map((k) => [
    k.id,
    k.deckId,
    k.deckTitle,
    k.questionId,
    k.tag,
    k.phase,
    k.questionText,
    k.transcriptText,
    k.durationSeconds ?? '',
    k.recallPauseSeconds ?? '',
    k.audioBlobId ? 'true' : 'false',
    new Date(k.timestamp).toISOString(),
  ]);
  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');
}

export function exportDecksCsv(decks: QuizDeck[] = getStoredDecks()): string {
  const headers = [
    'deckId',
    'deckTitle',
    'isCustom',
    'createdAt',
    'questionId',
    'tag',
    'question',
    'optionA',
    'optionB',
    'optionC',
    'optionD',
    'correctIndex',
    'correctOption',
    'recommendedSeconds',
    'explanation',
    'trickHint',
  ];
  const rows: unknown[][] = [];
  for (const deck of decks) {
    for (const q of deck.questions) {
      rows.push([
        deck.id,
        deck.title,
        deck.isCustom ? 'true' : 'false',
        deck.createdAt,
        q.id,
        q.tag,
        q.question,
        q.options[0] ?? '',
        q.options[1] ?? '',
        q.options[2] ?? '',
        q.options[3] ?? '',
        q.correct_index,
        q.options[q.correct_index] ?? '',
        q.recommended_seconds,
        q.explanation,
        q.trick_hint ?? '',
      ]);
    }
  }
  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');
}

// --- SHA-256 Checksum & Backup Build / Restore ---

async function computeSha256Hex(text: string): Promise<string | undefined> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) return undefined;
    const encoded = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return undefined;
  }
}

function buildBackupPayloadWithoutChecksum(): Omit<BackupPayload, 'checksumSha256'> {
  const decks = getStoredDecks();
  const reports = getStoredReports();
  const keeps = getStoredKeeps();
  const activeDeckId = getActiveDeckId();
  const displayMode = getStoredDisplayMode();
  const recentSearches = getRecentSearches();
  const usageSignals = getUsageSignals();

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    version: '2.0.0',
    exportedAt: new Date().toISOString(),
    audioIncluded: false,
    recordCounts: {
      decks: decks.length,
      reports: reports.length,
      keeps: keeps.length,
      recentSearches: recentSearches.length,
      usageSignals: Object.keys(usageSignals).length,
    },
    decks,
    reports,
    keeps,
    // Intentionally excludes API_KEY_OVERRIDE for security
    preferences: {
      activeDeckId,
      displayMode,
      recentSearches,
      usageSignals,
    },
  };
}

function canonicalPayloadForChecksum(payload: Record<string, unknown>): string {
  const { checksumSha256: _ignored, ...rest } = payload;
  return JSON.stringify(rest);
}

export function exportFullBackupJSON(): string {
  return JSON.stringify(buildBackupPayloadWithoutChecksum(), null, 2);
}

export async function exportFullBackupJSONAsync(): Promise<string> {
  const payload = buildBackupPayloadWithoutChecksum();
  const checksumSha256 = await computeSha256Hex(JSON.stringify(payload));
  const full: BackupPayload = checksumSha256
    ? { ...payload, checksumSha256 }
    : payload;
  return JSON.stringify(full, null, 2);
}

export function getRawSnapshotForEmergencyBackup(): string {
  const entries: Record<string, string | null> = {};
  for (const key of RESTORABLE_KEYS) {
    try {
      entries[key] = localStorage.getItem(key);
    } catch {
      entries[key] = null;
    }
  }
  return JSON.stringify(
    {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      emergencyRawDump: true,
      audioIncluded: false,
      note: 'API key override and IndexedDB audio blobs are excluded from this emergency dump.',
      entries,
    },
    null,
    2
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidDeck(item: unknown): item is QuizDeck {
  if (!isPlainObject(item)) return false;
  if (typeof item.id !== 'string' || typeof item.title !== 'string') return false;
  if (!Array.isArray(item.questions)) return false;
  return item.questions.every(
    (q) =>
      isPlainObject(q) &&
      typeof q.question === 'string' &&
      Array.isArray(q.options) &&
      typeof q.correct_index === 'number'
  );
}

function isValidKeep(item: unknown): item is RecallKeep {
  if (!isPlainObject(item)) return false;
  return (
    typeof item.id === 'string' &&
    typeof item.deckId === 'string' &&
    typeof item.questionText === 'string' &&
    typeof item.transcriptText === 'string' &&
    typeof item.timestamp === 'number'
  );
}

function isValidReport(item: unknown): item is SessionReport {
  if (!isPlainObject(item)) return false;
  return (
    typeof item.id === 'string' &&
    typeof item.deckId === 'string' &&
    typeof item.deckTitle === 'string' &&
    typeof item.completedAt === 'number' &&
    typeof item.totalQuestions === 'number' &&
    Array.isArray(item.attempts)
  );
}

interface ParsedBackupCandidate {
  data: Record<string, unknown>;
  hasDecks: boolean;
  hasReports: boolean;
  hasKeeps: boolean;
  preferences?: BackupPreferences;
}

function validateBackupStructure(
  jsonStr: string
): { ok: true; candidate: ParsedBackupCandidate } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (e) {
    return { ok: false, error: formatStorageError(e, 'Failed to parse backup JSON.') };
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      error: 'Invalid backup format: expected a JSON object containing decks, reports, or keeps.',
    };
  }

  const hasDecks = 'decks' in parsed;
  const hasReports = 'reports' in parsed;
  const hasKeeps = 'keeps' in parsed;

  if (!hasDecks && !hasReports && !hasKeeps) {
    return {
      ok: false,
      error: 'Unrecognized backup payload: missing decks, reports, and keeps fields.',
    };
  }

  if (hasDecks) {
    if (!Array.isArray(parsed.decks)) {
      return { ok: false, error: 'Invalid backup: "decks" must be an array.' };
    }
    if (!parsed.decks.every(isValidDeck)) {
      return { ok: false, error: 'Invalid backup: one or more decks have malformed structure.' };
    }
  }

  if (hasReports) {
    if (!Array.isArray(parsed.reports)) {
      return { ok: false, error: 'Invalid backup: "reports" must be an array.' };
    }
    if (!parsed.reports.every(isValidReport)) {
      return { ok: false, error: 'Invalid backup: one or more session reports are malformed.' };
    }
  }

  if (hasKeeps) {
    if (!Array.isArray(parsed.keeps)) {
      return { ok: false, error: 'Invalid backup: "keeps" must be an array.' };
    }
    if (!parsed.keeps.every(isValidKeep)) {
      return { ok: false, error: 'Invalid backup: one or more keeps are malformed.' };
    }
  }

  let preferences: BackupPreferences | undefined;
  if (isPlainObject(parsed.preferences)) {
    const p = parsed.preferences;
    preferences = {};
    if (typeof p.activeDeckId === 'string') {
      preferences.activeDeckId = p.activeDeckId;
    }
    if (p.displayMode === 'light' || p.displayMode === 'dark' || p.displayMode === 'eye') {
      preferences.displayMode = p.displayMode;
    }
    if (Array.isArray(p.recentSearches)) {
      preferences.recentSearches = p.recentSearches
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(0, MAX_RECENT_SEARCHES);
    }
    if (isPlainObject(p.usageSignals)) {
      preferences.usageSignals = p.usageSignals as Record<string, UsageSignal>;
    }
  }

  return {
    ok: true,
    candidate: {
      data: parsed,
      hasDecks,
      hasReports,
      hasKeeps,
      preferences,
    },
  };
}

function captureCurrentRawState(): Record<string, string | null> {
  const snapshot: Record<string, string | null> = {};
  for (const key of RESTORABLE_KEYS) {
    try {
      snapshot[key] = localStorage.getItem(key);
    } catch {
      snapshot[key] = null;
    }
  }
  return snapshot;
}

function restoreRawState(snapshot: Record<string, string | null>): void {
  for (const key of RESTORABLE_KEYS) {
    const prev = snapshot[key];
    try {
      if (prev === null || prev === undefined) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, prev);
      }
    } catch (e) {
      console.error(`Failed to roll back ${key}`, e);
    }
  }
}

function applyBackupAtomically(
  candidate: ParsedBackupCandidate,
  warning?: string
): ImportBackupResult {
  const { data, hasDecks, hasReports, hasKeeps, preferences } = candidate;
  const previousState = captureCurrentRawState();
  const previousSnapshotRaw = (() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.PRE_RESTORE_SNAPSHOT);
    } catch {
      return null;
    }
  })();

  // Build list of writes to apply
  const writes: Array<[string, string]> = [];
  if (hasDecks) writes.push([STORAGE_KEYS.DECKS, JSON.stringify(data.decks)]);
  if (hasReports) writes.push([STORAGE_KEYS.REPORTS, JSON.stringify(data.reports)]);
  if (hasKeeps) writes.push([STORAGE_KEYS.KEEPS, JSON.stringify(data.keeps)]);

  if (preferences) {
    if (preferences.activeDeckId !== undefined) {
      writes.push([STORAGE_KEYS.ACTIVE_DECK_ID, preferences.activeDeckId]);
    }
    if (preferences.displayMode !== undefined) {
      writes.push([STORAGE_KEYS.DISPLAY_MODE, preferences.displayMode]);
    }
    if (preferences.recentSearches !== undefined) {
      writes.push([STORAGE_KEYS.RECENT_SEARCHES, JSON.stringify(preferences.recentSearches)]);
    }
    if (preferences.usageSignals !== undefined) {
      writes.push([STORAGE_KEYS.USAGE_SIGNALS, JSON.stringify(preferences.usageSignals)]);
    }
  }

  // Save pre-restore snapshot BEFORE mutating any user keys
  const preRestorePayload = JSON.stringify({
    savedAt: new Date().toISOString(),
    entries: previousState,
  });

  try {
    localStorage.setItem(STORAGE_KEYS.PRE_RESTORE_SNAPSHOT, preRestorePayload);
  } catch (e) {
    return {
      success: false,
      message: formatStorageError(
        e,
        'Could not save pre-restore safety snapshot. Restore cancelled with no data changed.'
      ),
    };
  }

  try {
    for (const [key, value] of writes) {
      localStorage.setItem(key, value);
    }
    const baseMsg = 'Backup successfully restored!';
    return {
      success: true,
      message: warning ? `${baseMsg} (${warning})` : baseMsg,
      warning,
    };
  } catch (e) {
    // Atomic rollback: restore every key to exact pre-restore state
    restoreRawState(previousState);
    try {
      if (previousSnapshotRaw === null) {
        localStorage.removeItem(STORAGE_KEYS.PRE_RESTORE_SNAPSHOT);
      } else {
        localStorage.setItem(STORAGE_KEYS.PRE_RESTORE_SNAPSHOT, previousSnapshotRaw);
      }
    } catch {
      // ignore snapshot rollback error
    }
    return {
      success: false,
      message: `Restore failed and was rolled back: ${formatStorageError(e, 'Storage write error.')}`,
    };
  }
}

export async function inspectBackupJSONAsync(jsonStr: string): Promise<BackupInspectionResult> {
  const validated = validateBackupStructure(jsonStr);
  if (!validated.ok) {
    return { valid: false, error: validated.error, checksumStatus: 'absent' };
  }

  const { candidate } = validated;
  const { data } = candidate;
  const declaredChecksum =
    typeof data.checksumSha256 === 'string' && data.checksumSha256.trim().length > 0
      ? data.checksumSha256.trim().toLowerCase()
      : undefined;

  let checksumStatus: BackupInspectionResult['checksumStatus'] = 'absent';
  let warning: string | undefined;

  if (declaredChecksum) {
    const computed = await computeSha256Hex(canonicalPayloadForChecksum(data));
    if (!computed) {
      checksumStatus = 'unverified';
      warning = 'SHA-256 verification unavailable in this browser context.';
    } else if (computed === declaredChecksum) {
      checksumStatus = 'verified';
    } else {
      checksumStatus = 'mismatch';
      warning =
        'Checksum mismatch: file may have been edited externally. Proceed only if you trust this backup.';
    }
  } else {
    warning = 'Legacy backup (no checksum); structure validated.';
  }

  return {
    valid: true,
    warning,
    checksumStatus,
    schemaVersion: typeof data.schemaVersion === 'number' ? data.schemaVersion : 1,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : undefined,
    counts: {
      decks: Array.isArray(data.decks) ? data.decks.length : 0,
      reports: Array.isArray(data.reports) ? data.reports.length : 0,
      keeps: Array.isArray(data.keeps) ? data.keeps.length : 0,
      hasPreferences: Boolean(candidate.preferences),
    },
  };
}

export function importFullBackupJSON(jsonStr: string): ImportBackupResult {
  const validated = validateBackupStructure(jsonStr);
  if (!validated.ok) {
    return { success: false, message: validated.error };
  }

  let warning: string | undefined;
  if (typeof validated.candidate.data.checksumSha256 === 'string') {
    warning = 'Checksum present; use async restore for SHA-256 verification.';
  }

  return applyBackupAtomically(validated.candidate, warning);
}

export async function importFullBackupJSONAsync(jsonStr: string): Promise<ImportBackupResult> {
  const validated = validateBackupStructure(jsonStr);
  if (!validated.ok) {
    return { success: false, message: validated.error };
  }

  const { candidate } = validated;
  let warning: string | undefined;
  const declaredChecksum =
    typeof candidate.data.checksumSha256 === 'string' &&
    candidate.data.checksumSha256.trim().length > 0
      ? candidate.data.checksumSha256.trim().toLowerCase()
      : undefined;

  if (declaredChecksum) {
    const computed = await computeSha256Hex(canonicalPayloadForChecksum(candidate.data));
    if (computed && computed !== declaredChecksum) {
      warning = 'Checksum mismatch detected — restored anyway after validation.';
    } else if (!computed) {
      warning = 'SHA-256 check unavailable in this browser context.';
    }
  }

  return applyBackupAtomically(candidate, warning);
}

export function hasPreRestoreSnapshot(): boolean {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEYS.PRE_RESTORE_SNAPSHOT));
  } catch {
    return false;
  }
}

export function undoLastRestore(): { success: boolean; message: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PRE_RESTORE_SNAPSHOT);
    if (!raw) {
      return { success: false, message: 'No pre-restore snapshot is available.' };
    }
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed) || !isPlainObject(parsed.entries)) {
      return { success: false, message: 'Pre-restore snapshot is corrupted.' };
    }

    const entries = parsed.entries as Record<string, string | null>;
    restoreRawState(entries);
    localStorage.removeItem(STORAGE_KEYS.PRE_RESTORE_SNAPSHOT);
    return { success: true, message: 'Reverted to state before the last restore!' };
  } catch (e) {
    return {
      success: false,
      message: formatStorageError(e, 'Failed to undo last restore.'),
    };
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
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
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
