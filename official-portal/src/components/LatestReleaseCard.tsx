import { useState } from 'react';
import { Download, ExternalLink, GitBranch, RefreshCw } from 'lucide-react';
import { formatBytes, formatDate } from '../lib/api.ts';
import type { GitHubReleaseInfo, PortalDisplaySettings } from '../types/portal.ts';

interface LatestReleaseCardProps {
  release: GitHubReleaseInfo | null;
  displaySettings: PortalDisplaySettings;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  expanded?: boolean;
}

const OFFICIAL_REPO = 'https://github.com/yathgamingh-lang/NOT3METQ';
const OFFICIAL_RELEASE = 'https://github.com/yathgamingh-lang/NOT3METQ/releases/latest';
const HERO_BG = '/src/assets/images/hero_not3metq_portal_1798550957871.jpg';

export function LatestReleaseCard({
  release,
  displaySettings,
  loading,
  error,
  onRefresh,
  expanded = false,
}: LatestReleaseCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const downloadHref = release?.releasePageUrl || OFFICIAL_RELEASE;
  const repoHref = release?.repoUrl || OFFICIAL_REPO;

  return (
    <section
      aria-labelledby="latest-release-heading"
      className="glass-surface-gold relative overflow-hidden rounded-2xl"
    >
      {/* Subtle architectural banner backdrop */}
      {!imgFailed && (
        <img
          src={HERO_BG}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0a0906]/95 via-[#0a0906]/85 to-[#0a0906]/70" />

      <div className="relative z-10 p-6 sm:p-8 lg:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.14em] text-[#d4af37]">
              Official Distribution
            </p>
            <h2
              id="latest-release-heading"
              className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#f5f5f7] sm:text-3xl"
            >
              Latest NOT3METQ Release
            </h2>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh release metadata"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/12 bg-black/40 px-3.5 py-2 text-xs font-medium text-[#d4d4d8] whitespace-nowrap transition-colors hover:border-[#d4af37]/50 hover:text-[#f5f5f7] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-[#d4af37]' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {displaySettings.customBannerNote && (
          <p className="mt-4 max-w-2xl rounded-xl border border-[#d4af37]/25 bg-[#d4af37]/[0.08] px-4 py-2.5 text-sm text-[#fef3c7]">
            {displaySettings.customBannerNote}
          </p>
        )}

        <div className="mt-6">
          {loading && !release ? (
            <div className="space-y-3 py-2" aria-live="polite">
              <div className="h-5 w-48 animate-pulse rounded bg-white/10" />
              <div className="h-4 w-80 max-w-full animate-pulse rounded bg-white/5" />
            </div>
          ) : release?.available ? (
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#d4d4d8]">
                <span className="font-mono font-medium text-[#f5c542] tabular-nums">
                  {release.tagName || release.name || 'Latest Release'}
                </span>
                {release.publishedAt && (
                  <>
                    <span aria-hidden="true" className="text-[#52525b]">
                      ·
                    </span>
                    <span className="font-mono text-xs text-[#a1a1aa] tabular-nums">
                      Released {formatDate(release.publishedAt)}
                    </span>
                  </>
                )}
                {release.prerelease && (
                  <>
                    <span aria-hidden="true" className="text-[#52525b]">
                      ·
                    </span>
                    <span className="text-xs font-medium text-[#fca5a5]">Pre-release</span>
                  </>
                )}
              </div>

              {displaySettings.showNotesPreview && release.body && (
                <p
                  className={`mt-4 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-[#d4d4d8] ${
                    expanded ? '' : 'line-clamp-4'
                  }`}
                >
                  {release.body}
                </p>
              )}

              {displaySettings.showAssets && release.assets.length > 0 && (
                <div className="mt-6 border-t border-white/10 pt-5">
                  <p className="mb-3 text-xs font-medium text-[#a1a1aa]">
                    Available Downloads ({release.assets.length})
                  </p>
                  <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/10 bg-black/40">
                    {release.assets.map((asset) => (
                      <div
                        key={asset.name}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono text-xs text-[#f5f5f7] sm:text-sm">
                            {asset.name}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-[#a1a1aa] tabular-nums">
                            {formatBytes(asset.size)} · {asset.downloadCount} downloads
                          </p>
                        </div>
                        <a
                          href={asset.browserDownloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#d4af37]/35 px-3 py-1.5 text-xs font-medium text-[#f5c542] whitespace-nowrap transition-colors hover:bg-[#d4af37]/15"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Get File</span>
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="max-w-2xl rounded-xl border border-white/10 bg-black/40 px-5 py-4">
              <p className="text-sm font-medium text-[#f5f5f7]">
                Official release details could not be loaded automatically
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1aa]">
                {error ||
                  release?.reason ||
                  'Visit the official GitHub releases page directly for authentic downloads and release notes. NOT3METQ never displays unverified or placeholder version numbers.'}
              </p>
            </div>
          )}
        </div>

        {/* Primary & Secondary CTAs */}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <a
            href={downloadHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-gold-glow inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl px-7 py-3 text-sm font-semibold whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download Latest Version</span>
          </a>

          <a
            href={repoHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.04] px-6 py-3 text-sm font-medium text-[#f5f5f7] whitespace-nowrap transition-colors hover:border-white/30 hover:bg-white/[0.09]"
          >
            <GitBranch className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
            <span>View Source Code</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#a1a1aa]" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
