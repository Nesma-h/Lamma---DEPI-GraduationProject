import { all, get, run, tx, json, now } from './db.js';
import { AREAS, TEAM_ROLES } from './constants.js';

export class AppError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
export const fail = (status, code, message) => { throw new AppError(status, code, message); };

export const ACTIVE = "('registered','confirmed','attended')";

export function notify(userId, ar, en, link = null) {
  run('INSERT INTO notifications (user_id, text_ar, text_en, link) VALUES (?,?,?,?)', userId, ar, en, link);
}

export const isPast = (e) => new Date(e.end_at || e.start_at).getTime() + (e.end_at ? 0 : 3 * 3600e3) < Date.now();

// How well an event fits a person: shared interests first, then same city.
export function fitScore(event, user) {
  if (!user) return null;
  const tags = json(event.tags);
  const mine = json(user.interests);
  let score = 40;
  if (tags.length && mine.length) score += Math.round((tags.filter((t) => mine.includes(t)).length / tags.length) * 45);
  else if (!mine.length) score += 20;
  if (user.city && (event.city === user.city)) score += 12;
  if (event.city === 'onl') score += 6;
  return Math.max(10, Math.min(99, score));
}

// Show-up rate: of the past events someone held a seat for, how many they attended.
// Events where attendance was never taken don't count against them.
export function reliability(userId) {
  const rows = all(`SELECT r.status, e.start_at, e.end_at,
      (SELECT COUNT(*) FROM registrations x WHERE x.event_id = e.id AND x.status = 'attended') AS checked
    FROM registrations r JOIN events e ON e.id = r.event_id
    WHERE r.user_id = ? AND r.status IN ${ACTIVE}`, userId);
  const past = rows.filter((r) => isPast(r) && r.checked > 0);
  if (!past.length) return null;
  return Math.round((past.filter((r) => r.status === 'attended').length / past.length) * 100);
}

export function eventRow(id) {
  const e = get('SELECT * FROM events WHERE id = ?', id);
  if (!e) fail(404, 'not_found', 'Event not found.');
  return e;
}

export function serializeEvent(e, user) {
  const taken = get(`SELECT COUNT(*) n FROM registrations WHERE event_id = ? AND status IN ${ACTIVE}`, e.id).n;
  const waiting = get(`SELECT COUNT(*) n FROM registrations WHERE event_id = ? AND status = 'waitlist'`, e.id).n;
  const rating = get('SELECT ROUND(AVG(score),1) avg, COUNT(*) n FROM ratings WHERE event_id = ?', e.id);
  const org = e.organizer_id ? get('SELECT id, name, org_name FROM users WHERE id = ?', e.organizer_id) : null;
  let my = null;
  if (user) {
    const r = get('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?', e.id, user.id);
    if (r && r.status !== 'cancelled') {
      my = { status: r.status, seat: r.seat, id: r.id };
      if (r.status === 'waitlist') my.position = waitPosition(r);
    }
    const rated = get('SELECT score, comment FROM ratings WHERE event_id = ? AND user_id = ?', e.id, user.id);
    if (rated) my = { ...(my || {}), rated };
  }
  return {
    id: e.id, title: e.title, type: e.type, description: e.description, tags: json(e.tags),
    city: e.city, venue: e.venue, start_at: e.start_at, end_at: e.end_at, capacity: e.capacity,
    tracks: json(e.tracks), status: e.status, source: e.source, external_url: e.external_url, image_url: e.image_url,
    organizer: org ? { id: org.id, name: org.name, org_name: org.org_name } : e.org_name ? { name: e.org_name, org_name: e.org_name } : null,
    taken, waiting, left: Math.max(0, e.capacity - taken), past: isPast(e),
    rating: rating.n ? { avg: rating.avg, count: rating.n } : null,
    fit: fitScore(e, user), my,
  };
}

export function waitPosition(reg) {
  return get(`SELECT COUNT(*) n FROM registrations WHERE event_id = ? AND status = 'waitlist' AND queued_at < ?`, reg.event_id, reg.queued_at).n + 1;
}

function freeSeat(eventId, capacity) {
  const used = new Set(all(`SELECT seat FROM registrations WHERE event_id = ? AND status IN ${ACTIVE} AND seat IS NOT NULL`, eventId).map((r) => r.seat));
  for (let s = 1; s <= capacity; s++) if (!used.has(s)) return s;
  return null;
}

// Moves people from the waitlist into free seats, oldest first.
export function promoteWaitlist(eventId) {
  return tx(() => {
    const e = eventRow(eventId);
    const moved = [];
    for (;;) {
      const taken = get(`SELECT COUNT(*) n FROM registrations WHERE event_id = ? AND status IN ${ACTIVE}`, eventId).n;
      if (taken >= e.capacity) break;
      const next = get(`SELECT * FROM registrations WHERE event_id = ? AND status = 'waitlist' ORDER BY queued_at LIMIT 1`, eventId);
      if (!next) break;
      const seat = freeSeat(eventId, e.capacity);
      run(`UPDATE registrations SET status = 'registered', seat = ?, queued_at = NULL, updated_at = ? WHERE id = ?`, seat, now(), next.id);
      notify(next.user_id, `مقعد اتفتحلك في «${e.title}». رقم مقعدك ${seat}، أكّد حضورك من تذاكري.`, `A seat opened for you at “${e.title}”. You have seat ${seat}; confirm in My tickets.`, `/tickets`);
      moved.push(next.user_id);
    }
    return moved;
  });
}

