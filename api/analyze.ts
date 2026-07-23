import { analyzeRepository } from '../server/analyzeRepository.ts';
import { AppError } from '../server/errors.ts';

type Req = { method?: string; body?: unknown };
type Res = {
  status: (code: number) => Res;
  json: (body: unknown) => void;
};

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed', code: 'INVALID_INPUT' });
    return;
  }

  try {
    const report = await analyzeRepository(req.body);
    res.status(200).json(report);
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.status).json({
        error: err.message,
        code: err.code,
        ...(err.retryAfterSeconds != null
          ? { retryAfterSeconds: err.retryAfterSeconds }
          : {}),
      });
      return;
    }
    res.status(500).json({
      error: 'Unexpected analysis failure.',
      code: 'ANALYSIS_FAILED',
    });
  }
}
