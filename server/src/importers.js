// Pulls real events from outside sources into the events table.
// Imported events link out: people register on the source's own site.
import { get, run, tx } from './db.js';

const UA = 'Mozilla/5.0 (compatible; LammaEventsBot/1.0)';
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

async function getJSON(url, headers = {}, timeoutMs = 20000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json', ...headers }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return await res.json();
  } finally { clearTimeout(t); }
}

// Matches a few common topics to our tags.
function guessTags(text) {
  const s = String(text).toLowerCase();
  const map = { ai: ['ai', 'machine learning', 'ml', 'llm', 'artificial'], data: ['data', 'analytics'], web: ['web', 'frontend', 'javascript'], mobile: ['mobile', 'android', 'ios', 'flutter'], design: ['design', 'ux', 'ui'], sec: ['security', 'cyber', 'ctf'], games: ['game', 'gaming'], cloud: ['cloud', 'devops', 'aws'] };
  const tags = Object.entries(map).filter(([, ws]) => ws.some((w) => s.includes(w))).map(([k]) => k);
  return tags.length ? tags : ['ai'];
}

function upsert(e) {
  const prev = get('SELECT id FROM events WHERE source = ? AND external_id = ?', e.source, e.external_id);
  if (prev) {
    run(`UPDATE events SET title = ?, description = ?, tags = ?, city = ?, venue = ?, start_at = ?, end_at = ?, external_url = ?, image_url = ?, org_name = ?, tracks = ? WHERE id = ?`,
      e.title, e.description, JSON.stringify(e.tags), e.city, e.venue, e.start_at, e.end_at, e.external_url, e.image_url, e.org_name, JSON.stringify(e.tracks || []), prev.id);
    return 'updated';
  }
  run(`INSERT INTO events (title, type, description, tags, city, venue, start_at, end_at, capacity, tracks, org_name, source, external_id, external_url, image_url)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  e.title, e.type, e.description, JSON.stringify(e.tags), e.city, e.venue, e.start_at, e.end_at, e.capacity || 1000, JSON.stringify(e.tracks || []), e.org_name, e.source, e.external_id, e.external_url, e.image_url);
  return 'added';
}

// "Dec 19, 2026 - Jan 18, 2027", "Dec 01 - 15, 2026", "Nov 30 - Dec 12, 2026"
export function parseDevpostDates(s) {
  const m = String(s || '').match(/^([A-Za-z]{3})\s+(\d{1,2})(?:,\s*(\d{4}))?\s*-\s*(?:([A-Za-z]{3})\s+)?(\d{1,2}),\s*(\d{4})$/);
  if (!m) return null;
  const [, m1, d1, y1, m2, d2, y2] = m;
  const endMonth = MONTHS[(m2 || m1).toLowerCase()];
  const startMonth = MONTHS[m1.toLowerCase()];
  if (startMonth === undefined || endMonth === undefined) return null;
  const endYear = Number(y2);
  const startYear = y1 ? Number(y1) : (startMonth > endMonth ? endYear - 1 : endYear);
  return {
    start_at: new Date(Date.UTC(startYear, startMonth, Number(d1), 9)).toISOString(),
    end_at: new Date(Date.UTC(endYear, endMonth, Number(d2), 21)).toISOString(),
  };
}

export async function importDevpost({ pages = 3 } = {}) {
  const items = [];
  for (let p = 1; p <= pages; p++) {
    const data = await getJSON(`https://devpost.com/api/hackathons?status[]=upcoming&status[]=open&page=${p}`);
    items.push(...(data.hackathons || []));
    if (!data.hackathons?.length) break;
  }
  let added = 0, updated = 0;
  tx(() => {
    for (const h of items) {
      const dates = parseDevpostDates(h.submission_period_dates);
      if (!dates || !h.url) continue;
      const loc = h.displayed_location?.location || 'Online';
      const online = /online/i.test(loc);
      const inEgypt = /egypt|cairo|alexandria|giza/i.test(loc);
      const themes = (h.themes || []).map((t) => t.name);
      const thumb = h.thumbnail_url ? (h.thumbnail_url.startsWith('//') ? `https:${h.thumbnail_url}` : h.thumbnail_url) : null;
      const res = upsert({
        source: 'devpost', external_id: String(h.id), type: 'hack', title: String(h.title).slice(0, 160),
        description: `${themes.length ? `Themes: ${themes.join(', ')}. ` : ''}${h.registrations_count ? `${h.registrations_count.toLocaleString('en')} people registered on Devpost. ` : ''}Organized by ${h.organization_name || 'the host'}; register and submit on Devpost.`,
        tags: guessTags(`${h.title} ${themes.join(' ')}`), city: online ? 'onl' : inEgypt ? 'cai' : 'intl', venue: loc,
        ...dates, external_url: h.url, image_url: thumb, org_name: h.organization_name || 'Devpost', tracks: themes.slice(0, 4),
      });
      res === 'added' ? added++ : updated++;
    }
  });
  return { added, updated, seen: items.length };
}

