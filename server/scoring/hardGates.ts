import type { HardGate } from '../../shared/report.ts';
import type { CollectedEvidence } from '../github/collector.ts';

export function evaluateHardGates(input: {
  collected: CollectedEvidence;
  confidenceScore: number;
  runtimeConflict: boolean;
  licenseUnknownForCommercial: boolean;
}): HardGate[] {
  const gates: HardGate[] = [];
  const { collected, confidenceScore, runtimeConflict, licenseUnknownForCommercial } = input;

  if (collected.repository.archived) {
    gates.push({
      code: 'ARCHIVED',
      severity: 'block',
      message: 'Repository가 Archived 상태입니다. 점수와 무관하게 도입 보류가 우선합니다.',
      evidenceIds: ['meta-archived'],
    });
  }

  if (licenseUnknownForCommercial) {
    gates.push({
      code: 'LICENSE_UNKNOWN_FOR_COMMERCIAL',
      severity: 'review',
      message: '상용 프로젝트인데 SPDX License가 확인되지 않았습니다. 수동 검토가 필요합니다.',
      evidenceIds: ['gov-license'],
    });
  }

  if (runtimeConflict) {
    gates.push({
      code: 'RUNTIME_INCOMPATIBLE',
      severity: 'block',
      message: '명시적인 Runtime Version 충돌이 감지되었습니다.',
      evidenceIds: ['sc-engines'],
    });
  }

  if (confidenceScore < 40) {
    gates.push({
      code: 'INSUFFICIENT_EVIDENCE',
      severity: 'review',
      message: 'Evidence Confidence가 40 미만입니다. 판정을 유보합니다.',
      evidenceIds: ['tree-paths'],
    });
  }

  return gates;
}
