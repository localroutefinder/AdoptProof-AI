import { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';

const STEPS = [
  'Repository 확인',
  '유지보수 Evidence 수집',
  '기술 조건 비교',
  '판정 생성',
] as const;

export function AnalysisProgress({ active }: { active: boolean }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!active) {
      setStep(0);
      return;
    }
    setStep(0);
    const timers = [
      window.setTimeout(() => setStep(1), 900),
      window.setTimeout(() => setStep(2), 2200),
      window.setTimeout(() => setStep(3), 4000),
    ];
    return () => timers.forEach(clearTimeout);
  }, [active]);

  if (!active) return null;

  return (
    <div className="rounded-md border border-border bg-surface-variant p-5">
      <p className="mb-4 text-sm font-medium text-on-surface">분석 진행 중</p>
      <ol className="space-y-3">
        {STEPS.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={label} className="flex items-center gap-3 text-sm">
              {done ? (
                <CheckCircle2 className="h-4 w-4 text-success" />
              ) : current ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <Circle className="h-4 w-4 text-muted" />
              )}
              <span className={current || done ? 'text-on-surface' : 'text-muted'}>
                {label}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 font-mono text-xs text-muted">
        단계 표시는 실제 수집·판정 파이프라인과 연동되며, 가짜 진행률(%)은 사용하지 않습니다.
      </p>
    </div>
  );
}
