import type { MetricScore, ProjectContextInput } from '../../shared/report.ts';
import type { CollectedEvidence } from '../github/collector.ts';

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9.+]/g, '');
}

function licensePolicyResult(
  spdx: string | null,
  policy: ProjectContextInput['allowedLicensePolicy'],
  commercial: boolean,
): { result: 'allowed' | 'conditional' | 'manual_review' | 'unknown'; points: number } {
  if (!spdx) {
    return { result: 'unknown', points: commercial ? 0 : 8 };
  }

  const permissive = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'Unlicense'];
  const weak = ['MPL-2.0', 'LGPL-2.1', 'LGPL-3.0'];
  const strong = ['GPL-2.0', 'GPL-3.0', 'AGPL-3.0', 'GPL-2.0-only', 'GPL-3.0-only', 'AGPL-3.0-only'];

  if (permissive.includes(spdx)) {
    return { result: 'allowed', points: 20 };
  }
  if (weak.includes(spdx)) {
    if (policy === 'permissive_only') return { result: 'conditional', points: 10 };
    return { result: 'conditional', points: 16 };
  }
  if (strong.includes(spdx)) {
    if (policy === 'permissive_only' || (commercial && policy !== 'any_oss')) {
      return { result: 'manual_review', points: 4 };
    }
    if (policy === 'any_oss') return { result: 'conditional', points: 12 };
    return { result: 'manual_review', points: 6 };
  }
  return { result: 'unknown', points: 8 };
}

function runtimeCompatible(
  context: ProjectContextInput,
  enginesNode?: string,
): { points: number; conflict: boolean; summary: string } {
  const runtime = normalize(context.runtime);
  const isNodeFamily =
    runtime.includes('node') ||
    runtime.includes('javascript') ||
    runtime.includes('typescript') ||
    runtime.includes('bun') ||
    runtime.includes('deno');

  if (!enginesNode) {
    return {
      points: 18,
      conflict: false,
      summary: 'Manifest engines가 확인되지 않아 Runtime 적합도를 단정하지 않습니다.',
    };
  }

  if (!isNodeFamily) {
    return {
      points: 15,
      conflict: false,
      summary: `Repository engines.node=${enginesNode}. 사용자 Runtime(${context.runtime})과 직접 비교는 제한적입니다.`,
    };
  }

  const userVer = context.runtimeVersion
    ? Number(String(context.runtimeVersion).replace(/[^\d.].*$/, '').split('.')[0])
    : null;
  const minMatch = enginesNode.match(/>=?\s*(\d+)/);
  const minRequired = minMatch ? Number(minMatch[1]) : null;

  if (userVer != null && minRequired != null && userVer < minRequired) {
    return {
      points: 0,
      conflict: true,
      summary: `명시적 Runtime 충돌: 사용자 Node ${userVer} < engines ${enginesNode}.`,
    };
  }

  if (userVer != null && minRequired != null && userVer >= minRequired) {
    return {
      points: 30,
      conflict: false,
      summary: `engines.node(${enginesNode})와 사용자 Runtime 버전이 호환 범위로 보입니다.`,
    };
  }

  return {
    points: 22,
    conflict: false,
    summary: `engines.node=${enginesNode}. 사용자 버전 미입력으로 부분 확인입니다.`,
  };
}