export async function importKaggle() {
  const user = process.env.KAGGLE_USERNAME, key = process.env.KAGGLE_KEY;
  if (!user || !key) throw new Error('Set KAGGLE_USERNAME and KAGGLE_KEY in server/.env (from kaggle.com > Settings > API).');
  const auth = Buffer.from(`${user}:${key}`).toString('base64');
  const list = await getJSON('https://www.kaggle.com/api/v1/competitions/list?sortBy=latestDeadline&page=1', { Authorization: `Basic ${auth}` });
  let added = 0, updated = 0;
  tx(() => {
    for (const c of Array.isArray(list) ? list : []) {
      const deadline = c.deadline ? new Date(c.deadline) : null;
      if (!deadline || Number.isNaN(deadline.getTime()) || deadline < new Date()) continue;
      const start = c.enabledDate ? new Date(c.enabledDate) : new Date();
      const tags = (c.tags || []).map((t) => t.name || t.ref || '').join(' ');
      const res = upsert({
        source: 'kaggle', external_id: String(c.id ?? c.ref), type: 'hack', title: String(c.title || c.ref).slice(0, 160),
        description: `${c.description || ''} ${c.reward ? `Reward: ${c.reward}.` : ''} Online competition on Kaggle; join and submit there.`.trim(),
        tags: guessTags(`${c.title} ${tags} data`), city: 'onl', venue: 'Kaggle',
        start_at: (start < new Date() ? new Date() : start).toISOString(), end_at: deadline.toISOString(),
        external_url: c.url || `https://www.kaggle.com/competitions/${c.ref}`, image_url: null, org_name: c.organizationName || 'Kaggle', tracks: [],
      });
      res === 'added' ? added++ : updated++;
    }
  });
  return { added, updated };
}

export async function importEventbrite() {
  const token = process.env.EVENTBRITE_TOKEN;
  const orgs = (process.env.EVENTBRITE_ORG_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!token || !orgs.length) throw new Error('Set EVENTBRITE_TOKEN and EVENTBRITE_ORG_IDS (comma separated) in server/.env.');
  let added = 0, updated = 0;
  for (const org of orgs) {
    const data = await getJSON(`https://www.eventbriteapi.com/v3/organizations/${encodeURIComponent(org)}/events/?status=live&expand=venue,organizer`, { Authorization: `Bearer ${token}` });
    tx(() => {
      for (const ev of data.events || []) {
        const city = String(ev.venue?.address?.city || '').toLowerCase();
        const res = upsert({
          source: 'eventbrite', external_id: String(ev.id), type: /hack/i.test(ev.name?.text) ? 'hack' : /workshop|ورشة/i.test(ev.name?.text) ? 'work' : 'talk',
          title: String(ev.name?.text || 'Event').slice(0, 160), description: String(ev.description?.text || ev.summary || '').slice(0, 1500),
          tags: guessTags(`${ev.name?.text} ${ev.summary}`), city: ev.online_event ? 'onl' : city.includes('alex') ? 'alx' : city.includes('giza') ? 'giz' : 'cai',
          venue: ev.venue?.name || (ev.online_event ? 'Online' : ''), start_at: ev.start?.utc, end_at: ev.end?.utc, capacity: ev.capacity || 1000,
          external_url: ev.url, image_url: ev.logo?.url || null, org_name: ev.organizer?.name || 'Eventbrite', tracks: [],
        });
        res === 'added' ? added++ : updated++;
      }
    });
  }
  return { added, updated };
}

export const IMPORTERS = {
  devpost: { run: importDevpost, ready: () => true, needs: null },
  kaggle: { run: importKaggle, ready: () => !!(process.env.KAGGLE_USERNAME && process.env.KAGGLE_KEY), needs: 'KAGGLE_USERNAME, KAGGLE_KEY' },
  eventbrite: { run: importEventbrite, ready: () => !!(process.env.EVENTBRITE_TOKEN && process.env.EVENTBRITE_ORG_IDS), needs: 'EVENTBRITE_TOKEN, EVENTBRITE_ORG_IDS' },
};

export async function runImport(source) {
  const imp = IMPORTERS[source];
  if (!imp) throw new Error('Unknown source');
  try {
    const out = await imp.run();
    run('INSERT INTO import_runs (source, ok, added, updated, message) VALUES (?,?,?,?,?)', source, 1, out.added, out.updated, null);
    return { ok: true, ...out };
  } catch (e) {
    run('INSERT INTO import_runs (source, ok, message) VALUES (?,?,?)', source, 0, String(e.message).slice(0, 300));
    return { ok: false, error: e.message };
  }
}
