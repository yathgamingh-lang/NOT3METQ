import { useEffect, useState } from 'react';

const API = 'https://notemetq-membership-api.onrender.com';
type Member = { member_id: string; name: string; age: number; plan: string };
type Props = { onComplete: () => void };

async function imageData(file?: File): Promise<string> {
  if (!file) return '';
  if (file.size > 1024 * 1024) throw new Error('Each image must be 1 MB or smaller.');
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Use PNG, JPEG or WebP images.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image.'));
    reader.readAsDataURL(file);
  });
}

export function NotemetqMembershipPage({ onComplete }: Props) {
  const [token, setToken] = useState(() => localStorage.getItem('notemetq-member-token') || '');
  const [member, setMember] = useState<Member | null>(null);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [activation, setActivation] = useState('');
  const [work, setWork] = useState('');
  const [background, setBackground] = useState('');
  const [theme, setTheme] = useState('midnight');
  const [photo, setPhoto] = useState('');
  const [signature, setSignature] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardAge, setCardAge] = useState('');
  const [identity, setIdentity] = useState('');
  const [cardId, setCardId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function request(path: string, body?: unknown) {
    const response = await fetch(`${API}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || `Membership request failed (${response.status})`);
    return data;
  }

  async function run(action: () => Promise<void>) {
    setBusy(true); setError('');
    try { await action(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unexpected error'); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (!token) return;
    void run(async () => {
      const current = await request('/v1/notemetq/membership');
      setMember(current);
      setName(current.name); setCardName(current.name); setAge(String(current.age)); setCardAge(String(current.age));
      if (current.plan === 'free') onComplete();
      if (current.plan === 'premium') {
        const cards = await request('/v1/notemetq/cards');
        if (cards.cards?.length) onComplete();
      }
    });
    // Only restore once, when the saved token is first read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const register = () => run(async () => {
    const data = await request('/v1/notemetq/register', { name: name.trim(), age: Number(age) });
    localStorage.setItem('notemetq-member-token', data.access_token);
    setToken(data.access_token); setMember(data); setCardName(data.name); setCardAge(String(data.age));
  });
  const chooseFree = () => run(async () => { await request('/v1/notemetq/membership/select', { plan: 'free' }); localStorage.setItem('notemetq-membership-complete', '1'); onComplete(); });
  const activate = () => run(async () => { await request('/v1/notemetq/membership/activate', { activation_code: activation }); setMember((old) => old ? { ...old, plan: 'premium' } : old); });
  const createCard = () => run(async () => {
    const data = await request('/v1/notemetq/cards', {
      display_name: cardName.trim(), age: Number(cardAge), work, theme,
      photo_url: photo || null, signature_url: signature || null, background,
    });
    setIdentity(data.identity_url); setCardId(data.card_id);
  });

  const shell: React.CSSProperties = { minHeight: '100%', overflowY: 'auto', padding: '40px 24px', background: 'radial-gradient(ellipse at 15% 0%, #1a2340 0, transparent 45%), #090b12', color: '#f5f6fb' };
  const panel: React.CSSProperties = { maxWidth: 760, margin: '22px auto', padding: 28, border: '1px solid #30384d', borderRadius: 20, background: '#111521' };
  const field: React.CSSProperties = { width: '100%', padding: 12, marginTop: 6, borderRadius: 10, border: '1px solid #394158', background: '#090d16', color: 'white' };
  const button: React.CSSProperties = { padding: '12px 18px', borderRadius: 10, border: 0, background: '#e8edff', color: '#101522', fontWeight: 750, cursor: 'pointer', marginTop: 12 };
  const label: React.CSSProperties = { display: 'block', margin: '12px 0', color: '#c1c9db', fontSize: 13 };
  const qr = identity ? `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(identity)}` : '';

  return <div style={shell}>
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <div style={{ color: '#91a5d8', letterSpacing: '.2em', fontSize: 11, fontWeight: 800 }}>NOTQSHO / NOTEMETQ</div>
      <h1 style={{ fontSize: 38, letterSpacing: '-.04em', margin: '12px 0' }}>Membership & identity</h1>
      <p style={{ color: '#a4aec4' }}>Developer Authority • Secure membership</p>

      {!member && <section style={panel}><h2>Create membership</h2>
        <label style={label}>Full name<input style={field} value={name} onChange={e => setName(e.target.value)} /></label>
        <label style={label}>Age<input style={field} type="number" min="13" max="120" value={age} onChange={e => setAge(e.target.value)} /></label>
        <button style={button} disabled={busy} onClick={register}>Continue</button>
      </section>}

      {member?.plan === 'unselected' && <section style={panel}><h2>Choose membership</h2><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16 }}>
        <article style={{ border: '1px solid #38425a', borderRadius: 14, padding: 18 }}><h3>FREE</h3><p style={{ color: '#a4aec4' }}>Continue to the ZIP workflow.</p><button style={button} disabled={busy} onClick={chooseFree}>Choose FREE</button></article>
        <article style={{ border: '1px solid #38425a', borderRadius: 14, padding: 18 }}><h3>PREMIUM</h3><p style={{ color: '#a4aec4' }}>Unlock your Developer Authority Card.</p><label style={label}>Activation code<input style={field} type="password" autoComplete="off" value={activation} onChange={e => setActivation(e.target.value)} /></label><button style={button} disabled={busy} onClick={activate}>Activate PREMIUM</button></article>
      </div></section>}

      {member?.plan === 'premium' && !identity && <section style={panel}><h2>Developer Authority Card</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', gap: 12 }}>
          <label style={label}>Card name<input style={field} value={cardName} onChange={e => setCardName(e.target.value)} /></label>
          <label style={label}>Age<input style={field} type="number" value={cardAge} onChange={e => setCardAge(e.target.value)} /></label>
          <label style={label}>Work / role<input style={field} value={work} onChange={e => setWork(e.target.value)} /></label>
          <label style={label}>Background / bio<textarea style={field} rows={3} value={background} onChange={e => setBackground(e.target.value)} /></label>
          <label style={label}>Theme<select style={field} value={theme} onChange={e => setTheme(e.target.value)}><option value="midnight">Midnight</option><option value="royal">Royal</option><option value="emerald">Emerald</option><option value="crimson">Crimson</option></select></label>
          <label style={label}>Profile photo<input style={field} type="file" accept="image/png,image/jpeg,image/webp" onChange={e => void run(async () => setPhoto(await imageData(e.target.files?.[0])))} /></label>
          <label style={label}>Signature<input style={field} type="file" accept="image/png,image/jpeg,image/webp" onChange={e => void run(async () => setSignature(await imageData(e.target.files?.[0])))} /></label>
        </div>
        <button style={button} disabled={busy} onClick={createCard}>Create authority card</button>
      </section>}

      {identity && <section style={{ ...panel, background: theme === 'royal' ? 'linear-gradient(135deg,#20133c,#49306f)' : theme === 'emerald' ? 'linear-gradient(135deg,#082c29,#145d4d)' : theme === 'crimson' ? 'linear-gradient(135deg,#35151d,#762c42)' : 'linear-gradient(135deg,#111a31,#25204a)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 150px', gap: 20, alignItems: 'center' }}>
          <div><small>NOTQSHO • DEVELOPER AUTHORITY</small><h2 style={{ fontSize: 28 }}>{cardName}</h2><p>{cardAge} • {work}</p>{background && <p>{background}</p>}{photo && <img src={photo} alt="Profile" style={{ maxWidth: 120, maxHeight: 100, objectFit: 'cover', borderRadius: 10 }} />}<div>{signature && <img src={signature} alt="Signature" style={{ display: 'block', maxWidth: 180, maxHeight: 60, objectFit: 'contain', marginTop: 12 }} />}</div><small>{cardId}</small></div>
          <div style={{ background: 'white', padding: 8, borderRadius: 10 }}><img src={qr} alt="Identity QR code" width="140" height="140" /></div>
        </div>
        <button style={button} onClick={() => window.print()}>Print card</button>
        <button style={{ ...button, marginLeft: 10 }} onClick={() => { localStorage.setItem('notemetq-membership-complete', '1'); onComplete(); }}>Continue to NOTEMETQ</button>
      </section>}
      {error && <p role="alert" style={{ ...panel, color: '#ffb4b4' }}>{error}</p>}
    </div>
  </div>;
}
