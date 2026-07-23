import type { ProjectContextInput } from '../../shared/report.ts';
import type { CollectedEvidence } from '../github/collector.ts';

export function computeConfidenceScore(
  collected: CollectedEvidence,
  context: ProjectContextInput,
): number {
  let score = 0;

  // Metadata 10
  score += 10;

  // Recursive Tree 15
  if (collected.pathCount > 50) score += 15;
  else if (collected.pathCount > 10) score += 10;
  else if (collected.pathCount > 0) score += 5;
  if (collected.treeTruncated) score = Math.max(0, score - 3);

  // README / community 10
  let gov = 0;
  if (collected.signals.hasReadme) gov += 4;
  if (collected.signals.hasContributing) gov += 2;
  if (collected.signals.hasSecurity) gov += 2;
  if (collected.signals.hasCodeOfConduct || collected.signals.hasChangelog) gov += 2;
  score += Math.min(10, gov);

  // Manifest 15
  if (collected.manifest) score += 15;
  else if (collected.signals.hasManifest) score += 8;

  // Commits 15
  if (collected.commits180 > 0) score += 15;
  else if (collected.repository.pushedAt) score += 6;

  // Releases 10
  if (collected.releases12m > 0) score += 10;
  else score += 3; // absence can be valid

  // Issues 10
  if (collected.issueSampleSize >= 20) score += 10;
  else if (collected.issueSampleSize >= 5) score += 7;
  else if (collected.issueSampleSize > 0) score += 4;

  // Contributors 5
  if (collected.contributorCount >= 3) score += 5;
  else if (collected.contributorCount >= 1) score += 3;

  // License 5
  if (collected.repository.licenseSpdx) score += 5;

  // Project context completeness 5
  let ctx = 0;
  if (context.runtime) ctx += 1;
  if (context.runtimeVersion) ctx += 1;
  if (context.framework) ctx += 1;
  if (context.allowedLicensePolicy !== 'unknown') ctx += 1;
  if (context.adoptionGoal) ctx += 1;
  score += ctx;

  return Math.min(100, Math.round(score));
}
