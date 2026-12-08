import { Router } from 'express';
import { all, get, run, tx, json, now } from '../db.js';
import { requireAuth } from '../auth.js';
import { fail, eventRow, isPast, notify, teamOf, teamDetails, reliability, chemistry } from '../logic.js';
import { h, str, int, oneOf, list } from '../util.js';
import { TEAM_ROLES, SKILLS, TEAM_MAX, TEAM_MIN } from '../constants.js';

const r = Router();

function hackEvent(id) {
  const e = eventRow(id);
  if (e.type !== 'hack') fail(400, 'not_hack', 'Teams are only for hackathons.');
  if (e.status !== 'published') fail(404, 'not_found', 'Event not found.');
  return e;
}
const profileOf = (eventId, userId) => {
  const p = get('SELECT * FROM hack_profiles WHERE event_id = ? AND user_id = ?', eventId, userId);
  return p ? { mode: p.mode, track: p.track, role: p.role, skills: json(p.skills), visible: !!p.visible } : null;
};
const first = (name) => String(name).trim().split(/\s+/)[0];

function createTeam(e, user, name, track) {
  const { lastInsertRowid } = run('INSERT INTO teams (event_id, name, track, leader_id) VALUES (?,?,?,?)', e.id, name, track, user.id);
  run('INSERT INTO team_members (team_id, user_id, event_id) VALUES (?,?,?)', lastInsertRowid, user.id, e.id);
  return lastInsertRowid;
}

function addMember(teamId, userId) {
  const t = get('SELECT * FROM teams WHERE id = ?', teamId);
  if (t.locked) fail(400, 'locked', 'This team is already registered.');
  const n = get('SELECT COUNT(*) n FROM team_members WHERE team_id = ?', teamId).n;
  if (n >= TEAM_MAX) fail(400, 'full', `A team can have at most ${TEAM_MAX} people.`);
  if (teamOf(t.event_id, userId)) fail(409, 'in_team', 'This person is already on a team for this hackathon.');
  run('INSERT INTO team_members (team_id, user_id, event_id) VALUES (?,?,?)', teamId, userId, t.event_id);
  // Their other pending requests for this hackathon no longer make sense.
  run(`UPDATE team_requests SET status = 'declined' WHERE user_id = ? AND status = 'pending' AND team_id IN (SELECT id FROM teams WHERE event_id = ?)`, userId, t.event_id);
}

function board(e, user) {
  const myTeamId = teamOf(e.id, user.id);
  const myTeam = myTeamId ? teamDetails(myTeamId) : null;
  const solos = all(`SELECT u.id, u.name, u.area, u.city, p.role, p.track, p.skills FROM hack_profiles p JOIN users u ON u.id = p.user_id
    WHERE p.event_id = ? AND p.visible = 1 AND p.user_id != ?
      AND p.user_id NOT IN (SELECT user_id FROM team_members WHERE event_id = ?)`, e.id, user.id, e.id)
    .map((s) => ({ ...s, skills: json(s.skills), reliability: reliability(s.id) }));
  const teams = all('SELECT id FROM teams WHERE event_id = ? AND locked = 0 ORDER BY created_at', e.id)
    .map((t) => teamDetails(t.id)).filter((t) => t.id !== myTeamId && t.members.length < TEAM_MAX);
  const reqs = all(`SELECT q.id, q.team_id, q.user_id, q.direction, q.status, t.name team_name, u.name user_name, p.role user_role
    FROM team_requests q JOIN teams t ON t.id = q.team_id JOIN users u ON u.id = q.user_id
    LEFT JOIN hack_profiles p ON p.user_id = q.user_id AND p.event_id = t.event_id
    WHERE t.event_id = ? AND q.status = 'pending' AND (q.user_id = ? OR q.team_id = ?)`, e.id, user.id, myTeamId ?? -1);
  return {
    event: { id: e.id, title: e.title, tracks: json(e.tracks), start_at: e.start_at, city: e.city, past: isPast(e) },
    profile: profileOf(e.id, user.id),
    team: myTeam,
    isLeader: !!myTeam && myTeam.leader_id === user.id,
    solos, teams,
    invitesForMe: reqs.filter((q) => q.direction === 'invite' && q.user_id === user.id),
    myJoinRequests: reqs.filter((q) => q.direction === 'join' && q.user_id === user.id).map((q) => q.team_id),
    incoming: myTeam ? reqs.filter((q) => q.direction === 'join' && q.team_id === myTeamId) : [],
    outgoing: myTeam ? reqs.filter((q) => q.direction === 'invite' && q.team_id === myTeamId).map((q) => q.user_id) : [],
    limits: { max: TEAM_MAX, min: TEAM_MIN },
  };
}

r.get('/events/:id/teams', requireAuth, h((req, res) => {
  res.json(board(hackEvent(int(req.params.id, { min: 1 })), req.user));
}));

