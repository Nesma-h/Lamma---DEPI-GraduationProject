import { Router } from 'express';
import { get, json } from '../db.js';
import { requireAuth, limiter } from '../auth.js';
import { fail, eventRow } from '../logic.js';
import { h, str, int } from '../util.js';
import { parseSearch, teamWhy, aiEnabled } from '../ai.js';
import { AREAS } from '../constants.js';

const r = Router();
const aiLimit = limiter({ windowMs: 60_000, max: 20 });

r.post('/ai/search', aiLimit, h(async (req, res) => {
  const text = str(req.body.text, { name: 'Search', required: true, max: 300 });
  res.json({ filters: await parseSearch(text) });
}));

r.post('/ai/team-why', requireAuth, aiLimit, h(async (req, res) => {
  const e = eventRow(int(req.body.event_id, { min: 1 }));
  const pid = int(req.body.user_id, { min: 1 });
  const mine = get('SELECT * FROM hack_profiles WHERE event_id = ? AND user_id = ?', e.id, req.user.id);
  const theirs = get('SELECT p.*, u.name, u.area FROM hack_profiles p JOIN users u ON u.id = p.user_id WHERE p.event_id = ? AND p.user_id = ?', e.id, pid);
  if (!mine || !theirs) fail(400, 'profile', 'Both people need a hackathon profile.');
  const tracks = json(e.tracks);
  const lang = req.body.lang === 'en' ? 'en' : 'ar';
  const out = await teamWhy(
    { role: mine.role, skills: json(mine.skills), track: mine.track },
    { name: theirs.name, role: theirs.role, skills: json(theirs.skills), track: theirs.track, sameArea: !!(req.user.area && AREAS[req.user.area] && theirs.area === req.user.area) },
    tracks[mine.track] || '', lang);
  res.json(out);
}));

r.get('/ai/status', (req, res) => res.json({ enabled: aiEnabled() }));

export default r;
