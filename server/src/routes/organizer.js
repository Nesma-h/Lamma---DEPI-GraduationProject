import { Router } from 'express';
import { all, get, run, tx, json, now } from '../db.js';
import { requireRole } from '../auth.js';
import { fail, eventRow, serializeEvent, promoteWaitlist, cancel, notify, reliability, ACTIVE, isPast } from '../logic.js';
import { h, str, int, oneOf, list, isoDate } from '../util.js';
import { KINDS, TAGS, CITIES } from '../constants.js';
import { summarizeRatings, extractEvent } from '../ai.js';
import { limiter } from '../auth.js';

const r = Router();
r.use('/organizer', requireRole('organizer', 'admin'));

function ownEvent(req, id) {
  const e = eventRow(id);
  if (req.user.role !== 'admin' && e.organizer_id !== req.user.id) fail(403, 'forbidden', 'This is not your event.');
  return e;
}

function readEventBody(b) {
  const type = oneOf(b.type, Object.keys(KINDS), 'Type');
  const start_at = isoDate(b.start_at, 'Start time');
  const end_at = b.end_at ? isoDate(b.end_at, 'End time') : null;
  if (end_at && end_at <= start_at) fail(400, 'dates', 'The event must end after it starts.');
  const tracks = type === 'hack' ? (Array.isArray(b.tracks) ? b.tracks : []).map((t) => str(t, { name: 'Track', max: 60 })).filter(Boolean).slice(0, 6) : [];
  return {
    title: str(b.title, { name: 'Title', required: true, min: 4, max: 120 }),
    type,
    description: str(b.description, { name: 'Description', required: true, min: 20, max: 4000 }),
    tags: list(b.tags, Object.keys(TAGS), { max: 4 }),
    city: oneOf(b.city, Object.keys(CITIES), 'City'),
    venue: str(b.venue, { name: 'Venue', required: b.city !== 'onl', max: 120 }) || (b.city === 'onl' ? 'Online' : ''),
    start_at, end_at,
    capacity: int(b.capacity, { min: 1, max: 5000, name: 'Capacity' }),
    tracks,
  };
}

r.get('/organizer/events', h((req, res) => {
  const rows = req.user.role === 'admin' && req.query.all === '1'
    ? all(`SELECT * FROM events WHERE source = 'local' ORDER BY start_at DESC`)
    : all('SELECT * FROM events WHERE organizer_id = ? ORDER BY start_at DESC', req.user.id);
  res.json({ items: rows.map((e) => serializeEvent(e, null)) });
}));

