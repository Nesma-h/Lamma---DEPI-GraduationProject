import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import { api } from '../lib/api.js';
import { fullDate, timeRange, capText, isOngoing, SOURCES, firstName } from '../lib/format.js';
import { Loading, ErrorBox, Kind, Av } from '../components/ui.jsx';
import { TicketModal, WaitModal, RateModal, Queue } from '../components/Ticket.jsx';
import { eventImage } from './Home.jsx';

function Seats({ e, seats, mine }) {
  const { L } = useApp();
  const unit = Math.max(1, Math.ceil(e.capacity / 120));
  const n = Math.ceil(e.capacity / unit), cols = n > 60 ? 15 : 10;
  const taken = new Set(seats.map((s) => Math.floor((s - 1) / unit)));
  const meIdx = mine?.seat ? Math.min(n - 1, Math.floor((mine.seat - 1) / unit)) : -1;
  return (
    <>
      <div className="seats" style={{ '--cols': cols }}>
        {[...Array(n)].map((_, i) => {
          const r = Math.floor(i / cols), c = i % cols, d = Math.hypot(r - n / cols / 2, c - cols / 2) * 28;
          return <i key={i} className={`seat ${i === meIdx ? 'mine' : taken.has(i) ? 't' : ''}`} style={{ '--d': `${Math.round(d)}ms` }} />;
        })}
      </div>
      <div className="key">
        <span><i style={{ background: 'var(--mat)' }} />{L('محجوز', 'Taken')}</span>
        <span><i style={{ background: 'var(--bg2)' }} />{L('فاضي', 'Free')}</span>
        {meIdx >= 0 && <span><i style={{ background: 'var(--straw)' }} />{L('مقعدك', 'Your seat')}</span>}
        {unit > 1 && <span>{L(`كل مربع = ${unit} مقاعد`, `Each square = ${unit} seats`)}</span>}
      </div>
    </>
  );
}

