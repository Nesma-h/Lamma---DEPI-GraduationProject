import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import { api } from '../lib/api.js';
import { dayN, mon } from '../lib/format.js';
import { Loading, ErrorBox, Kind, AiStar } from '../components/ui.jsx';
import EventForm from '../components/EventForm.jsx';

function Chart({ days, cap, waiting }) {
  const { L, ar } = useApp();
  const box = useRef();
  const [W, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current; const m = () => setW(el.clientWidth); m();
    const ro = new ResizeObserver(m); ro.observe(el); return () => ro.disconnect();
  }, []);
  const H = 280, nar = W < 520, m = { l: 36, r: nar ? 78 : 128, t: 22, b: 28 }, N = days.length;
  const cum = []; days.reduce((s, d, i) => (cum[i] = s + d.n), 0);
  // Include registrations from before the 21-day window so the curve ends at today's total.
  const tot = cum[N - 1] ?? 0;
  const top = Math.max(cap, tot) + waiting, ym = Math.max(10, Math.ceil((top * 1.12) / 10) * 10);
  const x = (i) => m.l + (i * (W - m.l - m.r)) / (N - 1), y = (v) => m.t + (1 - v / ym) * (H - m.t - m.b);
  let p = `M${x(0)} ${y(0)}`;
  cum.forEach((v, i) => { p += `L${x(i)} ${y(v)}`; if (i < N - 1) p += `L${x(i + 1)} ${y(v)}`; });
  const label = (i) => `${dayN(days[i].day, ar)} ${mon(days[i].day, ar).slice(0, ar ? 6 : 3)}`;
  return (
    <div className="chart" ref={box}>
      {W > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={L(`منحنى التسجيلات في آخر ٢١ يوم: ${tot}`, `Registrations over the last 21 days: ${tot}`)}>
          {[0, ym / 2, ym].map((v) => <g key={v}><line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={m.l - 6} y={y(v) + 4} textAnchor="end">{Math.round(v)}</text></g>)}
          <path d={`${p}L${x(N - 1)} ${y(0)}Z`} fill="var(--mat)" opacity=".85" />
          {waiting > 0 && <rect x={x(N - 1) - 6} y={y(tot + waiting)} width="12" height={y(tot) - y(tot + waiting)} fill="var(--straw)" rx="3" />}
          <line x1={m.l} x2={W - m.r + 8} y1={y(cap)} y2={y(cap)} stroke="var(--ink)" strokeDasharray="5 5" />
          <text x={m.l + 4} y={y(cap) - 7}>{L('السعة', 'Capacity')} {cap}</text>
          <text x={x(N - 1) + 12} y={y(tot) + 5} style={{ fontSize: 15, fill: 'var(--ink)' }}>{L(`${tot} في ٢١ يوم`, `${tot} in 21 days`)}</text>
          {waiting > 0 && <text x={x(N - 1) + 12} y={y(tot + waiting) + 4} style={{ fill: 'var(--straw)' }}>{L(`+${waiting} انتظار`, `+${waiting} waiting`)}</text>}
          {[0, 10, 20].filter((i) => i < N && (!nar || i !== 10)).map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === N - 1 ? 'end' : 'middle'}>{i === N - 1 ? L('النهارده', 'Today') : label(i)}</text>)}
        </svg>
      )}
    </div>
  );
}

const ST = {
  registered: ['محتاج تأكيد', 'Unconfirmed', 'warn'], confirmed: ['مؤكد', 'Confirmed', 'ok'], attended: ['حضر', 'Checked in', 'ok'], waitlist: ['انتظار', 'Waitlist', 'pink'],
};

