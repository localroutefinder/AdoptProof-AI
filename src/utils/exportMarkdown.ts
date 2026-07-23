import type { AnalysisReport } from '@/types/analysis';
import { VERDICT_LABELS } from '@/types/analysis';

export function formatEvidenceValue(value: string | number | boolean | null): string {
  if (value === null) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

export function exportMarkdown(report: AnalysisReport): string {
  const lines: string[] = [
    `# Adoption Review — ${report.repository.fullName}`,
    '',
    `- Verdict: **${VERDICT_LABELS[report.verdict]}** (\`${report.verdict}\`)`,
    `- Analyzed: ${report.analyzedAt}`,
    `- Methodology: v${report.methodologyVersion}`,
    `- Health: ${report.scores.healthScore} | Fit: ${report.scores.fitScore ?? 'N/A'} | Confidence: ${report.scores.confidenceScore}`,
    '',
    `## Summary`,
    report.narrative.headline,
    '',
    report.narrative.executiveSummary,
    '',
    '## Hard Gates',
  ];

  if (!report.hardGates.length) {
    lines.push('- None');
  } else {
    for (const g of report.hardGates) {
      lines.push(`- **${g.code}** (${g.severity}): ${g.message}`);
    }
  }

  lines.push('', '## Strengths');
  for (const s of report.narrative.strengths) {
    lines.push(`- ${s.text} _[${s.evidenceIds.join(', ')}]_`);
  }

  lines.push('', '## Concerns');
  for (const s of report.narrative.concerns) {
    lines.push(`- ${s.text} _[${s.evidenceIds.join(', ')}]_`);
  }

  lines.push('', '## Health Metrics');
  for (const m of report.metrics) {
    lines.push(`### ${m.label} (${m.score ?? '—'}/${m.maxScore})`);
    lines.push(m.summary);
    lines.push('');
  }

  lines.push('## Fit / Compatibility');
  for (const m of report.compatibility) {
    lines.push(`### ${m.label} (${m.score ?? '—'}/${m.maxScore})`);
    lines.push(m.summary);
    lines.push('');
  }

  lines.push('## Evidence Gaps');
  for (const g of report.evidenceGaps) lines.push(`- ${g}`);

  lines.push('', '## PoC Plan');
  for (const p of report.narrative.pocPlan) lines.push(`- ${p}`);

  lines.push(
    '',
    '---',
    '_AdoptProof AI — 공개 GitHub 신호 기반 검토. 보안 감사·법률 판단을 대체하지 않습니다._',
  );

  return lines.join('\n');
}

export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}