function GoPanel({ e, onChange }) {
  const { L, tx, meta, user, toast, errText } = useApp();
  const [go, setGo] = useState(null);
  const [area, setArea] = useState('');
  const [busy, setBusy] = useState(false);
  const booked = ['registered', 'confirmed', 'attended'].includes(e.my?.status);

  useEffect(() => {
    if (!user) return;
    api(`/events/${e.id}/go`).then((r) => { setGo(r); setArea(r.area || ''); }).catch(() => setGo(null));
  }, [e.id, user]);

  if (!meta) return null;
  const areas = Object.entries(meta.AREAS).sort(([, a], [, b]) => (a.city === e.city ? 0 : 1) - (b.city === e.city ? 0 : 1));
  const act = async (method) => {
    setBusy(true);
    try {
      const r = await api(`/events/${e.id}/go`, { method, body: method === 'POST' ? { area } : undefined });
      setGo(r);
      toast(method === 'POST'
        ? L(`انضميت. هتتقابلوا عند ${tx(r.meet)} قبل البداية بساعة.`, `You’re in. You’ll meet at ${tx(r.meet)} an hour before the start.`)
        : L('طلعت من اللمّة.', 'You left the group.'));
      onChange?.();
    } catch (x) { toast(errText(x)); } finally { setBusy(false); }
  };
  const chosen = area && meta.AREAS[area];
  const people = go && go.area === area ? go.people : [];
  const total = go?.byArea?.reduce((s, x) => s + x.n, 0) || 0;

  return (
    <div className="panel soft go">
      <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="var(--mat)" /><path d="M26 13c-5.5 0-10 4.4-10 9.8 0 7.6 10 16.2 10 16.2s10-8.6 10-16.2c0-5.4-4.5-9.8-10-9.8z" fill="var(--onmat)" /><circle cx="26" cy="23" r="4" fill="var(--mat)" /></svg>
      <div>
        <h3>{L('روحوا سوا', 'Go together')}</h3>
        {!user ? (
          <p className="small" style={{ marginTop: 4 }}>{L(`${total ? `${total} ناس متفقين يروحوا سوا. ` : ''}سجّل دخولك واحجز مقعدك، وهنوريك مين من منطقتك رايح عشان تتقابلوا وتروحوا مع بعض.`, `${total ? `${total} people are travelling together. ` : ''}Sign in and book a seat to see who from your area is going, so you can meet and travel together.`)}</p>
        ) : (<>
          <div className="goarea">
            <label className="lbl" htmlFor="areaSel">{L('انت جاي من فين؟', 'Where will you be coming from?')}</label>
            <div className="field"><select id="areaSel" value={area} onChange={(x) => setArea(x.target.value)} disabled={go?.joined}>
              <option value="" disabled>{L('اختار منطقتك', 'Pick your area')}</option>
              {areas.map(([k, v]) => <option key={k} value={k}>{tx(v.name)} ({tx(meta.CITIES[v.city])})</option>)}
            </select></div>
          </div>
          <p className="small" style={{ marginTop: 4 }}>
            {!chosen ? L('قول لنا انت جاي منين، وهنوريك مين من منطقتك رايح نفس الفعالية عشان تروحوا سوا.', 'Tell us where you’re coming from and we’ll show who from your area is going, so you can travel together.')
              : people.length ? L(`${people.length} من ${tx(chosen.name)} رايحين. اتقابلوا عند ${tx(chosen.meet)} قبل البداية بساعة وروحوا مع بعض.`, `${people.length} from ${tx(chosen.name)} are going. Meet at ${tx(chosen.meet)} an hour before the start and travel together.`)
                : L(`لسه مفيش حد من ${tx(chosen.name)} انضم. ضيف نفسك، وأول ما حد يختار نفس المنطقة هيوصلك إشعار.`, `Nobody from ${tx(chosen.name)} has joined yet. Add yourself and you’ll be notified when someone picks the same area.`)}
          </p>
          <div className="faces">
            {people.map((p) => <Av key={p.id} name={p.name} />)}
            {go?.joined && <Av name={user.name} color="var(--straw)" title={user.name}>{L('أنت', 'You')}</Av>}
          </div>
          {!booked && <p className="small" style={{ marginTop: 8, fontWeight: 600 }}>{e.my?.status === 'waitlist' ? L('انت في قايمة الانتظار. هتقدر تنضم للّمة أول ما مقعدك يتأكد.', 'You’re on the waitlist. You can join once you have a seat.') : L('احجز مقعدك الأول عشان تقدر تنضم للّمة.', 'Book your seat first to join the group.')}</p>}
          <div className="cta" style={{ marginBottom: 0 }}>
            {go?.joined
              ? <><span className="pillst ok">{L('انت في اللمّة', 'You’re in')}</span><button type="button" className="btn ghost sm" disabled={busy} onClick={() => act('DELETE')}>{L('اطلع منها', 'Leave')}</button></>
              : <button type="button" className="btn mat sm" disabled={!booked || !area || busy} onClick={() => act('POST')}>{people.length ? L('انضم لِلّمة', 'Join them') : L('ضيف نفسك', 'Add me')}</button>}
          </div>
        </>)}
      </div>
    </div>
  );
}