export function register(eventId, user) {
  return tx(() => {
    const e = eventRow(eventId);
    if (e.status !== 'published') fail(400, 'closed', 'This event is not open for registration.');
    if (e.source !== 'local') fail(400, 'external', 'Register for this event on its own website.');
    if (isPast(e)) fail(400, 'past', 'This event has already happened.');
    const existing = get('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?', eventId, user.id);
    if (existing && existing.status !== 'cancelled') fail(409, 'exists', 'You are already registered.');
    const taken = get(`SELECT COUNT(*) n FROM registrations WHERE event_id = ? AND status IN ${ACTIVE}`, eventId).n;
    const t = now();
    let status, seat = null, queued = null;
    if (taken < e.capacity) { status = 'registered'; seat = freeSeat(eventId, e.capacity); }
    else { status = 'waitlist'; queued = t; }
    if (existing) run('UPDATE registrations SET status = ?, seat = ?, queued_at = ?, updated_at = ? WHERE id = ?', status, seat, queued, t, existing.id);
    else run('INSERT INTO registrations (event_id, user_id, status, seat, queued_at) VALUES (?,?,?,?,?)', eventId, user.id, status, seat, queued);
    const reg = get('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?', eventId, user.id);
    return { status, seat, position: status === 'waitlist' ? waitPosition(reg) : null };
  });
}

export function cancel(eventId, userId, { byOrganizer = false } = {}) {
  return tx(() => {
    const e = eventRow(eventId);
    const r = get('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?', eventId, userId);
    if (!r || r.status === 'cancelled') fail(404, 'none', 'No registration to cancel.');
    if (r.status === 'attended') fail(400, 'attended', 'You already checked in to this event.');
    const heldSeat = r.status !== 'waitlist';
    run(`UPDATE registrations SET status = 'cancelled', seat = NULL, queued_at = NULL, updated_at = ? WHERE id = ?`, now(), r.id);
    run('DELETE FROM go_members WHERE event_id = ? AND user_id = ?', eventId, userId);
    if (byOrganizer) notify(userId, `المنظّم حرّر مقعدك في «${e.title}» لأنك ماأكّدتش حضورك. تقدر تسجّل تاني لو لسه فيه مكان.`, `The organizer released your seat at “${e.title}” because it wasn’t confirmed. You can register again if there’s room.`, `/events/${eventId}`);
    const moved = heldSeat && !isPast(e) ? promoteWaitlist(eventId) : [];
    return { promoted: moved.length };
  });
}

// ---------- teams ----------
export function teamOf(eventId, userId) {
  const m = get('SELECT team_id FROM team_members WHERE event_id = ? AND user_id = ?', eventId, userId);
  return m ? m.team_id : null;
}

export function teamDetails(teamId) {
  const t = get('SELECT * FROM teams WHERE id = ?', teamId);
  if (!t) return null;
  const members = all(`SELECT u.id, u.name, u.area, u.city, p.role, p.skills, p.track FROM team_members m
    JOIN users u ON u.id = m.user_id LEFT JOIN hack_profiles p ON p.user_id = u.id AND p.event_id = m.event_id
    WHERE m.team_id = ? ORDER BY m.joined_at`, teamId).map((m) => ({ ...m, skills: json(m.skills), reliability: reliability(m.id) }));
  const roles = new Set(members.map((m) => m.role));
  return {
    id: t.id, event_id: t.event_id, name: t.name, track: t.track, leader_id: t.leader_id, locked: !!t.locked,
    members, needs: Object.keys(TEAM_ROLES).filter((r) => !roles.has(r)), chemistry: chemistry(members, t.track),
  };
}

// Team chemistry, 0 to 99: role coverage, same area, same track, show-up rate.
export function chemistry(members, track) {
  if (members.length < 2) return null;
  const roles = new Set(members.map((m) => m.role)).size;
  const areas = members.map((m) => m.area || m.city || '?');
  const top = Math.max(...areas.map((a) => areas.filter((x) => x === a).length));
  const sameTrack = members.filter((m) => m.track === track).length / members.length;
  const rels = members.map((m) => m.reliability ?? 85);
  const rel = rels.reduce((a, b) => a + b, 0) / rels.length;
  return Math.min(99, Math.round((roles / 4) * 50 + (top / areas.length) * 12 + sameTrack * 13 + rel * 0.25));
}

export const areaInfo = (key) => AREAS[key] || null;
