import React, { useState, useEffect } from 'react';
import { X, Key, CheckCircle, Database } from 'lucide-react';
import { getApiKeyOverride, setApiKeyOverride, exportFullBackupJSON, importFullBackupJSON } from '../services/storageService';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (text: string, type: 'success' | 'error' | 'info') => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, onShowToast }) => {
  const [apiKey, setApiKey] = useState(getApiKeyOverride());
  const [backupInput, setBackupInput] = useState('');
  const [showBackupArea, setShowBackupArea] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setApiKey(getApiKeyOverride());
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const defaultEnvKeyPresent = Boolean(import.meta.env.VITE_GEMINI_API_KEY);

  const handleSaveKey = () => {
    setApiKeyOverride(apiKey.trim());
    onShowToast(
      apiKey.trim()
        ? 'Custom Gemini API Key saved!'
        : 'Reverted to environment Gemini API Key.',
      'success'
    );
  };

  const handleExportBackup = () => {
    const json = exportFullBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz-on-notes-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('Full JSON backup downloaded!', 'success');
  };

  const handleImportBackup = () => {
    if (!backupInput.trim()) {
      onShowToast('Please paste valid JSON backup content.', 'error');
      return;
    }
    const res = importFullBackupJSON(backupInput);
    if (res.success) {
      onShowToast(res.message, 'success');
      setTimeout(() => window.location.reload(), 1000);
    } else {
      onShowToast(res.message, 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A1917]/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-md bg-[#FAF8F5] border-2 border-[#1A1917] rounded-xl hard-shadow p-5 flex flex-col gap-4 text-[#1A1917] max-h-[90vh] overflow-y-auto">
        {/* Title */}
        <div className="flex items-center justify-between border-b border-[#DCD5C7] pb-3">
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5 text-[#C84B31]" />
            <h2 id="settings-modal-title" className="font-serif font-bold text-lg">Engine Settings</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="text-[#5C5852] hover:text-[#1A1917] p-1 rounded-md touch-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Gemini API Key Configuration */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-mono font-semibold flex items-center justify-between">
            <span>Gemini API Key</span>
            {defaultEnvKeyPresent && (
              <span className="text-[10px] text-[#2D5A27] bg-[#EBF3EA] px-1.5 py-0.5 rounded border border-[#2D5A27]/30 flex items-center gap-1 font-mono">
                <CheckCircle className="w-3 h-3" /> VITE_GEMINI_API_KEY Configured
              </span>
            )}
          </label>
          <p className="text-xs text-[#5C5852] font-sans">
            By default, Quiz on Notes uses the configured key in your `.env` file. You can also specify an override key here:
          </p>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIzaSy... (leave blank to use .env key)"
            className="w-full p-2.5 rounded-lg border border-[#DCD5C7] bg-[#F2ECE1] font-mono text-xs text-[#1A1917] focus:outline-none focus:border-[#1A1917]"
          />
          <div className="flex justify-end">
            <button
              onClick={handleSaveKey}
              className="px-3 py-1.5 bg-[#1A1917] text-[#FAF8F5] rounded-md text-xs font-mono font-medium hard-shadow-sm touch-press"
            >
              Save Key
            </button>
          </div>
        </div>

        {/* Offline & Audio Capabilities */}
        <div className="p-3 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7] flex flex-col gap-2 text-xs">
          <div className="font-mono font-semibold text-[#1A1917] flex items-center gap-1.5">
            <Database className="w-4 h-4 text-[#2D5A27]" />
            <span>Persistence &amp; Hardware Status</span>
          </div>
          <ul className="text-[11px] font-mono text-[#5C5852] space-y-1">
            <li className="flex items-center justify-between">
              <span>Speech Recognition API:</span>
              <span className="text-[#2D5A27] font-bold">
                {typeof window !== 'undefined' &&
                ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
                  ? 'Supported'
                  : 'Web Speech Fallback'}
              </span>
            </li>
            <li className="flex items-center justify-between">
              <span>IndexedDB Audio Storage:</span>
              <span className="text-[#2D5A27] font-bold">
                {typeof window !== 'undefined' && 'indexedDB' in window
                  ? 'Active'
                  : 'Unavailable'}
              </span>
            </li>
            <li className="flex items-center justify-between">
              <span>Mobile PWA Ready:</span>
              <span className="text-[#2D5A27] font-bold">9:16 Portrait</span>
            </li>
          </ul>
        </div>

        {/* Data Backup & Restore */}
        <div className="flex flex-col gap-2 border-t border-[#DCD5C7] pt-3">
          <label className="text-xs font-mono font-semibold flex items-center justify-between">
            <span>Decks &amp; Keeps Backup</span>
          </label>
          <div className="flex gap-2">
            <button
              onClick={handleExportBackup}
              className="flex-1 py-1.5 px-2 bg-[#F9F7F4] border border-[#1A1917] rounded-md text-xs font-mono font-medium hover:bg-[#F2ECE1] touch-press text-center"
            >
              Export JSON Backup
            </button>
            <button
              onClick={() => setShowBackupArea(!showBackupArea)}
              className="flex-1 py-1.5 px-2 bg-[#F9F7F4] border border-[#1A1917] rounded-md text-xs font-mono font-medium hover:bg-[#F2ECE1] touch-press text-center"
            >
              Import Backup
            </button>
          </div>

          {showBackupArea && (
            <div className="flex flex-col gap-2 mt-2">
              <textarea
                value={backupInput}
                onChange={(e) => setBackupInput(e.target.value)}
                placeholder="Paste exported JSON here..."
                rows={3}
                className="w-full p-2 rounded border border-[#DCD5C7] text-xs font-mono bg-[#FAF8F5]"
              />
              <button
                onClick={handleImportBackup}
                className="py-1.5 bg-[#2D5A27] text-white rounded text-xs font-mono font-medium touch-press"
              >
                Restore from JSON
              </button>
            </div>
          )}
        </div>

        {/* Close Button */}
        <div className="border-t border-[#DCD5C7] pt-2 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#F2ECE1] hover:bg-[#E8DFC8] border border-[#1A1917] rounded-md text-xs font-mono font-medium touch-press"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
