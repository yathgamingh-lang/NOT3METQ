import { useMemo, useState } from 'react';
import { authFetch } from '../lib/firebase.ts';

const SCOPE_LABELS: Record<string, string> = {
  'not3metq.profile.read': 'Read your own NOT3METQ profile and membership status',
  'not3metq.integrations.read': 'View your connected integration names and granted scopes (never provider tokens)',
};

export function OAuthConsent() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const clientId = params.get('client_id') ?? '';
  const clientName = params.get('client_name') ?? 'ChatGPT-compatible MCP client';
  const redirectUri = params.get('redirect_uri') ?? '';
  const state = params.get('state') ?? '';
  const scope = params.get('scope') ?? '';
  const codeChallenge = params.get('code_challenge') ?? '';
  const requestedScopes = scope.split(/\s+/).filter(Boolean);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const valid = Boolean(clientId && redirectUri && state.length >= 16 && codeChallenge &&
    requestedScopes.length > 0 && requestedScopes.every((item) => Boolean(SCOPE_LABELS[item])));

  const decide = async (approve: boolean) => {
    if (!valid || busy) return;
    setBusy(true); setError('');
    try {
      const endpoint = approve ? '/api/oauth/approve' : '/api/oauth/deny';
      const payload = approve
        ? { client_id: clientId, redirect_uri: redirectUri, state, scope, code_challenge: codeChallenge }
        : { client_id: clientId, redirect_uri: redirectUri, state };
      const response = await authFetch(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      const result = await response.json() as { redirect_url?: string; error?: string; error_description?: string };
      if (!response.ok || !result.redirect_url) throw new Error(result.error_description || result.error || 'Could not complete this authorization.');
      window.location.assign(result.redirect_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authorization failed. Please try again.');
      setBusy(false);
    }
  };

  return <main className="relative z-10 flex min-h-screen items-center justify-center bg-[#060608] px-5 py-12 text-[#f5f5f7]">
    <section className="glass-surface w-full max-w-xl rounded-3xl border border-[#d4af37]/20 p-7 shadow-2xl sm:p-9">
      <div className="mb-7 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-black text-sm font-black tracking-tight text-white">N</div>
        <div><p className="text-xs font-semibold tracking-[0.22em] text-[#d4af37]">NOT3METQ</p><p className="text-xs text-[#a1a1aa]">Secure account connection</p></div>
      </div>
      <h1 className="font-display text-2xl font-semibold">Connect your account?</h1>
      <p className="mt-2 text-sm leading-6 text-[#a1a1aa]">{clientName} is requesting access to your NOT3METQ account. Review each permission before approving.</p>
      {valid ? <>
        <div className="mt-6 rounded-xl border border-white/10 bg-black/25 p-4">
          <p className="text-xs text-[#a1a1aa]">Registered client ID</p>
          <p className="mt-1 break-all font-mono text-xs text-[#f5f5f7]">{clientId}</p>
        </div>
        <div className="mt-5 space-y-3">
          <p className="text-sm font-semibold">Requested permissions</p>
          {requestedScopes.map((item) => <div key={item} className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-3"><span className="mt-0.5 text-[#d4af37]">✓</span><div><p className="text-sm font-medium">{item}</p><p className="mt-1 text-xs leading-5 text-[#a1a1aa]">{SCOPE_LABELS[item]}</p></div></div>)}
        </div>
        <p className="mt-5 text-xs leading-5 text-[#a1a1aa]">Access is limited to the permissions listed above, expires after one hour, and can be revoked. Your Firebase credentials, MFA secrets, recovery codes, and provider tokens are not shared.</p>
      </> : <p className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">This authorization request is incomplete or contains unsupported permissions. Return to the requesting app and try again.</p>}
      {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button disabled={!valid || busy} onClick={() => void decide(false)} className="min-h-11 rounded-xl border border-white/15 px-5 text-sm text-[#d4d4d8] disabled:opacity-50">Deny</button>
        <button disabled={!valid || busy} onClick={() => void decide(true)} className="btn-gold-glow min-h-11 rounded-xl px-5 text-sm font-semibold disabled:opacity-50">{busy ? 'Processing…' : 'Approve access'}</button>
      </div>
    </section>
  </main>;
}
