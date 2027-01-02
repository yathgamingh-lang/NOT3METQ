import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, KeyRound, Loader2, LockKeyhole, Mail, Satellite, ShieldCheck, Smartphone } from 'lucide-react';
import { acknowledgeMfaRecoveryCodesApi, confirmMfaAuthenticatorApi, regenerateMfaRecoveryCodesApi, sendMfaEmailCodeApi, startMfaAuthenticatorApi, verifyMfaEmailCodeApi } from '../lib/api.ts';
import type { MfaStatus, PortalUser } from '../types/portal.ts';

interface Props { user: PortalUser; status: MfaStatus; onComplete: () => Promise<void>; onSkip?: () => void; }
type Step = 'email' | 'email-check' | 'authenticator' | 'recovery' | 'recovery-regenerate' | 'finish';

export function SecuritySetup({ user, status, onComplete, onSkip }: Props) {
  const [step, setStep] = useState<Step>(status.authenticatorEnabled ? 'recovery-regenerate' : status.emailVerified ? 'authenticator' : 'email');
  const [emailCode, setEmailCode] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [secret, setSecret] = useState('');
  const [qr, setQr] = useState('');
  const [saved, setSaved] = useState(false);
  const [okText, setOkText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (step !== 'authenticator' || secret) return;
    let active = true;
    setBusy(true);
    startMfaAuthenticatorApi().then(async (data) => {
      const image = await QRCode.toDataURL(data.otpauthUrl, { width: 260, margin: 2, color: { dark: '#08080b', light: '#ffffff' } });
      if (active) { setSecret(data.secret); setQr(image); }
    }).catch((e) => active && setError(e instanceof Error ? e.message : 'Could not create authenticator setup.'))
      .finally(() => active && setBusy(false));
    return () => { active = false; };
  }, [step, secret]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(''); setNotice('');
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Security setup failed.'); }
    finally { setBusy(false); }
  };
  const sendEmail = () => run(async () => { await sendMfaEmailCodeApi(); setStep('email-check'); setNotice('A one-time code was sent to your account email.'); });
  const verifyEmail = () => run(async () => { await verifyMfaEmailCodeApi(emailCode); setStep('authenticator'); setNotice('Email verified. Pair your authenticator app.'); });
  const confirmTotp = () => run(async () => { const result = await confirmMfaAuthenticatorApi(totpCode); setRecoveryCodes(result.recoveryCodes); setSaved(false); setOkText(''); setStep('recovery'); });
  const regenerate = () => run(async () => { const result = await regenerateMfaRecoveryCodesApi(totpCode); setRecoveryCodes(result.recoveryCodes); setSaved(false); setOkText(''); setStep('recovery'); });
  const copyCodes = async () => {
    try { await navigator.clipboard.writeText(recoveryCodes.join('\n')); setSaved(true); setNotice('Recovery codes copied. Keep them somewhere private.'); }
    catch { setError('Clipboard access was blocked. Use Download recovery codes instead.'); }
  };
  const downloadCodes = () => {
    const content = 'NOT3METQ RECOVERY CODES\nAccount: ' + user.email + '\nGenerated: ' + new Date().toISOString() + '\n\n' + recoveryCodes.join('\n') + '\n\nEach code can be used once. Store this file securely.\n';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'NOT3METQ-recovery-codes.txt'; anchor.click();
    URL.revokeObjectURL(url); setSaved(true); setNotice('Recovery-code download started. Store the file securely.');
  };
  const finish = () => run(async () => {
    if (!saved) throw new Error('Please copy or download your recovery codes first.');
    if (okText.trim().toUpperCase() !== 'OK') throw new Error('Type OK to confirm that you saved your recovery codes.');
    await acknowledgeMfaRecoveryCodesApi(); setStep('finish'); await new Promise((resolve) => window.setTimeout(resolve, 1800)); await onComplete();
  });

  return (
    <main className="relative z-20 flex min-h-screen items-center justify-center overflow-hidden bg-[#050507] px-4 py-10 text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,255,255,0.09),transparent_45%),radial-gradient(ellipse_at_90%_90%,rgba(212,175,55,0.10),transparent_35%)]" />
      <div className="relative w-full max-w-3xl">
        <header className="mb-8 text-center">
          <div className="relative mx-auto mb-4 flex h-24 w-24 items-center justify-center">
            <div className="absolute inset-0 rounded-full border border-[#d4af37]/30 shadow-[0_0_32px_rgba(212,175,55,.12)]" />
            <div className="h-16 w-16 overflow-hidden rounded-full border border-[#d4af37]/60 bg-black">{user.avatarUrl ? <img src={user.avatarUrl} alt="Your signed-in account profile" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-xl font-semibold text-white">{user.displayName.slice(0,1).toUpperCase()}</div>}</div>
            <div className="absolute inset-0 animate-[spin_5s_linear_infinite]"><div className="absolute left-1/2 top-0 -translate-x-1/2 rounded-full border border-[#d4af37]/50 bg-black p-2 shadow-[0_0_18px_rgba(212,175,55,.2)]"><Satellite className="h-4 w-4 text-[#d4af37]" /></div></div>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-[0.16em] text-white">NOT3METQ</h1>
          <p className="mt-2 text-sm text-zinc-400">Mandatory account authentication · Two-step verification</p>
        </header>
        <section className="rounded-3xl border border-white/10 bg-[#0b0b0f]/90 p-5 shadow-[0_30px_100px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:p-8">
          <div className="mb-7 flex items-center justify-between gap-3">
            <div><p className="text-xs uppercase tracking-[0.2em] text-zinc-500">Account security</p><h2 className="mt-1 text-xl font-semibold text-white">{step === 'email' || step === 'email-check' ? 'Verify your account email' : step === 'authenticator' ? 'Pair your authenticator' : step === 'recovery' || step === 'recovery-regenerate' ? 'Secure your recovery codes' : 'Protection enabled'}</h2></div>
            <span className="rounded-full border border-[#d4af37]/30 px-3 py-1 text-xs text-[#d4af37]">Required</span>
          </div>
          {step === 'email' && <div className="space-y-5">
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><Mail className="mb-3 h-6 w-6 text-zinc-200" /><p className="text-sm text-zinc-300">Confirm that you control the email address linked to this signed-in account.</p><p className="mt-2 break-all font-medium text-white">{user.email}</p></div>
            <button disabled={busy} onClick={sendEmail} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 font-semibold text-black transition hover:bg-zinc-200 disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Send verification code</button>
          </div>}
          {step === 'email-check' && <div className="space-y-5">
            <p className="text-sm text-zinc-400">Enter the six-digit code sent to <span className="text-white">{user.email}</span>. It expires in 10 minutes.</p>
            <input value={emailCode} onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-4 text-center font-mono text-2xl tracking-[0.45em] text-white outline-none focus:border-white/50" />
            <button disabled={busy || emailCode.length !== 6} onClick={verifyEmail} className="min-h-12 w-full rounded-xl bg-white font-semibold text-black disabled:opacity-40">{busy ? 'Verifying…' : 'Verify email code'}</button>
          </div>}
          {step === 'authenticator' && <div className="space-y-6">
            <p className="text-sm leading-6 text-zinc-400">Open Google Authenticator, Microsoft Authenticator, 1Password or another TOTP-compatible app. Scan the QR code or enter the setup key manually.</p>
            <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
              <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl bg-white p-4 text-black">{qr ? <img src={qr} alt="NOT3METQ authenticator setup QR code" className="h-56 w-56" /> : <Loader2 className="h-7 w-7 animate-spin" />}<p className="mt-2 text-xs text-zinc-500">Scan using your authenticator app</p></div>
              <div className="flex flex-col justify-center rounded-2xl border border-white/10 bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-wider text-zinc-500">Manual setup key</p><code className="mt-3 break-all rounded-lg bg-black/50 p-3 text-sm tracking-wider text-white">{secret || 'Preparing secure key…'}</code><button disabled={!secret} onClick={() => { void navigator.clipboard.writeText(secret).then(() => setNotice('Manual setup key copied.')); }} className="mt-3 flex min-h-10 items-center justify-center gap-2 rounded-lg border border-white/15 text-sm text-zinc-200">Copy setup key</button><p className="mt-4 text-xs leading-5 text-zinc-500">Keep this key private. Anyone with it could generate your sign-in codes.</p></div>
            </div>
            <div><label className="mb-2 block text-sm text-zinc-300">Enter the current six-digit code from your app</label><input value={totpCode} onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-4 text-center font-mono text-2xl tracking-[0.45em] text-white outline-none focus:border-white/50" /></div>
            <button disabled={busy || totpCode.length !== 6 || !secret} onClick={confirmTotp} className="min-h-12 w-full rounded-xl bg-white font-semibold text-black disabled:opacity-40">{busy ? 'Verifying…' : 'Verify authenticator and continue'}</button>
          </div>}
          {step === 'recovery-regenerate' && <div className="space-y-5"><p className="text-sm text-zinc-400">Your authenticator is already paired. Verify a current code to generate a fresh set of one-time recovery codes.</p><input value={totpCode} onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder="000000" className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-4 text-center font-mono text-2xl tracking-[0.45em] text-white outline-none focus:border-white/50" /><button disabled={busy || totpCode.length !== 6} onClick={regenerate} className="min-h-12 w-full rounded-xl bg-white font-semibold text-black disabled:opacity-40">Verify and generate recovery codes</button></div>}
          {step === 'recovery' && <div className="space-y-5">
            <div className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-sm text-amber-100">Save these codes now. Each code works once if you lose access to your authenticator. They will not be shown again.</div>
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/40 p-4 sm:grid-cols-5">{recoveryCodes.map((code) => <code key={code} className="rounded-lg bg-white/[0.05] px-2 py-3 text-center font-mono text-xs text-white">{code}</code>)}</div>
            <div className="grid gap-3 sm:grid-cols-2"><button onClick={() => void copyCodes()} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.05] text-sm font-medium text-white"><Copy className="h-4 w-4" /> Copy recovery codes</button><button onClick={downloadCodes} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold text-black"><Download className="h-4 w-4" /> Download recovery codes</button></div>
            <p className="text-center text-xs text-zinc-500">{saved ? 'Recovery codes saved. Continue below.' : 'Please copy or download recovery codes first.'}</p>
            <input value={okText} onChange={(e) => setOkText(e.target.value)} placeholder="Type OK to confirm saved codes" className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-3 text-center uppercase tracking-widest text-white outline-none focus:border-white/50" />
            <button disabled={busy || !saved || okText.trim().toUpperCase() !== 'OK'} onClick={finish} className="min-h-12 w-full rounded-xl bg-white font-semibold text-black disabled:opacity-40">{busy ? 'Securing account…' : 'OK — finish setup'}</button>
          </div>}
          {step === 'finish' && <div className="py-7 text-center">
            <div className="relative mx-auto mb-7 flex h-36 w-36 items-center justify-center"><div className="absolute inset-0 rounded-full border border-white/15 shadow-[0_0_55px_rgba(255,255,255,0.08)]" /><div className="absolute inset-3 rounded-full border border-white/10" /><div className="h-20 w-20 overflow-hidden rounded-full border border-white/20 bg-zinc-900">{user.avatarUrl ? <img src={user.avatarUrl} alt="Signed-in account avatar" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-3xl font-semibold">{user.displayName.slice(0,1).toUpperCase()}</div>}</div><div className="absolute inset-0 animate-[spin_5s_linear_infinite]"><div className="absolute left-1/2 top-0 -translate-x-1/2 rounded-full border border-white/20 bg-[#111116] p-2 shadow-[0_0_20px_rgba(255,255,255,0.16)]"><Smartphone className="h-4 w-4 text-white" /></div></div></div>
            <div className="relative mx-auto mb-5 flex h-24 w-24 items-center justify-center"><div className="absolute inset-0 animate-pulse rounded-full border border-[#d4af37]/30 shadow-[0_0_30px_rgba(212,175,55,.14)]" /><LockKeyhole className="h-14 w-14 text-[#d4af37] animate-[unlock_1.4s_ease-in-out_forwards]" /><KeyRound className="absolute -right-1 top-1/2 h-7 w-7 -translate-y-1/2 text-[#d4af37] animate-[key-turn_1.2s_ease-in-out_forwards]" /></div><div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/30"><Check className="h-5 w-5 text-[#d4af37]" /></div><h3 className="font-display text-2xl font-semibold text-white">Account authenticated</h3><p className="mt-2 text-sm text-zinc-400">Your NOT3METQ account is authenticated and unlocked.</p><p className="mt-6 font-display text-lg font-bold tracking-[0.18em] text-white">NOT3METQ</p>
          </div>}
          {error && <p role="alert" className="mt-5 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
          {notice && <p role="status" className="mt-5 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-sm text-zinc-300">{notice}</p>}
          <div className="mt-7 border-t border-white/[0.08] pt-5 text-xs leading-5 text-zinc-500"><p className="font-medium text-zinc-300">Setup guide</p><p>1. Verify your account email. 2. Scan the QR code or enter the manual key. 3. Enter a live code from the authenticator app. 4. Save your recovery codes and type OK.</p><p className="mt-3">Account: {user.email}</p></div>

        </section>
        <p className="mt-5 text-center text-xs text-zinc-600">NOT3METQ · Secure access · NOTQSHO</p>
      </div>
    </main>
  );
}
