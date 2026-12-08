import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import { api } from '../lib/api.js';
import { dayN, mon, wday, SOURCES } from '../lib/format.js';
import { Loading, ErrorBox, Kind } from '../components/ui.jsx';
import { TicketModal, WaitModal, RateModal, Queue } from '../components/Ticket.jsx';

export default function Tickets() {
  const { L, ar, tx, user, toast, errText, refreshMe } = useApp();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(() => api('/me/registrations').then((r) => { setItems(r.items); setError(null); return r.items; }).catch(setError), []);
  useEffect(() => { load(); }, [load]);

  if (error) return <section className="band"><ErrorBox error={error} retry={load} /></section>;
  if (!items) return <Loading />;

  const upcoming = items.filter((e) => !e.past);
  const past = items.filter((e) => e.past).reverse();
  const history = past.filter((e) => e.my?.status && e.my.status !== 'waitlist');
  const rel = user?.reliability;
  const attended = history.filter((e) => e.my.status === 'attended').length;

  const act = async (e, path, msg) => {
    setBusy(e.id);
    try {
      const r = await api(`/events/${e.id}/${path}`, { method: 'POST' });
      await load(); refreshMe();
      toast(typeof msg === 'function' ? msg(r) : msg);
    } catch (x) { toast(errText(x)); } finally { setBusy(null); }
  };

  const stub = (e) => {
    const my = e.my || {};
    let st, acts;
    if (e.status === 'cancelled') {
      st = <span className="pillst pink">{L('المنظّم لغى الفعالية', 'The organizer cancelled this event')}</span>;
      acts = null;
    } else if (e.past) {
      const had = ['registered', 'confirmed', 'attended'].includes(my.status);
      st = my.rated ? <span className="stamp" style={{ fontSize: 15 }}>{L('اتقيّمت', 'Rated')}</span>
        : had ? <span className="pillst">{L('خلصت، مستني رأيك', 'Ended, waiting for your rating')}</span>
          : <span className="pillst">{L('خلصت وانت كنت في الانتظار', 'Ended while you were waitlisted')}</span>;
      acts = !my.rated && had && <button type="button" className="btn mat" onClick={() => setModal({ k: 'rate', e })}>{L('قيّم', 'Rate')}</button>;
    } else if (my.status === 'waitlist') {
      st = <><span className="pillst warn">{L('في الانتظار، ترتيبك', 'Waitlisted, number')} <b className="num">{my.position}</b></span><Queue pos={my.position} /></>;
      acts = <>
        <button type="button" className="btn ghost" onClick={() => setModal({ k: 'wait', e })}>{L('ترتيبي في الانتظار', 'My waitlist spot')}</button>
        <button type="button" className="btn ghost" disabled={busy === e.id} onClick={() => act(e, 'cancel', L('طلعت من قايمة الانتظار.', 'You left the waitlist.'))}>{L('اطلع من الانتظار', 'Leave waitlist')}</button>
      </>;
    } else if (my.status === 'registered') {
      st = <><span className="pillst warn">{L('محتاج تأكيد', 'Needs confirming')}</span> <span className="small mute">{L('مقعد', 'Seat')} {my.seat}</span></>;
      acts = <>
        <button type="button" className="btn mat" disabled={busy === e.id} onClick={() => act(e, 'confirm', L('حضورك اتأكد. مقعدك ثابت باسمك.', 'You’re confirmed. The seat stays in your name.'))}>{L('أكّد حضوري', 'Confirm I’m coming')}</button>
        <button type="button" className="btn ghost" onClick={() => setModal({ k: 'ticket', e })}>{L('اعرض تذكرتي', 'Show my ticket')}</button>
        <button type="button" className="btn ghost" disabled={busy === e.id} onClick={() => { if (confirm(L('متأكد؟ مقعدك هيروح لأول حد في الانتظار.', 'Sure? Your seat goes to the first person waiting.'))) act(e, 'cancel', (r) => (r.promoted ? L('اتنازلت عن مقعدك وراح لأول حد في الانتظار. شكراً إنك قلت بدري.', 'Seat given up and passed to the first person waiting. Thanks for saying early.') : L('اتلغى حجزك.', 'Booking cancelled.'))); }}>{L('مش هقدر أحضر', 'I can’t make it')}</button>
      </>;
    } else {
      st = <><span className="stamp" style={{ fontSize: 15 }}>{L('مؤكد', 'Confirmed')}</span> <span className="small mute">{L('مقعد', 'Seat')} {my.seat}</span></>;
      acts = <>
        <button type="button" className="btn mat" onClick={() => setModal({ k: 'ticket', e })}>{L('اعرض تذكرتي', 'Show my ticket')}</button>
        <Link className="btn ghost" to={`/events/${e.id}`}>{L('التفاصيل', 'Details')}</Link>
      </>;
    }
    return (
      <article className="stub" key={e.id}>
        <div className={`sd k-${e.type}`}><b>{dayN(e.start_at, ar)}</b><span className="small">{mon(e.start_at, ar)}</span></div>
        <div className="sm">
          <Kind type={e.type} />
          <h3 style={{ margin: '4px 0 6px' }}><Link to={`/events/${e.id}`} style={{ textDecoration: 'none' }}>{e.title}</Link></h3>
          <p className="small mute" style={{ marginBottom: 6 }}>{wday(e.start_at, ar)}{e.venue ? ` · ${e.venue}` : ''}{e.source !== 'local' ? ` · ${tx(SOURCES[e.source])}` : ''}</p>
          <div>{st}</div>
        </div>
        <div className="sa">{acts}</div>
      </article>
    );
  };

  return (
    <>
      <section className="band relband"><div className="wrap relstrip">
        <div className="big">{rel != null ? `${rel}%` : '—'}</div>
        <div>
          <h2>{L('نسبة التزامك', 'Your reliability')}</h2>
          <p style={{ maxWidth: '58ch', marginTop: 4 }}>
            {rel != null ? L(`حضرت ${attended} من ${history.length} فعالية خلصت وكان ليك فيها مقعد. الالتزام العالي بيبان للمنظّمين ولزمايلك في التيم.`, `You attended ${attended} of the ${history.length} finished events where you had a seat. High reliability is visible to organizers and teammates.`)
              : L('لسه مفيش فعاليات خلصت وانت حاضرها. أول ما تحضر وتتسجّل على الباب، النسبة هتظهر هنا.', 'No finished events yet. Once you attend and get checked in, your score shows up here.')}
          </p>
          {history.length > 0 && <div className="dots" aria-hidden="true">{history.slice(0, 16).map((e) => <i key={e.id} className={e.my.status === 'attended' ? '' : 'miss'} />)}</div>}
        </div>
      </div></section>
      <section className="band"><div className="wrap">
        <h1 style={{ fontSize: 'clamp(28px,3.4vw,40px)' }}>{L('تذاكري', 'My tickets')}</h1>
        <div className="tlist">
          {upcoming.length ? upcoming.map(stub) : (
            <div className="empty">{L('مفيش حجوزات جاية. ', 'No upcoming bookings. ')}<Link to="/">{L('اكتشف فعاليات قريبة منك', 'Discover events near you')}</Link></div>
          )}
        </div>
        {past.length > 0 && (<>
          <h2 style={{ marginTop: 36 }}>{L('فعاليات خلصت', 'Past events')}</h2>
          <div className="tlist">{past.map(stub)}</div>
        </>)}
      </div></section>
      {modal?.k === 'ticket' && <TicketModal e={modal.e} onClose={() => setModal(null)} />}
      {modal?.k === 'wait' && <WaitModal e={modal.e} onClose={() => setModal(null)} />}
      {modal?.k === 'rate' && <RateModal e={modal.e} onClose={() => setModal(null)} onDone={load} submit={(b) => api(`/events/${modal.e.id}/rate`, { method: 'POST', body: b })} />}
    </>
  );
}
