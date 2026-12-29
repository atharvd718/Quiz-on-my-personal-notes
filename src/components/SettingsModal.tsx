import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Key,
  CheckCircle,
  Database,
  Download,
  Upload,
  RotateCcw,
  AlertTriangle,
  FileText,
  FileSpreadsheet,
} from 'lucide-react';
import {
  BackupInspectionResult,
  downloadTextFile,
  exportDecksCsv,
  exportFullBackupJSONAsync,
  exportKeepsCsv,
  formatKeepsAsMarkdown,
  getApiKeyOverride,
  getStoredKeeps,
  hasPreRestoreSnapshot,
  importFullBackupJSONAsync,
  inspectBackupJSONAsync,
  setApiKeyOverride,
  undoLastRestore,
} from '../services/storageService';
import { ToastOptions } from './Toast';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info', options?: ToastOptions) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, onShowToast }) => {
  const [apiKey, setApiKey] = useState(() => getApiKeyOverride());
  const [backupInput, setBackupInput] = useState('');
  const [showBackupArea, setShowBackupArea] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    rawJson: string;
    sourceLabel: string;
    inspection: BackupInspectionResult;
  } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [canUndoRestore, setCanUndoRestore] = useState(() => hasPreRestoreSnapshot());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setApiKey(getApiKeyOverride());
    setCanUndoRestore(hasPreRestoreSnapshot());
  }, [isOpen]);

  if (!isOpen) return null;

  const defaultEnvKeyPresent = Boolean(import.meta.env.VITE_GEMINI_API_KEY);
  const dateStamp = () => new Date().toISOString().slice(0, 10);

  const handleSaveKey = () => {
    const res = setApiKeyOverride(apiKey.trim());
    if (!res.ok) {
      onShowToast(res.error || 'Could not save API key override.', 'error');
      return;
    }
    onShowToast(
      apiKey.trim()
        ? 'Custom Gemini API Key saved!'
        : 'Reverted to environment Gemini API Key.',
      'success'
    );
  };

  const handleExportBackup = async () => {
    setIsExporting(true);
    try {
      const json = await exportFullBackupJSONAsync();
      downloadTextFile(
        `quiz-on-notes-backup-${dateStamp()}.json`,
        json,
        'application/json'
      );
      onShowToast('JSON backup downloaded (SHA-256 verified)!', 'success');
    } catch {
      onShowToast('Failed to export JSON backup.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportMarkdown = () => {
    const md = formatKeepsAsMarkdown(getStoredKeeps());
    downloadTextFile(`quiz-on-notes-keeps-${dateStamp()}.md`, md, 'text/markdown;charset=utf-8');
    onShowToast('Keeps Markdown (.md) downloaded!', 'success');
  };

  const handleExportKeepsCsv = () => {
    const csv = exportKeepsCsv();
    downloadTextFile(`quiz-on-notes-keeps-${dateStamp()}.csv`, csv, 'text/csv;charset=utf-8');
    onShowToast('Keeps CSV downloaded!', 'success');
  };

  const handleExportDecksCsv = () => {
    const csv = exportDecksCsv();
    downloadTextFile(`quiz-on-notes-decks-${dateStamp()}.csv`, csv, 'text/csv;charset=utf-8');
    onShowToast('Decks CSV downloaded!', 'success');
  };

  const stageRestoreCandidate = async (rawJson: string, sourceLabel: string) => {
    if (!rawJson.trim()) {
      onShowToast('Please provide valid JSON backup content.', 'error');
      return;
    }
    const inspection = await inspectBackupJSONAsync(rawJson);
    if (!inspection.valid) {
      setPendingRestore(null);
      onShowToast(inspection.error || 'Invalid backup JSON.', 'error');
      return;
    }
    setPendingRestore({ rawJson, sourceLabel, inspection });
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setShowBackupArea(true);
      await stageRestoreCandidate(text, file.name);
    } catch {
      onShowToast('Could not read the selected file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore || isRestoring) return;
    setIsRestoring(true);
    try {
      const res = await importFullBackupJSONAsync(pendingRestore.rawJson);
      if (res.success) {
        setPendingRestore(null);
        setCanUndoRestore(hasPreRestoreSnapshot());
        onShowToast(res.message, res.warning ? 'info' : 'success');
        setTimeout(() => window.location.reload(), 900);
      } else {
        onShowToast(res.message, 'error');
      }
    } finally {
      setIsRestoring(false);
    }
  };

  const handleUndoRestore = () => {
    const res = undoLastRestore();
    if (res.success) {
      setCanUndoRestore(false);
      onShowToast(res.message, 'success');
      setTimeout(() => window.location.reload(), 800);
    } else {
      onShowToast(res.message, 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[var(--overlay-scrim)] backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Engine Settings"
        className="w-full max-w-md bg-[var(--surface-card)] border-2 border-[var(--border-strong)] rounded-xl hard-shadow p-5 flex flex-col gap-4 text-[var(--ink)] max-h-[86vh] overflow-y-auto"
      >
        {/* Title */}
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5 text-[var(--accent-terracotta)]" />
            <h2 className="font-serif font-bold text-lg">Engine Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-md touch-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Gemini API Key Configuration */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-mono font-semibold flex items-center justify-between gap-2 flex-wrap">
            <span>Gemini API Key</span>
            {defaultEnvKeyPresent && (
              <span className="text-[10px] text-[var(--accent-forest)] bg-[var(--accent-forest-light)] px-1.5 py-0.5 rounded border border-[var(--accent-forest-border)] flex items-center gap-1 font-mono">
                <CheckCircle className="w-3 h-3" /> VITE_GEMINI_API_KEY Configured
              </span>
            )}
          </label>
          <p className="text-xs text-[var(--ink-muted)] font-sans">
            By default, Quiz on Notes uses the configured key in your `.env` file. You can also specify an override key here:
          </p>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIzaSy... (leave blank to use .env key)"
            className="w-full p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] font-mono text-xs text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none focus:border-[var(--border-strong)]"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveKey}
              className="px-3 py-1.5 bg-[var(--ink)] text-[var(--on-accent)] rounded-md text-xs font-mono font-medium hard-shadow-sm touch-press"
            >
              Save Key
            </button>
          </div>
        </div>

        {/* Offline & Audio Capabilities */}
        <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-2 text-xs">
          <div className="font-mono font-semibold text-[var(--ink)] flex items-center gap-1.5">
            <Database className="w-4 h-4 text-[var(--accent-forest)]" />
            <span>Persistence &amp; Hardware Status</span>
          </div>
          <ul className="text-[11px] font-mono text-[var(--ink-muted)] space-y-1">
            <li className="flex items-center justify-between">
              <span>Speech Recognition API:</span>
              <span className="text-[var(--accent-forest)] font-bold">
                {typeof window !== 'undefined' &&
                ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
                  ? 'Supported'
                  : 'Web Speech Fallback'}
              </span>
            </li>
            <li className="flex items-center justify-between">
              <span>IndexedDB Audio Storage:</span>
              <span className="text-[var(--accent-forest)] font-bold">Active</span>
            </li>
            <li className="flex items-center justify-between">
              <span>Mobile PWA Ready:</span>
              <span className="text-[var(--accent-forest)] font-bold">9:16 Portrait</span>
            </li>
          </ul>
        </div>

        {/* Data Backup & Restore */}
        <div className="flex flex-col gap-2.5 border-t border-[var(--border)] pt-3">
          <label className="text-xs font-mono font-semibold flex items-center justify-between">
            <span>Lifetime Backup &amp; Export</span>
            <span className="text-[10px] font-normal text-[var(--ink-faint)]">No API key exported</span>
          </label>

          <p className="text-[11px] font-sans text-[var(--ink-muted)] leading-snug">
            JSON backups include decks, reports, keeps transcripts, and preferences (with SHA-256 checksum). <strong>Note:</strong> IndexedDB voice audio blobs are <strong>not</strong> embedded in JSON/CSV/Markdown exports.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              disabled={isExporting}
              className="py-1.5 px-2 bg-[var(--canvas)] border border-[var(--border-strong)] rounded-md text-xs font-mono font-medium text-[var(--ink)] hover:bg-[var(--surface)] touch-press flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Exporting...' : 'JSON Backup'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowBackupArea((prev) => !prev)}
              className="py-1.5 px-2 bg-[var(--canvas)] border border-[var(--border-strong)] rounded-md text-xs font-mono font-medium text-[var(--ink)] hover:bg-[var(--surface)] touch-press flex items-center justify-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Backup</span>
            </button>
          </div>

          {/* Portable Text & CSV Exports */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="py-1.5 px-2 bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] rounded-md text-[11px] font-mono text-[var(--ink)] touch-press flex items-center justify-center gap-1"
            >
              <FileText className="w-3 h-3" />
              <span>Keeps .md</span>
            </button>
            <button
              type="button"
              onClick={handleExportKeepsCsv}
              className="py-1.5 px-2 bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] rounded-md text-[11px] font-mono text-[var(--ink)] touch-press flex items-center justify-center gap-1"
            >
              <FileSpreadsheet className="w-3 h-3" />
              <span>Keeps .csv</span>
            </button>
            <button
              type="button"
              onClick={handleExportDecksCsv}
              className="py-1.5 px-2 bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] rounded-md text-[11px] font-mono text-[var(--ink)] touch-press flex items-center justify-center gap-1"
            >
              <FileSpreadsheet className="w-3 h-3" />
              <span>Decks .csv</span>
            </button>
          </div>

          {canUndoRestore && (
            <button
              type="button"
              onClick={handleUndoRestore}
              className="w-full py-1.5 px-2.5 bg-[var(--accent-terracotta-light)] border border-[var(--accent-terracotta)] text-[var(--accent-terracotta)] rounded-md text-xs font-mono font-semibold flex items-center justify-center gap-1.5 touch-press"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Undo Last Restore</span>
            </button>
          )}

          {showBackupArea && (
            <div className="flex flex-col gap-2 mt-1 p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-semibold text-[var(--ink)]">
                  Upload .json or paste below
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 bg-[var(--surface-card)] border border-[var(--border-strong)] rounded text-[11px] font-mono font-medium touch-press flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" />
                  <span>Choose File</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileSelected}
                  className="hidden"
                />
              </div>

              <textarea
                value={backupInput}
                onChange={(e) => {
                  setBackupInput(e.target.value);
                  setPendingRestore(null);
                }}
                placeholder="Or paste exported JSON backup here..."
                rows={3}
                className="w-full p-2 rounded border border-[var(--border)] text-xs font-mono bg-[var(--surface-card)] text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none focus:border-[var(--border-strong)]"
              />

              {!pendingRestore ? (
                <button
                  type="button"
                  onClick={() => void stageRestoreCandidate(backupInput, 'Pasted JSON')}
                  disabled={!backupInput.trim()}
                  className="py-1.5 bg-[var(--ink)] text-[var(--on-accent)] rounded text-xs font-mono font-medium touch-press disabled:opacity-50"
                >
                  Validate &amp; Preview Backup
                </button>
              ) : (
                <div className="p-2.5 rounded-md bg-[var(--surface-card)] border border-[var(--border-strong)] flex flex-col gap-2 text-[11px] font-mono">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--ink)] truncate">
                      {pendingRestore.sourceLabel}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                        pendingRestore.inspection.checksumStatus === 'verified'
                          ? 'bg-[var(--accent-forest-light)] text-[var(--accent-forest)] border-[var(--accent-forest)]'
                          : 'bg-[var(--accent-terracotta-light)] text-[var(--accent-terracotta)] border-[var(--accent-terracotta)]'
                      }`}
                    >
                      {pendingRestore.inspection.checksumStatus === 'verified'
                        ? 'SHA-256 OK'
                        : pendingRestore.inspection.checksumStatus === 'mismatch'
                        ? 'Checksum Mismatch'
                        : `Schema v${pendingRestore.inspection.schemaVersion ?? 1}`}
                    </span>
                  </div>

                  {pendingRestore.inspection.counts && (
                    <div className="text-[var(--ink-muted)]">
                      Decks: <strong>{pendingRestore.inspection.counts.decks}</strong> · Reports:{' '}
                      <strong>{pendingRestore.inspection.counts.reports}</strong> · Keeps:{' '}
                      <strong>{pendingRestore.inspection.counts.keeps}</strong>
                      {pendingRestore.inspection.counts.hasPreferences ? ' · +Prefs' : ''}
                    </div>
                  )}

                  {pendingRestore.inspection.warning && (
                    <div className="flex items-start gap-1.5 text-[var(--accent-terracotta)] font-sans text-[11px]">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{pendingRestore.inspection.warning}</span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingRestore(null)}
                      className="flex-1 py-1.5 bg-[var(--surface)] border border-[var(--border)] rounded text-xs font-mono text-[var(--ink-muted)] touch-press"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmRestore}
                      disabled={isRestoring}
                      className="flex-1 py-1.5 bg-[var(--accent-forest)] text-[var(--on-accent)] rounded text-xs font-mono font-bold touch-press disabled:opacity-50"
                    >
                      {isRestoring ? 'Restoring...' : 'Confirm Restore'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Close Button */}
        <div className="border-t border-[var(--border)] pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border-strong)] rounded-md text-xs font-mono font-medium text-[var(--ink)] touch-press"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
