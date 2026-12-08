// Date and display helpers shared by the pages. `ar` is a boolean.
const loc = (ar) => (ar ? 'ar-EG-u-nu-latn' : 'en-GB');
const fmt = (d, o, ar) => new Intl.DateTimeFormat(loc(ar), { timeZone: 'Africa/Cairo', ...o }).format(new Date(d));

export const dayN = (d, ar) => fmt(d, { day: 'numeric' }, ar);
export const mon = (d, ar) => fmt(d, { month: ar ? 'long' : 'short' }, ar);
export const wday = (d, ar) => fmt(d, { weekday: 'long' }, ar);
export const fullDate = (d, ar) => `${wday(d, ar)} ${dayN(d, ar)} ${mon(d, ar)}`;
export const timeOf = (d, ar) => fmt(d, { hour: 'numeric', minute: '2-digit' }, ar);
export const timeRange = (e, ar) => {
  if (!e.end_at) return timeOf(e.start_at, ar);
  const sameDay = new Date(e.end_at) - new Date(e.start_at) < 20 * 3600e3;
  if (sameDay) return ar ? `${timeOf(e.start_at, ar)} إلى ${timeOf(e.end_at, ar)}` : `${timeOf(e.start_at, ar)} to ${timeOf(e.end_at, ar)}`;
  return ar ? `لحد ${dayN(e.end_at, ar)} ${mon(e.end_at, ar)}` : `until ${dayN(e.end_at, ar)} ${mon(e.end_at, ar)}`;
};
export const relTime = (d, ar) => {
  const s = (Date.now() - new Date(d)) / 1000;
  const rtf = new Intl.RelativeTimeFormat(loc(ar), { numeric: 'auto' });
  if (s < 60) return rtf.format(0, 'second');
  if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  return rtf.format(-Math.round(s / 86400), 'day');
};

// Imported hackathons may have started already but stay open until they end.
export const isOngoing = (e) => !e.past && new Date(e.start_at) < new Date();

export const initial = (name) => String(name || '?').trim()[0] || '?';
const AVD = ['var(--avatar-1)', 'var(--avatar-2)', 'var(--avatar-3)', 'var(--avatar-4)', 'var(--avatar-5)'];
export const avColor = (name) => AVD[[...String(name || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % AVD.length];
export const firstName = (n) => String(n || '').trim().split(/\s+/)[0];

// Text for how many seats are left on an event.
export function capText(e, L) {
  if (e.source !== 'local') return L('التسجيل على موقع المنظّم', 'Register on the organizer’s site');
  if (e.left) return L(`${e.left} مقعد فاضي من ${e.capacity}`, `${e.left} of ${e.capacity} seats left`);
  if (e.waiting) return L(`مكتمل، و${e.waiting} في الانتظار`, `Full, ${e.waiting} on the waitlist`);
  return L('مكتمل', 'Full');
}

export const SOURCES = { local: ['لمّة', 'Lamma'], devpost: ['Devpost', 'Devpost'], kaggle: ['Kaggle', 'Kaggle'], eventbrite: ['Eventbrite', 'Eventbrite'] };

// Converts an ISO time to the value a datetime-local input wants (Cairo time).
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t)?.value;
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}
// Reads a datetime-local value as Cairo time and returns ISO (UTC).
export function fromLocalInput(v) {
  if (!v) return '';
  const guess = new Date(v + 'Z');
  const cairo = new Date(toLocalInput(guess.toISOString()) + 'Z');
  const offset = cairo - guess;
  return new Date(guess - offset).toISOString();
}
