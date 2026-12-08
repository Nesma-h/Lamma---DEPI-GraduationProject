import { Router } from 'express';
import { all, get, run, json, now } from '../db.js';
import { requireAuth } from '../auth.js';
import { fail, eventRow, serializeEvent, register, cancel, isPast, ACTIVE, areaInfo } from '../logic.js';
import { h, str, int, oneOf } from '../util.js';
import { AREAS, KINDS, CITIES, TAGS } from '../constants.js';

const r = Router();

export function filterEvents(rows, f) {
  const q = (f.q || '').trim().toLowerCase();
  const weekEnd = Date.now() + 7 * 864e5, monthEnd = Date.now() + 31 * 864e5;
  const tags = f.tags ? String(f.tags).split(',').filter(Boolean) : [];
  return rows.filter((e) => {
    if (f.type && f.type !== 'all' && e.type !== f.type) return false;
    if (f.city && f.city !== 'all' && e.city !== f.city) return false;
    if (f.source && f.source !== 'all' && e.source !== f.source) return false;
    if (tags.length && !json(e.tags).some((t) => tags.includes(t))) return false;
    const t = new Date(e.start_at).getTime();
    if (f.when === 'week' && t > weekEnd) return false;
    if (f.when === 'month' && t > monthEnd) return false;
    if (q) {
      const tagWords = json(e.tags).map((k) => (TAGS[k] || []).join(' ')).join(' ');
      const hay = [e.title, e.description, e.venue, e.org_name, KINDS[e.type]?.join(' '), CITIES[e.city]?.join(' '), tagWords, json(e.tracks).join(' ')].join(' ').toLowerCase();
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}

r.get('/events', h((req, res) => {
  const past = req.query.past === '1';
  let rows = all(`SELECT * FROM events WHERE status = 'published' ORDER BY start_at`);
  rows = rows.filter((e) => (past ? isPast(e) : !isPast(e)));
  rows = filterEvents(rows, req.query);
  let out = rows.map((e) => serializeEvent(e, req.user));
  if (req.user && !past && req.query.sort !== 'date') out.sort((a, b) => (b.fit - a.fit) || a.start_at.localeCompare(b.start_at));
  if (past) out.reverse();
  const limit = int(req.query.limit, { min: 1, max: 200, fallback: 120 });
  res.json({ items: out.slice(0, limit), total: out.length });
}));

r.get('/events/:id', h((req, res) => {
  const e = eventRow(int(req.params.id, { min: 1 }));
  if (e.status !== 'published' && !(req.user && (req.user.role === 'admin' || req.user.id === e.organizer_id))) fail(404, 'not_found', 'Event not found.');
  const going = all(`SELECT u.id, u.name FROM registrations r JOIN users u ON u.id = r.user_id
    WHERE r.event_id = ? AND r.status IN ${ACTIVE} ORDER BY r.created_at DESC LIMIT 8`, e.id);
  const reviews = all(`SELECT r.score, r.comment, r.created_at, u.name FROM ratings r JOIN users u ON u.id = r.user_id
    WHERE r.event_id = ? AND r.comment IS NOT NULL AND r.comment != '' ORDER BY r.id DESC LIMIT 6`, e.id);
  const seats = all(`SELECT seat FROM registrations WHERE event_id = ? AND status IN ${ACTIVE} AND seat IS NOT NULL`, e.id).map((x) => x.seat);
  res.json({ event: serializeEvent(e, req.user), going: going.map((g) => ({ id: g.id, name: g.name })), reviews, seats });
}));

r.post('/events/:id/register', requireAuth, h((req, res) => {
  const out = register(int(req.params.id, { min: 1 }), req.user);
  res.status(201).json(out);
}));

r.post('/events/:id/cancel', requireAuth, h((req, res) => {
  res.json(cancel(int(req.params.id, { min: 1 }), req.user.id));
}));

r.post('/events/:id/confirm', requireAuth, h((req, res) => {
  const id = int(req.params.id, { min: 1 });
  const reg = get('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?', id, req.user.id);
  if (!reg || reg.status !== 'registered') fail(400, 'state', 'There is no unconfirmed seat to confirm.');
  run(`UPDATE registrations SET status = 'confirmed', updated_at = ? WHERE id = ?`, now(), reg.id);
  res.json({ ok: true });
}));

r.post('/events/:id/rate', requireAuth, h((req, res) => {
  const id = int(req.params.id, { min: 1 });
  const e = eventRow(id);
  if (!isPast(e)) fail(400, 'early', 'You can rate the event after it ends.');
  const reg = get(`SELECT status FROM registrations WHERE event_id = ? AND user_id = ? AND status IN ${ACTIVE}`, id, req.user.id);
  if (!reg) fail(403, 'not_attendee', 'Only people who had a seat can rate this event.');
  const score = int(req.body.score, { min: 1, max: 5, name: 'Rating' });
  const comment = str(req.body.comment, { name: 'Comment', max: 600 });
  run(`INSERT INTO ratings (event_id, user_id, score, comment) VALUES (?,?,?,?)
       ON CONFLICT(event_id, user_id) DO UPDATE SET score = excluded.score, comment = excluded.comment`, id, req.user.id, score, comment || null);
  res.json({ ok: true });
}));

r.get('/me/registrations', requireAuth, h((req, res) => {
  const rows = all(`SELECT e.* FROM registrations r JOIN events e ON e.id = r.event_id
    WHERE r.user_id = ? AND r.status != 'cancelled' ORDER BY e.start_at`, req.user.id);
  res.json({ items: rows.map((e) => serializeEvent(e, req.user)) });
}));

// ---------- Go together: people from the same area meet at one point ----------
function goState(eventId, user) {
  const mine = get('SELECT area FROM go_members WHERE event_id = ? AND user_id = ?', eventId, user.id);
  const area = mine?.area || user.area || null;
  const people = area ? all(`SELECT u.id, u.name FROM go_members g JOIN users u ON u.id = g.user_id
    WHERE g.event_id = ? AND g.area = ? AND g.user_id != ?`, eventId, area, user.id) : [];
  const byArea = all('SELECT area, COUNT(*) n FROM go_members WHERE event_id = ? GROUP BY area', eventId);
  return { area, meet: area ? areaInfo(area)?.meet : null, joined: !!mine, people, byArea };
}

r.get('/events/:id/go', requireAuth, h((req, res) => {
  const id = int(req.params.id, { min: 1 });
  eventRow(id);
  res.json(goState(id, req.user));
}));

r.post('/events/:id/go', requireAuth, h((req, res) => {
  const id = int(req.params.id, { min: 1 });
  const e = eventRow(id);
  if (e.city === 'onl' || e.city === 'intl') fail(400, 'online', 'This event is online, so there is nowhere to travel together.');
  const reg = get(`SELECT status FROM registrations WHERE event_id = ? AND user_id = ? AND status IN ${ACTIVE}`, id, req.user.id);
  if (!reg) fail(400, 'no_seat', 'Book your seat first, then join a group.');
  const area = oneOf(req.body.area || req.user.area, Object.keys(AREAS), 'Area');
  run('INSERT INTO go_members (event_id, user_id, area) VALUES (?,?,?) ON CONFLICT(event_id, user_id) DO UPDATE SET area = excluded.area', id, req.user.id, area);
  if (!req.user.area) run('UPDATE users SET area = ? WHERE id = ?', area, req.user.id);
  for (const p of all('SELECT user_id FROM go_members WHERE event_id = ? AND area = ? AND user_id != ?', id, area, req.user.id)) {
    run('INSERT INTO notifications (user_id, text_ar, text_en, link) VALUES (?,?,?,?)', p.user_id,
      `${req.user.name} من ${AREAS[area].name[0]} هيروح معاكم «${e.title}».`, `${req.user.name} from ${AREAS[area].name[1]} is going with you to “${e.title}”.`, `/events/${id}`);
  }
  res.json(goState(id, { ...req.user, area }));
}));

r.delete('/events/:id/go', requireAuth, h((req, res) => {
  const id = int(req.params.id, { min: 1 });
  run('DELETE FROM go_members WHERE event_id = ? AND user_id = ?', id, req.user.id);
  res.json(goState(id, req.user));
}));

export default r;
