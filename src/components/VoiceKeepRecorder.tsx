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

    // Auto-start recording immediately when opened for fast, tactile flow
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
      // 1. Start audio media recorder
      if (audioManager.current) {
        await audioManager.current.start();
      }

      if (!isMountedRef.current) {
        audioManager.current?.cancel();
        return;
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
      if (isMountedRef.current) {
        setErrorMsg(err?.message || 'Microphone access denied. Please allow microphone permissions.');
        setIsRecording(false);
      }
    }
  };

  const stopRecording = async (): Promise<{ blob: Blob | null; transcript: string }> => {
    if (!isRecording) return { blob: audioBlob, transcript };
    if (timerRef.current) clearInterval(timerRef.current);

    // Stop speech recognition
    let finalTranscription = transcript;
    if (recognitionManager.current) {
      const recognized = recognitionManager.current.stop();
      if (recognized) {
        finalTranscription = recognized;
        if (isMountedRef.current) setTranscript(recognized);
      }
    }

    // Stop audio media recorder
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

      // Persist immediately so mid-quiz tab switch / reload never loses recorded keeps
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

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A1917]/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-keep-modal-title"
    >
      <div className="w-full max-w-lg bg-[#FAF8F5] border-2 border-[#1A1917] rounded-xl hard-shadow p-5 flex flex-col gap-4 text-[#1A1917]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#DCD5C7] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#EBF3EA] border border-[#2D5A27] flex items-center justify-center text-[#2D5A27]">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <h2 id="voice-keep-modal-title" className="font-serif font-bold text-base leading-tight">
                Store Spoken "Keep"
              </h2>
              <p className="text-[11px] font-mono text-[#5C5852]">
                {phase === 'during_pause'
                  ? '🧠 Pre-Answer Recall (Thinking Aloud)'
                  : '✨ Post-Answer Mental Model Synthesis'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close voice recorder"
            className="text-[#5C5852] hover:text-[#1A1917] p-1 rounded-md touch-press disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Question Context Pill */}
        <div className="p-2.5 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7] text-xs font-mono">
          <div className="flex items-center gap-2 mb-1">
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                tag === 'TRICK'
                  ? 'bg-[#EBF3EA] text-[#2D5A27] border-[#2D5A27]'
                  : tag === 'IMP'
                  ? 'bg-[#F8EBE8] text-[#C84B31] border-[#C84B31]'
                  : 'bg-[#E9F1F7] text-[#1D5C8A] border-[#1D5C8A]'
              }`}
            >
              [{tag}]
            </span>
            <span className="text-[#5C5852]">Q{questionId} Anchor</span>
          </div>
          <p className="font-serif text-[#1A1917] line-clamp-2 italic">
            "{questionText}"
          </p>
        </div>

        {/* Live Audio Visualizer / Status Bar */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7]">
          <div className="flex items-center gap-3">
            {isRecording ? (
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#C84B31] animate-ping" />
                <span className="font-mono text-xs font-bold text-[#C84B31]">
                  RECORDING {formatSec(recordingDuration)}
                </span>
              </div>
            ) : audioUrl ? (
              <div className="flex items-center gap-2 text-xs font-mono text-[#2D5A27]">
                <Volume2 className="w-4 h-4" />
                <span>Captured ({formatSec(recordingDuration)})</span>
              </div>
            ) : (
              <span className="font-mono text-xs text-[#5C5852]">Ready to Record</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isRecording ? (
              <button
                onClick={stopRecording}
                className="px-3 py-1.5 bg-[#C84B31] text-[#F9F7F4] rounded-md text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                onClick={startRecording}
                className="px-3 py-1.5 bg-[#F9F7F4] border border-[#1A1917] text-[#1A1917] rounded-md text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow-sm touch-press"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Re-record</span>
              </button>
            )}
          </div>
        </div>

        {/* Audio Player if recorded */}
        {audioUrl && !isRecording && (
          <div className="border border-[#DCD5C7] rounded-lg p-2 bg-[#FAF8F5]">
            <audio src={audioUrl} controls className="w-full h-8" />
          </div>
        )}

        {/* Real-time Editable Transcript */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-mono text-[#5C5852]">
            <span>Spoken Transcript (Live &amp; Editable):</span>
            <span className="text-[10px]">Fix technical terms anytime</span>
          </div>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Speak aloud your trick, mental anchor, or why you eliminated options... (text appears here in real time)"
            rows={4}
            className="w-full p-3 rounded-lg border border-[#DCD5C7] bg-[#FAF8F5] text-sm font-sans focus:outline-none focus:border-[#1A1917] focus:ring-1 focus:ring-[#1A1917] leading-relaxed resize-none"
          />
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-md bg-[#F8EBE8] border border-[#C84B31] text-xs text-[#C84B31] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DCD5C7]">
          <button
            onClick={onClose}
            disabled={isSaving}
            className="px-3 py-2 text-xs font-mono font-medium text-[#5C5852] hover:text-[#1A1917] rounded-md touch-press disabled:opacity-50"
          >
            Discard
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || (!transcript.trim() && !audioBlob && !isRecording)}
            className="px-4 py-2 bg-[#2D5A27] text-[#F9F7F4] rounded-md text-xs font-mono font-medium flex items-center gap-1.5 hard-shadow touch-press disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save Keep to Vault'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
