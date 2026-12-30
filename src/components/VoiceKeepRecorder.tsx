import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, Save, RotateCcw, Volume2, AlertCircle, X } from 'lucide-react';
import { KeepPhase, RecallKeep, SemanticTag } from '../types/quiz';
import { AudioCaptureManager, VoiceRecognitionManager } from '../services/audioService';
import { saveAudioBlob, saveKeep } from '../services/storageService';

interface VoiceKeepRecorderProps {
  deckId: string;
  deckTitle: string;
  questionId: number;
  questionText: string;
  tag: SemanticTag;
  phase: KeepPhase;
  recallPauseSeconds?: number;
  onSaveKeep: (keep: RecallKeep) => void;
  onClose: () => void;
}

export const VoiceKeepRecorder: React.FC<VoiceKeepRecorderProps> = ({
  deckId,
  deckTitle,
  questionId,
  questionText,
  tag,
  phase,
  recallPauseSeconds,
  onSaveKeep,
  onClose,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const recognitionManager = useRef<VoiceRecognitionManager | null>(null);
  const audioManager = useRef<AudioCaptureManager | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  const revokePreviewUrl = () => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    recognitionManager.current = new VoiceRecognitionManager();
    audioManager.current = new AudioCaptureManager();

    startRecording();

    return () => {
      isMountedRef.current = false;
      if (timerRef.current) clearInterval(timerRef.current);
      recognitionManager.current?.stop();
      audioManager.current?.cancel();
      revokePreviewUrl();
    };
  }, []);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isSaving, onClose]);

  const startRecording = async () => {
    setErrorMsg(null);
    revokePreviewUrl();
    setAudioUrl(null);
    setAudioBlob(null);
    setRecordingDuration(0);

    try {
      if (audioManager.current) {
        await audioManager.current.start();
      }

      if (!isMountedRef.current) {
        audioManager.current?.cancel();
        return;
      }

      if (recognitionManager.current && recognitionManager.current.isSupported()) {
        recognitionManager.current.start((text) => {
          setTranscript(text);
        }, transcript);
      } else {
        setErrorMsg('Live Speech Recognition not supported in this browser. Voice audio will still record, and you can edit text manually below.');
      }

      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error('Failed to start recording:', err);
      if (isMountedRef.current) {
        setErrorMsg(err?.message || 'Microphone access denied. Please allow microphone permissions.');
        setIsRecording(false);
      }
    }
  };

  const stopRecording = async (): Promise<{ blob: Blob | null; transcript: string }> => {
    if (!isRecording) return { blob: audioBlob, transcript };
    if (timerRef.current) clearInterval(timerRef.current);

    let finalTranscription = transcript;
    if (recognitionManager.current) {
      const recognized = recognitionManager.current.stop();
      if (recognized) {
        finalTranscription = recognized;
        if (isMountedRef.current) setTranscript(recognized);
      }
    }

    let capturedBlob: Blob | null = audioBlob;
    if (audioManager.current) {
      try {
        const result = await audioManager.current.stop();
        capturedBlob = result.blob;
        if (isMountedRef.current) {
          revokePreviewUrl();
          audioUrlRef.current = result.dataUrl;
          setAudioBlob(result.blob);
          setAudioUrl(result.dataUrl);
        } else {
          URL.revokeObjectURL(result.dataUrl);
        }
      } catch (err: any) {
        console.warn('Audio capture stop error:', err);
      }
    }

    if (isMountedRef.current) setIsRecording(false);
    return { blob: capturedBlob, transcript: finalTranscription };
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);

    try {
      let finalBlob = audioBlob;
      let finalTranscript = transcript;

      if (isRecording) {
        const stopped = await stopRecording();
        finalBlob = stopped.blob;
        finalTranscript = stopped.transcript;
      }

      const keepId = `keep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      let audioBlobId: string | undefined = undefined;

      if (finalBlob) {
        const candidateBlobId = `audio-${keepId}`;
        const savedAudio = await saveAudioBlob(candidateBlobId, finalBlob);
        if (savedAudio) {
          audioBlobId = candidateBlobId;
        }
      }

      const newKeep: RecallKeep = {
        id: keepId,
        deckId,
        deckTitle,
        questionId,
        questionText,
        tag,
        phase,
        transcriptText: finalTranscript.trim() || 'Spoken insight recorded.',
        audioBlobId,
        durationSeconds: recordingDuration,
        recallPauseSeconds,
        timestamp: Date.now(),
      };

      const savedKeep = saveKeep(newKeep);
      if (!savedKeep) {
        setErrorMsg('Could not save keep to local storage (storage may be full).');
        return;
      }

      onSaveKeep(newKeep);
      onClose();
    } finally {
      if (isMountedRef.current) setIsSaving(false);
    }
  };

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const tagBadgeClass =
    tag === 'TRICK'
      ? 'bg-[var(--tag-trick-bg)] text-[var(--tag-trick-text)] border-[var(--tag-trick-text)]/50'
      : tag === 'IMP'
      ? 'bg-[var(--tag-imp-bg)] text-[var(--tag-imp-text)] border-[var(--tag-imp-text)]/50'
      : tag === 'DEF'
      ? 'bg-[var(--tag-def-bg)] text-[var(--tag-def-text)] border-[var(--tag-def-text)]/50'
      : 'bg-[var(--tag-concept-bg)] text-[var(--tag-concept-text)] border-[var(--tag-concept-text)]/50';

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--bg-scrim)] backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-keep-modal-title"
    >
      <div className="w-full max-w-lg bg-[var(--bg-surface)] border-2 border-[var(--border-strong)] rounded-xl hard-shadow p-5 flex flex-col gap-4 text-[var(--text-primary)] max-h-[90dvh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[var(--tag-trick-bg)] border border-[var(--tag-trick-text)] flex items-center justify-center text-[var(--tag-trick-text)]">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <h2 id="voice-keep-modal-title" className="font-serif font-bold text-base leading-tight">
                Store Spoken "Keep"
              </h2>
              <p className="text-[11px] font-mono text-[var(--text-muted)]">
                {phase === 'during_pause'
                  ? 'Pre-Answer Recall (Thinking Aloud)'
                  : 'Post-Answer Mental Model Synthesis'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close voice recorder"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-md touch-press disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Question Context Pill */}
        <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-mono">
          <div className="flex items-center gap-2 mb-1">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${tagBadgeClass}`}>
              [{tag}]
            </span>
            <span className="text-[var(--text-muted)]">Q{questionId} Anchor</span>
          </div>
          <p className="font-serif text-[var(--text-primary)] line-clamp-2 italic">
            "{questionText}"
          </p>
        </div>

        {/* Live Audio Status Bar */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            {isRecording ? (
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[var(--accent-primary)] animate-ping" />
                <span className="font-mono text-xs font-bold text-[var(--accent-primary)] tabular-nums">
                  RECORDING {formatSec(recordingDuration)}
                </span>
              </div>
            ) : audioUrl ? (
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--status-success)] tabular-nums">
                <Volume2 className="w-4 h-4" />
                <span>Captured ({formatSec(recordingDuration)})</span>
              </div>
            ) : (
              <span className="font-mono text-xs text-[var(--text-muted)]">Ready to Record</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isRecording ? (
              <button
                type="button"
                onClick={stopRecording}
                className="px-3 py-1.5 bg-[var(--accent-primary)] text-[var(--text-on-accent)] rounded-md text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                disabled={isSaving}
                className="px-3 py-1.5 bg-[var(--bg-base)] border border-[var(--border-strong)] text-[var(--text-primary)] rounded-md text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press disabled:opacity-50"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Re-record</span>
              </button>
            )}
          </div>
        </div>

        {/* Audio Player if recorded */}
        {audioUrl && !isRecording && (
          <div className="border border-[var(--border-subtle)] rounded-lg p-2 bg-[var(--bg-surface)]">
            <audio src={audioUrl} controls className="w-full h-8" />
          </div>
        )}

        {/* Real-time Editable Transcript */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)]">
            <span>Spoken Transcript (Live &amp; Editable):</span>
            <span className="text-[10px]">Fix technical terms anytime</span>
          </div>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Speak aloud your trick, mental anchor, or why you eliminated options... (text appears here in real time)"
            rows={4}
            className="w-full p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm font-sans text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)] leading-relaxed resize-none"
          />
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-md bg-[var(--status-danger-bg)] border border-[var(--status-danger)] text-xs text-[var(--status-danger)] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-3 py-2 text-xs font-mono font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-md touch-press disabled:opacity-50"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || (!transcript.trim() && !audioBlob && !isRecording)}
            className="px-4 py-2 bg-[var(--status-success)] text-[var(--text-on-accent)] rounded-md text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow touch-press disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save Keep to Vault'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
