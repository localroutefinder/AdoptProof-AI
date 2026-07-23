import type { AnalysisReport } from '@/types/analysis';
import { exportMarkdown, copyText } from './exportMarkdown';

export { exportMarkdown, copyText };

export function exportJson(report: AnalysisReport): string {
  return JSON.stringify(report, null, 2);
}
