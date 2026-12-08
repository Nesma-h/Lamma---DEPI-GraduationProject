import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import { api } from '../lib/api.js';
import { Av } from '../components/ui.jsx';

export default function Profile() {
  const { L, tx, meta, user, setUser, toast, errText } = useApp();
  const [f, setF] = useState({ name: user.name, city: user.city || '', area: user.area || '', interests: user.interests || [], bio: user.bio || '' });
  const [pw, setPw] = useState({ current: '', next: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pwErr, setPwErr] = useState('');

  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await api('/me', { method: 'PATCH', body: { ...f, city: f.city || null, area: f.area || null } });
      setUser(r.user);
      toast(L('اتحفظ. الفعاليات هتترتب على اهتماماتك الجديدة.', 'Saved. Events will be ranked by your new interests.'));
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  const changePw = async (e) => {
    e.preventDefault(); setPwErr('');
    if (pw.next.length < 8) { setPwErr(L('الباسورد الجديد لازم يكون ٨ حروف أو أكتر.', 'New password must be 8+ characters.')); return; }
    try {
      await api('/me/password', { method: 'POST', body: pw });
      setPw({ current: '', next: '' });
      toast(L('الباسورد اتغيّر.', 'Password changed.'));
    } catch (x) { setPwErr(x.code === 'current' ? L('الباسورد الحالي غلط.', 'Your current password is incorrect.') : errText(x)); }
  };
  const tog = (k) => setF({ ...f, interests: f.interests.includes(k) ? f.interests.filter((x) => x !== k) : [...f.interests, k] });
  const roleName = { admin: L('أدمن', 'Admin'), organizer: L('منظّم', 'Organizer'), attendee: L('مشارك', 'Attendee') }[user.role];

  return (
    <section className="band"><div className="wrap profile">
      <div className="profile-head">
        <Av name={user.name} />
        <div>
          <h1 style={{ fontSize: 'clamp(26px,3.2vw,38px)' }}>{user.name}</h1>
          <p className="mute small" dir="ltr" style={{ textAlign: 'start' }}>{user.email}</p>
          <p style={{ marginTop: 6 }}><span className="pillst ok">{roleName}{user.org_name ? ` · ${user.org_name}` : ''}</span>
            {user.reliability != null && <span className="pillst" style={{ marginInlineStart: 6 }}>{L('التزام', 'Reliability')} {user.reliability}%</span>}</p>
        </div>
      </div>
      <div className="profile-grid">
        <form className="panel" onSubmit={save}>
          <h2>{L('بياناتك واهتماماتك', 'Your details & interests')}</h2>
          <label className="lbl" htmlFor="pn">{L('الاسم', 'Name')}</label>
          <div className="field"><input id="pn" required minLength={2} maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div className="two">
            <div><label className="lbl" htmlFor="pc">{L('المدينة', 'City')}</label>
              <div className="field"><select id="pc" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })}>
                <option value="">{L('مش محدد', 'Not set')}</option>
                {meta && Object.entries(meta.CITIES).filter(([k]) => k !== 'intl').map(([k, v]) => <option key={k} value={k}>{tx(v)}</option>)}
              </select></div></div>
            <div><label className="lbl" htmlFor="pa">{L('المنطقة (لـ«روحوا سوا»)', 'Area (for Go together)')}</label>
              <div className="field"><select id="pa" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })}>
                <option value="">{L('مش محدد', 'Not set')}</option>
                {meta && Object.entries(meta.AREAS).map(([k, v]) => <option key={k} value={k}>{tx(v.name)}</option>)}
              </select></div></div>
          </div>
          <span className="lbl">{L('اهتماماتك', 'Your interests')}</span>
          <div className="chiprow">{meta && Object.entries(meta.TAGS).map(([k, v]) => <button key={k} type="button" className="chip" aria-pressed={f.interests.includes(k)} onClick={() => tog(k)}>{tx(v)}</button>)}</div>
          <label className="lbl" htmlFor="pb">{L('نبذة قصيرة (بتظهر لزمايلك في التيم)', 'Short bio (teammates see it)')}</label>
          <div className="field"><textarea id="pb" maxLength={400} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></div>
          {err && <p className="err">{err}</p>}
          <div className="acts"><button className="btn mat" disabled={busy}>{L('احفظ', 'Save')}</button></div>
        </form>
        <div className="stack-col">
          <form className="panel" onSubmit={changePw}>
            <h2>{L('غيّر الباسورد', 'Change password')}</h2>
            <label className="lbl" htmlFor="cp">{L('الباسورد الحالي', 'Current password')}</label>
            <div className="field"><input id="cp" type="password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" dir="ltr" /></div>
            <label className="lbl" htmlFor="np">{L('الباسورد الجديد', 'New password')}</label>
            <div className="field"><input id="np" type="password" required minLength={8} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" dir="ltr" /></div>
            {pwErr && <p className="err">{pwErr}</p>}
            <div className="acts"><button className="btn ghost">{L('غيّر', 'Change')}</button></div>
          </form>
          {user.role === 'attendee' && (
            <div className="panel soft">
              <h3>{L('عايز تنظّم فعاليات؟', 'Want to host events?')}</h3>
              <p className="small" style={{ margin: '6px 0 12px' }}>{L('ابعت طلب للأدمن، وأول ما يوافق هتقدر تنشر ورشك وهاكاثوناتك.', 'Send a request to the admin. Once approved you can publish your workshops and hackathons.')}</p>
              <Link className="btn mat sm" to="/for-organizers">{L('اطلب تبقى منظّم', 'Apply to organize')}</Link>
            </div>
          )}
        </div>
      </div>
    </div></section>
  );
}