r.put('/events/:id/profile', requireAuth, h((req, res) => {
  const e = hackEvent(int(req.params.id, { min: 1 }));
  if (isPast(e)) fail(400, 'past', 'This hackathon has already happened.');
  const tracks = json(e.tracks);
  const mode = oneOf(req.body.mode, ['solo', 'team'], 'Mode');
  const track = int(req.body.track, { min: 0, max: Math.max(0, tracks.length - 1), name: 'Track', fallback: 0 });
  const role = oneOf(req.body.role, Object.keys(TEAM_ROLES), 'Role');
  const skills = list(req.body.skills, SKILLS, { max: 12 });
  if (!skills.length) fail(400, 'skills', 'Pick at least one skill.');
  const visible = mode === 'solo' ? (req.body.visible === false ? 0 : 1) : 0;
  tx(() => {
    run(`INSERT INTO hack_profiles (event_id, user_id, mode, track, role, skills, visible, updated_at) VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(event_id, user_id) DO UPDATE SET mode = excluded.mode, track = excluded.track, role = excluded.role,
      skills = excluded.skills, visible = excluded.visible, updated_at = excluded.updated_at`,
    e.id, req.user.id, mode, track, role, JSON.stringify(skills), visible, now());
    const tid = teamOf(e.id, req.user.id);
    if (mode === 'team') {
      const name = str(req.body.team_name, { name: 'Team name', required: true, min: 2, max: 30 });
      if (!tid) createTeam(e, req.user, name, track);
      else if (get('SELECT leader_id FROM teams WHERE id = ?', tid).leader_id === req.user.id) run('UPDATE teams SET name = ?, track = ? WHERE id = ?', name, track, tid);
    }
  });
  res.json(board(e, req.user));
}));

r.post('/teams/:id/invite', requireAuth, h((req, res) => {
  const tid = int(req.params.id, { min: 0 });
  const eventId = int(req.body.event_id, { min: 1 });
  const e = hackEvent(eventId);
  const target = int(req.body.user_id, { min: 1 });
  tx(() => {
    let teamId = tid || teamOf(e.id, req.user.id);
    if (!teamId) {
      const p = profileOf(e.id, req.user.id);
      if (!p) fail(400, 'profile', 'Fill in your hackathon profile first.');
      teamId = createTeam(e, req.user, `تيم ${first(req.user.name)}`, p.track);
    }
    const t = get('SELECT * FROM teams WHERE id = ? AND event_id = ?', teamId, e.id);
    if (!t) fail(404, 'team', 'Team not found.');
    if (t.leader_id !== req.user.id) fail(403, 'leader', 'Only the team leader can invite people.');
    if (t.locked) fail(400, 'locked', 'This team is already registered.');
    if (!get('SELECT 1 FROM hack_profiles WHERE event_id = ? AND user_id = ? AND visible = 1', e.id, target)) fail(400, 'not_solo', 'This person is not looking for a team.');
    if (teamOf(e.id, target)) fail(409, 'in_team', 'This person already joined a team.');
    if (get(`SELECT 1 FROM team_requests WHERE team_id = ? AND user_id = ? AND status = 'pending'`, teamId, target)) fail(409, 'sent', 'You already invited this person.');
    run(`INSERT INTO team_requests (team_id, user_id, direction) VALUES (?,?, 'invite')`, teamId, target);
    notify(target, `${req.user.name} عايزك في تيم «${t.name}» في ${e.title}.`, `${req.user.name} invited you to team “${t.name}” for ${e.title}.`, `/teams/${e.id}`);
  });
  res.json(board(e, req.user));
}));

r.post('/teams/:id/join', requireAuth, h((req, res) => {
  const t = get('SELECT * FROM teams WHERE id = ?', int(req.params.id, { min: 1 }));
  if (!t) fail(404, 'team', 'Team not found.');
  const e = hackEvent(t.event_id);
  if (!profileOf(e.id, req.user.id)) fail(400, 'profile', 'Fill in your hackathon profile first.');
  if (teamOf(e.id, req.user.id)) fail(409, 'in_team', 'You are already on a team for this hackathon.');
  if (t.locked) fail(400, 'locked', 'This team is already registered.');
  if (get(`SELECT 1 FROM team_requests WHERE team_id = ? AND user_id = ? AND status = 'pending'`, t.id, req.user.id)) fail(409, 'sent', 'Your request is already sent.');
  run(`INSERT INTO team_requests (team_id, user_id, direction) VALUES (?,?, 'join')`, t.id, req.user.id);
  notify(t.leader_id, `${req.user.name} عايز ينضم لتيم «${t.name}».`, `${req.user.name} asked to join “${t.name}”.`, `/teams/${e.id}`);
  res.json(board(e, req.user));
}));

