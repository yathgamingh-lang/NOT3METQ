import { useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

type Scope = 'not3metq.profile.read' | 'not3metq.integrations.read' | 'google.profile.read' | 'github.profile.read' | 'youtube.channel.read' | 'youtube.videos.read' | 'youtube.videos.write' | 'youtube.analytics.read' | 'youtube.playlists.read' | 'youtube.comments.read';
type KeyRow = { id: number; name: string; keyPrefix: string; scopes: Scope[]; status: string; lastUsedAt: string | null; createdAt: string; revokedAt: string | null };
type ConnectedApp = { id: number; clientId: string; clientName: string; scopes: string; createdAt: string; expiresAt: string; revokedAt: string | null };
const ALL_SCOPES: Array<{ id: Scope; label: string; detail: string }> = [
  { id: 'not3metq.profile.read', label: 'NOT3METQ account read', detail: 'Allow the connector to read your own portal profile and membership status.' },
  { id: 'not3metq.integrations.read', label: 'NOT3METQ integrations read', detail: 'Allow the connector to list your connected providers and granted scopes; never exposes provider tokens.' },
  { id: 'google.profile.read', label: 'Google profile read', detail: 'Read your connected Google identity.' },
  { id: 'github.profile.read', label: 'GitHub profile read', detail: 'Read your connected GitHub profile; no repository write access.' },
  { id: 'youtube.channel.read', label: 'YouTube channel read', detail: 'Read your connected YouTube channel.' },
  { id: 'youtube.videos.read', label: 'YouTube videos read', detail: 'List your channel uploads and metadata.' },
  { id: 'youtube.videos.write', label: 'YouTube video write', detail: 'Edit video metadata; visibility changes require a second confirmation.' },
  { id: 'youtube.analytics.read', label: 'YouTube analytics read', detail: 'Read supported channel analytics for a date range.' },
  { id: 'youtube.playlists.read', label: 'YouTube playlists read', detail: 'List your connected channel playlists.' },
  { id: 'youtube.comments.read', label: 'YouTube comments read', detail: 'Read comment threads on your own videos.' },
];
async function json<T>(res: Response): Promise<T> {
  const raw = await res.text();
  let data: (T & { error?: string }) | null = null;
  try { data = raw ? JSON.parse(raw) as T & { error?: string } : null; } catch { /* handled below with status and content type */ }
  if (!res.ok) {
    const detail = data?.error || (raw && raw.length < 240 ? raw.replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim() : '');
    throw new Error(detail ? `Developer API request failed (HTTP ${res.status}): ${detail}` : `Developer API request failed (HTTP ${res.status}). Check the API route and server logs.`);
  }
  if (!data) throw new Error(`Developer API returned an invalid response (HTTP ${res.status}, ${res.headers.get('content-type') || 'unknown content type'}).`);
  return data;
}
export function DeveloperApiSection() {
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [connectedApps, setConnectedApps] = useState<ConnectedApp[]>([]);
  const [name, setName] = useState('My AI Studio project');
  const [scopes, setScopes] = useState<Scope[]>(['not3metq.profile.read']);
  const [newSecret, setNewSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const load = async () => { try { const keyData = await json<{ keys: KeyRow[] }>(await authFetch('/api/developer/keys')); setKeys(keyData.keys); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load keys.'); } try { const appData = await json<{ connections: ConnectedApp[] }>(await authFetch('/api/oauth/connections')); setConnectedApps(appData.connections); } catch { setConnectedApps([]); } };
  useEffect(() => { void load(); }, []);
  const create = async () => {
    setBusy(true); setError(''); setNewSecret('');
    try { const data = await json<{ key: { secret: string } }>(await authFetch('/api/developer/keys', { method: 'POST', body: JSON.stringify({ name, scopes }) })); setNewSecret(data.key.secret); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to create key.'); }
    finally { setBusy(false); }
  };
  const revoke = async (id: number) => {
    if (!window.confirm('Revoke this API key? Any project using it will stop working.')) return;
    setBusy(true); setError('');
    try { await json(await authFetch('/api/developer/keys/' + id, { method: 'DELETE' })); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to revoke key.'); }
    finally { setBusy(false); }
  };
  const copy = async () => { await navigator.clipboard.writeText(newSecret); setCopied(true); };
  const revokeApp = async (id: number) => { if (!window.confirm('Disconnect this app? Its NOT3METQ access token will stop working.')) return; setBusy(true); setError(''); try { await json(await authFetch('/api/oauth/connections/' + id, { method: 'DELETE' })); await load(); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to disconnect app.'); } finally { setBusy(false); } };
  return <div className="space-y-6">
    <div><p className="text-xs font-medium tracking-[0.14em] text-[#d4af37]">DEVELOPER PLATFORM</p><h2 className="mt-1 font-display text-2xl font-semibold text-[#f5f5f7]">NOT3METQ API Keys</h2><p className="mt-2 max-w-3xl text-sm text-[#a1a1aa]">Create a scoped key for your own connected accounts. Provider access remains tied to your Google/YouTube OAuth connection; keys never grant access to the NOTQSHO owner account.</p></div>
    <div className="glass-surface rounded-2xl border border-[#d4af37]/20 p-5 sm:p-6">
      <div className="flex items-center gap-2 text-[#f5c542]"><KeyRound className="h-5 w-5"/><h3 className="font-semibold text-[#f5f5f7]">Create API key</h3></div>
      <label className="mt-5 block text-xs text-[#a1a1aa]">Key name</label><input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none focus:border-[#d4af37]/60"/>
      <p className="mt-5 text-xs font-medium text-[#a1a1aa]">Permissions</p><div className="mt-2 grid gap-2 sm:grid-cols-2">
        {ALL_SCOPES.map((scope) => <label key={scope.id} className="flex cursor-pointer gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-3"><input type="checkbox" checked={scopes.includes(scope.id)} onChange={(e) => setScopes((old) => e.target.checked ? [...old, scope.id] : old.filter((v) => v !== scope.id))} className="mt-1 accent-[#d4af37]"/><span><span className="block text-sm text-[#f5f5f7]">{scope.label}</span><span className="mt-1 block text-xs text-[#a1a1aa]">{scope.detail}</span></span></label>)}
      </div>
      <button disabled={busy || !name.trim() || scopes.length === 0} onClick={() => void create()} className="btn-gold-glow mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-50"><Plus className="h-4 w-4"/>Generate key</button>
      {newSecret && <div className="mt-5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4"><p className="flex items-center gap-2 text-sm font-semibold text-emerald-300"><ShieldCheck className="h-4 w-4"/>Your new key — shown once</p><code className="mt-3 block break-all rounded-lg bg-black/40 p-3 text-xs text-[#f5f5f7]">{newSecret}</code><button onClick={() => void copy()} className="mt-3 inline-flex items-center gap-2 text-xs text-[#f5c542] hover:underline"><Copy className="h-3.5 w-3.5"/>{copied ? 'Copied' : 'Copy key'}</button><p className="mt-2 text-xs text-[#a1a1aa]">Store it in your AI Studio project’s server-side Secrets. It cannot be viewed again here.</p></div>}
      {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
    </div>
    <div className="glass-surface rounded-2xl p-5 sm:p-6"><h3 className="font-semibold text-[#f5f5f7]">Your keys</h3>
      {keys.length === 0 ? <p className="mt-3 text-sm text-[#a1a1aa]">No API keys created yet.</p> : <div className="mt-4 space-y-3">{keys.map((key) => <div key={key.id} className="rounded-xl border border-white/10 bg-white/[0.025] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-medium text-[#f5f5f7]">{key.name}</p><code className="mt-1 block text-xs text-[#a1a1aa]">{key.keyPrefix}••••••••</code><p className="mt-2 text-xs text-[#a1a1aa]">{key.scopes.join(' · ')}</p><p className="mt-1 text-[11px] text-[#71717a]">Created {new Date(key.createdAt).toLocaleString()} · Last used {key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : 'Never'}</p></div><div className="flex items-center gap-2"><span className={key.status === 'active' ? 'text-xs text-emerald-300' : 'text-xs text-rose-300'}>{key.status}</span>{key.status === 'active' && <button disabled={busy} onClick={() => void revoke(key.id)} aria-label={'Revoke ' + key.name} className="rounded-lg border border-rose-500/20 p-2 text-rose-300 hover:bg-rose-500/10"><Trash2 className="h-4 w-4"/></button>}</div></div></div>)}</div>}
    </div>
    <div className="glass-surface rounded-2xl p-5 sm:p-6"><h3 className="font-semibold text-[#f5f5f7]">Connected apps</h3><p className="mt-1 text-xs text-[#a1a1aa]">OAuth access granted to third-party clients for this account.</p>
      {connectedApps.length === 0 ? <p className="mt-3 text-sm text-[#a1a1aa]">No OAuth apps connected.</p> : <div className="mt-4 space-y-3">{connectedApps.map((app) => <div key={app.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4"><div><p className="text-sm font-medium text-[#f5f5f7]">{app.clientName}</p><p className="mt-1 text-xs text-[#a1a1aa]">{app.scopes}</p><p className="mt-1 text-[11px] text-[#71717a]">Granted {new Date(app.createdAt).toLocaleString()} · Expires {new Date(app.expiresAt).toLocaleString()}</p>{app.revokedAt && <p className="mt-1 text-xs text-rose-300">Disconnected</p>}</div>{!app.revokedAt && <button disabled={busy} onClick={() => void revokeApp(app.id)} className="rounded-lg border border-rose-500/20 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-50">Disconnect</button>}</div>)}</div>}
    </div>
    <div className="rounded-2xl border border-[#d4af37]/20 bg-[#d4af37]/[0.04] p-5"><h3 className="text-sm font-semibold text-[#f5f5f7]">ChatGPT / MCP connector</h3><p className="mt-2 text-xs text-[#a1a1aa]">MCP endpoint: https://not3metq-official-portal.vercel.app/mcp</p><p className="mt-2 text-xs text-[#a1a1aa]">Create a key with only the NOT3METQ read permissions above, then configure the MCP client to send it as a server-side Bearer credential. Revoke it here any time. Never paste it into a public prompt, browser code, or shared chat.</p><p className="mt-2 text-xs text-amber-300">This first connector release uses a scoped API key. Google sign-in and the portal MFA protect key creation; a separate ChatGPT OAuth consent flow is still planned.</p></div>
    <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-5"><h3 className="text-sm font-semibold text-[#f5f5f7]">Gateway quick start</h3><p className="mt-2 text-xs text-[#a1a1aa]">Base URL: https://not3metq-official-portal.vercel.app/v1</p><pre className="mt-3 overflow-x-auto rounded-xl bg-black/40 p-4 text-xs leading-6 text-[#d4d4d8]">{'curl https://not3metq-official-portal.vercel.app/v1/youtube/videos \\\n  -H "Authorization: Bearer $NOT3METQ_API_KEY"'}</pre><p className="mt-3 text-xs text-[#a1a1aa]">Available: GET /me, GET /github/profile, GET /youtube/channel, GET /youtube/videos, GET /youtube/analytics, GET /youtube/playlists, GET /youtube/videos/:id/comments, PATCH /youtube/videos/:id. Never put the key in browser code or a public repository.</p></div>
  </div>;
}
