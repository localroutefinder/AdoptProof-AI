import type { MetricScore } from '../../../shared/report.ts';
import { Badge } from '@/components/common/Badge';

export function MetricSection({
  title,
  metrics,
}: {
  title: string;
  metrics: MetricScore[];
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">{title}</h3>
      <div className="grid gap-3">
        {metrics.map((m) => (
          <article
            key={m.key}
            className="rounded-md border border-border bg-surface-variant/70 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-medium">{m.label}</h4>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm tabular-nums">
                  {m.score ?? '—'}/{m.maxScore}
                </span>
                <Badge tone="muted">{m.status}</Badge>
              </div>
            </div>
            <p className="mt-2 text-sm text-on-surface/90">{m.summary}</p>
            {m.limitations.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-muted">
                {m.limitations.map((l) => (
                  <li key={l}>· {l}</li>
                ))}
              </ul>
            )}
            <p className="mt-2 font-mono text-[11px] text-muted">
              evidence: {m.evidenceIds.join(', ') || '—'}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
