// Gemini-powered helpers. Each one has a non-AI fallback, so the site keeps
// working when GEMINI_API_KEY is missing, the quota runs out, or the call fails.
import { KINDS, TAGS, CITIES, TEAM_ROLES } from './constants.js';

const KEY = () => process.env.GEMINI_API_KEY || '';
const MODEL = () => process.env.GEMINI_MODEL || 'gemini-2.5-flash';
export const aiEnabled = () => !!KEY();

async function gemini(prompt, { temperature = 0.2, timeoutMs = 15000 } = {}) {
  if (!KEY()) throw new Error('GEMINI_API_KEY is not set');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL())}:generateContent`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY() },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature, responseMimeType: 'application/json' },
      }),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } finally {
    clearTimeout(timer);
  }
}

const keysOf = (o) => Object.keys(o);
const pick = (v, allowed) => (allowed.includes(v) ? v : null);
const pickList = (v, allowed) => (Array.isArray(v) ? [...new Set(v.filter((x) => allowed.includes(x)))] : []);

// ---------- 1. Natural-language search -> filters ----------
const WORDS = {
  type: { hack: ['هاكاثون', 'هاكثون', 'hackathon', 'hack', 'جام', 'jam', 'ctf'], work: ['ورشة', 'ورشه', 'ورش', 'workshop', 'كورس', 'تدريب'], talk: ['لقاء', 'محاضرة', 'محاضره', 'ندوة', 'talk', 'meetup', 'ميت اب', 'مؤتمر'] },
  city: { cai: ['القاهرة', 'القاهره', 'cairo', 'مصر الجديدة', 'مدينة نصر'], giz: ['الجيزة', 'الجيزه', 'giza', 'الدقي', 'اكتوبر', 'أكتوبر'], alx: ['اسكندرية', 'إسكندرية', 'الاسكندرية', 'الإسكندرية', 'اسكندريه', 'alex', 'alexandria'], man: ['المنصورة', 'المنصوره', 'mansoura'], tnt: ['طنطا', 'tanta'], ast: ['أسيوط', 'اسيوط', 'assiut'], onl: ['أونلاين', 'اونلاين', 'اون لاين', 'online', 'من البيت', 'remote'] },
  tags: { ai: ['ذكاء', 'ai', 'ml', 'machine learning', 'llm', 'نماذج'], design: ['تصميم', 'ديزاين', 'design', 'ux', 'ui', 'figma'], sec: ['أمن', 'امن', 'سيكيوريتي', 'security', 'ctf', 'سايبر'], web: ['ويب', 'web', 'frontend', 'backend', 'react', 'مواقع'], data: ['داتا', 'بيانات', 'data', 'analytics', 'تحليل'], games: ['ألعاب', 'العاب', 'جيمز', 'games', 'game', 'unity'], mobile: ['موبايل', 'mobile', 'flutter', 'android', 'ios', 'تطبيقات'], cloud: ['كلاود', 'cloud', 'aws', 'devops'] },
  week: ['الأسبوع ده', 'الاسبوع ده', 'الأسبوع دا', 'this week', 'الاسبوع', 'الأسبوع', 'قريب', 'soon', 'بكرة', 'tomorrow', 'النهارده', 'today'],
  month: ['الشهر ده', 'this month', 'الشهر', 'month', 'شهر'],
};

export function parseSearchRules(text) {
  const t = ` ${String(text).toLowerCase()} `;
  const has = (w) => t.includes(w.toLowerCase());
  const f = { q: '', type: 'all', city: 'all', when: 'all', tags: [] };
  for (const [k, ws] of Object.entries(WORDS.type)) if (ws.some(has)) { f.type = k; break; }
  for (const [k, ws] of Object.entries(WORDS.city)) if (ws.some(has)) { f.city = k; break; }
  for (const [k, ws] of Object.entries(WORDS.tags)) if (ws.some(has)) f.tags.push(k);
  if (WORDS.week.some(has)) f.when = 'week'; else if (WORDS.month.some(has)) f.when = 'month';
  const found = f.type !== 'all' || f.city !== 'all' || f.when !== 'all' || f.tags.length;
  if (!found) f.q = String(text).trim();
  return f;
}

export async function parseSearch(text) {
  if (!aiEnabled()) return { ...parseSearchRules(text), engine: 'rules' };
  try {
    const out = await gemini(`You turn a person's event search, written in Egyptian Arabic or English, into filters for an event site.
Return JSON only: {"type": one of ${JSON.stringify(['all', ...keysOf(KINDS)])}, "city": one of ${JSON.stringify(['all', ...keysOf(CITIES)])}, "when": one of ["all","week","month"], "tags": subset of ${JSON.stringify(keysOf(TAGS))}, "q": short leftover keywords or ""}.
Meanings: hack=hackathon, work=workshop, talk=talk or meetup. Cities: ${JSON.stringify(CITIES)}. Tags: ${JSON.stringify(TAGS)}.
Only set a filter when the text clearly asks for it. Put names of specific technologies or organizers in "q".
Search: ${JSON.stringify(String(text).slice(0, 300))}`);
    return {
      type: pick(out.type, ['all', ...keysOf(KINDS)]) || 'all',
      city: pick(out.city, ['all', ...keysOf(CITIES)]) || 'all',
      when: pick(out.when, ['all', 'week', 'month']) || 'all',
      tags: pickList(out.tags, keysOf(TAGS)),
      q: typeof out.q === 'string' ? out.q.slice(0, 80) : '',
      engine: 'gemini',
    };
  } catch (e) {
    console.warn('[ai] search fell back to rules:', e.message);
    return { ...parseSearchRules(text), engine: 'rules' };
  }
}

// ---------- 2. Paste an event announcement -> filled form ----------
export async function extractEvent(text, todayISO = new Date().toISOString()) {
  if (!aiEnabled()) return { error: 'ai_off' };
  const out = await gemini(`Read this event announcement (Arabic or English, maybe a Facebook post) and extract the details for an Egyptian tech-events site.
