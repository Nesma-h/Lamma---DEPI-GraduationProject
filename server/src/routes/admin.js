import { Router } from 'express';
import { all, get, run, tx, now } from '../db.js';
import { requireRole } from '../auth.js';
import { fail, notify, serializeEvent, eventRow } from '../logic.js';
import { h, str, int, oneOf, isEmail } from '../util.js';
import { IMPORTERS, runImport } from '../importers.js';
import { aiEnabled } from '../ai.js';

const r = Router();
r.use('/admin', requireRole('admin'));

r.get('/admin/overview', h((req, res) => {
  const c = (sql) => get(sql).n;
  res.json({
    users: c('SELECT COUNT(*) n FROM users'),
    organizers: c(`SELECT COUNT(*) n FROM users WHERE role = 'organizer'`),
    events: c(`SELECT COUNT(*) n FROM events WHERE status = 'published'`),
    imported: c(`SELECT COUNT(*) n FROM events WHERE source != 'local'`),
    registrations: c(`SELECT COUNT(*) n FROM registrations WHERE status != 'cancelled'`),
    pending: c(`SELECT COUNT(*) n FROM organizer_requests WHERE status = 'pending'`),
    ai: aiEnabled(),
    sources: Object.fromEntries(Object.entries(IMPORTERS).map(([k, v]) => [k, {
      ready: v.ready(), needs: v.needs,
      last: get('SELECT ok, added, updated, message, created_at FROM import_runs WHERE source = ? ORDER BY id DESC LIMIT 1', k) || null,
    }])),
  });
}));

r.get('/admin/users', h((req, res) => {
  const q = `%${str(req.query.q, { max: 80 })}%`;
  const role = req.query.role && req.query.role !== 'all' ? oneOf(req.query.role, ['attendee', 'organizer', 'admin'], 'Role') : null;
  const rows = all(`SELECT id, name, email, role, org_name, city, created_at,
      (SELECT COUNT(*) FROM events e WHERE e.organizer_id = users.id) events
    FROM users WHERE (name LIKE ? OR email LIKE ? OR IFNULL(org_name,'') LIKE ?) ${role ? 'AND role = ?' : ''}
    ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'organizer' THEN 1 ELSE 2 END, id DESC LIMIT 200`, ...[q, q, q, ...(role ? [role] : [])]);
  res.json({ items: rows });
}));

// Only an admin can turn someone into an organizer (or back).
r.patch('/admin/users/:id', h((req, res) => {
  const id = int(req.params.id, { min: 1 });
  const u = get('SELECT * FROM users WHERE id = ?', id);
  if (!u) fail(404, 'not_found', 'User not found.');
  if (u.id === req.user.id) fail(400, 'self', 'You cannot change your own role.');
  const role = oneOf(req.body.role, ['attendee', 'organizer', 'admin'], 'Role');
  const org = req.body.org_name !== undefined ? str(req.body.org_name, { name: 'Organization', max: 80 }) || null : u.org_name;
  if (role === 'organizer' && !org && !u.org_name) fail(400, 'org', 'Give the organizer an organization name.');
  run('UPDATE users SET role = ?, org_name = ? WHERE id = ?', role, org ?? u.org_name, id);
  if (role === 'organizer' && u.role !== 'organizer') notify(id, `مبروك! بقيت منظّم على لمّة باسم «${org || u.org_name}». تقدر تنشر فعالياتك من لوحة المنظّم.`, `Congrats! You’re now an organizer on Lamma as “${org || u.org_name}”. Publish events from the organizer dashboard.`, '/organizer');
  if (role === 'attendee' && u.role === 'organizer') notify(id, 'صلاحية المنظّم اتشالت من حسابك. فعالياتك اللي اتنشرت لسه موجودة.', 'Organizer access was removed from your account. Your published events stay up.', null);
  res.json({ user: get('SELECT id, name, email, role, org_name FROM users WHERE id = ?', id) });
}));

