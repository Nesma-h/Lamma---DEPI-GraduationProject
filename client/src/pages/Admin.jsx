import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import { api, qs } from '../lib/api.js';
import { dayN, mon, relTime, SOURCES } from '../lib/format.js';
import { Loading, ErrorBox, Kind } from '../components/ui.jsx';

const ROLE = { admin: ['أدمن', 'Admin'], organizer: ['منظّم', 'Organizer'], attendee: ['مشارك', 'Attendee'] };

function Overview({ ov, reload }) {
  const { L, ar, tx, toast, errText } = useApp();
  const [busy, setBusy] = useState(null);
  const imp = async (src) => {
    setBusy(src);
    try {
      const r = await api(`/admin/import/${src}`, { method: 'POST' });
      toast(r.ok ? L(`${tx(SOURCES[src])}: اتضاف ${r.added} واتحدّث ${r.updated}.`, `${tx(SOURCES[src])}: ${r.added} added, ${r.updated} updated.`) : `${tx(SOURCES[src])}: ${r.message || L('فشل الاستيراد', 'Import failed')}`);
      reload();
    } catch (x) { toast(errText(x)); } finally { setBusy(null); }
  };
  return (
    <>
      <div className="kpis">
        <div className="kpi"><b>{ov.users}</b><span>{L('حسابات', 'Accounts')}</span></div>
        <div className="kpi"><b>{ov.organizers}</b><span>{L('منظّمين', 'Organizers')}</span></div>
        <div className="kpi"><b>{ov.events}</b><span>{L('فعاليات منشورة', 'Published events')}</span></div>
        <div className="kpi"><b>{ov.imported}</b><span>{L('مستوردة من برّه', 'Imported')}</span></div>
        <div className="kpi"><b>{ov.registrations}</b><span>{L('حجوزات', 'Bookings')}</span></div>
        <div className={`kpi ${ov.pending ? 'hot' : ''}`}><b>{ov.pending}</b><span>{L('طلبات منظّمين', 'Organizer requests')}</span></div>
      </div>
      <div className="panel" style={{ marginTop: 16 }}>
        <h3>{L('مصادر الفعاليات', 'Event sources')}</h3>
        <p className="small mute" style={{ margin: '4px 0 12px' }}>{L('بنجيب الهاكاثونز والمسابقات من مواقع تانية عشان الناس تلاقي كل حاجة في مكان واحد. الفعاليات دي بتفتح على موقعها الأصلي للتسجيل.', 'We pull hackathons and competitions from other sites so people find everything in one place. These open on their original site for sign-up.')}</p>
        <div className="sources">
          {/* Eventbrite is not listed as an event source here; its importer is unchanged on the server. */}
          {Object.entries(ov.sources).filter(([k]) => k !== 'eventbrite').map(([k, s]) => (
            <div key={k} className="source">
              <div><b>{tx(SOURCES[k])}</b>
                <p className="small mute">{s.last ? (s.last.ok ? L(`آخر مرة ${relTime(s.last.created_at, ar)}: +${s.last.added} جديد، ${s.last.updated} اتحدّث`, `Last run ${relTime(s.last.created_at, ar)}: +${s.last.added} new, ${s.last.updated} updated`) : L(`آخر محاولة فشلت: ${s.last.message}`, `Last run failed: ${s.last.message}`)) : L('لسه ماتشغّلش', 'Never run')}</p>
                {!s.ready && <p className="small">{L('محتاج تضيف في server/.env: ', 'Add to server/.env: ')}<code>{s.needs}</code></p>}
              </div>
              <button type="button" className="btn sm mat" disabled={!s.ready || busy} onClick={() => imp(k)}>{busy === k ? L('بيجيب…', 'Importing…') : L('هات الجديد', 'Import now')}</button>
            </div>
          ))}
        </div>
        <p className="small" style={{ marginTop: 12 }}>
          {ov.ai ? <span className="pillst ok">{L('Gemini شغّال', 'Gemini is on')}</span>
            : <span className="pillst warn">{L('Gemini مش متفعّل، الموقع بيستخدم قواعد بسيطة. ضيف GEMINI_API_KEY في server/.env', 'Gemini is off; the site uses simple rules. Add GEMINI_API_KEY to server/.env')}</span>}
        </p>
      </div>
    </>
  );
}

