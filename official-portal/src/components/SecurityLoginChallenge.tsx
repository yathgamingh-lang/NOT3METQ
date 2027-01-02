import { useState } from 'react';
import { Loader2, ShieldCheck, Satellite, Smartphone, KeyRound } from 'lucide-react';
import { verifyMfaLoginApi } from '../lib/api.ts';
import type { PortalUser } from '../types/portal.ts';

export function SecurityLoginChallenge({ user, onComplete }: { user: PortalUser; onComplete: () => Promise<void> }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);
  const submit = async () => {
    setBusy(true); setError('');
    try { await verifyMfaLoginApi(code.trim()); await onComplete(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Verification failed.'); }
    finally { setBusy(false); }
  };
  return <main className="relative z-20 flex min-h-screen items-center justify-center overflow-hidden bg-[#050507] px-4 py-10 text-white">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,255,255,0.08),transparent_48%)]" />
    <section className="relative w-full max-w-md rounded-3xl border border-white/10 bg-[#0b0b0f]/95 p-7 text-center shadow-[0_30px_100px_rgba(0,0,0,0.7)] backdrop-blur-2xl">
      <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06]"><ShieldCheck className="h-6 w-6 text-white" /></div>
      <h1 className="font-display text-2xl font-bold tracking-[0.16em] text-white">NOT3METQ</h1>
      <p className="mt-2 text-sm text-zinc-400">Two-step verification</p>
      <div className="relative mx-auto my-8 flex h-28 w-28 items-center justify-center">
        <div className="absolute inset-0 rounded-full border border-white/15" />
        <div className="h-16 w-16 overflow-hidden rounded-full border border-white/20 bg-zinc-900">{user.avatarUrl ? <img src={user.avatarUrl} alt="Account avatar" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-2xl">{user.displayName.slice(0,1).toUpperCase()}</span>}</div>
        <div className="absolute inset-0 animate-[spin_5s_linear_infinite]"><div className="absolute left-1/2 top-0 -translate-x-1/2 rounded-full border border-white/20 bg-[#111116] p-2"><Satellite className="h-4 w-4 text-[#d4af37]" /></div></div>
      </div>
      <p className="text-sm text-zinc-300">Enter the current code from your authenticator app for <span className="font-medium text-white">{user.email}</span>.</p>
      <div className="mt-5 flex items-center justify-center gap-2 text-xs text-zinc-500">{recoveryMode ? <KeyRound className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}{recoveryMode ? 'One-time recovery code' : 'Six-digit authenticator code'}</div>
      <input value={code} onChange={(e) => setCode(recoveryMode ? e.target.value.toUpperCase().slice(0, 11) : e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode={recoveryMode ? 'text' : 'numeric'} autoComplete="one-time-code" placeholder={recoveryMode ? 'ABCDE-12345' : '000000'} className="mt-3 w-full rounded-xl border border-white/15 bg-black/50 px-4 py-4 text-center font-mono text-xl tracking-[0.25em] text-white outline-none focus:border-white/50" />
      <button disabled={busy || (recoveryMode ? code.trim().length < 10 : code.length !== 6)} onClick={() => void submit()} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white font-semibold text-black disabled:opacity-40">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}{busy ? 'Verifying…' : 'Verify and continue'}</button>
      <button onClick={() => { setRecoveryMode(!recoveryMode); setCode(''); setError(''); }} className="mt-4 text-xs text-zinc-400 underline underline-offset-4 hover:text-white">{recoveryMode ? 'Use authenticator code instead' : 'Use a recovery code instead'}</button>
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
      <p className="mt-7 text-xs text-zinc-600">Your security check is required each time you sign in. NOT3METQ · NOTQSHO</p>
    </section>
  </main>;
}
