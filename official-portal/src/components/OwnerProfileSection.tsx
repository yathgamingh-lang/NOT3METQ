import { useState } from 'react';
import { ExternalLink, GitBranch, Youtube } from 'lucide-react';
import type { PortalDisplaySettings } from '../types/portal.ts';
import developerMonolithImage from '../assets/images/developer_monolith_bg_1798550961631.jpg';

interface OwnerProfileSectionProps {
  settings: PortalDisplaySettings;
}

const DEVELOPER_BG = developerMonolithImage;
const GITHUB_URL = 'https://github.com/yathgamingh-lang/NOT3METQ';
const YOUTUBE_URL = 'https://youtube.com/@NOWEMPIREOFF';

export function OwnerProfileSection({ settings }: OwnerProfileSectionProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section
      aria-labelledby="developer-profile-heading"
      className="glass-surface relative overflow-hidden rounded-2xl"
    >
      {!imgError && (
        <img
          src={DEVELOPER_BG}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#09090d]/92 via-[#09090d]/82 to-[#09090d]/94" />

      <div className="relative z-10 p-6 sm:p-8 lg:p-10">
        <p className="text-xs font-medium tracking-[0.14em] text-[#d4af37]">
          Owner & Organization
        </p>
        <h2
          id="developer-profile-heading"
          className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#f5f5f7] sm:text-3xl"
        >
          Yatharth Shrivastava
        </h2>
        <p className="mt-1 text-sm text-[#d4d4d8]">
          Founder & Developer · NOTQSHO · Product: NOT3METQ
        </p>

        {settings.ownerBio && (
          <p className="mt-5 max-w-2xl text-sm leading-relaxed text-[#d4d4d8]">
            {settings.ownerBio}
          </p>
        )}

        <dl className="mt-8 grid grid-cols-1 gap-x-8 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-[#a1a1aa]">Developer</dt>
            <dd className="mt-1 font-display text-sm font-medium text-[#f5f5f7]">
              YATHARTH SHRIVASTAVA
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#a1a1aa]">Organization</dt>
            <dd className="mt-1 font-display text-sm font-medium text-[#f5f5f7]">NOTQSHO</dd>
          </div>
          <div>
            <dt className="text-xs text-[#a1a1aa]">Product</dt>
            <dd className="mt-1 font-display text-sm font-medium text-[#f5f5f7]">NOT3METQ</dd>
          </div>
        </dl>

        {settings.ownerContactEmail && (
          <p className="mt-5 text-xs text-[#a1a1aa]">
            Official contact:{' '}
            <a
              href={`mailto:${settings.ownerContactEmail}`}
              className="text-[#f5c542] hover:underline"
            >
              {settings.ownerContactEmail}
            </a>
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-5 py-2.5 text-sm font-medium text-[#f5f5f7] whitespace-nowrap transition-colors hover:border-[#d4af37]/50 hover:bg-white/[0.09]"
          >
            <GitBranch className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
            <span>Official GitHub Repository</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#a1a1aa]" aria-hidden="true" />
          </a>

          <a
            href={YOUTUBE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#dc2626]/35 bg-[#dc2626]/10 px-5 py-2.5 text-sm font-medium text-[#fecaca] whitespace-nowrap transition-colors hover:border-[#ef4444]/60 hover:bg-[#dc2626]/20"
          >
            <Youtube className="h-4 w-4 text-[#ef4444]" aria-hidden="true" />
            <span>YouTube Channel (@NOWEMPIREOFF)</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#fca5a5]" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
