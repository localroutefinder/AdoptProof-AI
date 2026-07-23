import type { AnalysisReport, AdoptionVerdict } from '@/types/analysis';
import { VERDICT_LABELS } from '@/types/analysis';
import { Badge } from '@/components/common/Badge';

function verdictTone(v: AdoptionVerdict): 'success' | 'warning' | 'danger' | 'primary' | 'muted' {
  switch (v) {
    case 'recommended_for_poc':
      return 'success';
    case 'conditional_poc':
      return 'primary';
    case 'manual_review':
      return 'warning';
    case 'hold':
      return 'danger';
    default:
      return 'muted';
  }
}

export function VerdictHeader({ report }: { report: AnalysisReport }) {
  return (
    <section className="rounded-md border border-border bg-surface-variant/90 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-muted">Adoption Review</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
            {report.repository.fullName}
          </h2>
          <a
            href={report.repository.htmlUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-block font-mono text-xs text-primary-soft hover:underline"
          >
            {report.repository.htmlUrl}
          </a>
        </div>
        <Badge tone={verdictTone(report.verdict)}>{VERDICT_LABELS[report.verdict]}</Badge>
      </div>
      <div className="mt-4 flex flex-wrap gap-3 font-mono text-xs text-muted">
        <span>analyzed {new Date(report.analyzedAt).toLocaleString()}</span>
        <span>·</span>
        <span>methodology v{report.methodologyVersion}</span>
        <span>·</span>
        <span>status {report.status}</span>
        <span>·</span>
        <span>narrative {report.narrative.generatedBy}</span>
      </div>
      {report.status === 'degraded' && (
        <p className="mt-3 text-sm text-warning">
          Degraded mode: LLM narrative fallback이 적용되었을 수 있습니다. 점수와 판정은
          규칙 엔진 결과를 유지합니다.
        </p>
      )}
    </section>
  );
}