function Manage({ id, onChanged, onEdit }) {
  const { L, ar, lang, toast, errText } = useApp();
  const [s, setS] = useState(null);
  const [att, setAtt] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [cap, setCap] = useState(0);

  const load = useCallback(async () => {
    try {
      const [st, at] = await Promise.all([api(`/organizer/events/${id}/stats?lang=${lang}`), api(`/organizer/events/${id}/attendees`)]);
      setS(st); setAtt(at.items); setCap(st.event.capacity); setError(null);
    } catch (x) { setError(x); }
  }, [id, lang]);
  useEffect(() => { setS(null); load(); }, [load]);

  if (error) return <ErrorBox error={error} retry={load} />;
  if (!s) return <Loading />;
  const e = s.event, c = s.counts;
  const pend = c.registered || 0;
  const run = async (path, body, msg) => {
    setBusy(true);
    try { const r = await api(`/organizer/events/${id}/${path}`, { method: 'POST', body }); await load(); onChanged?.(); if (msg) toast(msg(r)); } catch (x) { toast(errText(x)); } finally { setBusy(false); }
  };
  const rows = att.filter((r) => filter === 'all' || r.status === filter);

  return (
    <div className="org2">
      <div className="stack-col">
        <div className="panel">
          <div className="sec-head" style={{ marginBottom: 6 }}>
            <div><Kind type={e.type} /><h2 style={{ marginTop: 6 }}>{e.title}</h2>
              <p className="small mute">{dayN(e.start_at, ar)} {mon(e.start_at, ar)}{e.status !== 'published' ? ` · ${e.status === 'cancelled' ? L('اتلغت', 'Cancelled') : L('مخفية', 'Hidden')}` : ''}</p></div>
            <div className="ctrls">
              <Link className="btn ghost sm" to={`/events/${e.id}`}>{L('صفحة الفعالية', 'Event page')}</Link>
              {!e.past && e.status === 'published' && <button type="button" className="btn ghost sm" onClick={() => onEdit(e)}>{L('تعديل', 'Edit')}</button>}
            </div>
          </div>
          <div className="kpis">
            <div className="kpi"><b>{e.taken}<small className="mute" style={{ fontSize: 16 }}> / {e.capacity}</small></b><span>{L('مقاعد محجوزة', 'Seats taken')}</span></div>
            <div className="kpi"><b>{(c.confirmed || 0) + (c.attended || 0)}</b><span>{L('أكّدوا حضورهم', 'Confirmed')}</span></div>
            <div className={`kpi ${pend ? 'hot' : ''}`}><b>{pend}</b><span>{L('لسه ماأكدوش', 'Not confirmed')}</span></div>
            <div className="kpi"><b>{e.waiting}</b><span>{L('في الانتظار', 'Waitlist')}</span></div>
            {e.past ? <div className="kpi"><b>{c.attended || 0}</b><span>{L('حضروا فعلاً', 'Checked in')}</span></div>
              : s.teams && <div className="kpi"><b>{s.teams.n || 0}</b><span>{L(`تيمات (${s.teams.locked || 0} مسجّلة)`, `Teams (${s.teams.locked || 0} registered)`)}</span></div>}
            {e.rating && <div className="kpi"><b>★ {e.rating.avg}</b><span>{L(`من ${e.rating.count} تقييم`, `${e.rating.count} ratings`)}</span></div>}
          </div>
        </div>
        <div className="panel">
          <h3>{L('التسجيلات في آخر ٢١ يوم', 'Registrations, last 21 days')}</h3>
          <Chart days={s.days} cap={e.capacity} waiting={e.waiting} />
        </div>
        {e.past && (
          <div className="panel soft">
            <h3><AiStar /> {L('ملخص التقييمات', 'Ratings summary')} <small className="mute">{s.summary.engine === 'gemini' ? '· Gemini' : s.summary.engine === 'rules' ? L('· ملخص بسيط', '· simple summary') : ''}</small></h3>
            {s.summary.points.length ? <ul className="takeaways">{s.summary.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
              : <p className="small mute">{L('لسه مفيش تقييمات كفاية.', 'Not enough ratings yet.')}</p>}
            {s.ratings.length > 0 && (<>
              <h4 style={{ marginTop: 14 }}>{L('تعليقات الحضور', 'Attendee comments')}</h4>
              <ul className="reviews">{s.ratings.slice(0, 8).map((r, i) => <li key={i}><span className="stars">{'★'.repeat(r.score)}<span className="mute">{'★'.repeat(5 - r.score)}</span></span><p className="small">{r.comment}</p></li>)}</ul>
            </>)}
          </div>
        )}
        <div className="panel">
          <div className="sec-head">
            <h3>{L('الحضور', 'Attendees')} <small className="mute">({att.length})</small></h3>
            <div className="chiprow">
              {['all', 'registered', 'confirmed', 'attended', 'waitlist'].map((k) => (
                <button key={k} type="button" className={`mini ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{k === 'all' ? L('الكل', 'All') : L(ST[k][0], ST[k][1])}</button>
              ))}
            </div>
          </div>
          <div className="scroll">
            <table className="stack">
              <thead><tr><th>{L('الاسم', 'Name')}</th><th>{L('الحالة', 'Status')}</th><th>{L('المقعد', 'Seat')}</th><th>{L('الالتزام', 'Reliability')}</th><th>{L('حضور', 'Check-in')}</th></tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={5} className="empty">{L('مفيش حد هنا.', 'Nobody here.')}</td></tr>}
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-l={L('الاسم', 'Name')}><b>{r.name}</b><br /><small className="mute" dir="ltr">{r.email}</small></td>
                    <td data-l={L('الحالة', 'Status')}><span className={`pillst ${ST[r.status]?.[2] || ''}`}>{L(ST[r.status]?.[0] || r.status, ST[r.status]?.[1] || r.status)}</span></td>
                    <td data-l={L('المقعد', 'Seat')} className="num">{r.seat ?? '—'}</td>
                    <td data-l={L('الالتزام', 'Reliability')}>{r.reliability != null ? `${r.reliability}%` : L('جديد', 'New')}</td>
                    <td data-l={L('حضور', 'Check-in')}>{r.status !== 'waitlist' && (
                      <button type="button" className={`mini ${r.status === 'attended' ? 'on' : ''}`} disabled={busy} onClick={() => run('checkin', { registration_id: r.id })}>
                        {r.status === 'attended' ? L('✓ حضر', '✓ In') : L('سجّل حضور', 'Check in')}
                      </button>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <aside className="stack-col" style={{ alignSelf: 'start' }}>
        {!e.past && e.status === 'published' && (<>
          <div className="panel">
            <h3>{L('عدد المقاعد', 'Capacity')}</h3>
            <div className="stepper">
              <button type="button" onClick={() => setCap(Math.max(e.taken, cap - 5, 1))} aria-label={L('قلّل', 'Fewer')}>−</button>
              <b>{cap}</b>
              <button type="button" onClick={() => setCap(Math.min(5000, cap + 5))} aria-label={L('زوّد', 'More')}>+</button>
            </div>
            <p className="small mute">{L('لو زوّدت المقاعد، الناس اللي في الانتظار بيتنقلوا أوتوماتيك وبيوصلهم إشعار.', 'Adding seats moves people off the waitlist automatically and notifies them.')}</p>
            <button type="button" className="btn mat sm" style={{ marginTop: 10 }} disabled={busy || cap === e.capacity} onClick={() => run('capacity', { capacity: cap }, (r) => (r.promoted ? L(`السعة بقت ${r.capacity}، واتنقل ${r.promoted} من الانتظار.`, `Capacity is ${r.capacity}; ${r.promoted} moved in from the waitlist.`) : L(`السعة بقت ${r.capacity}.`, `Capacity is now ${r.capacity}.`)))}>{L('احفظ السعة', 'Save capacity')}</button>
          </div>
          <div className="panel">
            <h3>{L('المقاعد اللي ماتأكدتش', 'Unconfirmed seats')}</h3>
            <p className="small mute" style={{ margin: '6px 0 10px' }}>{L(`${pend} شخص حاجز ولسه ماأكدش. ابعتلهم تذكير، أو حرر مقاعدهم للي في الانتظار.`, `${pend} people hold a seat without confirming. Remind them, or release their seats to the waitlist.`)}</p>
            <div className="acts" style={{ marginTop: 0 }}>
              <button type="button" className="btn ghost sm" disabled={busy || !pend} onClick={() => run('remind', {}, (r) => L(`اتبعت تذكير لـ${r.reminded} شخص.`, `Reminder sent to ${r.reminded} people.`))}>{L('ابعت تذكير', 'Send reminder')}</button>
              <button type="button" className="btn straw sm" disabled={busy || !pend} onClick={() => { if (confirm(L(`تحرر ${pend} مقعد؟ أصحابها هيتشالوا من الفعالية.`, `Release ${pend} seats? Their holders will be removed.`))) run('release', {}, (r) => L(`اتحرر ${r.released} مقعد، واتنقل ${r.promoted} من الانتظار.`, `Released ${r.released} seats; ${r.promoted} moved in from the waitlist.`)); }}>{L('حرر المقاعد', 'Release seats')}</button>
            </div>
          </div>
          <div className="panel">
            <h3>{L('إلغاء الفعالية', 'Cancel event')}</h3>
            <p className="small mute" style={{ margin: '6px 0 10px' }}>{L('كل المسجّلين واللي في الانتظار هيوصلهم إشعار.', 'Everyone registered or waiting gets notified.')}</p>
            <button type="button" className="btn ghost sm" disabled={busy} onClick={() => { if (confirm(L('متأكد إنك عايز تلغي الفعالية؟ مش هينفع ترجعها.', 'Cancel this event? This can’t be undone.'))) run('cancel', {}, () => L('الفعالية اتلغت وكل الناس اتبلغت.', 'Event cancelled and everyone was notified.')); }}>{L('الغي الفعالية', 'Cancel event')}</button>
          </div>
        </>)}
      </aside>
    </div>
  );
}

export default function Organizer() {
  const { L, ar, user, toast } = useApp();
  const [sp, setSp] = useSearchParams();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [all, setAll] = useState(false);
  const [form, setForm] = useState(null);
  const sel = sp.get('event');

  const load = useCallback(() => api(`/organizer/events${all ? '?all=1' : ''}`).then((r) => { setItems(r.items); setError(null); }).catch(setError), [all]);
  useEffect(() => { load(); }, [load]);

  const saved = (ev, promoted) => {
    const isNew = form === 'new';
    setForm(null); load();
    setSp({ event: String(ev.id) });
    toast(isNew ? L('الفعالية اتنشرت وظاهرة دلوقتي في «اكتشف».', 'Published. It now shows up in Discover.')
      : L(`التعديلات اتحفظت${promoted ? `، واتنقل ${promoted} من الانتظار` : ''}.`, `Changes saved${promoted ? `; ${promoted} moved in from the waitlist` : ''}.`));
  };

  return (
    <section className="band org-simple"><div className="wrap" style={{ maxWidth: 1240 }}>
      <div className="org-intro" style={{ paddingBlock: 'clamp(20px,4vw,44px)' }}>
        <span className="org-kicker">{L('مساحة المنظّم', 'ORGANIZER')}{user.org_name ? ` · ${user.org_name}` : ''}</span>
        <h1>{L('خلّي الناس تتجمع حوالين فعاليتك.', 'Bring people together around your event.')}</h1>
        <p>{L('انشر فعاليتك، وتابع التسجيلات، وأكّد الحضور على الباب، واعرف الناس قالت إيه بعدها.', 'Publish your event, follow sign-ups, check people in at the door, and see what they said afterwards.')}</p>
        <div className="acts" style={{ marginTop: 0 }}>
          <button type="button" className="btn mat" onClick={() => setForm('new')}>{L('+ أضف فعالية', '+ Add an event')}</button>
          {user.role === 'admin' && <button type="button" className={`mini ${all ? 'on' : ''}`} onClick={() => setAll(!all)}>{L('كل فعاليات المنظّمين', 'All organizers’ events')}</button>}
        </div>
      </div>
      {error ? <ErrorBox error={error} retry={load} /> : !items ? <Loading /> : (
        <div className="org-layout">
          <div className="org-created" style={{ paddingTop: 24 }}>
            <div className="sec-head"><h2>{L('فعالياتك', 'Your events')}</h2><span className="small mute">{items.length}</span></div>
            {items.length === 0 ? <p className="empty">{L('لسه مانشرتش فعاليات. دوس «أضف فعالية» وابدأ.', 'No events yet. Tap “Add an event” to start.')}</p> : (
              <div className="org-event-list">
                {items.map((e) => (
                  <button type="button" key={e.id} className={`org-event ${String(e.id) === sel ? 'sel' : ''}`} onClick={() => setSp({ event: String(e.id) })}>
                    <span className="org-event-date"><b>{dayN(e.start_at, ar)}</b><small>{mon(e.start_at, ar)}</small></span>
                    <span className="org-event-copy"><b>{e.title}</b><small>{e.past ? L('خلصت', 'Ended') : L(`${e.taken}/${e.capacity} مقعد${e.waiting ? ` · ${e.waiting} انتظار` : ''}`, `${e.taken}/${e.capacity} seats${e.waiting ? ` · ${e.waiting} waiting` : ''}`)}{e.status !== 'published' ? ` · ${e.status === 'cancelled' ? L('اتلغت', 'cancelled') : L('مخفية', 'hidden')}` : ''}</small></span>
                    <span className="org-event-arrow" aria-hidden="true">{ar ? '←' : '→'}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div style={{ paddingTop: 24 }}>
            {sel ? <Manage key={sel} id={sel} onChanged={load} onEdit={(e) => setForm(e)} />
              : <div className="empty panel">{items.length ? L('اختار فعالية من القايمة عشان تشوف أرقامها وتديرها.', 'Pick an event from the list to see its numbers and manage it.') : L('أول فعالية هتظهر هنا.', 'Your first event will show up here.')}</div>}
          </div>
        </div>
      )}
      {form && <EventForm initial={form === 'new' ? null : form} onClose={() => setForm(null)} onSaved={saved} />}
    </div></section>
  );
}
