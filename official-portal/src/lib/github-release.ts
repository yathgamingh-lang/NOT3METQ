import { OFFICIAL_RELEASE_URL, OFFICIAL_REPO_URL } from './validation.ts';

export interface ReleaseAsset {
  name: string;
  size: number;
  downloadCount: number;
  browserDownloadUrl: string;
  contentType: string;
}

export interface GitHubReleaseInfo {
  available: boolean;
  repoUrl: string;
  releasePageUrl: string;
  tagName?: string;
  name?: string;
  publishedAt?: string;
  body?: string;
  prerelease?: boolean;
  assets: ReleaseAsset[];
  reason?: string;
  fetchedAt: string;
}

const GITHUB_API_LATEST_URL =
  'https://api.github.com/repos/yathgamingh-lang/NOT3METQ/releases/latest';

let cachedRelease: { data: GitHubReleaseInfo; expiresAt: number } | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;

interface RawGitHubAsset {
  name?: unknown;
  size?: unknown;
  download_count?: unknown;
  browser_download_url?: unknown;
  content_type?: unknown;
}

interface RawGitHubRelease {
  tag_name?: unknown;
  name?: unknown;
  published_at?: unknown;
  body?: unknown;
  html_url?: unknown;
  prerelease?: unknown;
  assets?: unknown;
}

function isAllowedGitHubDownloadUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'github.com' ||
        parsed.hostname === 'objects.githubusercontent.com' ||
        parsed.hostname.endsWith('.githubusercontent.com'))
    );
  } catch {
    return false;
  }
}

export async function fetchLatestGitHubRelease(forceRefresh = false): Promise<GitHubReleaseInfo> {
  const now = Date.now();
  if (!forceRefresh && cachedRelease && cachedRelease.expiresAt > now) {
    return cachedRelease.data;
  }

  const fetchedAt = new Date().toISOString();
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'NOT3METQ-Official-Portal/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  const token = process.env['GITHUB_TOKEN']?.trim();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(GITHUB_API_LATEST_URL, {
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (response.status === 404) {
      const info: GitHubReleaseInfo = {
        available: false,
        repoUrl: OFFICIAL_REPO_URL,
        releasePageUrl: OFFICIAL_RELEASE_URL,
        assets: [],
        reason: 'No published release is currently available on GitHub.',
        fetchedAt,
      };
      cachedRelease = { data: info, expiresAt: now + CACHE_TTL_MS };
      return info;
    }

    if (!response.ok) {
      const info: GitHubReleaseInfo = {
        available: false,
        repoUrl: OFFICIAL_REPO_URL,
        releasePageUrl: OFFICIAL_RELEASE_URL,
        assets: [],
        reason: `GitHub release metadata is temporarily unavailable (HTTP ${response.status}).`,
        fetchedAt,
      };
      cachedRelease = { data: info, expiresAt: now + 60 * 1000 };
      return info;
    }

    const raw = (await response.json()) as RawGitHubRelease;
    const rawAssets = Array.isArray(raw.assets) ? (raw.assets as RawGitHubAsset[]) : [];
    const assets: ReleaseAsset[] = rawAssets
      .filter((a): a is RawGitHubAsset => typeof a === 'object' && a !== null)
      .map((a) => {
        const url = typeof a.browser_download_url === 'string' ? a.browser_download_url : '';
        return {
          name: typeof a.name === 'string' ? a.name : 'Asset',
          size: typeof a.size === 'number' && Number.isFinite(a.size) ? a.size : 0,
          downloadCount:
            typeof a.download_count === 'number' && Number.isFinite(a.download_count)
              ? a.download_count
              : 0,
          browserDownloadUrl: isAllowedGitHubDownloadUrl(url) ? url : OFFICIAL_RELEASE_URL,
          contentType: typeof a.content_type === 'string' ? a.content_type : 'application/octet-stream',
        };
      });

    const htmlUrl =
      typeof raw.html_url === 'string' && isAllowedGitHubDownloadUrl(raw.html_url)
        ? raw.html_url
        : OFFICIAL_RELEASE_URL;

    const info: GitHubReleaseInfo = {
      available: true,
      repoUrl: OFFICIAL_REPO_URL,
      releasePageUrl: htmlUrl,
      tagName: typeof raw.tag_name === 'string' ? raw.tag_name : undefined,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : undefined,
      publishedAt: typeof raw.published_at === 'string' ? raw.published_at : undefined,
      body: typeof raw.body === 'string' ? raw.body.slice(0, 2000) : undefined,
      prerelease: Boolean(raw.prerelease),
      assets,
      fetchedAt,
    };

    cachedRelease = { data: info, expiresAt: now + CACHE_TTL_MS };
    return info;
  } catch {
    const info: GitHubReleaseInfo = {
      available: false,
      repoUrl: OFFICIAL_REPO_URL,
      releasePageUrl: OFFICIAL_RELEASE_URL,
      assets: [],
      reason: 'Could not reach the GitHub API right now. Use the official release link below.',
      fetchedAt,
    };
    cachedRelease = { data: info, expiresAt: now + 60 * 1000 };
    return info;
  }
}
