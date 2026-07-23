import { createHash } from 'node:crypto';
import { AppError } from '../errors.ts';

const GITHUB_API = 'https://api.github.com';
const API_VERSION = '2026-03-10';

export interface ParsedRepo {
  owner: string;
  repo: string;
}

export function parseGitHubRepoUrl(input: string): ParsedRepo {
  const trimmed = input.trim();
  let pathname = trimmed;

  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      if (url.hostname !== 'github.com' && url.hostname !== 'www.github.com') {
        throw new AppError(400, 'INVALID_INPUT', 'Only github.com repository URLs are supported.');
      }
      pathname = url.pathname;
    } else if (trimmed.startsWith('github.com/') || trimmed.startsWith('www.github.com/')) {
      pathname = trimmed.replace(/^www\./, '').replace(/^github\.com/, '');
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(400, 'INVALID_INPUT', 'Invalid repository URL.');
  }

  const parts = pathname
    .replace(/^\//, '')
    .replace(/\.git$/, '')
    .split('/')
    .filter(Boolean);

  if (parts.length !== 2) {
    throw new AppError(
      400,
      'INVALID_INPUT',
      'Repository URL must be in the form https://github.com/{owner}/{repo}.',
    );
  }

  const [owner, repo] = parts;
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) {
    throw new AppError(400, 'INVALID_INPUT', 'Invalid owner or repository name.');
  }

  return { owner, repo };
}

export function hashContext(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
}

export interface GitHubRateLimit {
  remaining: number | null;
  resetAt: string | null;
}

export class GitHubClient {
  private token: string | undefined;
  rateLimit: GitHubRateLimit = { remaining: null, resetAt: null };

  constructor(token?: string) {
    this.token = token || process.env.GITHUB_TOKEN;
  }

  private headers(extra?: Record<string, string>): Record<string, string> {
    const h: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': API_VERSION,
      'User-Agent': 'AdoptProof-AI',
      ...extra,
    };
    if (this.token) {
      h.Authorization = `Bearer ${this.token}`;
    }
    return h;
  }

  private updateRateLimit(res: Response) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    const reset = res.headers.get('x-ratelimit-reset');
    this.rateLimit = {
      remaining: remaining != null ? Number(remaining) : this.rateLimit.remaining,
      resetAt: reset
        ? new Date(Number(reset) * 1000).toISOString()
        : this.rateLimit.resetAt,
    };
  }

  async getJson<T>(
    path: string,
    options?: { query?: Record<string, string | number | undefined>; accept?: string },
  ): Promise<T> {
    const url = new URL(`${GITHUB_API}${path}`);
    if (options?.query) {
      for (const [k, v] of Object.entries(options.query)) {
        if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(url, {
        headers: this.headers(options?.accept ? { Accept: options.accept } : undefined),
        signal: controller.signal,
      });
      this.updateRateLimit(res);

      if (res.status === 404) {
        throw new AppError(404, 'REPOSITORY_NOT_FOUND', 'Repository not found or is private.');
      }
      if (res.status === 403) {
        const body = await res.text();
        if (body.toLowerCase().includes('rate limit') || res.headers.get('x-ratelimit-remaining') === '0') {
          const retry = Number(res.headers.get('retry-after') || 60);
          throw new AppError(429, 'GITHUB_RATE_LIMITED', 'GitHub API rate limit exceeded.', retry);
        }
        throw new AppError(403, 'REPOSITORY_FORBIDDEN', 'Repository access denied.');
      }
      if (res.status === 429) {
        const retry = Number(res.headers.get('retry-after') || 60);
        throw new AppError(429, 'GITHUB_RATE_LIMITED', 'GitHub API rate limit exceeded.', retry);
      }
      if (!res.ok) {
        throw new AppError(502, 'UPSTREAM_ERROR', `GitHub API error (${res.status}).`);
      }
      if (res.status === 204) return null as T;
      return (await res.json()) as T;
    } catch (err) {
      if (err instanceof AppError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AppError(502, 'UPSTREAM_ERROR', 'GitHub request timed out.');
      }
      throw new AppError(502, 'UPSTREAM_ERROR', 'Failed to reach GitHub API.');
    } finally {
      clearTimeout(timer);
    }
  }

  async getText(path: string): Promise<string | null> {
    const url = new URL(`${GITHUB_API}${path}`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, {
        headers: this.headers({ Accept: 'application/vnd.github.raw+json' }),
        signal: controller.signal,
      });
      this.updateRateLimit(res);
      if (res.status === 404) return null;
      if (!res.ok) return null;
      return await res.text();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}

export async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const current = index++;
      results[current] = await fn(items[current]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}