r.post('/organizer/events', h((req, res) => {
  const v = readEventBody(req.body);
  if (new Date(v.start_at) < new Date(Date.now() - 3600e3)) fail(400, 'past', 'The start time is in the past.');
  if (!v.tags.length) fail(400, 'tags', 'Pick at least one topic so the right people see it.');
  const { lastInsertRowid } = run(`INSERT INTO events (title, type, description, tags, city, venue, start_at, end_at, capacity, tracks, organizer_id, org_name)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, v.title, v.type, v.description, JSON.stringify(v.tags), v.city, v.venue, v.start_at, v.end_at, v.capacity,
  JSON.stringify(v.tracks), req.user.id, req.user.org_name || req.user.name);
  res.status(201).json({ event: serializeEvent(eventRow(lastInsertRowid), null) });
}));

r.put('/organizer/events/:id', h((req, res) => {
  const e = ownEvent(req, int(req.params.id, { min: 1 }));
  const v = readEventBody(req.body);
  const taken = get(`SELECT COUNT(*) n FROM registrations WHERE event_id = ? AND status IN ${ACTIVE}`, e.id).n;
  if (v.capacity < taken) fail(400, 'capacity', `${taken} people already hold seats. Capacity can't go below that.`);
  run(`UPDATE events SET title = ?, type = ?, description = ?, tags = ?, city = ?, venue = ?, start_at = ?, end_at = ?, capacity = ?, tracks = ? WHERE id = ?`,
    v.title, v.type, v.description, JSON.stringify(v.tags), v.city, v.venue, v.start_at, v.end_at, v.capacity, JSON.stringify(v.tracks), e.id);
  const moved = promoteWaitlist(e.id);
  const changedTime = v.start_at !== e.start_at;
  if (changedTime) {
    for (const u of all(`SELECT user_id FROM registrations WHERE event_id = ? AND status IN ('registered','confirmed','waitlist')`, e.id)) {
      notify(u.user_id, `موعد «${v.title}» اتغيّر. شوف التفاصيل الجديدة.`, `The time for “${v.title}” changed. Check the new details.`, `/events/${e.id}`);
    }
  }
  res.json({ event: serializeEvent(eventRow(e.id), null), promoted: moved.length });
}));

r.post('/organizer/events/:id/cancel', h((req, res) => {
  const e = ownEvent(req, int(req.params.id, { min: 1 }));
  tx(() => {
    run(`UPDATE events SET status = 'cancelled' WHERE id = ?`, e.id);
    for (const u of all(`SELECT user_id FROM registrations WHERE event_id = ? AND status IN ('registered','confirmed','waitlist')`, e.id)) {
      notify(u.user_id, `للأسف «${e.title}» اتلغت. آسفين على كده.`, `Sorry, “${e.title}” was cancelled.`, `/events`);
    }
  });
  res.json({ ok: true });
}));

r.get('/organizer/events/:id/attendees', h((req, res) => {
  const e = ownEvent(req, int(req.params.id, { min: 1 }));
  const rows = all(`SELECT r.id, r.status, r.seat, r.queued_at, r.created_at, u.id user_id, u.name, u.email FROM registrations r JOIN users u ON u.id = r.user_id
    WHERE r.event_id = ? AND r.status != 'cancelled' ORDER BY CASE r.status WHEN 'waitlist' THEN 1 ELSE 0 END, r.seat, r.queued_at`, e.id);
  res.json({ items: rows.map((x) => ({ ...x, reliability: reliability(x.user_id) })) });
}));

r.post('/organizer/events/:id/checkin', h((req, res) => {
  const e = ownEvent(req, int(req.params.id, { min: 1 }));
  const reg = get('SELECT * FROM registrations WHERE id = ? AND event_id = ?', int(req.body.registration_id, { min: 1 }), e.id);
  if (!reg || !['registered', 'confirmed', 'attended'].includes(reg.status)) fail(400, 'state', 'Only people with a seat can be checked in.');
  const next = reg.status === 'attended' ? 'confirmed' : 'attended';
  run('UPDATE registrations SET status = ?, updated_at = ? WHERE id = ?', next, now(), reg.id);
  res.json({ status: next });
}));

r.post('/organizer/events/:id/capacity', h((req, res) => {
  const e = ownEvent(req, int(req.params.id, { min: 1 }));
  const cap = int(req.body.capacity, { min: 1, max: 5000, name: 'Capacity' });
  const taken = get(`SELECT COUNT(*) n FROM registrations WHERE event_id = ? AND status IN ${ACTIVE}`, e.id).n;
  if (cap < taken) fail(400, 'capacity', `${taken} people already hold seats. Capacity can't go below that.`);
  run('UPDATE events SET capacity = ? WHERE id = ?', cap, e.id);
  res.json({ capacity: cap, promoted: promoteWaitlist(e.id).length });
}));

// Frees every seat that was never confirmed; the waitlist fills them right away.
r.post('/organizer/events/:id/release', h((req, res) => {
  const e = ownEvent(req, int(req.params.id, { min: 1 }));
  if (isPast(e)) fail(400, 'past', 'This event already happened.');
  const pend = all(`SELECT user_id FROM registrations WHERE event_id = ? AND status = 'registered'`, e.id);
  let promoted = 0;
  tx(() => { for (const p of pend) promoted += cancel(e.id, p.user_id, { byOrganizer: true }).promoted; });
  res.json({ released: pend.length, promoted });
}));

r.post('/organizer/events/:id/remind', h((req, res) => {
  const e = ownEvent(req, int(req.params.id, { min: 1 }));
  const pend = all(`SELECT user_id FROM registrations WHERE event_id = ? AND status = 'registered'`, e.id);
  for (const p of pend) notify(p.user_id, `فاضل خطوة: أكّد حضورك في «${e.title}» عشان مقعدك مايتحررش.`, `One step left: confirm you’re coming to “${e.title}” so your seat isn’t released.`, '/tickets');
  res.json({ reminded: pend.length });
}));

r.get('/organizer/events/:id/stats', h(async (req, res) => {
  const e = ownEvent(req, int(req.params.id, { min: 1 }));
  const days = [];
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 20);
  const regs = all(`SELECT created_at FROM registrations WHERE event_id = ?`, e.id);
  for (let i = 0; i < 21; i++) {
    const d0 = new Date(start); d0.setDate(start.getDate() + i);
    const d1 = new Date(d0); d1.setDate(d0.getDate() + 1);
    days.push({ day: d0.toISOString().slice(0, 10), n: regs.filter((x) => { const t = new Date(x.created_at); return t >= d0 && t < d1; }).length });
  }
  const counts = Object.fromEntries(all('SELECT status, COUNT(*) n FROM registrations WHERE event_id = ? GROUP BY status', e.id).map((x) => [x.status, x.n]));
  const ratings = all('SELECT score, comment FROM ratings WHERE event_id = ?', e.id);
  const lang = req.query.lang === 'en' ? 'en' : 'ar';
  const summary = isPast(e) ? await summarizeRatings(e.title, ratings, lang) : { points: [], engine: 'none' };
  const teams = e.type === 'hack' ? get('SELECT COUNT(*) n, SUM(locked) locked FROM teams WHERE event_id = ?', e.id) : null;
  res.json({ event: serializeEvent(e, null), days, counts, ratings: ratings.filter((x) => x.comment).slice(0, 30), summary, teams });
}));

const aiLimit = limiter({ windowMs: 60_000, max: 8 });
r.post('/organizer/ai/extract', aiLimit, h(async (req, res) => {
  const text = str(req.body.text, { name: 'Text', required: true, min: 30, max: 6000 });
  const out = await extractEvent(text);
  if (out.error === 'ai_off') fail(503, 'ai_off', 'AI is not set up on the server yet (GEMINI_API_KEY).');
  res.json({ draft: out });
}));

export default r;
