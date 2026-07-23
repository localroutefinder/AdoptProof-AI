import { useState } from 'react';
import type { AnalysisReport } from '@/types/analysis';
import { Button } from '@/components/common/Button';
import { copyText, exportMarkdown } from '@/utils/exportMarkdown';
import { exportJson } from '@/utils/formatEvidence';

export function ExportActions({ report }: { report: AnalysisReport }) {
  const [note, setNote] = useState('');

  async function copyMd() {
    await copyText(exportMarkdown(report));
    setNote('Markdown copied');
  }

  async function copyJson() {
    await copyText(exportJson(report));
    setNote('JSON copied');
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" onClick={copyMd}>
        Copy Markdown
      </Button>
      <Button variant="secondary" onClick={copyJson}>
        Copy JSON
      </Button>
      {note && <span className="font-mono text-xs text-success">{note}</span>}
    </div>
  );
}
