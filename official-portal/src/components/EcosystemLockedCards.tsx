import { useState } from 'react';
import { Lock, TerminalSquare, Copy, Check } from 'lucide-react';
import type { PortalDisplaySettings } from '../types/portal.ts';
import onekeyVaultImage from '../assets/images/onekey_vault_module_1798550962204.jpg';
import terminalObsidianImage from '../assets/images/terminal_obsidian_module_1798550961377.jpg';

interface EcosystemLockedCardsProps {
  settings: PortalDisplaySettings;
}

const ONEKEY_IMG = onekeyVaultImage;
const TERMINAL_IMG = terminalObsidianImage;

export function EcosystemLockedCards({ settings }: EcosystemLockedCardsProps) {
  const [onekeyImgError, setOnekeyImgError] = useState(false);
  const [terminalImgError, setTerminalImgError] = useState(false);
  const [copied, setCopied] = useState(false);
  const installCommand = 'irm https://raw.githubusercontent.com/yathgamingh-lang/NOT3METQ/main/terminal/install.ps1 | iex';
  const copyInstall = async () => { try { await navigator.clipboard.writeText(installCommand); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); } };

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {/* ONEKEY */}
      <article className="glass-surface group flex flex-col overflow-hidden rounded-2xl transition-colors hover:border-[#d4af37]/30">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0a0a0e]">
          {!onekeyImgError ? (
            <img
              src={ONEKEY_IMG}
              alt="ONEKEY cryptographic hardware module concept"
              referrerPolicy="no-referrer"
              onError={() => setOnekeyImgError(true)}
              className="h-full w-full object-cover opacity-80 transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div
              aria-hidden="true"
              className="h-full w-full bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.18),rgba(10,10,14,1)_70%)]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0f] via-[#0b0b0f]/35 to-transparent" />
          <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between gap-3">
            <span className="shimmer-gold-text text-xs font-semibold tracking-[0.2em]">
              COMING SOON
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#d4d4d8]">
              <Lock className="h-3.5 w-3.5 text-[#ef4444]" aria-hidden="true" />
              <span>Locked</span>
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between p-6">
          <div>
            <h3 className="font-display text-xl font-semibold tracking-tight text-[#f5f5f7]">
              ONEKEY
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#a1a1aa]">
              Unified access and licensing module currently in private development under NOTQSHO.
              This module remains locked until official release.
            </p>
          </div>
          {settings.onekeyLaunchLabel && (
            <p className="mt-4 border-t border-white/[0.08] pt-3 font-mono text-xs text-[#d4af37]">
              Scheduled note: {settings.onekeyLaunchLabel}
            </p>
          )}
        </div>
      </article>

      {/* NOT3METQ TERMINAL */}
      <article className="glass-surface group flex flex-col overflow-hidden rounded-2xl transition-colors hover:border-[#dc2626]/30">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0a0a0e]">
          {!terminalImgError ? (
            <img
              src={TERMINAL_IMG}
              alt="NOT3METQ Terminal anodized compute enclosure concept"
              referrerPolicy="no-referrer"
              onError={() => setTerminalImgError(true)}
              className="h-full w-full object-cover opacity-80 transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div
              aria-hidden="true"
              className="h-full w-full bg-[radial-gradient(circle_at_center,rgba(220,38,38,0.16),rgba(10,10,14,1)_70%)]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0f] via-[#0b0b0f]/35 to-transparent" />
          <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between gap-3">
            <span className="shimmer-gold-text text-xs font-semibold tracking-[0.2em]">
              EARLY ACCESS
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#d4d4d8]">
              <TerminalSquare className="h-3.5 w-3.5 text-[#d4af37]" aria-hidden="true" />
              <span>Installer available</span>
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between p-6">
          <div>
            <h3 className="font-display text-xl font-semibold tracking-tight text-[#f5f5f7]">
              NOT3METQ Terminal
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#a1a1aa]">
              NOT3METQ AI terminal client by Yatharth Shrivastava under NOTQSHO. Includes Gemini-backed AI prompts, portal pairing, diagnostics, update support, and a curated Windows system diagnostics catalogue. The API key stays local.
            </p>
          </div>
          <div className="mt-5 rounded-xl border border-[#d4af37]/25 bg-black/30 p-4">
            <p className="text-xs font-medium text-[#d4af37]">POWERSHELL INSTALL COMMAND</p>
            <code className="mt-2 block break-all text-xs leading-relaxed text-[#e4e4e7]">{installCommand}</code>
            <button type="button" onClick={copyInstall} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#d4af37]/30 px-3 py-2 text-xs text-[#f5d77a] hover:bg-[#d4af37]/10">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy install command'}
            </button>
            <p className="mt-3 text-xs text-[#a1a1aa]">After installation, open CMD and run: not3 setup, not3 pair, not3 commands, not3 status, not3 doctor, then not3. Also available: not3 ask &lt;question&gt;, not3 unpair, and not3 doctor --network. Use not3 update for future updates. Requires Node.js 20+.</p>
            <p className="mt-2 text-xs text-[#fbbf24]">Version 0.4.2: Gemini-backed AI, secure account pairing, connected-device revocation, updater, and 66 curated safe diagnostics. Commands require explicit confirmation; arbitrary shell execution is disabled.</p>
          </div>
          {settings.terminalLaunchLabel && (
            <p className="mt-4 border-t border-white/[0.08] pt-3 font-mono text-xs text-[#d4af37]">
              Scheduled note: {settings.terminalLaunchLabel}
            </p>
          )}
        </div>
      </article>
    </div>
  );
}
