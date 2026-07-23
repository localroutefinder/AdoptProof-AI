import type {
  AdoptionVerdict,
  AssessmentScores,
  HardGate,
  MetricScore,
  NarrativeReport,
  ProjectContextInput,
  RepositoryIdentity,
} from '../../shared/report.ts';
import { VERDICT_LABELS as LABELS } from '../../shared/report.ts';
import { narrativeSchema, type NarrativePayload } from './schemas.ts';

function pickEvidenceIds(metrics: MetricScore[], n = 2): string[] {
  const ids = metrics.flatMap((m) => m.evidenceIds).filter(Boolean);
  return ids.slice(0, Math.max(1, n));
}

export function buildRuleNarrative(input: {
  repository: RepositoryIdentity;
  scores: AssessmentScores;
  verdict: AdoptionVerdict;
  hardGates: HardGate[];
  healthMetrics: MetricScore[];
  fitMetrics: MetricScore[];
  context: ProjectContextInput;
}): NarrativeReport {
  const { repository, scores, verdict, hardGates, healthMetrics, fitMetrics, context } = input;
  const strengthMetric = [...healthMetrics].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  const concernMetric = [...fitMetrics]
    .filter((m) => (m.score ?? 0) / m.maxScore < 0.6)
    .sort((a, b) => (a.score ?? 0) / a.maxScore - (b.score ?? 0) / b.maxScore)[0]
    || [...healthMetrics].sort((a, b) => (a.score ?? 0) / a.maxScore - (b.score ?? 0) / b.maxScore)[0];

  const gateText = hardGates.length
    ? hardGates.map((g) => g.message).join(' ')
    : 'Hard Gate는 감지되지 않았습니다.';

  const payload: NarrativePayload = {
    headline: `${repository.fullName}: ${LABELS[verdict]}`,
    executiveSummary: [
      `${repository.fullName}에 대한 Adoption Review 결과입니다.`,
      `Health ${scores.healthScore}, Fit ${scores.fitScore ?? 'N/A'}, Confidence ${scores.confidenceScore}.`,
      gateText,
      `이 결과는 공개 GitHub 신호와 입력한 프로젝트 조건(${context.runtime}${context.framework ? ` / ${context.framework}` : ''})에 기반한 검토 체크포인트이며, 보안 감사나 License 법률 판단을 대체하지 않습니다.`,
    ].join(' '),
    strengths: [
      {
        text: strengthMetric?.summary || '유지보수·구성 신호가 일부 확인되었습니다.',
        evidenceIds: pickEvidenceIds(healthMetrics),
      },
    ],
    concerns: [
      {
        text: concernMetric?.summary || '추가 확인이 필요한 영역이 있습니다.',
        evidenceIds: pickEvidenceIds(fitMetrics.length ? fitMetrics : healthMetrics),
      },
      ...(hardGates.slice(0, 2).map((g) => ({
        text: g.message,
        evidenceIds: g.evidenceIds.length ? g.evidenceIds : ['meta-archived'],
      }))),
    ].slice(0, 5),
    nextActions: [
      '최신 Release 노트와 Breaking Change를 확인한다.',
      '대상 Runtime/Framework에서 최소 재현 PoC를 구성한다.',
      'License 정책과의 충돌 여부를 팀 기준으로 재확인한다.',
      '문제 발생 시 대체 라이브러리와 Rollback 경로를 적는다.',
    ],
    questionsToVerify: [
      'Maintainer의 최근 응답 패턴은 우리 SLA에 충분한가?',
      '의존성이 우리 Bundle/배포 환경에서 수용 가능한가?',
      '보안 패치 채널과 Advisory 구독 방법은 무엇인가?',
      '교체 비용은 어느 모듈 경계에 집중되는가?',
    ],
    pocPlan: [
      '1) 문서의 Quick Start로 설치·빌드 재현',
      '2) 핵심 API 1~2개만 연동한 thin slice 구현',
      '3) 실패 모드(타임아웃, 에러, 버전 충돌) 체크리스트 작성',
      '4) 운영 부담(업데이트, Issue, License) 리뷰 미팅',
      '5) Go / Hold 결정과 근거를 ADR로 남김',
    ],
  };

  return { ...payload, generatedBy: 'rules' };
}

export async function generateNarrative(input: {
  repository: RepositoryIdentity;
  scores: AssessmentScores;
  verdict: AdoptionVerdict;
  hardGates: HardGate[];
  healthMetrics: MetricScore[];
  fitMetrics: MetricScore[];
  context: ProjectContextInput;
  evidenceGaps: string[];
}): Promise<NarrativeReport> {
  const fallback = buildRuleNarrative(input);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return fallback;

  const model = process.env.OPENAI_MODEL || 'gpt-4.1-mini';
  const structuredFacts = {
    repository: {
      fullName: input.repository.fullName,
      language: input.repository.primaryLanguage,
      licenseSpdx: input.repository.licenseSpdx,
      archived: input.repository.archived,
      stars: input.repository.stars,
    },
    scores: input.scores,
    verdict: input.verdict,
    verdictLabel: LABELS[input.verdict],
    hardGates: input.hardGates,
    healthMetrics: input.healthMetrics.map((m) => ({
      key: m.key,
      score: m.score,
      maxScore: m.maxScore,
      summary: m.summary,
      evidenceIds: m.evidenceIds,
    })),
    fitMetrics: input.fitMetrics.map((m) => ({
      key: m.key,
      score: m.score,
      maxScore: m.maxScore,
      summary: m.summary,
      evidenceIds: m.evidenceIds,
    })),
    projectContext: input.context,
    evidenceGaps: input.evidenceGaps,
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        input: [
          {
            role: 'system',
            content:
              'You are AdoptProof AI narrator. Explain verified structured evidence only. Do not change scores or verdict. Do not invent vulnerabilities, legal conclusions, or facts without evidenceIds. Respond in Korean. Output JSON matching the schema.',
          },
          {
            role: 'user',
            content: JSON.stringify(structuredFacts),
          },
        ],
        text: {
          format: {
            type: 'json_schema',
            name: 'adoption_narrative',
            strict: true,
            schema: {
              type: 'object',
              additionalProperties: false,
              properties: {
                headline: { type: 'string' },
                executiveSummary: { type: 'string' },
                strengths: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                      text: { type: 'string' },
                      evidenceIds: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['text', 'evidenceIds'],
                  },
                },
                concerns: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                      text: { type: 'string' },
                      evidenceIds: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['text', 'evidenceIds'],
                  },
                },
                nextActions: { type: 'array', items: { type: 'string' } },
                questionsToVerify: { type: 'array', items: { type: 'string' } },
                pocPlan: { type: 'array', items: { type: 'string' } },
              },
              required: [
                'headline',
                'executiveSummary',
                'strengths',
                'concerns',
                'nextActions',
                'questionsToVerify',
                'pocPlan',
              ],
            },
          },
        },
      }),
    });

    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      output_text?: string;
      output?: Array<{ content?: Array<{ text?: string; type?: string }> }>;
    };

    let text = data.output_text;
    if (!text && data.output) {
      text = data.output
        .flatMap((o) => o.content || [])
        .map((c) => c.text || '')
        .join('');
    }
    if (!text) return fallback;

    const parsed = narrativeSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return fallback;

    return { ...parsed.data, generatedBy: 'openai' };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}
