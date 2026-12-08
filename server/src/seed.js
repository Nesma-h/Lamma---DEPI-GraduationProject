// Creates the first admin from server/.env, and (optionally) demo content so a
// fresh install doesn't look empty. Demo accounts get random passwords and
// @demo.lamma.local emails, so nobody can sign in as them.
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { get, run, tx } from './db.js';
import { hashPassword } from './auth.js';

export async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || '';
  if (get(`SELECT id FROM users WHERE role = 'admin'`)) return;
  if (!email || password.length < 8) {
    console.warn('[seed] No admin yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ chars) in server/.env and restart.');
    return;
  }
  const hash = await hashPassword(password);
  const existing = get('SELECT id FROM users WHERE email = ?', email);
  if (existing) run(`UPDATE users SET role = 'admin' WHERE id = ?`, existing.id);
  else run(`INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?, 'admin')`, process.env.ADMIN_NAME || 'Lamma Admin', email, hash);
  console.log(`[seed] Admin account ready: ${email}`);
}

const day = 864e5;
const at = (days, hour = 10) => { const d = new Date(Date.now() + days * day); d.setUTCHours(hour - 2, 0, 0, 0); return d.toISOString(); };
const rnd = () => randomBytes(18).toString('hex');

const FIRST = ['مريم', 'يوسف', 'سلمى', 'كريم', 'نور', 'عمر', 'هنا', 'زياد', 'رنا', 'محمد', 'منة', 'أحمد', 'ريم', 'مصطفى', 'آية', 'خالد', 'دينا', 'سيف', 'ملك', 'ليلى', 'حسن', 'فرح', 'إياد', 'جنى', 'طارق', 'ندى', 'علي', 'سارة', 'مازن', 'شهد'];
const LAST = ['أحمد', 'حمدي', 'عادل', 'فتحي', 'نبيل', 'مجدي', 'طارق', 'خالد', 'سعيد', 'سامي', 'الشريف', 'منصور', 'عبد الله', 'رضا', 'جمال'];
const AREAS = ['nasr', 'helio', 'maadi', 'shubra', 'downtown', 'dokki', 'giza', 'october'];

