import type { AnalysisReport, AnalyzeRequest, ApiErrorBody } from '@/types/analysis';

export class AnalyzeApiError extends Error {
  status: number;
  code: ApiErrorBody['code'];
  retryAfterSeconds?: number;

  constructor(status: number, body: ApiErrorBody) {
    super(body.error);
    this.name = 'AnalyzeApiError';
    this.status = status;
    this.code = body.code;
    this.retryAfterSeconds = body.retryAfterSeconds;
  }
}

export async function analyzeRepository(payload: AnalyzeRequest): Promise<AnalysisReport> {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({
    error: 'Unexpected response',
    code: 'ANALYSIS_FAILED' as const,
  }));

  if (!res.ok) {
    throw new AnalyzeApiError(res.status, data as ApiErrorBody);
  }

  return data as AnalysisReport;
}
