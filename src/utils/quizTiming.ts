export interface QuestionTiming {
  recommendedSeconds: number;
  timeRemaining: number;
  isOvertime: boolean;
  overtimeSeconds: number;
}

/**
 * Pure single-source-of-truth timing calculation for QuizPlayer.
 * Keeps countdown, overtime flag, and overtime elapsed strictly consistent.
 */
export function computeQuestionTiming(
  recommendedSeconds: number,
  activeSeconds: number
): QuestionTiming {
  const safeRecommended =
    Number.isFinite(recommendedSeconds) && recommendedSeconds > 0
      ? Math.round(recommendedSeconds)
      : 45;
  const safeActive =
    Number.isFinite(activeSeconds) && activeSeconds > 0
      ? Math.floor(activeSeconds)
      : 0;

  return {
    recommendedSeconds: safeRecommended,
    timeRemaining: Math.max(0, safeRecommended - safeActive),
    isOvertime: safeActive > safeRecommended,
    overtimeSeconds: Math.max(0, safeActive - safeRecommended),
  };
}