export async function seedDemo() {
  const pw = await hashPassword(rnd());
  const orgPw = process.env.DEMO_ORGANIZER_EMAIL && process.env.DEMO_ORGANIZER_PASSWORD ? await hashPassword(process.env.DEMO_ORGANIZER_PASSWORD) : pw;
  tx(() => {
    const user = (name, email, extra = {}) => run(`INSERT INTO users (name, email, password_hash, role, org_name, city, area, interests, bio) VALUES (?,?,?,?,?,?,?,?,?)`,
      name, email, extra.hash || pw, extra.role || 'attendee', extra.org || null, extra.city || 'cai', extra.area || null, JSON.stringify(extra.interests || []), extra.bio || null).lastInsertRowid;

    const orgs = {
      nile: user('مجتمع بُناة النيل', (process.env.DEMO_ORGANIZER_EMAIL || 'nile@demo.lamma.local').toLowerCase(), { role: 'organizer', org: 'مجتمع بُناة النيل', hash: orgPw }),
      harf: user('استوديو حرف', 'harf@demo.lamma.local', { role: 'organizer', org: 'استوديو حرف', city: 'alx' }),
      sec: user('نادي الأمن السيبراني', 'sec@demo.lamma.local', { role: 'organizer', org: 'نادي الأمن السيبراني', city: 'man' }),
      web: user('مطوري الويب العرب', 'web@demo.lamma.local', { role: 'organizer', org: 'مطوري الويب العرب' }),
      pix: user('بيكسل كايرو', 'pix@demo.lamma.local', { role: 'organizer', org: 'بيكسل كايرو' }),
    };

    const ev = (o) => run(`INSERT INTO events (title, type, description, tags, city, venue, start_at, end_at, capacity, tracks, organizer_id, org_name) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      o.title, o.type, o.desc, JSON.stringify(o.tags), o.city, o.venue, o.start, o.end, o.cap, JSON.stringify(o.tracks || []), orgs[o.org], get('SELECT org_name FROM users WHERE id = ?', orgs[o.org]).org_name).lastInsertRowid;

    const E = {
      agri: ev({ title: 'هاكاثون الذكاء الاصطناعي للزراعة', type: 'hack', tags: ['ai', 'data'], city: 'giz', venue: 'مركز الإبداع، الدقي', start: at(6, 9), end: at(6, 21), cap: 60, org: 'nile',
        tracks: ['توقّع المحصول', 'تشخيص أمراض النبات', 'ري ذكي'], desc: '١٢ ساعة تبني فيها نموذج يساعد المزارع الصغير يتوقع المحصول أو يكتشف أمراض النبات من صورة. فرق من ٣ لـ ٤، وفيه مرشدين من شركات زراعية وتقنية، وجوايز للتلات فرق الأولى.' }),
      rtl: ev({ title: 'ورشة تصميم واجهات عربية من اليمين للشمال', type: 'work', tags: ['design', 'web'], city: 'alx', venue: 'مساحة الميناء، محطة الرمل', start: at(2, 18), end: at(2, 21), cap: 40, org: 'harf',
        desc: 'ورشة عملية على تصميم واجهات عربية صح: اتجاه الأيقونات، الأرقام، الخطوط، والجداول. هتخرج بشاشة كاملة معمولة على Figma. هات لابتوبك.' }),
      ctf: ev({ title: 'تحدي CTF للمبتدئين', type: 'hack', tags: ['sec'], city: 'man', venue: 'كلية الحاسبات والمعلومات، جامعة المنصورة', start: at(13, 10), end: at(13, 18), cap: 80, org: 'sec',
        tracks: ['أمن الويب', 'الشبكات', 'الهندسة العكسية'], desc: 'ألغاز أمن معلومات متدرجة الصعوبة، من تحليل الشبكات لحد الهندسة العكسية. مناسب لأول مرة، والفرق من ٢ لـ ٤.' }),
      perf: ev({ title: 'أمسية أداء الويب', type: 'talk', tags: ['web'], city: 'onl', venue: 'بث مباشر', start: at(4, 20), end: at(4, 22), cap: 300, org: 'web',
        desc: '٣ محاضرات قصيرة عن سرعة المواقع على شبكات الموبايل في مصر: الصور، الخطوط، والجافاسكريبت. وبعدها جلسة أسئلة مفتوحة.' }),
      jam: ev({ title: 'جيم جام ٤٨ ساعة', type: 'hack', tags: ['games', 'design'], city: 'cai', venue: 'التجمع الخامس', start: at(33, 16), end: at(35, 16), cap: 90, org: 'pix',
        tracks: ['ألعاب موبايل', 'ألعاب ويب', 'ألعاب قصصية'], desc: 'اعمل لعبة كاملة في يومين حوالين موضوع بيتعلن أول ساعة. الفرق من ٢ لـ ٤، وفيه أجهزة للتجربة.' }),
      viz: ev({ title: 'ورشة تصوير البيانات', type: 'work', tags: ['data', 'design'], city: 'cai', venue: 'وسط البلد', start: at(10, 17), end: at(10, 20), cap: 3, org: 'nile',
        desc: 'إزاي تحوّل جدول أرقام لرسم واحد يوصل الفكرة. شغل عملي ببايثون وأدوات من غير كود. الأماكن قليلة عشان الشغل يبقى إيد بإيد.' }),
      agents: ev({ title: 'ورشة بناء وكلاء بالنماذج اللغوية', type: 'work', tags: ['ai'], city: 'alx', venue: 'مركز الكورنيش للابتكار', start: at(28, 16), end: at(28, 20), cap: 50, org: 'harf',
        desc: 'ابني وكيل بيستخدم أدوات حقيقية: بحث، جدولة، وقراءة ملفات. محتاج لابتوب ومعرفة أساسية ببايثون.' }),
      flutter: ev({ title: 'يوم Flutter المفتوح', type: 'talk', tags: ['mobile'], city: 'ast', venue: 'قاعة أسيوط التقنية', start: at(20, 11), end: at(20, 16), cap: 150, org: 'web',
        desc: 'يوم كامل عن بناء تطبيقات الموبايل بـ Flutter، من أول مشروع لحد النشر على المتجر، مع مطورين شغالين في شركات مصرية.' }),
      ux: ev({ title: 'لقاء أبحاث المستخدم', type: 'talk', tags: ['design'], city: 'cai', venue: 'الزمالك', start: at(-9, 18), end: at(-9, 20), cap: 60, org: 'harf',
        desc: 'جلسة عن إزاي تعمل مقابلات مستخدمين بميزانية صفر، وإزاي تحوّل الملاحظات لقرارات.' }),
      cloud: ev({ title: 'ورشة أساسيات الكلاود', type: 'work', tags: ['cloud', 'web'], city: 'cai', venue: 'مدينة نصر', start: at(-20, 17), end: at(-20, 20), cap: 30, org: 'nile',
        desc: 'ارفع أول تطبيق ليك على الكلاود خطوة بخطوة.' }),
    };

    // People
    const people = [];
    let n = 0;
    for (const f of FIRST) for (const l of LAST) {
      if (people.length >= 140) break;
      if ((n++ * 7) % 3) continue;
      const tags = [['ai', 'data'], ['design', 'web'], ['sec'], ['web', 'mobile'], ['games', 'design'], ['ai'], ['data', 'cloud']][people.length % 7];
      const id = user(`${f} ${l}`, `p${people.length}@demo.lamma.local`, { area: AREAS[people.length % AREAS.length], city: people.length % 5 === 4 ? 'giz' : 'cai', interests: tags });
      people.push(id);
    }

    const reg = (eid, uid, status, seat, daysAgo) => run(`INSERT OR IGNORE INTO registrations (event_id, user_id, status, seat, queued_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?)`,
      eid, uid, status, seat, status === 'waitlist' ? new Date(Date.now() - daysAgo * day).toISOString() : null, new Date(Date.now() - daysAgo * day).toISOString(), new Date().toISOString());
    const fill = (eid, count, from, { confirmEvery = 2, wait = 0 } = {}) => {
      for (let i = 0; i < count; i++) reg(eid, people[(from + i) % people.length], i % confirmEvery ? 'registered' : 'confirmed', i + 1, (i * 13) % 20 + 1);
      for (let j = 0; j < wait; j++) reg(eid, people[(from + count + j) % people.length], 'waitlist', null, 3 - j * 0.1);
    };
    fill(E.agri, 60, 0, { wait: 9 });
    fill(E.rtl, 31, 20);
    fill(E.ctf, 52, 40, { confirmEvery: 3 });
    fill(E.perf, 184, 10);
    fill(E.jam, 37, 70);
    fill(E.viz, 3, 90, { wait: 4 });
    fill(E.agents, 44, 100);
    fill(E.flutter, 61, 30);
    fill(E.ux, 48, 50, { confirmEvery: 1 });
    fill(E.cloud, 28, 60, { confirmEvery: 1 });
    // Past events: most people showed up, and many left ratings
    run(`UPDATE registrations SET status = 'attended' WHERE event_id IN (?, ?) AND (id % 6) != 0`, E.ux, E.cloud);
    const comments = ['المحتوى عملي جداً واتعلمت حاجات هستخدمها بكرة', 'المكان كان زحمة شوية والتكييف ضعيف', 'المتحدثة كانت ممتازة وبتجاوب على كل الأسئلة', 'ياريت الوقت يبقى أطول، الساعتين مكفوش', 'التنظيم كان حلو والتسجيل سريع', 'الصوت في آخر القاعة ماكانش واضح', 'أحسن لقاء حضرته السنة دي', 'كنت محتاج أمثلة أكتر من شغل حقيقي'];
    [E.ux, E.cloud].forEach((eid, k) => {
      for (let i = 0; i < 16; i++) {
        const uid = people[(50 + k * 10 + i) % people.length];
        run('INSERT OR IGNORE INTO ratings (event_id, user_id, score, comment) VALUES (?,?,?,?)', eid, uid, [5, 4, 5, 3, 4, 2, 5, 4][i % 8], i % 2 ? null : comments[(i / 2 + k) % comments.length]);
      }
    });

    // Hackathon profiles: people looking for a team, and teams looking for people
    const roles = ['dev', 'des', 'data', 'pm'];
    const skills = { dev: ['JavaScript', 'React', 'Node.js', 'Flutter', 'Python'], des: ['Figma', 'UX research'], data: ['Python', 'PyTorch', 'SQL', 'Data viz'], pm: ['Pitching', 'Data viz', 'Figma'] };
    const prof = (eid, uid, i, visible = 1) => run(`INSERT OR IGNORE INTO hack_profiles (event_id, user_id, mode, track, role, skills, visible) VALUES (?,?,?,?,?,?,?)`,
      eid, uid, visible ? 'solo' : 'team', i % 3, roles[i % 4], JSON.stringify(skills[roles[i % 4]].slice(i % 2, (i % 2) + 2)), visible);
    for (const eid of [E.agri, E.ctf, E.jam]) {
      for (let i = 0; i < 10; i++) prof(eid, people[(i * 3 + eid) % people.length], i);
      const teamNames = [['سنبلة', 0], ['جذور', 1], ['قطرة', 2], ['بوصلة', 1]];
      teamNames.forEach(([name, track], t) => {
        const lead = people[(60 + t * 5 + eid) % people.length];
        const tid = run('INSERT INTO teams (event_id, name, track, leader_id) VALUES (?,?,?,?)', eid, name, track, lead).lastInsertRowid;
        const size = [2, 3, 1, 2][t];
        for (let m = 0; m < size; m++) {
          const uid = people[(60 + t * 5 + m + eid) % people.length];
          prof(eid, uid, t + m, 0);
          run('INSERT OR IGNORE INTO team_members (team_id, user_id, event_id) VALUES (?,?,?)', tid, uid, eid);
        }
      });
    }
    // Go together: a few people per area for the in-person events
    for (const eid of [E.agri, E.jam, E.rtl]) for (let i = 0; i < 12; i++) {
      const uid = people[(i * 2 + 1) % 60];
      if (get(`SELECT 1 FROM registrations WHERE event_id = ? AND user_id = ? AND status IN ('registered','confirmed')`, eid, uid)) {
        run('INSERT OR IGNORE INTO go_members (event_id, user_id, area) VALUES (?,?,?)', eid, uid, AREAS[i % AREAS.length]);
      }
    }
  });
  console.log('[seed] Demo events, people, teams and ratings added.');
}

export async function seedDemoIfEmpty() {
  if (process.env.SEED_DEMO === 'false') return;
  if (get('SELECT COUNT(*) n FROM events').n > 0) return;
  await seedDemo();
}

// `npm run seed` runs this file directly.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await ensureAdmin();
  if (get('SELECT COUNT(*) n FROM events').n > 0) console.log('[seed] Events already exist; delete server/data/lamma.db to start fresh.');
  else await seedDemo();
}
