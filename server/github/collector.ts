import type { EvidenceItem, ProjectContextInput, RepositoryIdentity } from '../../shared/report.ts';
import { AppError } from '../errors.ts';
import { GitHubClient, mapPool, parseGitHubRepoUrl } from './client.ts';
import {
  detectSignals,
  inferFrameworks,
  parsePackageJson,
  type DetectedSignals,
  type ManifestSignals,
} from './parsers.ts';

interface GhRepo {
  full_name: string;
  name: string;
  owner: { login: string };
  html_url: string;
  description: string | null;
  default_branch: string;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  archived: boolean;
  license: { spdx_id: string | null } | null;
  pushed_at: string | null;
  created_at: string | null;
  open_issues_count: number;
  private: boolean;
}

interface GhTree {
  tree: Array<{ path: string; type: string; size?: number }>;
  truncated: boolean;
}

interface GhCommit {
  commit: { author: { date: string } | null; committer: { date: string } | null };
}

interface GhRelease {
  published_at: string | null;
  tag_name: string;
  prerelease: boolean;
}

interface GhIssue {
  created_at: string;
  closed_at: string | null;
  state: string;
  pull_request?: unknown;
}

interface GhContributor {
  login: string;
  contributions: number;
  type: string;
}

export interface CollectedEvidence {
  repository: RepositoryIdentity;
  evidence: EvidenceItem[];
  signals: DetectedSignals;
  manifest: ManifestSignals | null;
  frameworks: string[];
  commits90: number;
  commits180: number;
  releases12m: number;
  latestReleaseDays: number | null;
  issueSampleSize: number;
  issueMedianCloseDays: number | null;
  openIssueAgeRatio: number | null;
  contributorCount: number;
  topContributorShare: number | null;
  treeTruncated: boolean;
  pathCount: number;
  languages: Record<string, number>;
  rateLimit: { remaining: number | null; resetAt: string | null };
}

