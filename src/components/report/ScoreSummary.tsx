import type { AnalysisReport } from '@/types/analysis';
import { Badge } from '@/components/common/Badge';

function ScoreCard({
  label,
  value,
  hint,
  glow,
}: {
  label: string;
  value: string;
  hint: string;
  glow: string;
}) {
  return (
    <div
      className={`rounded-md border border-border bg-surface p-4 ${glow}`}
    >
      <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-2 font-mono text-3xl font-bold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}

export function ScoreSummary({ report }: { report: AnalysisReport }) {
  return (
    <section className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <ScoreCard
          label="Health Score"
          value={String(report.scores.healthScore)}
          hint="Repository 유지·운영 성숙도"
          glow="shadow-[0_0_28px_rgba(16,185,129,0.12)]"
        />
        <ScoreCard
          label="Fit Score"
          value={report.scores.fitScore == null ? 'N/A' : String(report.scores.fitScore)}
          hint="프로젝트 조건 적합도"
          glow="shadow-[0_0_28px_rgba(59,130,246,0.15)]"
        />
        <ScoreCard
          label="Evidence Confidence"
          value={String(report.scores.confidenceScore)}
          hint="근거 양·신뢰도"
          glow="shadow-[0_0_28px_rgba(245,158,11,0.12)]"
        />
      </div>
      <div className="rounded-md border border-border bg-surface-variant p-4">
        <p className="mb-2 text-xs uppercase tracking-wide text-muted">Hard Gates</p>
        {report.hardGates.length === 0 ? (
          <Badge tone="success">None triggered</Badge>
        ) : (
          <ul className="space-y-2">
            {report.hardGates.map((g: AnalysisReport['hardGates'][number]) => (
              <li key={g.code} className="flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={g.severity === 'block' ? 'danger' : 'warning'}>{g.code}</Badge>
                <span>{g.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
