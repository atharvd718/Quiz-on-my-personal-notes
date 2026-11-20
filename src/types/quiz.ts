export type SemanticTag = 'IMP' | 'DEF' | 'TRICK' | 'CONCEPT';

export interface QuizQuestion {
  id: number;
  tag: SemanticTag;
  question: string;
  options: [string, string, string, string];
  correct_index: number;
  recommended_seconds: number;
  explanation: string;
  trick_hint?: string;
}

export interface QuizDeck {
  id: string;
  title: string;
  sourceSummary: string;
  createdAt: string;
  questions: QuizQuestion[];
  isCustom?: boolean;
}

export type KeepPhase = 'during_pause' | 'post_answer';

export interface RecallKeep {
  id: string;
  deckId: string;
  deckTitle: string;
  questionId: number;
  questionText: string;
  tag: SemanticTag;
  phase: KeepPhase;
  transcriptText: string;
  audioBlobId?: string;
  audioDataUrl?: string; // base64 or blob preview for immediate playback
  durationSeconds?: number;
  recallPauseSeconds?: number;
  timestamp: number;
}

export interface QuestionAttempt {
  questionId: number;
  selectedOption: number | null;
  isCorrect: boolean;
  activeSeconds: number;
  overtimeSeconds: number;
  recallPauseSeconds: number;
  keepsRecorded: RecallKeep[];
}

export interface AISynthesis {
  nailedConnections: string[];
  missedNuances: string[];
  polishedSnippet: string;
}

export interface SessionReport {
  id: string;
  deckId: string;
  deckTitle: string;
  completedAt: number;
  totalQuestions: number;
  correctAnswers: number;
  accuracyPercentage: number;
  totalActiveSeconds: number;
  totalOvertimeSeconds: number;
  totalRecallPauseSeconds: number;
  attempts: QuestionAttempt[];
  allKeeps: RecallKeep[];
  aiSynthesis?: AISynthesis;
}
