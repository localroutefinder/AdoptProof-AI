import type { AdoptionVerdict, HardGate } from '../../shared/report.ts';

export function decideVerdict(input: {
  healthScore: number;
  fitScore: number | null;
  confidenceScore: number;
  hardGates: HardGate[];
}): AdoptionVerdict {
  const { healthScore, fitScore, confidenceScore, hardGates } = input;
  const fit = fitScore ?? 0;

  if (hardGates.some((g) => g.code === 'ARCHIVED' || g.code === 'RUNTIME_INCOMPATIBLE')) {
    return 'hold';
  }
  if (hardGates.some((g) => g.code === 'INSUFFICIENT_EVIDENCE') || confidenceScore < 40) {
    return 'unable_to_assess';
  }
  if (hardGates.some((g) => g.code === 'LICENSE_UNKNOWN_FOR_COMMERCIAL')) {
    return 'manual_review';
  }

  if (healthScore >= 75 && fit >= 80 && confidenceScore >= 70) {
    return 'recommended_for_poc';
  }
  if (healthScore >= 60 && fit >= 65 && confidenceScore >= 60) {
    return 'conditional_poc';
  }
  if (healthScore >= 45 || fit >= 45) {
    return 'manual_review';
  }
  return 'hold';
}
