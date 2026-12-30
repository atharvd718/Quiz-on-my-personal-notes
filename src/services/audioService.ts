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
          if (
            event.error === 'not-allowed' ||
            event.error === 'service-not-allowed' ||
            event.error === 'audio-capture'
          ) {
            this.isListening = false;
          }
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

    try {
      // Pick supported mime type, falling back to browser default if none match
      let mimeType: string | undefined;
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          mimeType = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
          mimeType = 'audio/ogg;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        } else if (MediaRecorder.isTypeSupported('audio/webm')) {
          mimeType = 'audio/webm';
        }
      }

      this.mediaRecorder = mimeType
        ? new MediaRecorder(this.stream, { mimeType })
        : new MediaRecorder(this.stream);
      this.mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          this.audioChunks.push(e.data);
        }
      };
      this.mediaRecorder.start(250); // slice every 250ms
    } catch (err) {
      this.releaseStream();
      this.mediaRecorder = null;
      throw err;
    }
  }

  private releaseStream(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }

  public cancel(): void {
    if (this.mediaRecorder) {
      this.mediaRecorder.ondataavailable = null;
      this.mediaRecorder.onstop = null;
      if (this.mediaRecorder.state !== 'inactive') {
        try {
          this.mediaRecorder.stop();
        } catch {
          // ignore
        }
      }
      this.mediaRecorder = null;
    }
    this.releaseStream();
    this.audioChunks = [];
  }

  public stop(): Promise<AudioRecordingResult> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        this.releaseStream();
        return reject(new Error('Recorder not active'));
      }

      const recorder = this.mediaRecorder;
      const durationSeconds = Math.max(1, Math.round((Date.now() - this.startTime) / 1000));

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(this.audioChunks, { type: mimeType });
        const dataUrl = URL.createObjectURL(blob);

        this.releaseStream();
        this.mediaRecorder = null;

        resolve({
          blob,
          dataUrl,
          durationSeconds,
        });
      };

      recorder.stop();
    });
  }
}