function Requests({ reload }) {
  const { L, ar, toast, errText } = useApp();
  const [items, setItems] = useState(null);
  const load = useCallback(() => api('/admin/requests').then((r) => setItems(r.items)).catch(() => setItems([])), []);
  useEffect(() => { load(); }, [load]);
  const decide = async (q, approve) => {
    try { await api(`/admin/requests/${q.id}`, { method: 'POST', body: { approve } }); toast(approve ? L(`${q.name} بقى منظّم باسم «${q.org_name}».`, `${q.name} is now an organizer as “${q.org_name}”.`) : L('الطلب اترفض واتبعتله إشعار.', 'Request rejected; they were notified.')); load(); reload(); } catch (x) { toast(errText(x)); }
  };
  if (!items) return <Loading />;
  if (!items.length) return <p className="empty">{L('مفيش طلبات.', 'No requests.')}</p>;
  return (
    <div className="req-cards">
      {items.map((q) => (
        <article key={q.id} className="panel req-card">
          <div className="sec-head" style={{ marginBottom: 4 }}>
            <div><h3>{q.org_name}</h3><p className="small mute">{q.name} · <span dir="ltr">{q.email}</span> · {relTime(q.created_at, ar)}</p></div>
            <span className={`pillst ${q.status === 'pending' ? 'warn' : q.status === 'approved' ? 'ok' : 'pink'}`}>{q.status === 'pending' ? L('مستني', 'Pending') : q.status === 'approved' ? L('اتقبل', 'Approved') : L('اترفض', 'Rejected')}</span>
          </div>
          <p style={{ whiteSpace: 'pre-line' }}>{q.about}</p>
          {q.link && <p className="small"><a href={q.link} target="_blank" rel="noopener noreferrer nofollow" dir="ltr">{q.link}</a></p>}
          {q.status === 'pending' && (
            <div className="acts">
              <button type="button" className="btn mat sm" onClick={() => decide(q, true)}>{L('وافق وخليه منظّم', 'Approve as organizer')}</button>
              <button type="button" className="btn ghost sm" onClick={() => decide(q, false)}>{L('ارفض', 'Reject')}</button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}

function Users({ reload }) {
  const { L, tx, user: me, toast, errText } = useApp();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const [items, setItems] = useState(null);
  const [add, setAdd] = useState({ email: '', org_name: '' });
  const [addErr, setAddErr] = useState('');
  const load = useCallback(() => api('/admin/users' + qs({ q, role })).then((r) => setItems(r.items)).catch(() => setItems([])), [q, role]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const setUserRole = async (u, r) => {
    let org;
    if (r === 'organizer' && !u.org_name) { org = prompt(L('اسم الجهة اللي هينظّم باسمها:', 'Organization name they’ll publish under:')); if (!org) return; }
    try { await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { role: r, ...(org ? { org_name: org } : {}) } }); toast(L(`${u.name} بقى ${tx(ROLE[r])}.`, `${u.name} is now ${tx(ROLE[r])}.`)); load(); reload(); } catch (x) { toast(errText(x)); }
  };
  const addOrg = async (e) => {
    e.preventDefault(); setAddErr('');
    try {
      const r = await api('/admin/organizers', { method: 'POST', body: add });
      toast(L(`${r.user.name} بقى منظّم باسم «${r.user.org_name}».`, `${r.user.name} is now an organizer as “${r.user.org_name}”.`));
      setAdd({ email: '', org_name: '' }); load(); reload();
    } catch (x) { setAddErr(errText(x)); }
  };

  return (
    <>
      <form className="panel soft" onSubmit={addOrg}>
        <h3>{L('ضيف منظّم بالإيميل', 'Add an organizer by email')}</h3>
        <p className="small" style={{ margin: '4px 0 6px' }}>{L('الشخص لازم يكون عامل حساب الأول. بعدها هيقدر ينشر فعاليات باسم الجهة.', 'They need an account first. Then they can publish events under the organization name.')}</p>
        <div className="two">
          <div><label className="lbl" htmlFor="ae">{L('الإيميل', 'Email')}</label><div className="field"><input id="ae" type="email" required value={add.email} onChange={(e) => setAdd({ ...add, email: e.target.value })} dir="ltr" /></div></div>
          <div><label className="lbl" htmlFor="ao">{L('اسم الجهة', 'Organization')}</label><div className="field"><input id="ao" required minLength={2} value={add.org_name} onChange={(e) => setAdd({ ...add, org_name: e.target.value })} /></div></div>
        </div>
        {addErr && <p className="err">{addErr}</p>}
        <div className="acts"><button className="btn mat sm">{L('ضيفه منظّم', 'Make organizer')}</button></div>
      </form>
      <div className="panel" style={{ marginTop: 16 }}>
        <div className="sec-head">
          <div className="field" style={{ flex: '1 1 240px' }}><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('دوّر بالاسم أو الإيميل', 'Search by name or email')} aria-label={L('بحث', 'Search')} /></div>
          <div className="chiprow">{['all', 'admin', 'organizer', 'attendee'].map((r) => <button key={r} type="button" className={`mini ${role === r ? 'on' : ''}`} onClick={() => setRole(r)}>{r === 'all' ? L('الكل', 'All') : tx(ROLE[r])}</button>)}</div>
        </div>
        {!items ? <Loading /> : (
          <div className="scroll"><table className="stack">
            <thead><tr><th>{L('الاسم', 'Name')}</th><th>{L('الدور', 'Role')}</th><th>{L('فعاليات', 'Events')}</th><th>{L('تغيير الدور', 'Change role')}</th></tr></thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={4} className="empty">{L('مفيش نتايج.', 'No results.')}</td></tr>}
              {items.map((u) => (
                <tr key={u.id}>
                  <td data-l={L('الاسم', 'Name')}><b>{u.name}</b><br /><small className="mute" dir="ltr">{u.email}</small></td>
                  <td data-l={L('الدور', 'Role')}><span className={`pillst ${u.role === 'attendee' ? '' : 'ok'}`}>{tx(ROLE[u.role])}</span>{u.org_name && <><br /><small className="mute">{u.org_name}</small></>}</td>
                  <td data-l={L('فعاليات', 'Events')} className="num">{u.events}</td>
                  <td data-l={L('تغيير الدور', 'Change role')}>
                    {u.id === me.id ? <small className="mute">{L('ده إنت', 'That’s you')}</small> : (
                      <select className="mini" value={u.role} onChange={(e) => setUserRole(u, e.target.value)} aria-label={L('الدور', 'Role')}>
                        {Object.keys(ROLE).map((r) => <option key={r} value={r}>{tx(ROLE[r])}</option>)}
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </>
  );
}

function Events() {
  const { L, ar, tx, toast, errText } = useApp();
  const [src, setSrc] = useState('all');
  const [items, setItems] = useState(null);
  const load = useCallback(() => api('/admin/events' + qs({ source: src })).then((r) => setItems(r.items)).catch(() => setItems([])), [src]);
  useEffect(() => { load(); }, [load]);
  const setStatus = async (e, status) => { try { await api(`/admin/events/${e.id}`, { method: 'PATCH', body: { status } }); load(); } catch (x) { toast(errText(x)); } };
  const del = async (e) => {
    if (!confirm(L(`تمسح «${e.title}» نهائي؟ كل الحجوزات والتقييمات بتاعتها هتتمسح ومش هينفع ترجع.`, `Delete “${e.title}” permanently? All its bookings and ratings are removed and it can’t be undone.`))) return;
    try { await api(`/admin/events/${e.id}`, { method: 'DELETE' }); toast(L('اتمسحت.', 'Deleted.')); load(); } catch (x) { toast(errText(x)); }
  };
  return (
    <div className="panel">
      <div className="sec-head">
        <h3>{L('كل الفعاليات', 'All events')} {items && <small className="mute">({items.length})</small>}</h3>
        <div className="chiprow">{['all', 'local', 'devpost', 'kaggle', 'eventbrite'].map((s) => <button key={s} type="button" className={`mini ${src === s ? 'on' : ''}`} onClick={() => setSrc(s)}>{s === 'all' ? L('الكل', 'All') : tx(SOURCES[s])}</button>)}</div>
      </div>
      {!items ? <Loading /> : (
        <div className="scroll"><table className="stack">
          <thead><tr><th>{L('الفعالية', 'Event')}</th><th>{L('التاريخ', 'Date')}</th><th>{L('المصدر', 'Source')}</th><th>{L('الحالة', 'Status')}</th><th /></tr></thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={5} className="empty">{L('مفيش فعاليات.', 'No events.')}</td></tr>}
            {items.map((e) => (
              <tr key={e.id}>
                <td data-l={L('الفعالية', 'Event')}><Kind type={e.type} /> <Link to={`/events/${e.id}`}>{e.title}</Link><br /><small className="mute">{e.organizer?.org_name || e.organizer?.name || ''}</small></td>
                <td data-l={L('التاريخ', 'Date')}>{dayN(e.start_at, ar)} {mon(e.start_at, ar)}{e.past ? ` · ${L('خلصت', 'ended')}` : ''}</td>
                <td data-l={L('المصدر', 'Source')}>{tx(SOURCES[e.source])}</td>
                <td data-l={L('الحالة', 'Status')}>
                  <select className="mini" value={e.status} onChange={(x) => setStatus(e, x.target.value)} aria-label={L('الحالة', 'Status')}>
                    <option value="published">{L('منشورة', 'Published')}</option><option value="hidden">{L('مخفية', 'Hidden')}</option><option value="cancelled">{L('ملغية', 'Cancelled')}</option>
                  </select>
                </td>
                <td><button type="button" className="mini" onClick={() => del(e)}>{L('امسح', 'Delete')}</button></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </div>
  );
}

export default function Admin() {
  const { L } = useApp();
  const [tab, setTab] = useState('overview');
  const [ov, setOv] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(() => api('/admin/overview').then((r) => { setOv(r); setError(null); }).catch(setError), []);
  useEffect(() => { load(); }, [load]);
  const tabs = [['overview', L('نظرة عامة', 'Overview')], ['requests', L('طلبات المنظّمين', 'Organizer requests') + (ov?.pending ? ` (${ov.pending})` : '')], ['users', L('الحسابات والصلاحيات', 'Accounts & roles')], ['events', L('الفعاليات', 'Events')]];
  return (
    <section className="band"><div className="wrap">
      <span className="org-kicker">{L('لوحة الأدمن', 'ADMIN')}</span>
      <h1 style={{ fontSize: 'clamp(28px,3.4vw,42px)' }}>{L('كل حاجة تحت إيدك', 'Everything in one place')}</h1>
      <p className="mute" style={{ marginTop: 6, maxWidth: '60ch' }}>{L('الأدمن بس هو اللي يقدر يحوّل حد لمنظّم. من هنا بتوافق على الطلبات، وبتضيف منظّمين بالإيميل، وبتجيب فعاليات من Devpost وKaggle.', 'Only an admin can make someone an organizer. Approve requests, add organizers by email, and import events from Devpost and Kaggle here.')}</p>
      <div className="ktabs" role="tablist" style={{ margin: '20px 0', flexWrap: 'wrap' }}>
        {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-pressed={tab === k} aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {error ? <ErrorBox error={error} retry={load} /> : !ov ? <Loading /> : (
        tab === 'overview' ? <Overview ov={ov} reload={load} />
          : tab === 'requests' ? <Requests reload={load} />
            : tab === 'users' ? <Users reload={load} />
              : <Events />
      )}
    </div></section>
  );
}
