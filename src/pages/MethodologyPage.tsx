export function MethodologyPage() {
  return (
    <article className="prose prose-invert max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Methodology</h1>
      <p className="text-muted">
        AdoptProof AI는 단일 100점 대신 Health / Fit / Evidence Confidence를 분리하고,
        Hard Gate를 점수보다 우선합니다. LLM은 설명만 생성하며 점수와 판정을 바꾸지
        않습니다.
      </p>
      <section className="rounded-md border border-border bg-surface-variant p-5 space-y-3 text-sm">
        <h2 className="text-lg font-semibold">Scores</h2>
        <ul className="list-disc space-y-1 pl-5 text-on-surface/90">
          <li>
            <strong>Health</strong> — Maintenance, Governance, Engineering, Community,
            Supply-chain
          </li>
          <li>
            <strong>Fit</strong> — Runtime, Framework, License Policy, Operational,
            Reversibility
          </li>
          <li>
            <strong>Confidence</strong> — 수집 Evidence의 양과 완전성
          </li>
        </ul>
      </section>
      <section className="rounded-md border border-border bg-surface-variant p-5 space-y-3 text-sm">
        <h2 className="text-lg font-semibold">Hard Gates (P0)</h2>
        <ul className="list-disc space-y-1 pl-5 text-on-surface/90">
          <li>Archived repository → Hold</li>
          <li>Commercial use + unknown license → Manual review</li>
          <li>Explicit runtime version conflict → Hold</li>
          <li>Confidence &lt; 40 → Unable to assess</li>
        </ul>
      </section>
      <section className="rounded-md border border-border bg-surface-variant p-5 space-y-3 text-sm">
        <h2 className="text-lg font-semibold">What this is not</h2>
        <p className="text-muted">
          보안 검증 완료, 취약점 없음, 법적 사용 가능, 기업용 인증 등의 표현을 사용하지
          않습니다. Report는 판결문이 아니라 기술 검토 체크포인트입니다.
        </p>
      </section>
    </article>
  );
}
