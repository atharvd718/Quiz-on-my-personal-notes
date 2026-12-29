import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, Save, RotateCcw, Volume2, AlertCircle, X } from 'lucide-react';
import { KeepPhase, RecallKeep, SemanticTag } from '../types/quiz';
import { AudioCaptureManager, VoiceRecognitionManager } from '../services/audioService';
import { saveAudioBlob } from '../services/storageService';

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

  const recognitionManager = useRef<VoiceRecognitionManager | null>(null);
  const audioManager = useRef<AudioCaptureManager | null>(null);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    recognitionManager.current = new VoiceRecognitionManager();
    audioManager.current = new AudioCaptureManager();

    // Auto-start recording immediately when opened for fast, tactile flow
    startRecording();

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recognitionManager.current) recognitionManager.current.stop();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, []);

  const startRecording = async () => {
    setErrorMsg(null);
    setAudioUrl(null);
    setAudioBlob(null);
    setRecordingDuration(0);

    try {
      // 1. Start audio media recorder
      if (audioManager.current) {
        await audioManager.current.start();
      }

      // 2. Start speech-to-text recognition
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
      setErrorMsg(err?.message || 'Microphone access denied. Please allow microphone permissions.');
      setIsRecording(false);
    }
  };

  const stopRecording = async () => {
    if (!isRecording) return;
    if (timerRef.current) clearInterval(timerRef.current);

    // Stop speech recognition
    let finalTranscription = transcript;
    if (recognitionManager.current) {
      finalTranscription = recognitionManager.current.stop();
      if (finalTranscription) setTranscript(finalTranscription);
    }

    // Stop audio media recorder
    if (audioManager.current) {
      try {
        const result = await audioManager.current.stop();
        setAudioBlob(result.blob);
        setAudioUrl(result.dataUrl);
      } catch (err: any) {
        console.warn('Audio capture stop error:', err);
      }
    }

    setIsRecording(false);
  };

  const handleSave = async () => {
    const keepId = `keep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    let audioBlobId: string | undefined = undefined;

    if (audioBlob) {
      audioBlobId = `audio-${keepId}`;
      await saveAudioBlob(audioBlobId, audioBlob);
    }

    const newKeep: RecallKeep = {
      id: keepId,
      deckId,
      deckTitle,
      questionId,
      questionText,
      tag,
      phase,
      transcriptText: transcript.trim() || 'Spoken insight recorded.',
      audioBlobId,
      audioDataUrl: audioUrl || undefined,
      durationSeconds: recordingDuration,
      recallPauseSeconds,
      timestamp: Date.now(),
    };

    onSaveKeep(newKeep);
    onClose();
  };

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-[var(--overlay-scrim)] backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="w-full max-w-lg bg-[var(--surface-card)] border-2 border-[var(--border-strong)] rounded-xl hard-shadow p-5 flex flex-col gap-4 text-[var(--ink)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[var(--accent-forest-light)] border border-[var(--accent-forest)] flex items-center justify-center text-[var(--accent-forest)]">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-base leading-tight">
                Store Spoken "Keep"
              </h2>
              <p className="text-[11px] font-mono text-[var(--ink-muted)]">
                {phase === 'during_pause'
                  ? '🧠 Pre-Answer Recall (Thinking Aloud)'
                  : '✨ Post-Answer Mental Model Synthesis'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-md touch-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Question Context Pill */}
        <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-mono">
          <div className="flex items-center gap-2 mb-1">
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                tag === 'TRICK'
                  ? 'bg-[var(--accent-forest-light)] text-[var(--accent-forest)] border-[var(--accent-forest)]'
                  : tag === 'IMP'
                  ? 'bg-[var(--accent-terracotta-light)] text-[var(--accent-terracotta)] border-[var(--accent-terracotta)]'
                  : 'bg-[var(--accent-sapphire-light)] text-[var(--accent-sapphire)] border-[var(--accent-sapphire)]'
              }`}
            >
              [{tag}]
            </span>
            <span className="text-[var(--ink-muted)]">Q{questionId} Anchor</span>
          </div>
          <p className="font-serif text-[var(--ink)] line-clamp-2 italic">
            "{questionText}"
          </p>
        </div>

        {/* Live Audio Visualizer / Status Bar */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
          <div className="flex items-center gap-3">
            {isRecording ? (
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[var(--accent-terracotta)] animate-ping" />
                <span className="font-mono text-xs font-bold text-[var(--accent-terracotta)]">
                  RECORDING {formatSec(recordingDuration)}
                </span>
              </div>
            ) : audioUrl ? (
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-forest)]">
                <Volume2 className="w-4 h-4" />
                <span>Captured ({formatSec(recordingDuration)})</span>
              </div>
            ) : (
              <span className="font-mono text-xs text-[var(--ink-muted)]">Ready to Record</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isRecording ? (
              <button
                onClick={stopRecording}
                className="px-3 py-1.5 bg-[var(--accent-terracotta)] text-[var(--on-accent)] rounded-md text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                onClick={startRecording}
                className="px-3 py-1.5 bg-[var(--canvas)] border border-[var(--border-strong)] text-[var(--ink)] rounded-md text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Re-record</span>
              </button>
            )}
          </div>
        </div>

        {/* Audio Player if recorded */}
        {audioUrl && !isRecording && (
          <div className="border border-[var(--border)] rounded-lg p-2 bg-[var(--surface-card)]">
            <audio src={audioUrl} controls className="w-full h-8" />
          </div>
        )}

        {/* Real-time Editable Transcript */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--ink-muted)]">
            <span>Spoken Transcript (Live &amp; Editable):</span>
            <span className="text-[10px]">Fix technical terms anytime</span>
          </div>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Speak aloud your trick, mental anchor, or why you eliminated options... (text appears here in real time)"
            rows={4}
            className="w-full p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-card)] text-sm font-sans text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:outline-none focus:border-[var(--border-strong)] focus:ring-1 focus:ring-[var(--border-strong)] leading-relaxed resize-none"
          />
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-md bg-[var(--accent-terracotta-light)] border border-[var(--accent-terracotta)] text-xs text-[var(--accent-terracotta)] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
          <button
            onClick={onClose}
            className="px-3 py-2 text-xs font-mono font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] rounded-md touch-press"
          >
            Discard
          </button>
          <button
            onClick={handleSave}
            disabled={!transcript.trim() && !audioBlob}
            className="px-4 py-2 bg-[var(--accent-forest)] text-[var(--on-accent)] rounded-md text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow touch-press disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Keep to Vault</span>
          </button>
        </div>
      </div>
    </div>
  );
};
