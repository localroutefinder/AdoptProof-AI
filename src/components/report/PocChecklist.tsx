import type { NarrativeReport } from '../../../shared/report.ts';

export function PocChecklist({ narrative }: { narrative: NarrativeReport }) {
  return (
    <section className="grid gap-4 md:grid-cols-2">
      <Block title="Decision Summary" items={[narrative.executiveSummary]} />
      <Block
        title="Strengths"
        items={narrative.strengths.map((s) => s.text)}
      />
      <Block title="Concerns" items={narrative.concerns.map((s) => s.text)} />
      <Block title="Next Actions" items={narrative.nextActions} />
      <Block title="Questions to Verify" items={narrative.questionsToVerify} />
      <Block title="PoC Checklist" items={narrative.pocPlan} />
    </section>
  );
}

function Block({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-md border border-border bg-surface-variant/70 p-4">
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">
        {title}
      </h3>
      <ul className="space-y-2 text-sm">
        {items.map((item) => (
          <li key={item} className="text-on-surface/90">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
