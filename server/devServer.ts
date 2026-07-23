import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import cors from 'cors';
import express from 'express';
import { analyzeRepository } from './analyzeRepository.ts';
import { AppError } from './errors.ts';

function loadDotEnv() {
  for (const name of ['.env.local', '.env']) {
    const p = resolve(process.cwd(), name);
    if (!existsSync(p)) continue;
    const text = readFileSync(p, 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = val;
    }
  }
}

loadDotEnv();

const app = express();
const port = Number(process.env.API_PORT || 8787);

app.use(cors());
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'AdoptProof AI' });
});

app.post('/api/analyze', async (req, res) => {
  try {
    const report = await analyzeRepository(req.body);
    res.json(report);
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
    console.error(err);
    res.status(500).json({
      error: 'Unexpected analysis failure.',
      code: 'ANALYSIS_FAILED',
    });
  }
});

app.use('/api', (_req, res) => {
  res.status(405).json({ error: 'Method not allowed', code: 'INVALID_INPUT' });
});

app.listen(port, () => {
  console.log(`[AdoptProof API] http://localhost:${port}`);
});
