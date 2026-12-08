import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import { api } from '../lib/api.js';
import { Logo } from '../components/ui.jsx';

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/login') && !n.startsWith('/signup') ? n : '/');

function Shell({ title, sub, children, foot }) {
  const { L, theme } = useApp();
  return (
    <section className="band auth-band">
      <div className="wrap auth">
        <div className="auth-card panel">
          <span className="brand auth-logo" aria-hidden="true"><Logo /></span>
          <h1>{title}</h1>
          <p className="mute" style={{ marginTop: 6 }}>{sub}</p>
          {children}
          <p className="small mute auth-foot">{foot}</p>
        </div>
        <div className="auth-art" aria-hidden="true">
          <img src={theme === 'dark' ? '/img/hero-dark.webp' : '/img/hero.webp'} alt="" width="836" height="470" />
          <p>{L('لمّة بتجمعك بالناس اللي رايحين نفس الفعالية، من نفس منطقتك، ومحتاجين نفس مهاراتك.', 'Lamma connects you with people going to the same event, from your area, who need your skills.')}</p>
        </div>
      </div>
    </section>
  );
}

function Pw({ value, onChange, autoComplete, id }) {
  const { L } = useApp();
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <input id={id} type={show ? 'text' : 'password'} required minLength={8} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} dir="ltr" />
      <button type="button" className="lnk" onClick={() => setShow(!show)} aria-pressed={show}>{show ? L('إخفاء', 'Hide') : L('إظهار', 'Show')}</button>
    </div>
  );
}

export function Login() {
  const { L, user, setUser, errText, toast } = useApp();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const next = safeNext(sp.get('next'));
  if (user) return <Navigate to={next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const r = await api('/auth/login', { method: 'POST', body: f });
      setUser(r.user);
      toast(L(`أهلاً ${r.user.name.split(' ')[0]}!`, `Welcome back, ${r.user.name.split(' ')[0]}!`));
      nav(next, { replace: true });
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };

  return (
    <Shell title={L('أهلاً بيك تاني', 'Welcome back')} sub={L('سجّل دخولك عشان تحجز مقاعدك وتكوّن تيمك.', 'Sign in to book seats and build your team.')}
      foot={<>{L('مالكش حساب؟', 'No account yet?')} <Link to={`/signup${sp.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>{L('اعمل حساب في دقيقة', 'Create one in a minute')}</Link></>}>
      <form onSubmit={submit} noValidate={false}>
        <label className="lbl" htmlFor="em">{L('الإيميل', 'Email')}</label>
        <div className="field"><input id="em" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" dir="ltr" /></div>
        <label className="lbl" htmlFor="pw">{L('الباسورد', 'Password')}</label>
        <Pw id="pw" value={f.password} onChange={(v) => setF({ ...f, password: v })} autoComplete="current-password" />
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn mat wide" disabled={busy}>{busy ? L('بندخّلك…', 'Signing in…') : L('دخول', 'Sign in')}</button>
      </form>
    </Shell>
  );
}

export function Signup() {
  const { L, tx, meta, user, setUser, errText, toast } = useApp();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', city: '', interests: [] });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const next = safeNext(sp.get('next'));
  if (user) return <Navigate to={next} replace />;

  const tog = (k) => setF({ ...f, interests: f.interests.includes(k) ? f.interests.filter((x) => x !== k) : [...f.interests, k] });
  const submit = async (e) => {
    e.preventDefault();
    if (f.password.length < 8) { setErr(L('الباسورد لازم يكون ٨ حروف أو أكتر.', 'Password must be at least 8 characters.')); return; }
    setBusy(true); setErr('');
    try {
      const r = await api('/auth/signup', { method: 'POST', body: { ...f, city: f.city || undefined } });
      setUser(r.user);
      toast(L('حسابك اتعمل. الفعاليات دلوقتي مترتبة على حسب اهتماماتك.', 'Account created. Events are now ranked by your interests.'));
      nav(next, { replace: true });
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };

  return (
    <Shell title={L('انضم للّمة', 'Join Lamma')} sub={L('حساب واحد تحجز بيه، وتدخل قايمة الانتظار، وتلاقي تيمك.', 'One account to book seats, join waitlists and find your team.')}
      foot={<>{L('عندك حساب؟', 'Already have an account?')} <Link to={`/login${sp.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>{L('سجّل دخول', 'Sign in')}</Link></>}>
      <form onSubmit={submit}>
        <label className="lbl" htmlFor="nm">{L('اسمك', 'Your name')}</label>
        <div className="field"><input id="nm" required minLength={2} maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></div>
        <label className="lbl" htmlFor="em">{L('الإيميل', 'Email')}</label>
        <div className="field"><input id="em" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" dir="ltr" /></div>
        <label className="lbl" htmlFor="pw">{L('الباسورد (٨ حروف على الأقل)', 'Password (8+ characters)')}</label>
        <Pw id="pw" value={f.password} onChange={(v) => setF({ ...f, password: v })} autoComplete="new-password" />
        <label className="lbl" htmlFor="ct">{L('مدينتك', 'Your city')}</label>
        <div className="field"><select id="ct" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })}>
          <option value="">{L('اختار (اختياري)', 'Choose (optional)')}</option>
          {meta && Object.entries(meta.CITIES).filter(([k]) => k !== 'intl').map(([k, v]) => <option key={k} value={k}>{tx(v)}</option>)}
        </select></div>
        <span className="lbl">{L('مهتم بإيه؟', 'What are you into?')} <span className="mute small">{L('بنرتّب الفعاليات على حسبها', 'we rank events by this')}</span></span>
        <div className="chiprow">{meta && Object.entries(meta.TAGS).map(([k, v]) => (
          <button key={k} type="button" className="chip" aria-pressed={f.interests.includes(k)} onClick={() => tog(k)}>{tx(v)}</button>
        ))}</div>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn mat wide" disabled={busy}>{busy ? L('بنعمل حسابك…', 'Creating your account…') : L('اعمل الحساب', 'Create account')}</button>
      </form>
    </Shell>
  );
}