Today is ${todayISO.slice(0, 10)} (Africa/Cairo). Return JSON only:
{"title": string, "type": one of ${JSON.stringify(keysOf(KINDS))}, "description": 2-4 clear sentences in the announcement's language,
 "tags": subset of ${JSON.stringify(keysOf(TAGS))}, "city": one of ${JSON.stringify(keysOf(CITIES))}, "venue": string or "",
 "start": "YYYY-MM-DDTHH:mm" local Cairo time or "", "end": same format or "", "capacity": integer or null,
 "tracks": list of track names (only for hackathons, else [])}.
If the year is missing, use the next future date. Leave a field empty rather than guessing.
Announcement:
"""${String(text).slice(0, 6000)}"""`);
  return {
    title: String(out.title || '').slice(0, 120),
    type: pick(out.type, keysOf(KINDS)) || 'work',
    description: String(out.description || '').slice(0, 2000),
    tags: pickList(out.tags, keysOf(TAGS)),
    city: pick(out.city, keysOf(CITIES)) || 'cai',
    venue: String(out.venue || '').slice(0, 120),
    start: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(out.start || '') ? out.start.slice(0, 16) : '',
    end: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(out.end || '') ? out.end.slice(0, 16) : '',
    capacity: Number.isInteger(out.capacity) && out.capacity > 0 ? Math.min(out.capacity, 5000) : null,
    tracks: Array.isArray(out.tracks) ? out.tracks.map(String).slice(0, 6) : [],
  };
}

// ---------- 3. Ratings -> three takeaways for the organizer ----------
export async function summarizeRatings(title, ratings, lang = 'ar') {
  const scored = ratings.filter((r) => r.comment);
  const avg = ratings.length ? ratings.reduce((a, r) => a + r.score, 0) / ratings.length : 0;
  const basic = () => {
    const low = ratings.filter((r) => r.score <= 2).length, high = ratings.filter((r) => r.score >= 4).length;
    return lang === 'ar'
      ? [`متوسط التقييم ${avg.toFixed(1)} من ٥ من ${ratings.length} تقييم.`, `${high} قيّموا ٤ أو ٥، و${low} قيّموا ٢ أو أقل.`, scored.length ? `فيه ${scored.length} تعليق مكتوب تقدر تقراه تحت.` : 'مفيش تعليقات مكتوبة لسه.']
      : [`Average ${avg.toFixed(1)} of 5 from ${ratings.length} ratings.`, `${high} gave 4 or 5, ${low} gave 2 or less.`, scored.length ? `${scored.length} written comments are listed below.` : 'No written comments yet.'];
  };
  if (!ratings.length) return { points: [], engine: 'none' };
  if (!aiEnabled() || scored.length < 2) return { points: basic(), engine: 'rules' };
  try {
    const out = await gemini(`An organizer ran "${title}". Here are attendee ratings (1-5) with comments:
${scored.slice(0, 80).map((r) => `- ${r.score}/5: ${String(r.comment).slice(0, 300)}`).join('\n')}
Write exactly 3 short, concrete takeaways in ${lang === 'ar' ? 'Egyptian Arabic' : 'English'}: what worked, what to fix, and one suggestion for next time.
Return JSON only: {"points": [string, string, string]}`, { temperature: 0.3 });
    const pts = Array.isArray(out.points) ? out.points.map(String).slice(0, 3) : [];
    return pts.length ? { points: pts, engine: 'gemini' } : { points: basic(), engine: 'rules' };
  } catch (e) {
    console.warn('[ai] summary fell back to rules:', e.message);
    return { points: basic(), engine: 'rules' };
  }
}

// ---------- 4. Why this person fits my team (one sentence) ----------
export async function teamWhy(me, person, trackName, lang = 'ar') {
  const role = (r) => TEAM_ROLES[r]?.[lang === 'ar' ? 0 : 1] || r;
  const shared = person.skills.filter((s) => me.skills.includes(s));
  const basic = lang === 'ar'
    ? `${person.name.split(' ')[0]} ${role(person.role)}${me.role !== person.role ? ` وده دور ناقص عندك` : ''}${person.track === me.track ? `، وفي نفس تراك «${trackName}»` : ''}${shared.length ? `، وبيعرف ${shared.join(' و')} زيك` : ''}.`
    : `${person.name.split(' ')[0]} is a ${role(person.role)}${me.role !== person.role ? ', a role you are missing' : ''}${person.track === me.track ? `, on the same “${trackName}” track` : ''}${shared.length ? `, and knows ${shared.join(' and ')} like you` : ''}.`;
  if (!aiEnabled()) return { text: basic, engine: 'rules' };
  try {
    const out = await gemini(`Write one friendly sentence (max 30 words) in ${lang === 'ar' ? 'Egyptian Arabic' : 'English'} explaining why this person would complement my hackathon team.
Me: role ${role(me.role)}, skills ${me.skills.join(', ')}. Them: name ${person.name}, role ${role(person.role)}, skills ${person.skills.join(', ')}, same track: ${person.track === me.track}, same area: ${!!person.sameArea}.
Return JSON only: {"text": string}`, { temperature: 0.5 });
    return { text: String(out.text || basic).slice(0, 240), engine: 'gemini' };
  } catch {
    return { text: basic, engine: 'rules' };
  }
}