function daysSince(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

function median(nums: number[]): number | null {
  if (!nums.length) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function ev(
  id: string,
  category: EvidenceItem['category'],
  label: string,
  value: EvidenceItem['value'],
  status: EvidenceItem['status'],
  sourceUrl: string | null,
  limitation: string | null = null,
): EvidenceItem {
  return {
    id,
    category,
    label,
    value,
    status,
    observedAt: new Date().toISOString(),
    sourceUrl,
    limitation,
  };
}

export async function collectRepositoryEvidence(
  repositoryUrl: string,
  _context: ProjectContextInput,
): Promise<CollectedEvidence> {
  const { owner, repo } = parseGitHubRepoUrl(repositoryUrl);
  const client = new GitHubClient();
  const base = `https://github.com/${owner}/${repo}`;
  const now = new Date();
  const since90 = new Date(now.getTime() - 90 * 86400000).toISOString();
  const since180 = new Date(now.getTime() - 180 * 86400000).toISOString();
  const since12m = new Date(now.getTime() - 365 * 86400000).toISOString();

  let repoData: GhRepo;
  try {
    repoData = await client.getJson<GhRepo>(`/repos/${owner}/${repo}`);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(502, 'UPSTREAM_ERROR', 'Failed to fetch repository metadata.');
  }

  if (repoData.private) {
    throw new AppError(403, 'REPOSITORY_FORBIDDEN', 'Private repositories are not supported in P0.');
  }

  const repository: RepositoryIdentity = {
    owner: repoData.owner.login,
    name: repoData.name,
    fullName: repoData.full_name,
    htmlUrl: repoData.html_url,
    description: repoData.description,
    defaultBranch: repoData.default_branch,
    primaryLanguage: repoData.language,
    stars: repoData.stargazers_count,
    forks: repoData.forks_count,
    archived: repoData.archived,
    licenseSpdx: repoData.license?.spdx_id === 'NOASSERTION' ? null : repoData.license?.spdx_id ?? null,
    pushedAt: repoData.pushed_at,
    createdAt: repoData.created_at,
  };

  // Parallel secondary fetches with limited concurrency via sequenced batches
  const [languages, tree, commits90, commits180, releases, issues, contributors] =
    await Promise.all([
      client.getJson<Record<string, number>>(`/repos/${owner}/${repo}/languages`).catch(() => ({})),
      client
        .getJson<GhTree>(`/repos/${owner}/${repo}/git/trees/${encodeURIComponent(repoData.default_branch)}`, {
          query: { recursive: 1 },
        })
        .catch(() => ({ tree: [], truncated: true }) as GhTree),
      client
        .getJson<GhCommit[]>(`/repos/${owner}/${repo}/commits`, {
          query: { since: since90, per_page: 100 },
        })
        .catch(() => [] as GhCommit[]),
      client
        .getJson<GhCommit[]>(`/repos/${owner}/${repo}/commits`, {
          query: { since: since180, per_page: 100 },
        })
        .catch(() => [] as GhCommit[]),
      client
        .getJson<GhRelease[]>(`/repos/${owner}/${repo}/releases`, {
          query: { per_page: 30 },
        })
        .catch(() => [] as GhRelease[]),
      client
        .getJson<GhIssue[]>(`/repos/${owner}/${repo}/issues`, {
          query: { state: 'all', per_page: 50, sort: 'updated', direction: 'desc' },
        })
        .catch(() => [] as GhIssue[]),
      client
        .getJson<GhContributor[]>(`/repos/${owner}/${repo}/contributors`, {
          query: { per_page: 30, anon: 'false' },
        })
        .catch(() => [] as GhContributor[]),
    ]);

  const paths = (tree.tree || []).filter((t) => t.type === 'blob').map((t) => t.path);
  const signals = detectSignals(paths);

  // Fetch a few key manifests
  const preferredManifests = signals.manifestPaths
    .filter((p) => p.endsWith('package.json'))
    .slice(0, 3);
  if (!preferredManifests.length && signals.manifestPaths[0]) {
    preferredManifests.push(signals.manifestPaths[0]);
  }

  const manifestContents = await mapPool(preferredManifests, 2, async (path) => {
    const text = await client.getText(`/repos/${owner}/${repo}/contents/${path}`);
    return { path, text };
  });

  let manifest: ManifestSignals | null = null;
  for (const m of manifestContents) {
    if (m.text && m.path.endsWith('package.json')) {
      manifest = parsePackageJson(m.text);
      if (manifest) break;
    }
  }

  const frameworks = inferFrameworks(manifest?.dependencies || []);

  const releases12m = releases.filter(
    (r) => r.published_at && r.published_at >= since12m && !r.prerelease,
  );
  const latestRelease = releases12m[0] || releases.find((r) => r.published_at);
  const latestReleaseDays = daysSince(latestRelease?.published_at);

  const onlyIssues = issues.filter((i) => !i.pull_request);
  const closedDurations = onlyIssues
    .filter((i) => i.closed_at)
    .map((i) => (new Date(i.closed_at!).getTime() - new Date(i.created_at).getTime()) / 86400000);
  const openOld = onlyIssues.filter((i) => i.state === 'open' && daysSince(i.created_at)! > 90);
  const openCount = onlyIssues.filter((i) => i.state === 'open').length;

  const humans = contributors.filter((c) => c.type === 'User' && !/\[bot\]$/i.test(c.login));
  const totalContribs = humans.reduce((s, c) => s + c.contributions, 0);
  const topShare =
    humans.length && totalContribs
      ? Math.round((humans[0].contributions / totalContribs) * 100)
      : null;

  const evidence: EvidenceItem[] = [
    ev('meta-stars', 'metadata', 'Stars', repository.stars, 'confirmed', base),
    ev('meta-forks', 'metadata', 'Forks', repository.forks, 'confirmed', base),
    ev(
      'meta-archived',
      'metadata',
      'Archived',
      repository.archived,
      'confirmed',
      `${base}`,
    ),
    ev(
      'meta-language',
      'metadata',
      'Primary language',
      repository.primaryLanguage,
      repository.primaryLanguage ? 'confirmed' : 'not_found',
      `${base}`,
    ),
    ev(
      'meta-pushed',
      'maintenance',
      'Days since last push',
      daysSince(repository.pushedAt),
      repository.pushedAt ? 'confirmed' : 'unavailable',
      `${base}`,
    ),
    ev(
      'maint-commits-90',
      'maintenance',
      'Commits (last 90 days, sample ≤100)',
      commits90.length,
      'confirmed',
      `${base}/commits`,
      commits90.length >= 100 ? 'Sample capped at 100 commits.' : null,
    ),
    ev(
      'maint-commits-180',
      'maintenance',
      'Commits (last 180 days, sample ≤100)',
      commits180.length,
      'confirmed',
      `${base}/commits`,
      commits180.length >= 100 ? 'Sample capped at 100 commits.' : null,
    ),
    ev(
      'maint-releases-12m',
      'maintenance',
      'Releases (last 12 months)',
      releases12m.length,
      releases.length ? 'confirmed' : 'not_found',
      `${base}/releases`,
      releases.length === 0 ? 'No releases found; may be N/A for some repo types.' : null,
    ),
    ev(
      'maint-latest-release',
      'maintenance',
      'Days since latest release',
      latestReleaseDays,
      latestReleaseDays != null ? 'confirmed' : 'not_found',
      `${base}/releases`,
    ),
    ev(
      'gov-license',
      'governance',
      'SPDX License',
      repository.licenseSpdx,
      repository.licenseSpdx ? 'confirmed' : 'not_found',
      `${base}`,
      'License identification only — not legal advice.',
    ),
    ev('gov-readme', 'governance', 'README detected', signals.hasReadme, 'confirmed', base),
    ev(
      'gov-contributing',
      'governance',
      'CONTRIBUTING detected',
      signals.hasContributing,
      'confirmed',
      base,
    ),
    ev('gov-security', 'governance', 'SECURITY policy detected', signals.hasSecurity, 'confirmed', base),
    ev('gov-coc', 'governance', 'Code of Conduct detected', signals.hasCodeOfConduct, 'confirmed', base),
    ev('gov-changelog', 'governance', 'Changelog detected', signals.hasChangelog, 'confirmed', base),
    ev(
      'eng-tests',
      'engineering',
      'Test paths detected',
      signals.hasTests,
      'confirmed',
      base,
      'File-path signal only — not test coverage.',
    ),
    ev(
      'eng-ci',
      'engineering',
      'CI workflows detected',
      signals.hasCi,
      'confirmed',
      base,
      'Workflow presence only — not run success.',
    ),
    ev('eng-lockfile', 'engineering', 'Lockfile detected', signals.hasLockfile, 'confirmed', base),
    ev('eng-types', 'engineering', 'Type config detected', signals.hasTypes, 'confirmed', base),
    ev('eng-lint', 'engineering', 'Lint/format config detected', signals.hasLint, 'confirmed', base),
    ev('eng-manifest', 'engineering', 'Package manifest detected', signals.hasManifest, 'confirmed', base),
    ev(
      'eng-build',
      'engineering',
      'Build/release automation signals',
      signals.hasBuildRelease,
      'confirmed',
      base,
    ),
    ev(
      'comm-contributors',
      'community',
      'Human contributors (sample)',
      humans.length,
      humans.length ? 'confirmed' : 'insufficient',
      `${base}/graphs/contributors`,
      'Top contributors sample; bots excluded when detectable.',
    ),
    ev(
      'comm-top-share',
      'community',
      'Top contributor share % (sample)',
      topShare,
      topShare != null ? 'confirmed' : 'insufficient',
      `${base}/graphs/contributors`,
      'Concentration is not a hard gate.',
    ),
    ev(
      'comm-issue-sample',
      'community',
      'Recent issue sample size',
      onlyIssues.length,
      onlyIssues.length ? 'confirmed' : 'insufficient',
      `${base}/issues`,
      'Recent updated issues sample — not overall close rate.',
    ),
    ev(
      'comm-issue-median-close',
      'community',
      'Median close time (days, sample)',
      median(closedDurations) != null ? Math.round(median(closedDurations)!) : null,
      closedDurations.length ? 'confirmed' : 'insufficient',
      `${base}/issues`,
    ),
    ev(
      'comm-open-old-ratio',
      'community',
      'Open issues older than 90d (in sample)',
      openCount ? openOld.length : null,
      openCount ? 'confirmed' : 'not_applicable',
      `${base}/issues`,
    ),
    ev(
      'sc-engines',
      'supply_chain',
      'engines.node',
      manifest?.enginesNode ?? null,
      manifest?.enginesNode ? 'confirmed' : 'not_found',
      preferredManifests[0] ? `${base}/blob/${repository.defaultBranch}/${preferredManifests[0]}` : base,
    ),
    ev(
      'sc-frameworks',
      'compatibility',
      'Detected frameworks (manifest deps)',
      frameworks.length ? frameworks.join(', ') : null,
      frameworks.length ? 'confirmed' : 'not_found',
      base,
    ),
    ev(
      'tree-paths',
      'engineering',
      'Blob paths in recursive tree',
      paths.length,
      paths.length ? 'confirmed' : 'unavailable',
      base,
      tree.truncated ? 'Git tree response was truncated.' : null,
    ),
  ];

  return {
    repository,
    evidence,
    signals,
    manifest,
    frameworks,
    commits90: commits90.length,
    commits180: commits180.length,
    releases12m: releases12m.length,
    latestReleaseDays,
    issueSampleSize: onlyIssues.length,
    issueMedianCloseDays: median(closedDurations),
    openIssueAgeRatio: openCount ? openOld.length / openCount : null,
    contributorCount: humans.length,
    topContributorShare: topShare,
    treeTruncated: Boolean(tree.truncated),
    pathCount: paths.length,
    languages,
    rateLimit: client.rateLimit,
  };
}
