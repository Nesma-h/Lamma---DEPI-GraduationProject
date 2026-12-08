import { useState } from 'react';
import { useApp, reducedMotion } from '../lib/app.jsx';
import { fullDate } from '../lib/format.js';
import { Modal, Kind } from './ui.jsx';

// Decorative QR-like pattern seeded by the registration, so each ticket looks unique.
function Qr({ seed }) {
  let s = seed * 9301 + 49297;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cells = [];
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const f = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    if (f) { const ix = x % 14, iy = y % 14, e = Math.max(Math.abs(ix - 3), Math.abs(iy - 3)); if (e === 3 || e <= 1) cells.push([x, y]); } else if (r() > 0.52) cells.push([x, y]);
  }
  return <svg className="qr" viewBox="0 0 21 21" fill="var(--ink)" aria-hidden="true">{cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />)}</svg>;
}

export function TicketModal({ e, onClose, msg }) {
  const { L, ar, user } = useApp();
  const my = e.my || {};
  return (
    <Modal onClose={onClose} label={L('تذكرتك', 'Your ticket')}>
      <div className="lany">
        <span className="strap" /><span className="clip" />
        <div className="ticket">
          <div className={`tt k-${e.type}`}><Kind type={e.type} /><h2 style={{ marginTop: 6 }}>{e.title}</h2></div>
          <div className="tb">
            <dl>
              <dt>{L('الاسم', 'Name')}</dt><dd>{user?.name}</dd>
              <dt>{L('اليوم', 'Date')}</dt><dd>{fullDate(e.start_at, ar)}</dd>
              <dt>{L('المكان', 'Venue')}</dt><dd>{e.venue}</dd>
              <dt>{L('المقعد', 'Seat')}</dt><dd className="num">{my.seat ?? '—'}</dd>
            </dl>
            <Qr seed={(my.id || 1) * 7 + (my.seat || 0)} />
          </div>
          <div className="perf" />
          <p className="small mute" style={{ padding: '12px 22px 18px' }}>
            {my.status === 'confirmed' || my.status === 'attended' ? L('حضورك مؤكد. ورّي التذكرة دي على الباب.', 'You’re confirmed. Show this ticket at the door.')
              : L('مقعد حي: أكّد حضورك قبل الفعالية عشان يفضل باسمك.', 'Live seat: confirm before the event to keep it in your name.')}
          </p>
        </div>
      </div>
      <p className="note">{msg || L('دي تذكرتك. هتلاقيها دايماً في «تذاكري».', 'Here’s your ticket. It’s always under My tickets.')}</p>
      <div className="acts"><button type="button" className="btn straw" onClick={onClose}>{L('تمام', 'Done')}</button></div>
    </Modal>
  );
}

export function Queue({ pos }) {
  const { L } = useApp();
  const ahead = Math.min(pos - 1, 8), more = pos - 1 - ahead;
  return (
    <div className="queue"><div className="qline" aria-label={L(`ترتيبك ${pos} في قايمة الانتظار`, `Position ${pos} on the waitlist`)}>
      <span className="door" title={L('باب الدخول', 'Entrance')} />
      {[...Array(Math.max(0, ahead))].map((_, i) => <i key={i} className="q" />)}
      {more > 0 && <span className="qmore">+{more}</span>}
      <i className="q you" /><i className="q" style={{ opacity: 0.5 }} /><i className="q" style={{ opacity: 0.3 }} />
    </div></div>
  );
}

export function WaitModal({ e, onClose }) {
  const { L, user } = useApp();
  const pos = e.my?.position || 1;
  return (
    <Modal onClose={onClose} label={L('قايمة الانتظار', 'Waitlist')}>
      <div className="sheet">
        <Kind type={e.type} />
        <h2 style={{ marginTop: 6 }}>{L('انت في قايمة الانتظار', 'You’re on the waitlist')}</h2>
        <p className="mute" style={{ marginTop: 6 }}>{e.title}</p>
        <Queue pos={pos} />
        <p style={{ marginTop: 10 }}>
          {L(`ترتيبك ${pos}. أول ما حد يلغي أو المنظّم يزوّد المقاعد أو يحرر المقاعد اللي ماتأكدتش، المقعد بيروح لأول واحد في الطابور وهيوصلك إشعار.`,
            `You’re number ${pos}. When someone cancels, the organizer adds seats, or unconfirmed seats are released, the seat goes to the front of the line and you get a notification.`)}
          {user?.reliability != null && L(` نسبة التزامك ${user.reliability}%.`, ` Your reliability is ${user.reliability}%.`)}
        </p>
        <div className="acts"><button type="button" className="btn" onClick={onClose}>{L('تمام', 'Done')}</button></div>
      </div>
    </Modal>
  );
}

