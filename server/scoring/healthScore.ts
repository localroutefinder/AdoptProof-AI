import type { EvidenceItem, MetricScore } from '../../shared/report.ts';
import type { CollectedEvidence } from '../github/collector.ts';

function daysSincePush(evidence: EvidenceItem[]): number | null {
  const item = evidence.find((e) => e.id === 'meta-pushed');
  return typeof item?.value === 'number' ? item.value : null;
}

export function computeHealthScore(collected: CollectedEvidence): {
  score: number;
  metrics: MetricScore[];
} {
  const { signals, commits180, releases12m, latestReleaseDays, evidence } = collected;
  const pushDays = daysSincePush(evidence);

  // A. Maintenance 25
  let pushPts = 0;
  if (pushDays != null) {
    if (pushDays <= 30) pushPts = 8;
    else if (pushDays <= 90) pushPts = 6;
    else if (pushDays <= 180) pushPts = 4;
    else if (pushDays <= 365) pushPts = 2;
  }

  let commitPts = 0;
  if (commits180 >= 20) commitPts = 6;
  else if (commits180 >= 8) commitPts = 4;
  else if (commits180 >= 1) commitPts = 2;

  let releaseCountPts = 0;
  if (releases12m >= 4) releaseCountPts = 6;
  else if (releases12m >= 2) releaseCountPts = 4;
  else if (releases12m === 1) releaseCountPts = 2;

  let releaseFreshPts = 0;
  if (latestReleaseDays != null) {
    if (latestReleaseDays <= 90) releaseFreshPts = 5;
    else if (latestReleaseDays <= 180) releaseFreshPts = 3;
    else if (latestReleaseDays <= 365) releaseFreshPts = 1;
  }

  const maintenance = pushPts + commitPts + releaseCountPts + releaseFreshPts;

  // B. Governance 20
  const governance =
    (signals.hasReadme ? 4 : 0) +
    (collected.repository.licenseSpdx ? 5 : 0) +
    (signals.hasContributing ? 3 : 0) +
    (signals.hasSecurity ? 3 : 0) +
    (signals.hasCodeOfConduct ? 2 : 0) +
    (signals.hasChangelog ? 2 : 0) +
    (signals.hasSupport ? 1 : 0);

  // C. Engineering 25
  const engineering =
    (signals.hasTests ? 6 : 0) +
    (signals.hasCi ? 5 : 0) +
    (signals.hasLockfile ? 3 : 0) +
    (signals.hasTypes ? 3 : 0) +
    (signals.hasLint ? 2 : 0) +
    (signals.hasManifest ? 3 : 0) +
    (signals.hasBuildRelease ? 3 : 0);

  // D. Community 15
  let community = 0;
  if (collected.contributorCount >= 5) community += 4;
  else if (collected.contributorCount >= 2) community += 3;
  else if (collected.contributorCount >= 1) community += 1;

  if (collected.issueMedianCloseDays != null) {
    if (collected.issueMedianCloseDays <= 14) community += 4;
    else if (collected.issueMedianCloseDays <= 45) community += 3;
    else if (collected.issueMedianCloseDays <= 90) community += 2;
    else community += 1;
  }

  if (collected.openIssueAgeRatio != null) {
    if (collected.openIssueAgeRatio <= 0.25) community += 3;
    else if (collected.openIssueAgeRatio <= 0.5) community += 2;
    else community += 1;
  } else if (collected.issueSampleSize === 0) {
    community += 1;
  }

  // Stars/forks soft signal max 2
  if (collected.repository.stars >= 1000 || collected.repository.forks >= 100) community += 2;
  else if (collected.repository.stars >= 100 || collected.repository.forks >= 20) community += 1;
  community = Math.min(15, community);

  // E. Supply-chain 15
  let supply = 0;
  if (signals.hasManifest) supply += 5;
  if (signals.hasLockfile) supply += 4;
  if (collected.manifest?.enginesNode) supply += 3;
  if (signals.hasSecurity) supply += 3;
  supply = Math.min(15, supply);

  const score = Math.min(
    100,
    Math.round(maintenance + governance + engineering + community + supply),
  );

  const metrics: MetricScore[] = [
    {
      key: 'maintenance',
      label: 'Maintenance Activity',
      score: maintenance,
      maxScore: 25,
      status: 'confirmed',
      evidenceIds: ['meta-pushed', 'maint-commits-90', 'maint-commits-180', 'maint-releases-12m'],
      summary: `최근 Push ${pushDays ?? '미확인'}일, 180일 Commit ${commits180}개, 12개월 Release ${releases12m}개.`,
      limitations: [
        'Commit 표본은 API 페이지 상한(100)에 제한됩니다.',
        'Release가 없는 Repository는 유형에 따라 N/A일 수 있습니다.',
      ],
    },
    {
      key: 'governance',
      label: 'Governance & Documentation',
      score: governance,
      maxScore: 20,
      status: 'confirmed',
      evidenceIds: ['gov-readme', 'gov-license', 'gov-contributing', 'gov-security'],
      summary: `README/License/Community 파일 구성 감지 점수입니다.`,
      limitations: ['파일 존재만 확인하며 문서 품질을 보장하지 않습니다.'],
    },
    {
      key: 'engineering',
      label: 'Engineering Signals',
      score: engineering,
      maxScore: 25,
      status: 'confirmed',
      evidenceIds: ['eng-tests', 'eng-ci', 'eng-lockfile', 'eng-manifest'],
      summary: `Test·CI·Lockfile·Manifest 등 구성 감지 점수입니다.`,
      limitations: ['구성 감지이며 Test Coverage나 CI 성공을 의미하지 않습니다.'],
    },
    {
      key: 'community',
      label: 'Community Operations',
      score: community,
      maxScore: 15,
      status: collected.issueSampleSize ? 'confirmed' : 'insufficient',
      evidenceIds: ['comm-contributors', 'comm-issue-median-close', 'comm-top-share'],
      summary: `Contributor 표본과 최근 Issue 처리 기간을 반영합니다.`,
      limitations: ['Issue 종료율 전체가 아니라 최근 표본 기반입니다.'],
    },
    {
      key: 'supply_chain',
      label: 'Supply-chain Visibility',
      score: supply,
      maxScore: 15,
      status: signals.hasManifest ? 'confirmed' : 'insufficient',
      evidenceIds: ['eng-manifest', 'eng-lockfile', 'sc-engines', 'gov-security'],
      summary: `Manifest·Lockfile·engines·Security policy 가시성입니다.`,
      limitations: ['CVE Scan이나 SBOM 분석은 P0에서 수행하지 않습니다.'],
    },
  ];

  return { score, metrics };
}
