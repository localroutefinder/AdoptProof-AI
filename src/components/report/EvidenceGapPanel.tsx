export function EvidenceGapPanel({ gaps }: { gaps: string[] }) {
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">Evidence Gaps</h3>
      {gaps.length === 0 ? (
        <p className="text-sm text-muted">표시할 주요 Gap이 없습니다.</p>
      ) : (
        <ul className="space-y-2 rounded-md border border-warning/30 bg-warning/5 p-4 text-sm">
          {gaps.map((g) => (
            <li key={g} className="text-on-surface/90">
              · {g}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
