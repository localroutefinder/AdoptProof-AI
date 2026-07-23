import type { AnalysisReport } from '@/types/analysis';
import { VerdictHeader } from '@/components/report/VerdictHeader';
import { ScoreSummary } from '@/components/report/ScoreSummary';
import { MetricSection } from '@/components/report/MetricSection';
import { CompatibilityTable } from '@/components/report/CompatibilityTable';
import { EvidenceList } from '@/components/report/EvidenceList';
import { EvidenceGapPanel } from '@/components/report/EvidenceGapPanel';
import { PocChecklist } from '@/components/report/PocChecklist';
import { ExportActions } from '@/components/report/ExportActions';
import { Button } from '@/components/common/Button';

export function ReportView({
  report,
  onReset,
}: {
  report: AnalysisReport;
  onReset: () => void;
}) {
  return (
    <div className="space-y-8 animate-[fadeIn_0.4s_ease]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-muted">{report.narrative.headline}</p>
        </div>
        <Button variant="ghost" onClick={onReset}>
          새 분석
        </Button>
      </div>

      <VerdictHeader report={report} />
      <ScoreSummary report={report} />
      <PocChecklist narrative={report.narrative} />
      <MetricSection title="Health Metrics" metrics={report.metrics} />
      <CompatibilityTable metrics={report.compatibility} />
      <EvidenceGapPanel gaps={report.evidenceGaps} />
      <EvidenceList evidence={report.evidence} />
      <ExportActions report={report} />
    </div>
  );
}