// Add an organizer by email: promotes an existing account.
r.post('/admin/organizers', h((req, res) => {
  const email = str(req.body.email, { name: 'Email', required: true, max: 120 }).toLowerCase();
  if (!isEmail(email)) fail(400, 'email', 'Enter a valid email.');
  const org = str(req.body.org_name, { name: 'Organization', required: true, min: 2, max: 80 });
  const u = get('SELECT * FROM users WHERE email = ?', email);
  if (!u) fail(404, 'no_account', 'No account uses this email yet. Ask them to sign up first, then add them here.');
  if (u.role === 'admin') fail(400, 'admin', 'This account is an admin already.');
  run(`UPDATE users SET role = 'organizer', org_name = ? WHERE id = ?`, org, u.id);
  run(`UPDATE organizer_requests SET status = 'approved', decided_at = ? WHERE user_id = ? AND status = 'pending'`, now(), u.id);
  notify(u.id, `مبروك! بقيت منظّم على لمّة باسم «${org}». تقدر تنشر فعالياتك من لوحة المنظّم.`, `Congrats! You’re now an organizer on Lamma as “${org}”. Publish events from the organizer dashboard.`, '/organizer');
  res.status(201).json({ user: { id: u.id, name: u.name, email: u.email, role: 'organizer', org_name: org } });
}));

r.get('/admin/requests', h((req, res) => {
  res.json({ items: all(`SELECT q.*, u.name, u.email FROM organizer_requests q JOIN users u ON u.id = q.user_id
    ORDER BY CASE q.status WHEN 'pending' THEN 0 ELSE 1 END, q.id DESC LIMIT 100`) });
}));

r.post('/admin/requests/:id', h((req, res) => {
  const q = get('SELECT * FROM organizer_requests WHERE id = ?', int(req.params.id, { min: 1 }));
  if (!q || q.status !== 'pending') fail(404, 'request', 'This request was already handled.');
  const approve = req.body.approve === true;
  tx(() => {
    run('UPDATE organizer_requests SET status = ?, decided_at = ? WHERE id = ?', approve ? 'approved' : 'rejected', now(), q.id);
    if (approve) {
      run(`UPDATE users SET role = 'organizer', org_name = ? WHERE id = ? AND role = 'attendee'`, q.org_name, q.user_id);
      notify(q.user_id, `طلبك اتقبل! بقيت منظّم باسم «${q.org_name}». انشر أول فعالية ليك.`, `Your request was approved! You’re an organizer as “${q.org_name}”. Publish your first event.`, '/organizer');
    } else {
      notify(q.user_id, 'طلبك عشان تبقى منظّم ماتقبلش المرة دي. تقدر تبعت طلب تاني بتفاصيل أكتر.', 'Your organizer request wasn’t approved this time. You can apply again with more detail.', '/for-organizers');
    }
  });
  res.json({ ok: true });
}));

r.get('/admin/events', h((req, res) => {
  const src = req.query.source && req.query.source !== 'all' ? req.query.source : null;
  const rows = all(`SELECT * FROM events ${src ? 'WHERE source = ?' : ''} ORDER BY start_at DESC LIMIT 300`, ...(src ? [src] : []));
  res.json({ items: rows.map((e) => serializeEvent(e, null)) });
}));

r.patch('/admin/events/:id', h((req, res) => {
  const e = eventRow(int(req.params.id, { min: 1 }));
  const status = oneOf(req.body.status, ['published', 'hidden', 'cancelled'], 'Status');
  run('UPDATE events SET status = ? WHERE id = ?', status, e.id);
  res.json({ event: serializeEvent(eventRow(e.id), null) });
}));

r.delete('/admin/events/:id', h((req, res) => {
  const e = eventRow(int(req.params.id, { min: 1 }));
  run('DELETE FROM events WHERE id = ?', e.id);
  res.json({ ok: true });
}));

r.post('/admin/import/:source', h(async (req, res) => {
  const source = oneOf(req.params.source, Object.keys(IMPORTERS), 'Source');
  res.json(await runImport(source));
}));

export default r;
