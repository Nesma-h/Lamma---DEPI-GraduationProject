import { Router } from 'express';
import { get, run, all } from '../db.js';
import { hashPassword, checkPassword, setSession, clearSession, publicUser, requireAuth, limiter } from '../auth.js';
import { fail, reliability } from '../logic.js';
import { h, str, list, isEmail, oneOf } from '../util.js';
import { CITIES, AREAS, TAGS } from '../constants.js';

const r = Router();
const authLimit = limiter({ windowMs: 60_000, max: 10 });

const me = (u) => ({ ...publicUser(u), reliability: reliability(u.id),
  unread: get('SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND read = 0', u.id).n,
  organizer_request: get('SELECT status, org_name, created_at FROM organizer_requests WHERE user_id = ? ORDER BY id DESC LIMIT 1', u.id) || null });

r.post('/auth/signup', authLimit, h(async (req, res) => {
  const name = str(req.body.name, { name: 'Name', required: true, min: 2, max: 60 });
  const email = str(req.body.email, { name: 'Email', required: true, max: 120 }).toLowerCase();
  const password = String(req.body.password || '');
  if (!isEmail(email)) fail(400, 'email', 'Enter a valid email.');
  if (password.length < 8) fail(400, 'password', 'Password must be at least 8 characters.');
  if (password.length > 200) fail(400, 'password', 'Password is too long.');
  if (get('SELECT id FROM users WHERE email = ?', email)) fail(409, 'taken', 'An account with this email already exists.');
  const city = req.body.city ? oneOf(req.body.city, Object.keys(CITIES), 'City') : null;
  const interests = list(req.body.interests, Object.keys(TAGS));
  const hash = await hashPassword(password);
  const { lastInsertRowid } = run('INSERT INTO users (name, email, password_hash, city, interests) VALUES (?,?,?,?,?)', name, email, hash, city, JSON.stringify(interests));
  const u = get('SELECT * FROM users WHERE id = ?', lastInsertRowid);
  setSession(res, u);
  res.status(201).json({ user: me(u) });
}));

r.post('/auth/login', authLimit, h(async (req, res) => {
  const email = str(req.body.email, { name: 'Email', required: true, max: 120 }).toLowerCase();
  const password = String(req.body.password || '');
  const u = get('SELECT * FROM users WHERE email = ?', email);
  // Same message either way, so the form doesn't reveal which emails exist.
  if (!u || !(await checkPassword(password, u.password_hash))) fail(401, 'credentials', 'Email or password is incorrect.');
  setSession(res, u);
  res.json({ user: me(u) });
}));

r.post('/auth/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });

r.get('/auth/me', (req, res) => res.json({ user: req.user ? me(req.user) : null }));

r.patch('/me', requireAuth, h((req, res) => {
  const b = req.body, u = req.user;
  const name = b.name !== undefined ? str(b.name, { name: 'Name', required: true, min: 2, max: 60 }) : u.name;
  const city = b.city !== undefined ? (b.city ? oneOf(b.city, Object.keys(CITIES), 'City') : null) : u.city;
  const area = b.area !== undefined ? (b.area ? oneOf(b.area, Object.keys(AREAS), 'Area') : null) : u.area;
  const interests = b.interests !== undefined ? JSON.stringify(list(b.interests, Object.keys(TAGS))) : u.interests;
  const bio = b.bio !== undefined ? str(b.bio, { name: 'Bio', max: 400 }) : u.bio;
  run('UPDATE users SET name = ?, city = ?, area = ?, interests = ?, bio = ? WHERE id = ?', name, city, area, interests, bio, u.id);
  res.json({ user: me(get('SELECT * FROM users WHERE id = ?', u.id)) });
}));

r.post('/me/password', requireAuth, authLimit, h(async (req, res) => {
  const { current = '', next = '' } = req.body;
  if (!(await checkPassword(String(current), req.user.password_hash))) fail(400, 'current', 'Your current password is incorrect.');
  if (String(next).length < 8) fail(400, 'password', 'New password must be at least 8 characters.');
  run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(String(next)), req.user.id);
  res.json({ ok: true });
}));

r.get('/notifications', requireAuth, (req, res) => {
  res.json({ items: all('SELECT id, text_ar, text_en, link, read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40', req.user.id) });
});
r.post('/notifications/read', requireAuth, (req, res) => {
  run('UPDATE notifications SET read = 1 WHERE user_id = ?', req.user.id);
  res.json({ ok: true });
});

// Anyone signed in can ask to become an organizer; only an admin can approve it.
r.post('/organizer-requests', requireAuth, h((req, res) => {
  if (req.user.role !== 'attendee') fail(400, 'already', 'You already have organizer access.');
  if (get(`SELECT id FROM organizer_requests WHERE user_id = ? AND status = 'pending'`, req.user.id)) fail(409, 'pending', 'Your request is already under review.');
  const org = str(req.body.org_name, { name: 'Organization name', required: true, min: 2, max: 80 });
  const about = str(req.body.about, { name: 'About', required: true, min: 20, max: 1000 });
  const link = str(req.body.link, { name: 'Link', max: 300 });
  if (link && !/^https?:\/\//i.test(link)) fail(400, 'link', 'The link must start with http:// or https://');
  run('INSERT INTO organizer_requests (user_id, org_name, about, link) VALUES (?,?,?,?)', req.user.id, org, about, link || null);
  for (const a of all(`SELECT id FROM users WHERE role = 'admin'`)) {
    run('INSERT INTO notifications (user_id, text_ar, text_en, link) VALUES (?,?,?,?)', a.id, `طلب منظّم جديد من «${org}».`, `New organizer request from “${org}”.`, '/admin');
  }
  res.status(201).json({ ok: true });
}));

export default r;