r.post('/team-requests/:id/respond', requireAuth, h((req, res) => {
  const q = get('SELECT * FROM team_requests WHERE id = ?', int(req.params.id, { min: 1 }));
  if (!q || q.status !== 'pending') fail(404, 'request', 'This request is no longer active.');
  const t = get('SELECT * FROM teams WHERE id = ?', q.team_id);
  const e = hackEvent(t.event_id);
  const canAnswer = q.direction === 'invite' ? q.user_id === req.user.id : t.leader_id === req.user.id;
  if (!canAnswer) fail(403, 'forbidden', 'You cannot answer this request.');
  const accept = req.body.accept === true;
  tx(() => {
    if (accept) addMember(t.id, q.user_id);
    run('UPDATE team_requests SET status = ? WHERE id = ?', accept ? 'accepted' : 'declined', q.id);
    const other = q.direction === 'invite' ? t.leader_id : q.user_id;
    const who = q.direction === 'invite' ? req.user.name : t.name;
    if (accept) notify(other, `${who} وافق. التيم «${t.name}» كبر!`, `${who} accepted. Team “${t.name}” just grew!`, `/teams/${e.id}`);
    else notify(other, `${who} اعتذر عن الطلب في «${t.name}».`, `${who} declined the request for “${t.name}”.`, `/teams/${e.id}`);
  });
  res.json(board(e, req.user));
}));

r.post('/teams/:id/leave', requireAuth, h((req, res) => {
  const t = get('SELECT * FROM teams WHERE id = ?', int(req.params.id, { min: 1 }));
  if (!t) fail(404, 'team', 'Team not found.');
  const e = hackEvent(t.event_id);
  const target = req.body.user_id ? int(req.body.user_id, { min: 1 }) : req.user.id;
  if (target !== req.user.id && t.leader_id !== req.user.id) fail(403, 'leader', 'Only the team leader can remove members.');
  if (t.locked) fail(400, 'locked', 'This team is already registered. Ask the organizer to make changes.');
  tx(() => {
    run('DELETE FROM team_members WHERE team_id = ? AND user_id = ?', t.id, target);
    const left = all('SELECT user_id FROM team_members WHERE team_id = ? ORDER BY joined_at', t.id);
    if (!left.length) run('DELETE FROM teams WHERE id = ?', t.id);
    else if (target === t.leader_id) run('UPDATE teams SET leader_id = ? WHERE id = ?', left[0].user_id, t.id);
    if (target !== req.user.id) notify(target, `اتشلت من تيم «${t.name}». تقدر تدوّر على تيم تاني.`, `You were removed from “${t.name}”. You can look for another team.`, `/teams/${e.id}`);
  });
  res.json(board(e, req.user));
}));

r.post('/teams/:id/lock', requireAuth, h((req, res) => {
  const t = get('SELECT * FROM teams WHERE id = ?', int(req.params.id, { min: 1 }));
  if (!t) fail(404, 'team', 'Team not found.');
  const e = hackEvent(t.event_id);
  if (t.leader_id !== req.user.id) fail(403, 'leader', 'Only the team leader can register the team.');
  const n = get('SELECT COUNT(*) n FROM team_members WHERE team_id = ?', t.id).n;
  if (n < TEAM_MIN) fail(400, 'small', `A team needs at least ${TEAM_MIN} people.`);
  tx(() => {
    run('UPDATE teams SET locked = 1 WHERE id = ?', t.id);
    run(`UPDATE team_requests SET status = 'declined' WHERE team_id = ? AND status = 'pending'`, t.id);
    for (const m of all('SELECT user_id FROM team_members WHERE team_id = ? AND user_id != ?', t.id, req.user.id)) {
      notify(m.user_id, `تيم «${t.name}» اتسجّل رسمي في ${e.title}. بالتوفيق!`, `Team “${t.name}” is officially registered for ${e.title}. Good luck!`, `/teams/${e.id}`);
    }
  });
  res.json(board(e, req.user));
}));

// Ranks available solo people by how much they would add to my team.
r.get('/events/:id/suggest', requireAuth, h((req, res) => {
  const e = hackEvent(int(req.params.id, { min: 1 }));
  const b = board(e, req.user);
  const meP = b.profile;
  if (!meP) fail(400, 'profile', 'Fill in your hackathon profile first.');
  const current = b.team ? b.team.members : [{ id: req.user.id, role: meP.role, track: meP.track, area: req.user.area, city: req.user.city, reliability: reliability(req.user.id) }];
  const track = b.team ? b.team.track : meP.track;
  const room = TEAM_MAX - current.length;
  const picks = [];
  let pool = b.solos.filter((s) => !b.outgoing.includes(s.id));
  for (let i = 0; i < room && pool.length; i++) {
    const team = [...current, ...picks];
    const scored = pool.map((s) => ({ s, score: chemistry([...team, s], track) })).sort((a, b2) => b2.score - a.score);
    const best = scored[0];
    if (team.some((m) => m.role === best.s.role) && team.length >= TEAM_MIN) break;
    picks.push(best.s);
    pool = pool.filter((x) => x.id !== best.s.id);
  }
  res.json({ picks, chemistry: chemistry([...current, ...picks], track) });
}));

export default r;
