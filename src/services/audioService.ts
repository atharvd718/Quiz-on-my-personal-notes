// Audio and Speech-to-Text Service

export interface AudioRecordingResult {
  blob: Blob;
  dataUrl: string;
  durationSeconds: number;
}

export class VoiceRecognitionManager {
  private recognition: any = null;
  private isListening = false;
  private onTranscriptUpdate?: (transcript: string, isFinal: boolean) => void;
  private accumulatedText = '';

  constructor() {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = 'en-US';

        this.recognition.onresult = (event: any) => {
          let interimTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const result = event.results[i];
            if (result.isFinal) {
              this.accumulatedText += (this.accumulatedText ? ' ' : '') + result[0].transcript;
            } else {
              interimTranscript += result[0].transcript;
            }
          }
          const fullText = (this.accumulatedText + ' ' + interimTranscript).trim();
          if (this.onTranscriptUpdate) {
            this.onTranscriptUpdate(fullText, false);
          }
        };

        this.recognition.onerror = (event: any) => {
          console.warn('Speech recognition event:', event.error);
        };

        this.recognition.onend = () => {
          if (this.isListening) {
            // Auto restart if still supposed to be listening
            try {
              this.recognition.start();
            } catch (e) {
              // ignore
            }
          }
        };
      }
    }
  }

  public isSupported(): boolean {
    return this.recognition !== null;
  }

  public start(onUpdate: (transcript: string, isFinal: boolean) => void, initialText = ''): void {
    this.accumulatedText = initialText;
    this.onTranscriptUpdate = onUpdate;
    this.isListening = true;
    if (this.recognition) {
      try {
        this.recognition.start();
      } catch (e) {
        console.warn('Recognition already started or error', e);
      }
    }
  }

  public stop(): string {
    this.isListening = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (e) {
        // ignore
      }
    }
    return this.accumulatedText.trim();
  }
}

export class AudioCaptureManager {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private startTime = 0;

  public async start(): Promise<void> {
    this.audioChunks = [];
    this.startTime = Date.now();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser.');
    }

    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    // Pick supported mime type
    let mimeType = 'audio/webm';
    if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
      mimeType = 'audio/webm;codecs=opus';
    } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
      mimeType = 'audio/ogg;codecs=opus';
    } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
      mimeType = 'audio/mp4';
    }

    this.mediaRecorder = new MediaRecorder(this.stream, { mimeType });
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        this.audioChunks.push(e.data);
      }
    };
    this.mediaRecorder.start(250); // slice every 250ms
  }

  public isRecording(): boolean {
    return this.mediaRecorder !== null && this.mediaRecorder.state !== 'inactive';
  }

  public abort(): void {
    if (this.mediaRecorder) {
      try {
        this.mediaRecorder.ondataavailable = null;
        this.mediaRecorder.onstop = null;
        if (this.mediaRecorder.state !== 'inactive') {
          this.mediaRecorder.stop();
        }
      } catch {
        // ignore
      }
      this.mediaRecorder = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    this.audioChunks = [];
  }

  public stop(): Promise<AudioRecordingResult> {
    return new Promise((resolve, reject) => {
      const recorder = this.mediaRecorder;
      if (!recorder || recorder.state === 'inactive') {
        if (this.stream) {
          this.stream.getTracks().forEach((track) => track.stop());
          this.stream = null;
        }
        return reject(new Error('Recorder not active'));
      }

      const durationSeconds = Math.max(1, Math.round((Date.now() - this.startTime) / 1000));

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(this.audioChunks, { type: mimeType });
        const dataUrl = URL.createObjectURL(blob);

        // Stop all audio tracks to release microphone hardware
        if (this.stream) {
          this.stream.getTracks().forEach((track) => track.stop());
          this.stream = null;
        }
        this.mediaRecorder = null;

        resolve({
          blob,
          dataUrl,
          durationSeconds,
        });
      };

      recorder.onerror = (event: Event) => {
        if (this.stream) {
          this.stream.getTracks().forEach((track) => track.stop());
          this.stream = null;
        }
        this.mediaRecorder = null;
        reject((event as any)?.error || new Error('MediaRecorder error'));
      };

      recorder.stop();
    });
  }
}
