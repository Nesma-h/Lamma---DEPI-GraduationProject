// End-to-end check against a running Lamma API (start the server first).
// Reads the admin login from server/.env without printing it. Creates a few test rows; run `npm run reset-db` after if you want clean demo data.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const envFile = process.argv[2] || resolve(dirname(fileURLToPath(import.meta.url)), '../.env');
const env = Object.fromEntries(readFileSync(envFile, 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const B = 'http://localhost:4000/api';
const jar = () => { let c = ''; return { async f(path, opts = {}) {
  const res = await fetch(B + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(c ? { Cookie: c } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const sc = res.headers.get('set-cookie'); if (sc) c = sc.split(';')[0];
  let j; try { j = await res.json(); } catch { j = null; }
  return { s: res.status, j };
} }; };
const ok = (name, cond, extra = '') => console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`);

const anon = jar();
let r = await anon.f('/meta'); ok('meta', r.s === 200 && r.j.KINDS, `ai=${r.j.ai}`);
r = await anon.f('/events'); ok('list events', r.s === 200 && r.j.items.length > 5, `n=${r.j.items?.length}`);
const viz = r.j.items.find((e) => e.capacity === 3);
const hack = r.j.items.find((e) => e.type === 'hack' && e.source === 'local');
r = await anon.f(`/events/${hack.id}`); ok('event detail', r.s === 200 && r.j.event.title, `taken=${r.j.event.taken} waiting=${r.j.event.waiting}`);
r = await anon.f(`/events/${hack.id}/register`, { method: 'POST' }); ok('register needs auth', r.s === 401);
r = await anon.f('/admin/overview'); ok('admin blocked for anon', r.s === 401);

const a = jar(), b = jar();
const stamp = Date.now();
r = await a.f('/auth/signup', { method: 'POST', body: { name: 'Test One', email: `t1_${stamp}@x.io`, password: 'short' } }); ok('weak password rejected', r.s === 400);
r = await a.f('/auth/signup', { method: 'POST', body: { name: 'Test One', email: `t1_${stamp}@x.io`, password: 'password123', city: 'cai', interests: ['data', 'design'] } }); ok('signup', r.s === 201 && r.j.user.role === 'attendee');
r = await b.f('/auth/signup', { method: 'POST', body: { name: 'Test Two', email: `t2_${stamp}@x.io`, password: 'password123' } }); ok('signup 2', r.s === 201);
r = await a.f('/auth/me'); ok('me', r.j.user?.name === 'Test One');
r = await a.f('/events'); ok('fit score when signed in', r.j.items[0].fit > 0, `top fit=${r.j.items[0].fit}`);

// Waitlist: viz has capacity 3 and is full
r = await a.f(`/events/${viz.id}/register`, { method: 'POST' }); ok('full event -> waitlist', r.j.status === 'waitlist', `pos=${r.j.position}`);
r = await a.f(`/events/${viz.id}/register`, { method: 'POST' }); ok('double register blocked', r.s === 409);
r = await a.f('/organizer/events'); ok('organizer route blocked for attendee', r.s === 403);

// Admin
const admin = jar();
r = await admin.f('/auth/login', { method: 'POST', body: { email: env.ADMIN_EMAIL, password: 'wrong-pass' } }); ok('bad login rejected', r.s === 401);
r = await admin.f('/auth/login', { method: 'POST', body: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD } }); ok('admin login', r.s === 200 && r.j.user.role === 'admin');
r = await admin.f('/admin/overview'); ok('admin overview', r.s === 200, JSON.stringify({ users: r.j.users, events: r.j.events, pending: r.j.pending }));

// Organizer request -> approve
r = await b.f('/organizer-requests', { method: 'POST', body: { org_name: 'Test Org', about: 'We run monthly data meetups in Cairo for students.', link: 'https://example.com' } }); ok('organizer request', r.s === 201);
r = await admin.f('/admin/requests'); const req = r.j.items.find((x) => x.org_name === 'Test Org');
r = await admin.f(`/admin/requests/${req.id}`, { method: 'POST', body: { approve: true } }); ok('approve request', r.s === 200);
r = await b.f('/auth/me'); ok('now organizer', r.j.user.role === 'organizer', `unread=${r.j.user.unread}`);
r = await a.f('/admin/organizers', { method: 'POST', body: { email: 'x@y.io', org_name: 'nope' } }); ok('non-admin cannot add organizers', r.s === 403);

// Organizer creates event
const start = new Date(Date.now() + 5 * 864e5).toISOString(), end = new Date(Date.now() + 5 * 864e5 + 3 * 3600e3).toISOString();
r = await b.f('/organizer/events', { method: 'POST', body: { title: 'Test data meetup', type: 'talk', description: 'A friendly evening about data careers in Egypt.', tags: ['data'], city: 'cai', venue: 'Downtown', start_at: start, end_at: end, capacity: 1 } });
ok('create event', r.s === 201, r.j?.message || '');
const ev = r.j.event;
r = await a.f(`/events/${ev.id}/register`, { method: 'POST' }); ok('register seat 1', r.j.status === 'registered' && r.j.seat === 1);
const c = jar(); await c.f('/auth/signup', { method: 'POST', body: { name: 'Test Three', email: `t3_${stamp}@x.io`, password: 'password123' } });
r = await c.f(`/events/${ev.id}/register`, { method: 'POST' }); ok('second -> waitlist', r.j.status === 'waitlist' && r.j.position === 1);
r = await a.f(`/events/${ev.id}/cancel`, { method: 'POST' }); ok('cancel promotes', r.j.promoted === 1);
r = await c.f(`/events/${ev.id}`); ok('promoted user has seat', r.j.event.my?.status === 'registered', `seat=${r.j.event.my?.seat}`);
r = await b.f(`/organizer/events/${ev.id}/capacity`, { method: 'POST', body: { capacity: 5 } }); ok('capacity change', r.s === 200);
r = await b.f(`/organizer/events/${ev.id}/attendees`); ok('attendees', r.j.items.length === 1);
r = await b.f(`/organizer/events/${ev.id}/checkin`, { method: 'POST', body: { registration_id: r.j.items[0].id } }); ok('check-in', r.j.status === 'attended');
r = await b.f(`/organizer/events/${ev.id}/stats`); ok('stats', r.s === 200 && r.j.days.length === 21);

// Teams
r = await a.f(`/events/${hack.id}/teams`); ok('team board', r.s === 200, `solos=${r.j.solos?.length} teams=${r.j.teams?.length}`);
r = await a.f(`/events/${hack.id}/profile`, { method: 'PUT', body: { mode: 'solo', track: 0, role: 'des', skills: ['Figma'], visible: true } }); ok('solo profile', r.s === 200 && r.j.profile.role === 'des');
const target = r.j.solos[0];
r = await a.f(`/teams/0/invite`, { method: 'POST', body: { event_id: hack.id, user_id: target.id } }); ok('invite creates team', r.s === 200 && r.j.team && r.j.outgoing.includes(target.id), r.j?.message || '');
r = await a.f(`/events/${hack.id}/suggest`); ok('suggest', r.s === 200, `picks=${r.j.picks?.length} chem=${r.j.chemistry}`);
const t2 = r.j; r = await c.f(`/events/${hack.id}/profile`, { method: 'PUT', body: { mode: 'solo', track: 0, role: 'dev', skills: ['React'] } });
const myTeam = (await a.f(`/events/${hack.id}/teams`)).j.team;
r = await c.f(`/teams/${myTeam.id}/join`, { method: 'POST' }); ok('join request', r.s === 200 && r.j.myJoinRequests.includes(myTeam.id));
r = await a.f(`/events/${hack.id}/teams`); const inc = r.j.incoming[0];
r = await a.f(`/team-requests/${inc.id}/respond`, { method: 'POST', body: { accept: true } }); ok('leader accepts', r.j.team.members.length === 2, `chem=${r.j.team.chemistry}`);

// Go together on a non-online event
const rtl = (await a.f('/events')).j.items.find((e) => e.type === 'work' && e.city === 'alx');
await a.f(`/events/${rtl.id}/register`, { method: 'POST' });
r = await a.f(`/events/${rtl.id}/go`, { method: 'POST', body: { area: 'smouha' } }); ok('go together', r.s === 200 && r.j.joined, `meet=${r.j.meet?.[1]}`);

// AI fallback search
r = await anon.f('/ai/search', { method: 'POST', body: { text: 'عايز ورشة تصميم في اسكندرية الأسبوع ده' } }); ok('ai search (rules)', r.j.filters.type === 'work' && r.j.filters.city === 'alx' && r.j.filters.when === 'week', JSON.stringify(r.j.filters));

// Past event rating summary for organizer of past events (admin can view)
const past = (await anon.f('/events?past=1')).j.items[0];
r = await admin.f(`/organizer/events/${past.id}/stats?lang=ar`); ok('ratings summary', r.s === 200 && r.j.summary.points.length > 0, r.j.summary.engine);

// Import from Devpost
r = await admin.f('/admin/import/devpost', { method: 'POST' }); ok('devpost import', r.j.ok, JSON.stringify(r.j));
r = await anon.f('/events?source=devpost'); ok('imported visible', r.j.items.length > 0, `n=${r.j.items.length} first=${r.j.items[0]?.title} ${r.j.items[0]?.start_at}`);
r = await a.f(`/events/${r.j.items[0].id}/register`, { method: 'POST' }); ok('external event register blocked', r.s === 400);
