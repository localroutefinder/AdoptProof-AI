import { createHash } from 'node:crypto';
import {
  METHODOLOGY_VERSION,
  analyzeRequestSchema,
  type AnalysisReport,
  type AnalyzeRequest,
} from '../shared/report.ts';
import { cacheKey, getCache, setCache } from './cache/analysisCache.ts';
import { AppError } from './errors.ts';
import { collectRepositoryEvidence } from './github/collector.ts';
import { parseGitHubRepoUrl, hashContext } from './github/client.ts';
import { generateNarrative } from './llm/narrative.ts';
import { computeConfidenceScore } from './scoring/confidenceScore.ts';
import { computeFitScore } from './scoring/fitScore.ts';
import { evaluateHardGates } from './scoring/hardGates.ts';
import { computeHealthScore } from './scoring/healthScore.ts';
import { decideVerdict } from './scoring/verdict.ts';

function buildEvidenceGaps(report: {
  pathCount: number;
  treeTruncated: boolean;
  manifest: unknown;
  releases12m: number;
  issueSampleSize: number;
  licenseSpdx: string | null;
  engines?: string;
}): string[] {
  const gaps: string[] = [];
  if (report.treeTruncated) gaps.push('Git Tree 응답이 잘려 하위 경로 신호가 불완전할 수 있습니다.');
  if (!report.manifest) gaps.push('Package Manifest 파싱 결과가 없어 Runtime/Framework Fit이 제한적입니다.');
  if (!report.engines) gaps.push('engines 필드가 확인되지 않았습니다.');
  if (report.releases12m === 0) gaps.push('최근 12개월 Release가 없습니다(유형에 따라 N/A 가능).');
  if (report.issueSampleSize < 5) gaps.push('Issue 표본이 적어 Community Metric Confidence가 낮습니다.');
  if (!report.licenseSpdx) gaps.push('SPDX License가 확인되지 않았습니다.');
  if (report.pathCount < 10) gaps.push('탐색된 파일 경로가 적어 Engineering Signal이 약합니다.');
  return gaps;
}

export async function analyzeRepository(raw: unknown): Promise<AnalysisReport> {
  const parsed = analyzeRequestSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError(400, 'INVALID_INPUT', parsed.error.issues[0]?.message || 'Invalid input.');
  }

  const request: AnalyzeRequest = parsed.data;
  const { owner, repo } = parseGitHubRepoUrl(request.repositoryUrl);
  const contextHash = hashContext(request.projectContext);
  const key = cacheKey(METHODOLOGY_VERSION, owner, repo, contextHash);
  const ttl = Number(process.env.ANALYSIS_CACHE_TTL_SECONDS || 600);

  const cached = getCache<AnalysisReport>(key);
  if (cached) return cached;

  const collected = await collectRepositoryEvidence(
    request.repositoryUrl,
    request.projectContext,
  );

  const health = computeHealthScore(collected);
  const fit = computeFitScore(collected, request.projectContext);
  const confidenceScore = computeConfidenceScore(collected, request.projectContext);

  const hardGates = evaluateHardGates({
    collected,
    confidenceScore,
    runtimeConflict: fit.runtimeConflict,
    licenseUnknownForCommercial: fit.licenseUnknownForCommercial,
  });

  const verdict = decideVerdict({
    healthScore: health.score,
    fitScore: fit.score,
    confidenceScore,
    hardGates,
  });

  const evidenceGaps = buildEvidenceGaps({
    pathCount: collected.pathCount,
    treeTruncated: collected.treeTruncated,
    manifest: collected.manifest,
    releases12m: collected.releases12m,
    issueSampleSize: collected.issueSampleSize,
    licenseSpdx: collected.repository.licenseSpdx,
    engines: collected.manifest?.enginesNode,
  });

  const scores = {
    healthScore: health.score,
    fitScore: fit.score,
    confidenceScore,
  };

  let narrative = await generateNarrative({
    repository: collected.repository,
    scores,
    verdict,
    hardGates,
    healthMetrics: health.metrics,
    fitMetrics: fit.metrics,
    context: request.projectContext,
    evidenceGaps,
  });

  // Guard: never allow narrative to imply different verdict in headline if empty
  if (!narrative.headline) {
    narrative = { ...narrative, headline: `${collected.repository.fullName} Adoption Review` };
  }

  const analysisId = createHash('sha256')
    .update(`${key}:${Date.now()}`)
    .digest('hex')
    .slice(0, 16);

  const report: AnalysisReport = {
    analysisId,
    status: narrative.generatedBy === 'rules' && process.env.OPENAI_API_KEY ? 'degraded' : 'completed',
    analyzedAt: new Date().toISOString(),
    methodologyVersion: METHODOLOGY_VERSION,
    repository: collected.repository,
    projectContext: request.projectContext,
    scores,
    verdict,
    hardGates,
    metrics: health.metrics,
    compatibility: fit.metrics,
    evidence: collected.evidence,
    evidenceGaps,
    narrative,
    rateLimit: collected.rateLimit,
  };

  // If OpenAI missing, still completed (rule narrative is first-class)
  if (!process.env.OPENAI_API_KEY) {
    report.status = 'completed';
  }

  setCache(key, report, ttl);
  return report;
}
