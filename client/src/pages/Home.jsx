import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp, reducedMotion } from '../lib/app.jsx';
import { api, qs } from '../lib/api.js';
import { dayN, mon, capText } from '../lib/format.js';
import { Spark, SearchIcon, Pin, AiStar, Kind } from '../components/ui.jsx';
import Orbit, { closeness } from '../components/Orbit.jsx';
import EventList, { EMPTY_FILTERS } from '../components/EventList.jsx';

export const eventImage = (e) => e.image_url || `/img/${e.type}.webp`;

// Loads events for a set of filters, with a short debounce on typing.
export function useEvents(filters, extra = {}) {
  const { errText, user } = useApp();
  const [state, setState] = useState({ items: null, loading: true, error: null });
  const key = JSON.stringify({ ...filters, _open: undefined, ...extra, u: user?.id });
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    const { _open, ...f } = filters;
    const t = setTimeout(() => {
      api('/events' + qs({ ...f, ...extra }))
        .then((r) => live && setState({ items: r.items, loading: false, error: null }))
        .catch((e) => live && setState({ items: [], loading: false, error: errText(e) }));
    }, filters.q ? 250 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

function Hero({ all, onSearch, searching }) {
  const { L, ar, tx, meta, theme } = useApp();
  const [text, setText] = useState('');
  const [city, setCity] = useState('all');
  const next = useMemo(() => (all || []).filter((e) => e.source === 'local').sort((a, b) => closeness(b) - closeness(a))[0], [all]);
  const week = (all || []).filter((e) => { const d = new Date(e.start_at) - Date.now(); return d >= 0 && d < 7 * 864e5; }).length;
  const hacks = (all || []).filter((e) => e.type === 'hack').length;
  return (
    <section className="hx">
      <div className="hx-copy">
        <p className="hx-kick"><span>{L('لمّة', 'Lamma')}</span> ..<Spark /></p>
        <h1>{L('لأن كل فعالية', 'Every event is')}<br />{L('أحلى مع ', 'better with ')}
          <span className="swoosh">{L('صحابك', 'your people')}<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true"><path d="M4 13C50 5 120 3 196 9" pathLength="1" /></svg></span>
        </h1>
        <p className="lede">{L('اكتشف هاكاثونز وورش ولقاءات تقنية قريبة منك، وكوّن تيمك بسهولة.', 'Find hackathons, workshops and tech talks near you, and build your team with ease.')}</p>
        <form className="hsearch" role="search" onSubmit={(e) => { e.preventDefault(); onSearch(text, city); }}>
          <label className="hs-q"><SearchIcon />
            <input type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={300}
              placeholder={L('اكتب زي ما بتتكلم: «ورشة تصميم في اسكندرية الأسبوع ده»', 'Say it naturally: “design workshop in Alexandria this week”')} aria-label={L('بحث', 'Search')} />
          </label>
          <label className="hs-city"><Pin />
            <select value={city} onChange={(e) => setCity(e.target.value)} aria-label={L('المدينة', 'City')}>
              <option value="all">{L('كل المدن', 'All cities')}</option>
              {meta && Object.entries(meta.CITIES).map(([k, v]) => <option key={k} value={k}>{tx(v)}</option>)}
            </select>
          </label>
          <button className="hs-go" type="submit" aria-label={L('دوّر', 'Search')} disabled={searching}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d={ar ? 'M19 12H5m6-6-6 6 6 6' : 'M5 12h14m-6-6 6 6-6 6'} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </form>
        <div className="quick">
          <button className="qk" type="button" onClick={() => onSearch(null, null, { type: 'hack' })}><i style={{ '--c': 'var(--mat)' }} />{L(`هاكاثونز جاية${hacks ? ` (${hacks})` : ''}`, `Upcoming hackathons${hacks ? ` (${hacks})` : ''}`)}</button>
          <button className="qk" type="button" onClick={() => onSearch(null, null, { when: 'week' })}><i style={{ '--c': 'var(--straw)' }} />{L('الأسبوع ده', 'This week')}</button>
          <Link className="qk" to="/teams"><i style={{ '--c': 'var(--butter)' }} />{L('دوّر على تيم', 'Find a team')}</Link>
        </div>
      </div>
      <div className="hx-pic" aria-hidden="true">
        <img src={theme === 'dark' ? '/img/hero-dark.webp' : '/img/hero.webp'} alt="" width="1672" height="941" />
        {next && (
          <Link className="fl fl-b" to={`/events/${next.id}`} tabIndex={-1}>
            <i>{dayN(next.start_at, ar)}<small>{mon(next.start_at, ar)}</small></i>
            <span><b>{next.title}</b><small>{tx(meta?.CITIES?.[next.city])}{ar ? '، ' : ', '}{next.fit != null ? `${next.fit}% ${L('مناسب ليك', 'your fit')}` : capText(next, L)}</small></span>
          </Link>
        )}
        {week > 0 && <div className="fl fl-c"><span className="dotlive" />{L(`${week} فعالية الأسبوع ده`, `${week} events this week`)}</div>}
      </div>
    </section>
  );
}

function Featured({ all }) {
  const { L, ar, tx } = useApp();
  const nav = useNavigate();
  const KTAG = { hack: ['تقنية', 'Tech'], work: ['تعليمي', 'Learning'], talk: ['مجتمعي', 'Community'] };
  const picks = useMemo(() => {
    const up = [...(all || [])].sort((a, b) => (a.source === 'local' ? 0 : 1) - (b.source === 'local' ? 0 : 1) || closeness(b) - closeness(a));
    return ['hack', 'work', 'talk'].map((k) => up.find((e) => e.type === k)).filter(Boolean);
  }, [all]);
  if (!picks.length) return null;
  return (
    <section className="band feat"><div className="wrap">
      <div className="sec-head">
        <h2 className="ttl">{L('فعاليات مميزة', 'Featured events')}<Spark /></h2>
        <button className="seeall" type="button" onClick={() => document.getElementById('events')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' })}>
          {L('عرض الكل', 'See all')} <span aria-hidden="true">{ar ? '←' : '→'}</span>
        </button>
      </div>
      <div className="fgrid">
        {picks.map((e, i) => (
          <article key={e.id} className={`fc k-${e.type}`} tabIndex={0} style={{ '--i': i }} onClick={() => nav(`/events/${e.id}`)} onKeyDown={(k) => { if (k.key === 'Enter') nav(`/events/${e.id}`); }}>
            <div className="fc-ph"><img src={eventImage(e)} alt="" loading="lazy" onError={(x) => { x.currentTarget.src = `/img/${e.type}.webp`; }} /><span className="ftag">{tx(KTAG[e.type])}</span><span className="fdate"><b>{dayN(e.start_at, ar)}</b>{mon(e.start_at, ar)}</span></div>
            <div className="fc-b">
              <Kind type={e.type} />
              <h3>{e.title}</h3>
              <p>{e.organizer?.org_name || e.organizer?.name || ''}</p>
              {e.source === 'local' && <div className="fc-cap"><i style={{ '--p': Math.min(1, e.taken / Math.max(1, e.capacity)) }} /></div>}
              <div className="fc-f"><span className="small mute">{capText(e, L)}</span></div>
            </div>
          </article>
        ))}
      </div>
    </div></section>
  );
}

export default function Home() {
  const { L, toast, errText, user } = useApp();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [hot, setHot] = useState(null);
  const [searching, setSearching] = useState(false);
  const [understood, setUnderstood] = useState(null);
  const allState = useEvents(EMPTY_FILTERS, { limit: 200 });
  const list = useEvents(filters);
  const listRef = useRef();

  const visible = useMemo(() => new Set((list.items || []).map((e) => e.id)), [list.items]);
  const orbitEvents = useMemo(() => {
    const a = allState.items || [];
    const local = a.filter((e) => e.source === 'local');
    return [...local, ...a.filter((e) => e.source !== 'local')].slice(0, 16);
  }, [allState.items]);
  const dim = useMemo(() => new Set(orbitEvents.filter((e) => !visible.has(e.id)).map((e) => e.id)), [orbitEvents, visible]);

  const scrollToList = () => listRef.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });

  const onSearch = async (text, city, quick) => {
    if (quick) { setFilters({ ...EMPTY_FILTERS, ...quick }); setUnderstood(null); scrollToList(); return; }
    const base = { ...EMPTY_FILTERS, city: city || 'all' };
    if (!text?.trim()) { setFilters(base); setUnderstood(null); scrollToList(); return; }
    setSearching(true);
    try {
      const r = await api('/ai/search', { method: 'POST', body: { text } });
      const f = r.filters;
      setFilters({ ...base, q: f.q || '', type: f.type || 'all', city: f.city !== 'all' ? f.city : base.city, when: f.when || 'all', tags: f.tags || [] });
      setUnderstood(f);
    } catch (e) {
      toast(errText(e));
      setFilters({ ...base, q: text });
    } finally { setSearching(false); scrollToList(); }
  };

  const { tx, meta } = useApp();
  const understoodNote = understood && (understood.type !== 'all' || understood.city !== 'all' || understood.when !== 'all' || understood.tags?.length) ? (
    <p className="ai-note"><AiStar />
      <span>{L('فهمنا إنك عايز: ', 'We understood: ')}
        {[understood.type !== 'all' && tx(meta?.KINDS?.[understood.type]), understood.city !== 'all' && tx(meta?.CITIES?.[understood.city]),
          understood.when === 'week' && L('الأسبوع ده', 'this week'), understood.when === 'month' && L('خلال شهر', 'within a month'),
          ...(understood.tags || []).map((t) => tx(meta?.TAGS?.[t]))].filter(Boolean).join(' · ')}
      </span>
      <small className="mute">{understood.engine === 'gemini' ? 'Gemini' : L('بحث ذكي بسيط', 'simple smart search')}</small>
      <button type="button" className="lnk" onClick={() => { setFilters(EMPTY_FILTERS); setUnderstood(null); }}>{L('امسح', 'Clear')}</button>
    </p>
  ) : null;

  return (
    <>
      <Hero all={allState.items} onSearch={onSearch} searching={searching} />
      <Featured all={allState.items} />
      {orbitEvents.length > 0 && (
        <section className="band orb-band"><div className="wrap orb-wrap">
          <div>
            <h2 className="ttl">{L('الفعاليات اللي حواليك', 'Events around you')}<Spark /></h2>
            <p className="mute" style={{ marginTop: 10, maxWidth: '42ch' }}>
              {user ? L('إنت في النص، وكل فعالية بتقرّب منك على قد ما هي مناسبة لاهتماماتك. عدّي على أي أيقونة تشوف تفاصيلها، ودوس عليها تفتحها.', 'You’re in the middle, and each event sits closer the better it fits your interests. Hover an icon for details, tap to open it.')
                : L('إنت في النص، والفعاليات الأكتر إقبالاً أقرب ليك. سجّل دخولك واختار اهتماماتك عشان المدار يترتب على ذوقك إنت.', 'You’re in the middle, and the busiest events sit closest. Sign in and pick your interests so the orbit ranks by your taste.')}
            </p>
            {!user && <Link className="btn ghost sm" style={{ marginTop: 16 }} to="/signup">{L('اعمل حساب', 'Create an account')}</Link>}
          </div>
          <Orbit events={orbitEvents} hot={hot} setHot={setHot} dim={dim} />
        </div></section>
      )}
      <section className="band" id="events" ref={listRef}><div className="wrap">
        {list.error && <p className="err">{list.error}</p>}
        <EventList items={list.items} loading={list.loading} filters={filters} setFilters={setFilters} hot={hot} setHot={setHot} title={L('فعاليات جاية', 'Coming up')} note={understoodNote} />
      </div></section>
      <section className="band ctaband"><div className="wrap">
        <div>
          <h2>{L('رايح هاكاثون ولسه مالكش تيم؟', 'Going to a hackathon without a team?')}</h2>
          <p>{L('سجّل تراكك ومهاراتك، وشوف الناس اللي داخلين لوحدهم والتيمات اللي ناقصها دورك. لمّة بتقترحلك التيم اللي بيكمّل بعضه.', 'Add your track and skills, then see who else is solo and which teams are missing your role. Lamma suggests the people who complete each other.')}</p>
          <Link className="btn straw" to="/teams">{L('لاقي تيمك', 'Find your team')}</Link>
        </div>
        <div className="gather" aria-hidden="true">
          {[['م', 'var(--butter)', -120, -40, '0s', 38, 30], ['س', 'var(--straw)', 110, -50, '.15s', 58, 46], ['ز', '#b9d6a6', -90, 60, '.3s', 38, 98], ['ن', '#b9cbe8', 120, 50, '.45s', 58, 108]].map(([c, bg, fx, fy, dl, x, y]) => (
            <span key={c} style={{ background: bg, left: `${x}%`, top: y, '--fx': `${fx}px`, '--fy': `${fy}px`, '--dl': dl }}>{c}</span>
          ))}
        </div>
      </div></section>
    </>
  );
}
