import type { MetricScore } from '../../../shared/report.ts';

export function CompatibilityTable({ metrics }: { metrics: MetricScore[] }) {
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">Runtime · Framework · License Compatibility</h3>
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-surface-bright text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Area</th>
              <th className="px-4 py-3 font-medium">Score</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Summary</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m.key} className="border-t border-border/80 bg-surface-variant/40">
                <td className="px-4 py-3 font-medium">{m.label}</td>
                <td className="px-4 py-3 font-mono tabular-nums">
                  {m.score ?? '—'}/{m.maxScore}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{m.status}</td>
                <td className="px-4 py-3 text-on-surface/85">{m.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
