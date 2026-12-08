import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import { dayN, mon, wday, capText, isOngoing, SOURCES } from '../lib/format.js';
import { Kind } from './ui.jsx';
import { closeness } from './Orbit.jsx';

export const EMPTY_FILTERS = { q: '', type: 'all', city: 'all', when: 'all', tags: [], source: 'all' };

export function EventCard({ e, hot, setHot }) {
  const { L, ar, tx, meta } = useApp();
  const nav = useNavigate();
  const open = () => nav(`/events/${e.id}`);
  const my = e.my?.status;
  const ongoing = isOngoing(e);
  return (
    <article className={`ec k-${e.type} ${hot === e.id ? 'hot' : ''}`} tabIndex={0} onClick={open}
      onKeyDown={(k) => { if (k.key === 'Enter') open(); }} onPointerEnter={() => setHot?.(e.id)} onFocus={() => setHot?.(e.id)}>
      {ongoing && e.end_at
        ? <div className="ec-date"><small>{L('مفتوح لحد', 'Open until')}</small><b>{dayN(e.end_at, ar)}</b><span>{mon(e.end_at, ar)}</span></div>
        : <div className="ec-date"><b>{dayN(e.start_at, ar)}</b><span>{mon(e.start_at, ar)}</span><small>{wday(e.start_at, ar)}</small></div>}
      <div className="ec-main">
        <div className="ec-top">
          <Kind type={e.type} />
          {e.fit != null
            ? <span className="ec-fit">{L('ملائم لاهتماماتك', 'Interest fit')} <b>{e.fit}%</b></span>
            : e.source !== 'local' && <span className="ec-fit">{tx(SOURCES[e.source])}</span>}
        </div>
        <h3><Link to={`/events/${e.id}`} onClick={(x) => x.stopPropagation()} style={{ textDecoration: 'none' }}>{e.title}</Link></h3>
        <p>{e.venue ? `${e.venue}${ar ? '، ' : ', '}` : ''}{tx(meta?.CITIES?.[e.city])}</p>
        <div className="ec-bottom">
          <span className="mute">{capText(e, L)}</span>
          {my ? <span className="mine">{my === 'waitlist' ? L(`في الانتظار #${e.my.position}`, `Waitlist #${e.my.position}`) : my === 'confirmed' ? L('مؤكد', 'Confirmed') : my === 'attended' ? L('حضرت', 'Attended') : L('مسجّل', 'Registered')}</span>
            : <span className="ec-arrow" aria-hidden="true">↗</span>}
        </div>
      </div>
    </article>
  );
}

// Type tabs + filter panel + list. Filters are owned by the parent.
export default function EventList({ items, loading, filters, setFilters, hot, setHot, title, showSource = true, note }) {
  const { L, tx, meta } = useApp();
  const f = filters;
  const nf = f.tags.length + (f.when !== 'all' ? 1 : 0) + (f.source !== 'all' ? 1 : 0) + (f.city !== 'all' ? 1 : 0);
  const set = (patch) => setFilters({ ...f, ...patch });
  const togTag = (k) => set({ tags: f.tags.includes(k) ? f.tags.filter((x) => x !== k) : [...f.tags, k] });
  const open = f._open;
  const kinds = [['all', L('الكل', 'All')], ['hack', L('هاكاثونز', 'Hackathons')], ['work', L('ورش', 'Workshops')], ['talk', L('لقاءات', 'Talks')]];
  const when = (e) => (isOngoing(e) && e.end_at ? e.end_at : e.start_at);
  const sorted = [...(items || [])].sort((a, b) => (b.fit != null ? (b.fit - a.fit) : 0)
    || ((a.source === 'local' ? 0 : 1) - (b.source === 'local' ? 0 : 1)) || when(a).localeCompare(when(b)));

  return (
    <>
      <div className="sec-head">
        <h2>{title}</h2>
        <div className="ctrls">
          <div className="ktabs" role="group" aria-label={L('النوع', 'Type')}>
            {kinds.map(([k, l]) => <button key={k} type="button" aria-pressed={f.type === k} onClick={() => set({ type: k })}>{l}</button>)}
          </div>
          <button type="button" className="chip" aria-expanded={!!open} onClick={() => set({ _open: !open })}>{L('فلاتر', 'Filters')}{nf ? ` (${nf})` : ''}</button>
        </div>
      </div>
      <div className="fpanel" hidden={!open}>
        <div className="row"><span className="small mute">{L('المواضيع', 'Topics')}</span><div className="chiprow">
          {meta && Object.entries(meta.TAGS).map(([k, v]) => <button key={k} type="button" className="chip" aria-pressed={f.tags.includes(k)} onClick={() => togTag(k)}>{tx(v)}</button>)}
        </div></div>
        <div className="row"><span className="small mute">{L('الوقت', 'When')}</span><div className="chiprow">
          {[['all', L('أي وقت', 'Any time')], ['week', L('الأسبوع ده', 'This week')], ['month', L('خلال شهر', 'Within a month')]].map(([v, l]) => <button key={v} type="button" className="chip" aria-pressed={f.when === v} onClick={() => set({ when: v })}>{l}</button>)}
        </div></div>
        <div className="row"><span className="small mute">{L('المدينة', 'City')}</span><div className="chiprow">
          <button type="button" className="chip" aria-pressed={f.city === 'all'} onClick={() => set({ city: 'all' })}>{L('كل المدن', 'All cities')}</button>
          {meta && Object.entries(meta.CITIES).map(([k, v]) => <button key={k} type="button" className="chip" aria-pressed={f.city === k} onClick={() => set({ city: k })}>{tx(v)}</button>)}
        </div></div>
        {showSource && <div className="row"><span className="small mute">{L('المصدر', 'Source')}</span><div className="chiprow">
          {[['all', L('الكل', 'All')], ['local', L('منشورة على لمّة', 'Posted on Lamma')], ['devpost', 'Devpost'], ['kaggle', 'Kaggle'], ['eventbrite', 'Eventbrite']].map(([v, l]) => <button key={v} type="button" className="chip" aria-pressed={f.source === v} onClick={() => set({ source: v })}>{l}</button>)}
        </div></div>}
        {nf > 0 && <button type="button" className="lnk" onClick={() => setFilters({ ...EMPTY_FILTERS, type: f.type, _open: true })}>{L('امسح الفلاتر', 'Clear filters')}</button>}
      </div>
      {note}
      <p className="small mute" style={{ marginBottom: 10 }} aria-live="polite">
        {loading ? L('بندوّر…', 'Searching…') : sorted.length ? (sorted[0].fit != null ? L(`${sorted.length} فعالية، الأنسب ليك الأول`, `${sorted.length} events, best match first`) : L(`${sorted.length} فعالية، الأقرب الأول`, `${sorted.length} events, soonest first`)) : ''}
      </p>
      <div className="evgrid">
        {!loading && !sorted.length && (
          <div className="empty" style={{ gridColumn: '1/-1' }}>
            {L('مفيش فعاليات بالفلاتر دي. جرّب تشيل موضوع أو توسّع الوقت.', 'No events match these filters. Try removing a topic or widening the dates.')}
            {(nf > 0 || f.q || f.type !== 'all') && <><br /><button type="button" className="btn ghost sm" style={{ marginTop: 12 }} onClick={() => setFilters(EMPTY_FILTERS)}>{L('اعرض كل الفعاليات', 'Show all events')}</button></>}
          </div>
        )}
        {sorted.map((e) => <EventCard key={e.id} e={e} hot={hot} setHot={setHot} />)}
      </div>
    </>
  );
}

export { closeness };
