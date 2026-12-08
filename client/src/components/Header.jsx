import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import { api } from '../lib/api.js';
import { relTime } from '../lib/format.js';
import { Logo, Sun, Moon, Bell, Av } from './ui.jsx';

function Notifications() {
  const { L, ar, user, refreshMe, errText, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const box = useRef();
  const nav = useNavigate();

  const load = useCallback(async () => {
    try {
      const r = await api('/notifications');
      setItems(r.items);
      if (r.items.some((n) => !n.read)) { await api('/notifications/read', { method: 'POST' }); refreshMe(); }
    } catch (e) { toast(errText(e)); }
  }, [refreshMe, errText, toast]);

  useEffect(() => {
    if (!open) return undefined;
    load();
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', close); removeEventListener('keydown', key); };
  }, [open, load]);

  const go = (link) => {
    setOpen(false);
    if (!link) return;
    nav(link.startsWith('/teams/') ? `/teams?event=${link.split('/')[2]}` : link);
  };

  return (
    <div className="menu-wrap" ref={box}>
      <button type="button" className="ic bell" aria-label={L('الإشعارات', 'Notifications')} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Bell />{user.unread > 0 && <i className="dot-count">{user.unread > 9 ? '9+' : user.unread}</i>}
      </button>
      {open && (
        <div className="dropdown notif" role="dialog" aria-label={L('الإشعارات', 'Notifications')}>
          <h3>{L('الإشعارات', 'Notifications')}</h3>
          {items === null ? <p className="small mute">{L('بنحمّل…', 'Loading…')}</p>
            : items.length === 0 ? <p className="small mute" style={{ padding: '12px 0' }}>{L('مفيش إشعارات لسه. لما حد يدعوك لتيم أو مقعد يتحرر هتلاقيه هنا.', 'Nothing yet. Team invites and freed seats will show up here.')}</p>
              : <ul>{items.map((n) => (
                <li key={n.id} className={n.read ? '' : 'unread'}>
                  <button type="button" onClick={() => go(n.link)}>
                    <span>{ar ? n.text_ar : n.text_en}</span>
                    <small className="mute">{relTime(n.created_at, ar)}</small>
                  </button>
                </li>))}
              </ul>}
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { L, user, setUser, toast } = useApp();
  const [open, setOpen] = useState(false);
  const box = useRef();
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', close); removeEventListener('keydown', key); };
  }, [open]);

  const logout = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch { /* clear anyway */ }
    setUser(null);
    toast(L('خرجت من حسابك. نشوفك قريب!', 'You’re signed out. See you soon!'));
    nav('/');
  };
  const roleName = { admin: L('أدمن', 'Admin'), organizer: L('منظّم', 'Organizer'), attendee: L('مشارك', 'Attendee') }[user.role];

  return (
    <div className="menu-wrap" ref={box}>
      <button type="button" className="me-btn" aria-expanded={open} aria-label={L('حسابك', 'Your account')} onClick={() => setOpen(!open)}>
        <Av name={user.name} title="" />
      </button>
      {open && (
        <div className="dropdown umenu">
          <div className="um-head"><b>{user.name}</b><span className="small mute">{user.email}</span><span className="pillst ok" style={{ marginTop: 6, alignSelf: 'start' }}>{roleName}{user.org_name ? ` · ${user.org_name}` : ''}</span></div>
          <Link to="/profile">{L('بروفايلي واهتماماتي', 'Profile & interests')}</Link>
          <Link to="/tickets">{L('تذاكري', 'My tickets')}</Link>
          {user.role === 'attendee' && <Link to="/for-organizers">{L('عايز تنظّم فعالية؟', 'Want to host an event?')}</Link>}
          {(user.role === 'organizer' || user.role === 'admin') && <Link to="/organizer">{L('لوحة المنظّم', 'Organizer dashboard')}</Link>}
          {user.role === 'admin' && <Link to="/admin">{L('لوحة الأدمن', 'Admin')}</Link>}
          <button type="button" onClick={logout}>{L('تسجيل خروج', 'Sign out')}</button>
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const { L, ar, theme, toggleTheme, toggleLang, user } = useApp();
  const loc = useLocation();
  const navRef = useRef();
  const pillRef = useRef();

  const tabs = [
    { to: '/', label: L('اكتشف', 'Discover'), match: (p) => p === '/' || p.startsWith('/events') },
    { to: '/teams', label: L('التيمات', 'Teams'), match: (p) => p.startsWith('/teams') },
    user && { to: '/tickets', label: L('تذاكري', 'My tickets'), match: (p) => p.startsWith('/tickets') },
    user && (user.role === 'organizer' || user.role === 'admin') && { to: '/organizer', label: L('المنظّم', 'Organizer'), match: (p) => p.startsWith('/organizer') },
    user?.role === 'admin' && { to: '/admin', label: L('الأدمن', 'Admin'), match: (p) => p.startsWith('/admin') },
  ].filter(Boolean);

  const placePill = useCallback(() => {
    const nav = navRef.current, pill = pillRef.current;
    if (!nav || !pill) return;
    const act = nav.querySelector('a[aria-current=page]');
    if (!act) { pill.style.clipPath = 'inset(0 50% 0 50% round 999px)'; return; }
    const pr = pill.getBoundingClientRect(), a = act.getBoundingClientRect();
    pill.style.clipPath = `inset(0 ${pr.right - a.right}px 0 ${a.left - pr.left}px round 999px)`;
  }, []);

  useLayoutEffect(() => { requestAnimationFrame(placePill); }, [loc.pathname, ar, user, placePill]);
  useEffect(() => {
    const ro = new ResizeObserver(placePill);
    if (navRef.current) ro.observe(navRef.current);
    document.fonts?.ready.then(placePill);
    return () => ro.disconnect();
  }, [placePill]);

  return (
    <header className="top band" style={{ paddingBlock: 0 }}>
      <div className="wrap">
        <Link className="brand logo-in" to="/" aria-label={L('لمّة، الرئيسية', 'Lamma, home')}>
          <Logo /><b>{L('لمّة', 'lamma')}</b>
        </Link>
        <nav className="tabs" ref={navRef} aria-label={L('الأقسام', 'Sections')}>
          <span className="pill" ref={pillRef} aria-hidden="true" />
          {tabs.map((t) => (
            <Link key={t.to} to={t.to} aria-current={t.match(loc.pathname) ? 'page' : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="tools">
          {user && <Notifications />}
          <button type="button" className="ic" onClick={toggleLang} aria-label={ar ? 'English' : 'العربية'} lang={ar ? 'en' : 'ar'}>{ar ? 'EN' : 'ع'}</button>
          <button type="button" className="ic" onClick={(e) => toggleTheme(e.currentTarget)} aria-label={theme === 'dark' ? L('الوضع الفاتح', 'Light mode') : L('الوضع الداكن', 'Dark mode')}>{theme === 'dark' ? <Sun /> : <Moon />}</button>
          {user ? <UserMenu /> : user === null && (
            <Link className="btn sm signin" to={`/login?next=${encodeURIComponent(loc.pathname)}`}>{L('دخول', 'Sign in')}</Link>
          )}
        </div>
      </div>
    </header>
  );
}
