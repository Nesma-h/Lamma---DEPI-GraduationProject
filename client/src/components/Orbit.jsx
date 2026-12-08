import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, reducedMotion } from '../lib/app.jsx';
import { dayN, mon, capText } from '../lib/format.js';
import { EventIcon } from './ui.jsx';

// How close an event sits to "you": your interest fit when signed in, otherwise how popular it is.
export const closeness = (e) => (e.fit ?? Math.round(60 + 35 * Math.min(1, (e.taken + e.waiting) / Math.max(1, e.capacity))));

export default function Orbit({ events, hot, setHot, dim }) {
  const { L, tx, meta, ar } = useApp();
  const box = useRef();
  const tipRef = useRef();
  const teth = useRef();
  const nav = useNavigate();
  const [geo, setGeo] = useState(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => {
      const W = el.clientWidth, H = el.clientHeight;
      setGeo({ W, H, cx: W / 2, cy: H / 2 - 12, R: Math.min(W / 2, H / 2) - 28 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rad = (m) => { const r0 = geo.R * 0.28; return r0 + (Math.max(0, Math.min(50, 100 - m)) / 50) * (geo.R - r0); };
  const nodes = geo ? events.map((e, i) => {
    const a = i * 2.39996 + 0.6, r = rad(closeness(e));
    return { e, x: geo.cx + r * Math.cos(a), y: geo.cy + r * Math.sin(a) };
  }) : [];
  const hotNode = nodes.find((n) => n.e.id === hot && !dim?.has(n.e.id));

  useEffect(() => {
    const tip = tipRef.current;
    if (!hotNode || !tip) return;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    const px = Math.min(Math.max(8, hotNode.x - tw / 2), geo.W - tw - 8);
    let py = hotNode.y - th - 22; if (py < 8) py = hotNode.y + 22;
    tip.style.left = px + 'px'; tip.style.top = py + 'px';
    if (!reducedMotion()) teth.current?.animate([{ strokeDashoffset: 60, opacity: 0 }, { strokeDashoffset: 0, opacity: 0.6 }], { duration: 500, easing: 'ease-out' });
  });

  return (
    <div className="orbit" ref={box} onPointerLeave={() => setHot(null)} aria-label={L('مدار الفعاليات: الأقرب للمركز أنسب ليك', 'Event icons: closer to the centre fits you better')}>
      {geo && (
        <svg aria-hidden="true" viewBox={`0 0 ${geo.W} ${geo.H}`}>
          <g>{[90, 75, 60].map((m) => (
            <g key={m}>
              <circle cx={geo.cx} cy={geo.cy} r={rad(m)} fill="none" stroke="var(--line)" strokeWidth="1.5" strokeDasharray={m === 75 ? '3 6' : undefined} />
              <text x={geo.cx} y={geo.cy - rad(m) - 6} textAnchor="middle">{m}%</text>
            </g>))}
          </g>
          <line id="tether" ref={teth} x1={geo.cx} y1={geo.cy} x2={hotNode?.x ?? 0} y2={hotNode?.y ?? 0} opacity={hotNode ? 0.6 : 0} />
        </svg>
      )}
      <div className="me" style={geo ? { top: geo.cy } : undefined}>{L('أنت', 'You')}</div>
      <div className="otip" ref={tipRef} hidden={!hotNode}>
        {hotNode && (<>
          <b>{hotNode.e.title}</b>{dayN(hotNode.e.start_at, ar)} {mon(hotNode.e.start_at, ar)}{ar ? '، ' : ', '}{tx(meta?.CITIES?.[hotNode.e.city])}<br />
          {hotNode.e.fit != null ? L('تطابق', 'Match') : L('إقبال', 'Demand')} {closeness(hotNode.e)}%{ar ? '، ' : ', '}{capText(hotNode.e, L)}
        </>)}
      </div>
      {nodes.map((n) => (
        <button key={n.e.id} type="button" className={`node k-${n.e.type} ${n.e.left || n.e.source !== 'local' ? '' : 'full'} ${dim?.has(n.e.id) ? 'off' : ''} ${hotNode === n ? 'hot' : ''}`}
          style={{ left: n.x, top: n.y }} aria-label={`${n.e.title}, ${closeness(n.e)}%`} title={n.e.title}
          onPointerEnter={() => setHot(n.e.id)} onFocus={() => setHot(n.e.id)} onClick={() => nav(`/events/${n.e.id}`)}>
          <EventIcon type={n.e.type} />
        </button>
      ))}
      <div className="legend" aria-label={L('دليل أنواع الفعاليات', 'Event type legend')}>
        {['hack', 'work', 'talk'].map((k) => (
          <span className="legend-item" key={k}><span className={`legend-icon ${k}`}><EventIcon type={k} /></span><span className="legend-label">{tx(meta?.KINDS?.[k])}</span></span>
        ))}
        <span className="legend-note">{L('الأقرب للمركز أنسب ليك', 'Closer = better match')}</span>
      </div>
    </div>
  );
}