export function RateModal({ e, onClose, onDone, submit }) {
  const { L, ar, errText } = useApp();
  const [lvl, setLvl] = useState(e.my?.rated?.score || 0);
  const [tags, setTags] = useState([]);
  const [text, setText] = useState(e.my?.rated?.comment || '');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const LV = ar ? ['ضعيفة', 'مقبولة', 'كويسة', 'ممتازة', 'استثنائية'] : ['Poor', 'Okay', 'Good', 'Great', 'Outstanding'];
  const RT = ar ? ['المحتوى', 'المتحدثين', 'التنظيم', 'المكان', 'الناس اللي قابلتهم'] : ['Content', 'Speakers', 'Organization', 'Venue', 'People I met'];
  const pick = (n, btns) => {
    setLvl(n);
    if (!reducedMotion()) btns?.forEach((x, i) => { if (i < n) x.animate([{ transform: 'scaleY(.3)' }, { transform: 'scaleY(1.12)' }, { transform: 'scaleY(1)' }], { duration: 520, delay: i * 60, easing: 'cubic-bezier(.34,1.5,.64,1)' }); });
  };
  const send = async () => {
    setBusy(true); setErr('');
    const liked = tags.length ? `${L('أكتر حاجة عجبتني', 'Liked most')}: ${tags.join(ar ? '، ' : ', ')}. ` : '';
    try { await submit({ score: lvl, comment: (liked + text).trim() }); setDone(true); onDone?.(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  return (
    <Modal onClose={onClose} label={L('تقييم الفعالية', 'Rate the event')}>
      <div className="sheet">
        {done ? (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <span className="stamp" style={{ fontSize: 28 }}>{L('اتقيّمت', 'Rated')}</span>
            <p style={{ marginTop: 18 }}>{L('شكراً. رأيك بيوصل للمنظّم، وبيدخل في ملخص التقييمات اللي بيشوفه.', 'Thanks. Your rating goes to the organizer and into the ratings summary they see.')}</p>
            <div className="acts" style={{ justifyContent: 'center' }}><button type="button" className="btn" onClick={onClose}>{L('تمام', 'Done')}</button></div>
          </div>
        ) : (<>
          <h2>{L(`إيه رأيك في ${e.title}؟`, `How was ${e.title}?`)}</h2>
          <div className="eq" role="radiogroup" aria-label={L('التقييم', 'Rating')}>
            {LV.map((l, i) => (
              <button key={l} type="button" role="radio" aria-checked={lvl === i + 1} aria-label={l} className={`${i < lvl ? 'on' : ''} ${i === 4 && lvl === 5 ? 'top' : ''}`} style={{ '--h': `${28 + i * 18}%` }}
                onClick={(ev) => pick(i + 1, [...ev.currentTarget.parentNode.children])} />
            ))}
          </div>
          <div className="eqlab"><span>{LV[0]}</span><b style={{ color: 'var(--ink)' }}>{lvl ? LV[lvl - 1] : L('اختار من الأعمدة', 'Pick a bar')}</b><span>{LV[4]}</span></div>
          <p className="small mute" style={{ marginTop: 16 }}>{L('أكتر حاجة عجبتك', 'What you liked most')}</p>
          <div className="chiprow" style={{ marginTop: 6 }}>
            {RT.map((t) => <button key={t} type="button" className="chip" aria-pressed={tags.includes(t)} onClick={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}>{t}</button>)}
          </div>
          <label className="lbl mute" htmlFor="rtxt">{L('كلمة للمنظّم (اختياري)', 'A note for the organizer (optional)')}</label>
          <textarea className="plain" id="rtxt" maxLength={450} value={text} onChange={(x) => setText(x.target.value)} />
          {err && <p className="err">{err}</p>}
          <div className="acts">
            <button type="button" className="btn mat" disabled={!lvl || busy} onClick={send}>{L('ابعت التقييم', 'Submit rating')}</button>
            <button type="button" className="btn ghost" onClick={onClose}>{L('بعدين', 'Later')}</button>
          </div>
        </>)}
      </div>
    </Modal>
  );
}