export function computeFitScore(
  collected: CollectedEvidence,
  context: ProjectContextInput,
): {
  score: number;
  metrics: MetricScore[];
  runtimeConflict: boolean;
  licenseUnknownForCommercial: boolean;
} {
  const runtime = runtimeCompatible(context, collected.manifest?.enginesNode);
  const license = licensePolicyResult(
    collected.repository.licenseSpdx,
    context.allowedLicensePolicy,
    context.commercialUse,
  );

  let frameworkPts = 10;
  const userFw = context.framework ? normalize(context.framework) : '';
  if (userFw && collected.frameworks.length) {
    const hit = collected.frameworks.some(
      (f) => userFw.includes(normalize(f)) || normalize(f).includes(userFw),
    );
    frameworkPts = hit ? 20 : 8;
  } else if (userFw && collected.signals.hasManifest) {
    frameworkPts = 12;
  } else if (!userFw) {
    frameworkPts = 14;
  }

  if (collected.manifest?.hasTypesField || collected.signals.hasTypes) {
    frameworkPts = Math.min(20, frameworkPts + 2);
  }
  frameworkPts = Math.min(20, frameworkPts);

  let ops = 8;
  if (context.teamSize === 'solo' || context.teamSize === 'small') {
    if ((collected.topContributorShare ?? 100) >= 80) ops -= 2;
    else ops += 2;
  }
  if (context.projectCriticality === 'commercial' || context.projectCriticality === 'regulated') {
    if (collected.signals.hasSecurity) ops += 2;
    if (!collected.repository.licenseSpdx) ops -= 3;
    if (collected.releases12m === 0) ops -= 2;
  }
  if (collected.signals.hasReadme) ops += 2;
  ops = Math.max(0, Math.min(15, ops));

  let rev = 8;
  if (collected.signals.hasManifest) rev += 2;
  if (collected.frameworks.length <= 2) rev += 2;
  const goal = context.adoptionGoal.toLowerCase();
  if (goal.includes('wrap') || goal.includes('adapter')) rev += 2;
  if (collected.frameworks.some((f) => /next|nuxt|angular/i.test(f))) rev -= 1;
  rev = Math.max(0, Math.min(15, rev));

  const score = Math.min(
    100,
    Math.round(runtime.points + frameworkPts + license.points + ops + rev),
  );

  const metrics: MetricScore[] = [
    {
      key: 'runtime',
      label: 'Runtime Compatibility',
      score: runtime.points,
      maxScore: 30,
      status: collected.manifest?.enginesNode ? 'confirmed' : 'not_found',
      evidenceIds: ['sc-engines'],
      summary: runtime.summary,
      limitations: ['Manifest engines와 사용자 입력 비교이며 런타임 실행 검증은 하지 않습니다.'],
    },
    {
      key: 'framework',
      label: 'Framework & Ecosystem Fit',
      score: frameworkPts,
      maxScore: 20,
      status: collected.frameworks.length ? 'confirmed' : 'insufficient',
      evidenceIds: ['sc-frameworks', 'eng-types'],
      summary: collected.frameworks.length
        ? `감지된 Framework: ${collected.frameworks.join(', ')}`
        : 'Framework 신호가 제한적입니다.',
      limitations: ['Dependency 이름 기반 추론입니다.'],
    },
    {
      key: 'license_policy',
      label: 'License Policy Fit',
      score: license.points,
      maxScore: 20,
      status: collected.repository.licenseSpdx ? 'confirmed' : 'not_found',
      evidenceIds: ['gov-license'],
      summary: `SPDX=${collected.repository.licenseSpdx ?? '미확인'}, policy result=${license.result}.`,
      limitations: ['법률 판단이 아닌 내부 Policy Filter입니다.'],
    },
    {
      key: 'operational',
      label: 'Operational Fit',
      score: ops,
      maxScore: 15,
      status: 'confirmed',
      evidenceIds: ['comm-top-share', 'gov-security', 'maint-releases-12m'],
      summary: `팀 규모(${context.teamSize})와 Criticality(${context.projectCriticality}) 대비 운영 신호입니다.`,
      limitations: ['정량 정확도가 제한적입니다.'],
    },
    {
      key: 'reversibility',
      label: 'Reversibility',
      score: rev,
      maxScore: 15,
      status: 'insufficient',
      evidenceIds: ['eng-manifest', 'sc-frameworks'],
      summary: 'Manifest·Framework Lock-in 신호로 교체 가능성을 보수적으로 추정합니다.',
      limitations: ['대체 라이브러리 존재 여부는 자동 검증하지 않습니다.'],
    },
  ];

  return {
    score,
    metrics,
    runtimeConflict: runtime.conflict,
    licenseUnknownForCommercial: context.commercialUse && !collected.repository.licenseSpdx,
  };
}