export default function EventPage() {
  const { id } = useParams();
  const { L, ar, tx, meta, user, toast, errText, refreshMe } = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api(`/events/${id}`).then((r) => { setData(r); setError(null); return r; }).catch(setError), [id]);
  useEffect(() => { setData(null); load(); }, [load, user?.id]);

  if (error) return <section className="band"><ErrorBox error={error} retry={load} /></section>;
  if (!data) return <Loading />;
  const { event: e, going, reviews, seats } = data;
  const my = e.my;
  const external = e.source !== 'local';
  const ongoing = isOngoing(e);
  const canManage = user && (user.role === 'admin' || user.id === e.organizer?.id);
  const sep = ar ? '، ' : ', ';

  const act = async (path, after) => {
    if (!user) { nav(`/login?next=${encodeURIComponent(loc.pathname)}`); return; }
    setBusy(true);
    try {
      const r = await api(`/events/${e.id}/${path}`, { method: 'POST' });
      const fresh = await load();
      refreshMe();
      after?.(r, fresh?.event);
    } catch (x) { toast(errText(x)); } finally { setBusy(false); }
  };
  const book = () => act('register', (r, fe) => setModal(r.status === 'waitlist' ? { k: 'wait', e: fe } : { k: 'ticket', e: fe, msg: L('اتحجزلك مقعد. أكّد حضورك من «تذاكري» قبل الفعالية.', 'Seat booked. Confirm from My tickets before the event.') }));
  const cancelIt = () => {
    if (!confirm(my?.status === 'waitlist' ? L('تطلع من قايمة الانتظار؟', 'Leave the waitlist?') : L('متأكد إنك مش هتقدر تحضر؟ مقعدك هيروح لأول حد في الانتظار.', 'Sure you can’t make it? Your seat goes to the first person waiting.'))) return;
    act('cancel', (r) => toast(r.promoted ? L('اتنازلت عن مقعدك وراح لأول حد في الانتظار. شكراً إنك قلت بدري.', 'You gave up your seat and it went to the first person waiting. Thanks for saying early.') : L('اتلغى حجزك.', 'Your booking is cancelled.')));
  };
  const confirmIt = () => act('confirm', () => toast(L('حضورك اتأكد. مقعدك ثابت باسمك.', 'You’re confirmed. The seat stays in your name.')));

  const teamBtn = e.type === 'hack' && !e.past && !external && <Link className="btn ghost" to={`/teams?event=${e.id}`}>{L('دوّر على تيم', 'Find a team')}</Link>;
  let cta;
  if (external) {
    cta = <>
      <a className="btn mat" href={e.external_url} target="_blank" rel="noopener noreferrer">{L(`سجّل على ${tx(SOURCES[e.source])}`, `Register on ${tx(SOURCES[e.source])}`)} <span aria-hidden="true">↗</span></a>
      <span className="mute small" style={{ flexBasis: '100%' }}>{L('الفعالية دي جاية من مصدر خارجي، والتسجيل بيتم على موقعهم.', 'This event comes from an outside source; registration happens on their site.')}</span>
    </>;
  } else if (e.past) {
    const attended = ['registered', 'confirmed', 'attended'].includes(my?.status);
    cta = my?.rated ? <div className="state"><span className="stamp">{L('اتقيّمت', 'Rated')}</span><span>{L('شكراً، تقييمك وصل للمنظّم.', 'Thanks, your rating reached the organizer.')}</span></div>
      : attended ? <button type="button" className="btn mat" onClick={() => setModal({ k: 'rate' })}>{L('قيّم الفعالية', 'Rate this event')}</button>
        : <span className="mute small">{L('الفعالية خلصت', 'Ended on')} {fullDate(e.start_at, ar)}</span>;
  } else if (!my?.status) {
    cta = e.left
      ? <><button type="button" className="btn mat" disabled={busy} onClick={book}>{user ? L('احجز مقعدك', 'Book your seat') : L('سجّل دخول واحجز', 'Sign in to book')}</button>{teamBtn}</>
      : <><button type="button" className="btn straw" disabled={busy} onClick={book}>{L('ادخل قايمة الانتظار', 'Join the waitlist')}</button>{teamBtn}
        <span className="mute small" style={{ flexBasis: '100%' }}>{L(`${e.waiting} قبلك في الطابور. أول ما مقعد يتحرر بيروح لأول واحد.`, `${e.waiting} ahead of you. Freed seats go to the front of the line.`)}</span></>;
  } else if (my.status === 'waitlist') {
    cta = <>
      <div className="state"><span className="pillst warn">{L('في الانتظار', 'Waitlisted')}</span><span>{L('ترتيبك', 'You’re number')} <b className="num">{my.position}</b></span></div>
      <button type="button" className="btn ghost" onClick={() => setModal({ k: 'wait' })}>{L('ترتيبي في الانتظار', 'My waitlist spot')}</button>
      <button type="button" className="lnk" disabled={busy} onClick={cancelIt}>{L('اطلع من الانتظار', 'Leave waitlist')}</button>{teamBtn}
      <div style={{ flexBasis: '100%' }}><Queue pos={my.position} /></div>
    </>;
  } else {
    cta = <>
      <div className="state"><span className={`pillst ${my.status === 'registered' ? 'warn' : 'ok'}`}>{my.status === 'registered' ? L('مسجّل، محتاج تأكيد', 'Registered, needs confirming') : L('حضورك مؤكد', 'Attendance confirmed')}</span><span>{L('مقعد رقم', 'Seat')} <b className="num">{my.seat}</b></span></div>
      {my.status === 'registered' && <button type="button" className="btn mat" disabled={busy} onClick={confirmIt}>{L('أكّد حضوري', 'Confirm I’m coming')}</button>}
      <button type="button" className="btn ghost" onClick={() => setModal({ k: 'ticket' })}>{L('اعرض تذكرتي', 'Show my ticket')}</button>
      {teamBtn}
      <button type="button" className="lnk" disabled={busy} onClick={cancelIt}>{L('مش هقدر أحضر', 'I can’t make it')}</button>
    </>;
  }

  return (
    <>
      <section className={`band hero k-${e.type}`}><div className="wrap">
        <div>
          <button type="button" className="back" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}>{L('→ رجوع', '← Back')}</button><br />
          <Kind type={e.type} />
          {e.status !== 'published' && <span className="pillst pink" style={{ marginInlineStart: 8 }}>{e.status === 'cancelled' ? L('اتلغت', 'Cancelled') : L('مخفية', 'Hidden')}</span>}
          <h1>{e.title}</h1>
          {canManage && !external && <Link className="btn ghost sm" style={{ marginTop: 14 }} to={`/organizer?event=${e.id}`}>{L('إدارة الفعالية', 'Manage event')}</Link>}
        </div>
        <div className="ev-ph" aria-hidden="true"><img src={eventImage(e)} alt="" onError={(x) => { x.currentTarget.src = `/img/${e.type}.webp`; }} /></div>
        <dl className="facts">
          <dt>{L('اليوم', 'Date')}</dt><dd>{fullDate(e.start_at, ar)}{ongoing ? ` (${L('شغّالة دلوقتي', 'happening now')})` : ''}</dd>
          <dt>{L('الوقت', 'Time')}</dt><dd>{timeRange(e, ar)}</dd>
          <dt>{L('المكان', 'Venue')}</dt><dd>{e.venue ? `${e.venue}${sep}` : ''}{tx(meta?.CITIES?.[e.city])}</dd>
          <dt>{L('المنظّم', 'Organizer')}</dt><dd>{e.organizer?.org_name || e.organizer?.name || tx(SOURCES[e.source])}</dd>
        </dl>
      </div></section>

      <section className="band"><div className="wrap det">
        <div className="stack-col">
          <div>
            <p className="lead" style={{ whiteSpace: 'pre-line' }}>{e.description}</p>
            <div className="tags">
              {e.tags.map((t) => <span key={t} className="tag">{tx(meta?.TAGS?.[t]) || t}</span>)}
              {e.fit != null && <span className="tag">{L(`تطابق ${e.fit}% مع اهتماماتك`, `${e.fit}% match with your interests`)}</span>}
              {external && <span className="tag">{L('المصدر', 'Source')}: {tx(SOURCES[e.source])}</span>}
              {e.rating && <span className="tag">★ {e.rating.avg} ({e.rating.count})</span>}
            </div>
            {e.tracks?.length > 0 && <p className="small mute" style={{ marginTop: 14 }}>{L('التراكات:', 'Tracks:')} {e.tracks.join(sep)}</p>}
            <div className="cta">{cta}</div>
          </div>
          {!external && !e.past && e.city !== 'onl' && e.city !== 'intl' && <GoPanel e={e} onChange={load} />}
          {!external && (
            <div className="panel">
              <h3>{L('مين رايح', 'Who’s going')}</h3>
              <p className="small mute">{e.taken ? L(`${e.taken} حاجزين مقاعد${e.waiting ? `، و${e.waiting} في الانتظار` : ''}.`, `${e.taken} have seats${e.waiting ? `, ${e.waiting} waiting` : ''}.`) : L('لسه محدش حجز. كن أول واحد!', 'No one has booked yet. Be the first!')}</p>
              <div className="faces">{going.map((p) => <Av key={p.id} name={p.name} title={firstName(p.name)} />)}{e.taken > going.length && <span className="small mute" style={{ alignSelf: 'center', marginInlineStart: 8 }}>+{e.taken - going.length}</span>}</div>
            </div>
          )}
          {reviews.length > 0 && (
            <div className="panel">
              <h3>{L('آراء الناس اللي حضروا', 'What attendees said')}</h3>
              <ul className="reviews">{reviews.map((r, i) => (
                <li key={i}><Av name={r.name} /><div><b>{firstName(r.name)}</b> <span className="stars" aria-label={`${r.score}/5`}>{'★'.repeat(r.score)}<span className="mute">{'★'.repeat(5 - r.score)}</span></span><p className="small">{r.comment}</p></div></li>
              ))}</ul>
            </div>
          )}
        </div>
        <aside className="panel" style={{ alignSelf: 'start' }}>
          {external ? (<>
            <h2>{L('فعالية من برّه لمّة', 'An outside event')}</h2>
            <p className="small mute" style={{ marginTop: 8 }}>{L(`جبناها من ${tx(SOURCES[e.source])} عشان تلاقي كل الفرص في مكان واحد. المقاعد والتسجيل بيتداروا هناك.`, `We pulled this from ${tx(SOURCES[e.source])} so every opportunity is in one place. Seats and sign-ups are handled there.`)}</p>
            <a className="btn ghost" style={{ marginTop: 14 }} href={e.external_url} target="_blank" rel="noopener noreferrer">{L('افتح الصفحة الأصلية', 'Open the original page')} ↗</a>
          </>) : (<>
            <div className="capnum"><h2>{L('المقاعد', 'Seats')}</h2><span><b className="num">{e.taken}</b> <span className="mute">/ {e.capacity}</span></span></div>
            <Seats e={e} seats={seats} mine={my} />
            <p className="small mute" style={{ marginTop: 12 }}>
              {e.past ? L('الفعالية انتهت.', 'This event has ended.') : e.left ? L(`فاضل ${e.left} مقعد. أكّد حضورك قبل الفعالية عشان المقعد يفضل باسمك.`, `${e.left} seats left. Confirm before the event to keep your seat.`)
                : L(`المقاعد اكتملت، و${e.waiting} في الانتظار. المقاعد اللي ماتأكدتش ممكن تتحرر وتروح لأول واحد في الطابور.`, `Fully booked, ${e.waiting} waiting. Unconfirmed seats may be released to the front of the line.`)}
            </p>
            <p className="small" style={{ marginTop: 8 }}>{capText(e, L)}</p>
          </>)}
        </aside>
      </div></section>

      {modal?.k === 'ticket' && <TicketModal e={modal.e || e} msg={modal.msg} onClose={() => setModal(null)} />}
      {modal?.k === 'wait' && <WaitModal e={modal.e || e} onClose={() => setModal(null)} />}
      {modal?.k === 'rate' && <RateModal e={e} onClose={() => setModal(null)} onDone={load} submit={(b) => api(`/events/${e.id}/rate`, { method: 'POST', body: b })} />}
    </>
  );
}
