import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { api } from './api.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Runs a DOM change inside a view transition when the browser supports it.
function swap(apply, anim) {
  if (!document.startViewTransition || reducedMotion()) { apply(); return; }
  const html = document.documentElement;
  html.classList.add('vt-x');
  const vt = document.startViewTransition(() => flushSync(apply));
  vt.ready.then(anim).catch(() => {});
  vt.finished.finally(() => html.classList.remove('vt-x'));
}

// Turns API error codes into friendly text in both languages.
const ERR = {
  network: ['مش قادرين نوصل للسيرفر. اتأكد إن الإنترنت شغال وإن السيرفر قايم.', 'Can’t reach the server. Check your connection and that the server is running.'],
  auth: ['سجّل دخولك الأول.', 'Please sign in first.'],
  forbidden: ['مش مسموحلك تعمل ده.', 'You’re not allowed to do that.'],
  credentials: ['الإيميل أو الباسورد غلط.', 'Email or password is incorrect.'],
  taken: ['فيه حساب بالإيميل ده قبل كده. جرّب تسجّل دخول.', 'An account with this email already exists. Try signing in.'],
  rate: ['محاولات كتير ورا بعض. استنى دقيقة وجرّب تاني.', 'Too many tries in a row. Wait a minute and try again.'],
  ai_off: ['الذكاء الاصطناعي لسه مش متفعّل على السيرفر (محتاج GEMINI_API_KEY).', 'AI isn’t set up on the server yet (needs GEMINI_API_KEY).'],
  no_account: ['مفيش حساب بالإيميل ده. خليه يعمل حساب الأول وبعدين ضيفه.', 'No account uses this email yet. Ask them to sign up first, then add them.'],
};

export function AppProvider({ children }) {
  const [lang, setLang] = useState(store.get('lamma-lang') === 'en' ? 'en' : 'ar');
  const [theme, setTheme] = useState(store.get('lamma-theme') === 'dark' ? 'dark' : 'light');
  const [user, setUser] = useState(undefined); // undefined = still loading, null = signed out
  const [meta, setMeta] = useState(null);
  const [toastMsg, setToastMsg] = useState({ text: '', on: false });
  const timer = useRef();

  const ar = lang === 'ar';
  const L = useCallback((a, e) => (ar ? a : e), [ar]);
  const tx = useCallback((v) => (Array.isArray(v) ? v[ar ? 0 : 1] : v ?? ''), [ar]);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = ar ? 'rtl' : 'ltr';
    html.dataset.theme = theme;
    document.title = ar ? 'لمّة' : 'Lamma';
  }, [lang, theme, ar]);

  const refreshMe = useCallback(async () => {
    try { const r = await api('/auth/me'); setUser(r.user); return r.user; } catch { setUser(null); return null; }
  }, []);

  useEffect(() => {
    refreshMe();
    api('/meta').then(setMeta).catch(() => setMeta(false));
  }, [refreshMe]);

  // Keep the unread count fresh while the tab is open.
  useEffect(() => {
    if (!user) return undefined;
    const id = setInterval(() => { if (document.visibilityState === 'visible') refreshMe(); }, 60000);
    return () => clearInterval(id);
  }, [user, refreshMe]);

  const toast = useCallback((text) => {
    setToastMsg({ text, on: true });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastMsg((t) => ({ ...t, on: false })), 3800);
  }, []);

  const errText = useCallback((err) => {
    const m = ERR[err?.code];
    if (m) return m[ar ? 0 : 1];
    if (err?.status === 401) return ERR.auth[ar ? 0 : 1];
    return err?.message || (ar ? 'حصلت مشكلة. جرّب تاني.' : 'Something went wrong. Try again.');
  }, [ar]);

  const toggleTheme = useCallback((btn) => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const r = btn?.getBoundingClientRect?.() || { left: innerWidth / 2, top: 0, width: 0, height: 0 };
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    swap(() => { document.documentElement.dataset.theme = next; setTheme(next); store.set('lamma-theme', next); },
      () => document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] },
        { duration: 750, easing: 'cubic-bezier(.65,0,.25,1)', pseudoElement: '::view-transition-new(root)' }));
  }, [theme]);

  const toggleLang = useCallback(() => {
    const next = ar ? 'en' : 'ar';
    swap(() => {
      const html = document.documentElement;
      html.lang = next; html.dir = next === 'ar' ? 'rtl' : 'ltr';
      setLang(next); store.set('lamma-lang', next);
    }, () => {
      const fromRight = next === 'ar', o = { duration: 700, easing: 'cubic-bezier(.65,0,.25,1)' };
      const html = document.documentElement;
      html.animate({ clipPath: fromRight ? ['inset(0 0 0 100%)', 'inset(0 0 0 0)'] : ['inset(0 100% 0 0)', 'inset(0 0 0 0)'] }, { ...o, pseudoElement: '::view-transition-new(root)' });
      html.animate({ transform: ['none', `translateX(${fromRight ? '-' : ''}8%) scale(.97)`], opacity: [1, 0.2] }, { ...o, pseudoElement: '::view-transition-old(root)' });
    });
  }, [ar]);

  const value = useMemo(() => ({
    lang, ar, L, tx, theme, toggleTheme, toggleLang,
    user, setUser, refreshMe, meta, toast, errText,
  }), [lang, ar, L, tx, theme, toggleTheme, toggleLang, user, refreshMe, meta, toast, errText]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div id="toast" role="status" aria-live="polite" className={toastMsg.on ? 'on' : ''}>{toastMsg.text}</div>
    </Ctx.Provider>
  );
}
