import type { EvidenceItem } from '../../../shared/report.ts';
import { formatEvidenceValue } from '@/utils/exportMarkdown';

export function EvidenceList({ evidence }: { evidence: EvidenceItem[] }) {
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">Evidence Detail</h3>
      <div className="max-h-[420px] space-y-2 overflow-y-auto rounded-md border border-border p-3">
        {evidence.map((e) => (
          <div
            key={e.id}
            className="rounded-sm border border-border/70 bg-surface px-3 py-2 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{e.label}</span>
              <span className="font-mono text-[11px] text-muted">
                {e.category} · {e.status}
              </span>
            </div>
            <p className="mt-1 font-mono text-xs text-primary-soft">
              {formatEvidenceValue(e.value)}
            </p>
            {e.limitation && <p className="mt-1 text-xs text-muted">{e.limitation}</p>}
            {e.sourceUrl && (
              <a
                href={e.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-block font-mono text-[11px] text-muted hover:text-primary-soft"
              >
                source
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
