import { useEffect, useState } from 'react';
import { Link2, Loader2, ShieldCheck } from 'lucide-react';
import { connectIntegrationApi, disconnectIntegrationApi, fetchIntegrationStatusApi, refreshIntegrationApi } from '../lib/api.ts';

interface ProviderStatus {
  provider: string;
  configured: boolean;
  missing: string[];
  status: string;
}
interface IntegrationStatus {
  sharedSecurityReady: boolean;
  providers: ProviderStatus[];
  note: string;
  connections?: Array<{ provider: string; accountLabel: string | null; scopes?: string | null; expiresAt: string | null; updatedAt: string }>;
}

const YOUTUBE_MANAGE_SCOPE = 'https://www.googleapis.com/auth/youtube';
const YOUTUBE_EDIT_SCOPE = 'https://www.googleapis.com/auth/youtube.force-ssl';
const LABELS: Record<string, string> = {
  meta: 'Instagram + Facebook (Meta)',
  x: 'X',
  google: 'Google',
  github: 'GitHub',
};

export function SocialIntegrations() {
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyProvider, setBusyProvider] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchIntegrationStatusApi()
      .then((value) => { if (active) setStatus(value); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load integration setup.');
      });
    return () => { active = false; };
  }, []);

  async function connect(provider: string) {
    setBusyProvider(provider);
    setError(null);
    try {
      const result = await connectIntegrationApi(provider);
      const destination = new URL(result.authorizationUrl);
      const allowedHosts = provider === 'google' ? ['accounts.google.com'] : provider === 'github' ? ['github.com'] : [];
      if (destination.protocol !== 'https:' || !allowedHosts.includes(destination.hostname)) {
        throw new Error('Provider returned an unexpected authorization destination.');
      }
      window.location.assign(destination.toString());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to start provider authorization.');
      setBusyProvider(null);
    }
  }

  async function refresh(provider: string) {
    setBusyProvider(provider);
    setError(null);
    try {
      await refreshIntegrationApi(provider);
      setStatus(await fetchIntegrationStatusApi());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to refresh provider authorization.');
    } finally {
      setBusyProvider(null);
    }
  }

  async function disconnect(provider: string) {
    if (!window.confirm(`Disconnect ${LABELS[provider] ?? provider} from NOT3METQ?`)) return;
    setBusyProvider(provider);
    setError(null);
    try {
      await disconnectIntegrationApi(provider);
      setStatus(await fetchIntegrationStatusApi());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to disconnect account.');
    } finally {
      setBusyProvider(null);
    }
  }

  return (
    <section className="glass-surface rounded-2xl p-6 sm:p-8">
      <div className="flex items-center gap-2.5">
        <Link2 className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
        <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">Account Integrations</h3>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[#a1a1aa]">
        Configure provider OAuth credentials in hosting Environment Variables. This panel never displays secrets.
      </p>
      {error && <p className="mt-4 text-xs text-[#fca5a5]">{error}</p>}
      {!status && !error && <p className="mt-4 flex items-center gap-2 text-xs text-[#a1a1aa]"><Loader2 className="h-3.5 w-3.5 animate-spin" />Checking server configuration…</p>}
      {status && (
        <div className="mt-5 space-y-4">
          {status.providers.filter((provider) => provider.provider === 'google' || provider.provider === 'github').map((provider) => {
            const connection = status.connections?.find((item) => item.provider === provider.provider);
            const googleScopes = connection?.scopes?.split(/[\s,]+/) ?? [];
            const youtubePermissionGranted = googleScopes.includes(YOUTUBE_MANAGE_SCOPE) || googleScopes.includes(YOUTUBE_EDIT_SCOPE);
            const youtubeChannelVerified = Boolean(connection?.accountLabel?.startsWith('YouTube: '));
            const googleAccountLabel = connection?.accountLabel?.includes(' · Google: ')
              ? connection.accountLabel.split(' · Google: ')[1]
              : connection?.accountLabel;
            const youtubeChannelLabel = youtubeChannelVerified
              ? connection?.accountLabel?.split(' · Google: ')[0]
              : null;
            return (
              <div key={provider.provider} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#f5f5f7]">{LABELS[provider.provider] ?? provider.provider}</p>
                  <span className={connection ? 'text-xs text-emerald-300' : 'text-xs text-[#f5c542]'}>
                    {connection ? 'Google account connected' : provider.configured ? 'Ready to connect' : 'Setup required'}
                  </span>
                </div>
                {provider.missing.length > 0 && (
                  <p className="mt-2 break-words text-[11px] leading-relaxed text-[#a1a1aa]">
                    Add: {provider.missing.join(', ')}
                  </p>
                )}
                {provider.provider === 'google' && (
                  <div className="mt-3 rounded-lg border border-white/10 bg-white/[0.03] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#d4d4d8]">Google account</span>
                      <span className={connection ? 'text-emerald-300' : 'text-[#f5c542]'}>{connection ? 'Connected' : 'Not connected'}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#d4d4d8]">YouTube channel access</span>
                      <span className={youtubeChannelVerified ? 'text-emerald-300' : 'text-[#f5c542]'}>
                        {youtubeChannelVerified ? 'Verified · channel found' : youtubePermissionGranted ? 'Management permission granted · channel not verified' : 'Management permission not confirmed'}
                      </span>
                    </div>
                    {connection && <p className="mt-2 text-[11px] text-[#a1a1aa]">Google account: {googleAccountLabel || 'Authorized account'}</p>}
                    {youtubeChannelVerified && <p className="mt-1 text-[11px] text-[#a1a1aa]">{youtubeChannelLabel}</p>}
                  </div>
                )}
                {provider.provider === 'github' && connection && (
                  <p className="mt-2 text-[11px] text-[#a1a1aa]">Connected as {connection.accountLabel || 'Authorized account'}</p>
                )}
                {connection && (
                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                    {provider.provider === 'google' && (
                      <button
                        type="button"
                        onClick={() => void refresh(provider.provider)}
                        disabled={busyProvider === provider.provider}
                        className="rounded-lg border border-[#d4af37]/30 px-3 py-1.5 text-[11px] text-[#f5d77a] transition hover:bg-[#d4af37]/10 disabled:opacity-50"
                      >
                        {busyProvider === provider.provider ? 'Working…' : 'Refresh access'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void disconnect(provider.provider)}
                      disabled={busyProvider === provider.provider}
                      className="rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#d4d4d8] transition hover:bg-white/10 disabled:opacity-50"
                    >
                      {busyProvider === provider.provider ? 'Working…' : 'Disconnect'}
                    </button>
                  </div>
                )}
                {provider.configured && (!connection || provider.provider === 'google') && (
                  <button
                    type="button"
                    onClick={() => void connect(provider.provider)}
                    disabled={busyProvider === provider.provider}
                    className="mt-3 inline-flex items-center rounded-lg border border-[#d4af37]/40 bg-[#d4af37]/10 px-3 py-2 text-xs font-medium text-[#f5d77a] transition hover:bg-[#d4af37]/20 focus:outline-none focus:ring-2 focus:ring-[#d4af37] disabled:opacity-50"
                  >
                    {busyProvider === provider.provider ? 'Starting…' : connection && provider.provider === 'google' ? 'Reconnect · update YouTube permissions' : 'Connect account'}
                  </button>
                )}
              </div>
            );
          })}
          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-[#a1a1aa]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d4af37]" />
            {status.note} YouTube channel verification means the authorized Google token successfully found a channel. OAuth permissions are configured, but channel-management API actions are not exposed in this portal yet.
          </p>
        </div>
      )}
    </section>
  );
}
