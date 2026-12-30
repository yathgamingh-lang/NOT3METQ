import { useState, type FormEvent } from 'react';
import { authFetch } from '../lib/firebase.ts';

export function PairDevice() {
  const [code, setCode] = useState(() => new URLSearchParams(window.location.search).get('code') ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const approve = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setMessage(''); setError('');
    try {
      const response = await authFetch('/api/device-pairings/approve', {
        method: 'POST',
        body: JSON.stringify({ code: code.trim().toUpperCase() }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Unable to approve device.');
      setMessage(payload.message || 'Terminal pairing approved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to approve device.');
    } finally { setBusy(false); }
  };

  return (
    <section className="glass-surface mx-auto max-w-xl rounded-2xl p-7 sm:p-9">
      <p className="text-xs font-semibold tracking-[0.18em] text-[#d4af37]">SECURE DEVICE LINK</p>
      <h2 className="mt-2 font-display text-2xl font-semibold text-[#f5f5f7]">Pair NOT3METQ Terminal</h2>
      <p className="mt-3 text-sm leading-relaxed text-[#a1a1aa]">Confirm only if you started this pairing request on your own computer. The code expires after five minutes and can be approved once.</p>
      <form onSubmit={approve} className="mt-6 space-y-4">
        <label className="block text-xs text-[#a1a1aa]" htmlFor="pair-code">One-time pairing code</label>
        <input id="pair-code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={17} placeholder="NOT3-XXXXXXXXXXXX" autoComplete="off" className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 font-mono text-lg tracking-wider text-white outline-none focus:border-[#d4af37]" />
        <button disabled={busy || code.trim().length !== 17} className="btn-gold-glow min-h-[44px] w-full rounded-xl px-5 py-3 text-sm font-semibold disabled:opacity-50">{busy ? 'Confirming…' : 'Confirm this device'}</button>
      </form>
      {message && <p role="status" className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    </section>
  );
}
