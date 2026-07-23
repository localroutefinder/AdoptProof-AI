import { z } from 'zod';

export const METHODOLOGY_VERSION = '1.0.0';

export type EvidenceStatus =
  | 'confirmed'
  | 'not_found'
  | 'not_applicable'
  | 'insufficient'
  | 'unavailable';

export type AdoptionVerdict =
  | 'recommended_for_poc'
  | 'conditional_poc'
  | 'manual_review'
  | 'hold'
  | 'unable_to_assess';

export type HardGateCode =
  | 'ARCHIVED'
  | 'LICENSE_UNKNOWN_FOR_COMMERCIAL'
  | 'RUNTIME_INCOMPATIBLE'
  | 'REPOSITORY_UNAVAILABLE'
  | 'INSUFFICIENT_EVIDENCE'
  | 'SECURITY_BLOCKER';

export type LicensePolicy =
  | 'permissive_only'
  | 'weak_copyleft_ok'
  | 'any_oss'
  | 'unknown';

export type LicensePolicyResult =
  | 'allowed'
  | 'conditional'
  | 'manual_review'
  | 'unknown';

export const projectContextSchema = z.object({
  runtime: z.string().min(1).max(80),
  runtimeVersion: z.string().max(40).nullable().default(null),
  framework: z.string().max(80).nullable().default(null),
  packageManager: z
    .enum(['npm', 'pnpm', 'yarn', 'bun', 'other'])
    .nullable()
    .default(null),
  deploymentTarget: z
    .enum(['vercel', 'netlify', 'aws', 'docker', 'local', 'other'])
    .nullable()
    .default(null),
  commercialUse: z.boolean().default(false),
  allowedLicensePolicy: z
    .enum(['permissive_only', 'weak_copyleft_ok', 'any_oss', 'unknown'])
    .default('unknown'),
  projectCriticality: z
    .enum(['prototype', 'internal', 'commercial', 'regulated'])
    .default('prototype'),
  teamSize: z.enum(['solo', 'small', 'medium', 'large']).default('solo'),
  adoptionGoal: z.string().max(500).default(''),
});

export type ProjectContextInput = z.infer<typeof projectContextSchema>;

export const analyzeRequestSchema = z.object({
  repositoryUrl: z.string().min(8).max(300),
  projectContext: projectContextSchema,
  additionalConstraints: z.string().max(1000).optional().default(''),
});

export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;

export interface EvidenceItem {
  id: string;
  category:
    | 'metadata'
    | 'maintenance'
    | 'governance'
    | 'engineering'
    | 'community'
    | 'supply_chain'
    | 'compatibility';
  label: string;
  value: string | number | boolean | null;
  status: EvidenceStatus;
  observedAt: string;
  sourceUrl: string | null;
  limitation: string | null;
}

export interface MetricScore {
  key: string;
  label: string;
  score: number | null;
  maxScore: number;
  status: EvidenceStatus;
  evidenceIds: string[];
  summary: string;
  limitations: string[];
}

export interface HardGate {
  code: HardGateCode;
  severity: 'block' | 'review';
  message: string;
  evidenceIds: string[];
}

export interface AssessmentScores {
  healthScore: number;
  fitScore: number | null;
  confidenceScore: number;
}

export interface RepositoryIdentity {
  owner: string;
  name: string;
  fullName: string;
  htmlUrl: string;
  description: string | null;
  defaultBranch: string;
  primaryLanguage: string | null;
  stars: number;
  forks: number;
  archived: boolean;
  licenseSpdx: string | null;
  pushedAt: string | null;
  createdAt: string | null;
}

export interface EvidenceLinkedStatement {
  text: string;
  evidenceIds: string[];
}

export interface NarrativeReport {
  headline: string;
  executiveSummary: string;
  strengths: EvidenceLinkedStatement[];
  concerns: EvidenceLinkedStatement[];
  nextActions: string[];
  questionsToVerify: string[];
  pocPlan: string[];
  generatedBy: 'openai' | 'rules';
}

export interface AnalysisReport {
  analysisId: string;
  status: 'completed' | 'degraded';
  analyzedAt: string;
  methodologyVersion: string;
  repository: RepositoryIdentity;
  projectContext: ProjectContextInput;
  scores: AssessmentScores;
  verdict: AdoptionVerdict;
  hardGates: HardGate[];
  metrics: MetricScore[];
  compatibility: MetricScore[];
  evidence: EvidenceItem[];
  evidenceGaps: string[];
  narrative: NarrativeReport;
  rateLimit: {
    remaining: number | null;
    resetAt: string | null;
  };
}

export type ApiErrorCode =
  | 'INVALID_INPUT'
  | 'REPOSITORY_NOT_FOUND'
  | 'REPOSITORY_FORBIDDEN'
  | 'GITHUB_RATE_LIMITED'
  | 'APP_RATE_LIMITED'
  | 'UPSTREAM_ERROR'
  | 'ANALYSIS_FAILED';

export interface ApiErrorBody {
  error: string;
  code: ApiErrorCode;
  retryAfterSeconds?: number;
}

export const VERDICT_LABELS: Record<AdoptionVerdict, string> = {
  recommended_for_poc: 'PoC 진행 추천',
  conditional_poc: '조건부 PoC',
  manual_review: '수동 검토 필요',
  hold: '도입 보류',
  unable_to_assess: '판정 유보',
};
