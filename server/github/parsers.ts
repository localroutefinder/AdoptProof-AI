export interface DetectedSignals {
  hasReadme: boolean;
  hasContributing: boolean;
  hasSecurity: boolean;
  hasCodeOfConduct: boolean;
  hasChangelog: boolean;
  hasSupport: boolean;
  hasLicenseFile: boolean;
  hasTests: boolean;
  hasCi: boolean;
  hasLockfile: boolean;
  hasTypes: boolean;
  hasLint: boolean;
  hasManifest: boolean;
  hasBuildRelease: boolean;
  manifestPaths: string[];
  lockfilePaths: string[];
  testPaths: string[];
  ciPaths: string[];
}

const TEST_PATH =
  /(^|\/)(__tests__|tests?|spec)(\/|$)|(\.|\/)(test|spec)\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java)$/i;
const CI_PATH =
  /(^|\/)\.github\/workflows\/.+\.ya?ml$|(^|\/)\.gitlab-ci\.ya?ml$|(^|\/)\.circleci\/|(^|\/)azure-pipelines\.ya?ml$/i;
const LOCKFILE =
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb|Cargo\.lock|poetry\.lock|Pipfile\.lock|go\.sum|composer\.lock)$/i;
const MANIFEST =
  /(^|\/)(package\.json|Cargo\.toml|go\.mod|pyproject\.toml|requirements\.txt|composer\.json|Gemfile|pom\.xml)$/i;
const TYPES =
  /(^|\/)(tsconfig.*\.json|.*\.d\.ts$|types?\/)/i;
const LINT =
  /(^|\/)(\.eslintrc|eslint\.config\.|prettier\.config|\.prettierrc|biome\.json|ruff\.toml|\.editorconfig)/i;
const BUILD_RELEASE =
  /(^|\/)(\.github\/workflows\/(release|publish)|Dockerfile|Makefile|turbo\.json|nx\.json|vite\.config|rollup\.config|webpack\.config)/i;
const README = /(^|\/)readme(\.[a-z0-9]+)?$/i;
const CONTRIBUTING = /(^|\/)contributing(\.[a-z0-9]+)?$/i;
const SECURITY = /(^|\/)security(\.[a-z0-9]+)?$/i;
const COC = /(^|\/)(code[_-]of[_-]conduct)(\.[a-z0-9]+)?$/i;
const CHANGELOG = /(^|\/)(changelog|changes|history)(\.[a-z0-9]+)?$/i;
const SUPPORT = /(^|\/)(support|maintenance)(\.[a-z0-9]+)?$/i;
const LICENSE = /(^|\/)(license|licence|copying)(\.[a-z0-9]+)?$/i;

export function detectSignals(paths: string[]): DetectedSignals {
  const normalized = paths.map((p) => p.replace(/\\/g, '/'));

  // Avoid false positives: contest, history filenames without test dir
  const filteredTests = normalized.filter((p) => {
    const base = p.split('/').pop() || '';
    if (/contest|history/i.test(base) && !/(\.|_)(test|spec)\./i.test(base)) return false;
    return TEST_PATH.test(p);
  });

  const ciPaths = normalized.filter((p) => CI_PATH.test(p));
  const lockfilePaths = normalized.filter((p) => LOCKFILE.test(p));
  const manifestPaths = normalized.filter((p) => MANIFEST.test(p));

  return {
    hasReadme: normalized.some((p) => README.test(p)),
    hasContributing: normalized.some((p) => CONTRIBUTING.test(p)),
    hasSecurity: normalized.some((p) => SECURITY.test(p)),
    hasCodeOfConduct: normalized.some((p) => COC.test(p)),
    hasChangelog: normalized.some((p) => CHANGELOG.test(p)),
    hasSupport: normalized.some((p) => SUPPORT.test(p)),
    hasLicenseFile: normalized.some((p) => LICENSE.test(p)),
    hasTests: filteredTests.length > 0,
    hasCi: ciPaths.length > 0,
    hasLockfile: lockfilePaths.length > 0,
    hasTypes: normalized.some((p) => TYPES.test(p)),
    hasLint: normalized.some((p) => LINT.test(p)),
    hasManifest: manifestPaths.length > 0,
    hasBuildRelease: normalized.some((p) => BUILD_RELEASE.test(p)),
    manifestPaths: manifestPaths.slice(0, 20),
    lockfilePaths: lockfilePaths.slice(0, 10),
    testPaths: filteredTests.slice(0, 30),
    ciPaths: ciPaths.slice(0, 20),
  };
}

export interface ManifestSignals {
  enginesNode?: string;
  dependencies: string[];
  peerDependencies: string[];
  hasTypesField: boolean;
  packageName?: string;
  packageManager?: string;
}

export function parsePackageJson(raw: string): ManifestSignals | null {
  try {
    const pkg = JSON.parse(raw) as {
      name?: string;
      engines?: { node?: string };
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      types?: string;
      typings?: string;
      packageManager?: string;
    };
    const deps = {
      ...pkg.dependencies,
      ...pkg.devDependencies,
      ...pkg.peerDependencies,
    };
    return {
      enginesNode: pkg.engines?.node,
      dependencies: Object.keys(deps || {}),
      peerDependencies: Object.keys(pkg.peerDependencies || {}),
      hasTypesField: Boolean(pkg.types || pkg.typings),
      packageName: pkg.name,
      packageManager: pkg.packageManager?.split('@')[0],
    };
  } catch {
    return null;
  }
}

export function inferFrameworks(deps: string[]): string[] {
  const found: string[] = [];
  const map: Record<string, string> = {
    react: 'React',
    'react-dom': 'React',
    next: 'Next.js',
    vue: 'Vue',
    nuxt: 'Nuxt',
    svelte: 'Svelte',
    '@angular/core': 'Angular',
    express: 'Express',
    fastify: 'Fastify',
    hono: 'Hono',
    nestjs: 'NestJS',
    '@nestjs/core': 'NestJS',
  };
  for (const [dep, name] of Object.entries(map)) {
    if (deps.includes(dep) && !found.includes(name)) found.push(name);
  }
  return found;
}
