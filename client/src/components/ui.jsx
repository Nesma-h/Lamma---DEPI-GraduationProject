import { useEffect, useRef } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import logoSvg from '../logo.svg.txt?raw';
import { useApp } from '../lib/app.jsx';
import { avColor, initial } from '../lib/format.js';

export const Logo = () => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: logoSvg }} />;

export const Sun = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" fill="currentColor" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>
);
export const Moon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="currentColor" /></svg>
);
export const Bell = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></svg>
);
export const Spark = () => (
  <svg className="spark" viewBox="0 0 40 40" aria-hidden="true"><path d="M8 22 4 10M17 17l9-10M20 27l13-4" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" fill="none" /></svg>
);
export const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M15.5 15.5l5 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
);
export const Pin = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c-4 0-7 3-7 6.9 0 5.3 7 12.1 7 12.1s7-6.8 7-12.1c0-3.9-3-6.9-7-6.9z" fill="currentColor" /><circle cx="12" cy="9.5" r="2.6" fill="var(--card)" /></svg>
);
export const Plus = () => <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" /></svg>;
export const AiStar = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7z" fill="currentColor" /><circle cx="19" cy="19" r="2" fill="currentColor" /></svg>
);

const EVICON = {
  hack: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="12.5" rx="2.2" /><path d="M8.5 9 6.5 11.5l2 2.5M15.5 9l2 2.5-2 2.5M10.5 19.5h3M12 17v2.5" /></svg>,
  work: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4M7 9h4M7 12h7M16 9h1" /></svg>,
  talk: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3" /><path d="M3.5 19c.4-3.2 2.3-5 5.5-5s5.1 1.8 5.5 5M16 5.5a3 3 0 0 1 0 5.8M17 14c2.2.4 3.4 2 3.7 4.5" /></svg>,
};
export const EventIcon = ({ type }) => EVICON[type] || EVICON.hack;

export const ROLE_ICON = {
  dev: <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="9" width="38" height="28" rx="6" fill="var(--sage)" /><path d="M19 18l-6 5 6 5M29 18l6 5-6 5" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /><path d="M14 41h20" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" /></svg>,
  des: <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17" fill="var(--strawsoft)" /><circle cx="17" cy="20" r="3.2" fill="var(--straw)" /><circle cx="25" cy="15" r="3.2" fill="var(--butter)" /><circle cx="32" cy="21" r="3.2" fill="var(--mat)" /><path d="M20 33c0-4 6-4 6-8" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" /></svg>,
  data: <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="6" width="36" height="36" rx="10" fill="var(--buttersoft)" /><path d="M14 33V25M22 33V16M30 33v-11M38 33" stroke="var(--ink)" strokeWidth="3.4" strokeLinecap="round" /><circle cx="34" cy="13" r="3" fill="var(--straw)" /></svg>,
  pm: <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17" fill="var(--sage)" /><path d="M14 27v-6l14-6v18l-14-6z" fill="var(--card)" stroke="var(--ink)" strokeWidth="2.4" strokeLinejoin="round" /><path d="M33 20c2 1.2 2 6.8 0 8" fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" /><path d="M17 28l2 7" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" /></svg>,
};

export const Av = ({ name, color, children, title, ...rest }) => (
  <span className="av" style={{ '--c': color || avColor(name) }} title={title ?? name} {...rest}>{children ?? initial(name)}</span>
);

export function Modal({ onClose, children, label }) {
  const box = useRef();
  useEffect(() => {
    const prev = document.activeElement;
    const f = box.current?.querySelector('input,textarea,select,button');
    f?.focus();
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', key); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="ov" ref={box} role="dialog" aria-modal="true" aria-label={label} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {children}
    </div>
  );
}

export function Loading() {
  const { L } = useApp();
  return <div className="loading" role="status"><span className="dots3"><i /><i /><i /></span>{L('ثانية واحدة…', 'One moment…')}</div>;
}

export function ErrorBox({ error, retry }) {
  const { L, errText } = useApp();
  return (
    <div className="lock panel">
      <h2>{L('حصلت مشكلة', 'Something went wrong')}</h2>
      <p className="mute">{errText(error)}</p>
      {retry && <button className="btn" onClick={retry}>{L('جرّب تاني', 'Try again')}</button>}
    </div>
  );
}

// Wraps pages that need a signed-in user (and optionally a role).
export function Guard({ roles, children }) {
  const { user, L } = useApp();
  const loc = useLocation();
  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <section className="band"><div className="lock panel">
        <h2>{L('الصفحة دي مش ليك', 'This page isn’t for your account')}</h2>
        <p className="mute">{roles.includes('organizer')
          ? L('لوحة المنظّم للمنظّمين بس. الأدمن بس هو اللي يقدر يضيفك كمنظّم، وتقدر تبعتله طلب.', 'The organizer dashboard is for organizers. Only an admin can add you, and you can send them a request.')
          : L('الصفحة دي للأدمن بس.', 'This page is for admins only.')}</p>
        {roles.includes('organizer') ? <Link className="btn mat" to="/for-organizers">{L('اطلب تبقى منظّم', 'Apply to organize')}</Link> : <Link className="btn" to="/">{L('للرئيسية', 'Go home')}</Link>}
      </div></section>
    );
  }
  return children;
}

export function Kind({ type }) {
  const { meta, tx } = useApp();
  return <span className={`kind k-${type}`}>{tx(meta?.KINDS?.[type]) || type}</span>;
}
