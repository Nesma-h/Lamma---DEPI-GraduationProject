// Shared lookup data. The client loads all of this from GET /api/meta,
// so this file is the single source of truth for both sides.

export const KINDS = {
  hack: ['هاكاثون', 'Hackathon'],
  work: ['ورشة عمل', 'Workshop'],
  talk: ['لقاء تقني', 'Tech talk'],
};

export const TAGS = {
  ai: ['ذكاء اصطناعي', 'AI'],
  data: ['بيانات', 'Data'],
  web: ['ويب', 'Web'],
  mobile: ['موبايل', 'Mobile'],
  design: ['تصميم', 'Design'],
  sec: ['أمن سيبراني', 'Security'],
  games: ['ألعاب', 'Games'],
  cloud: ['كلاود', 'Cloud'],
};

export const CITIES = {
  cai: ['القاهرة', 'Cairo'],
  giz: ['الجيزة', 'Giza'],
  alx: ['الإسكندرية', 'Alexandria'],
  man: ['المنصورة', 'Mansoura'],
  tnt: ['طنطا', 'Tanta'],
  ast: ['أسيوط', 'Assiut'],
  onl: ['أونلاين', 'Online'],
  intl: ['خارج مصر', 'Outside Egypt'],
};

// Areas used by "Go together": people from the same area meet at one public point.
export const AREAS = {
  nasr: { city: 'cai', name: ['مدينة نصر', 'Nasr City'], meet: ['محطة مترو الاستاد', 'Stadium metro station'] },
  helio: { city: 'cai', name: ['مصر الجديدة', 'Heliopolis'], meet: ['محطة مترو هليوبوليس', 'Heliopolis metro station'] },
  maadi: { city: 'cai', name: ['المعادي', 'Maadi'], meet: ['محطة مترو المعادي', 'Maadi metro station'] },
  shubra: { city: 'cai', name: ['شبرا', 'Shubra'], meet: ['محطة مترو روض الفرج', 'Rod El Farag metro station'] },
  downtown: { city: 'cai', name: ['وسط البلد', 'Downtown'], meet: ['محطة مترو السادات', 'Sadat metro station'] },
  dokki: { city: 'giz', name: ['الدقي', 'Dokki'], meet: ['محطة مترو البحوث', 'El Bohoth metro station'] },
  giza: { city: 'giz', name: ['الجيزة', 'Giza'], meet: ['محطة مترو الجيزة', 'Giza metro station'] },
  october: { city: 'giz', name: ['٦ أكتوبر', '6th of October'], meet: ['ميدان الحصري', 'El Hosary Square'] },
  smouha: { city: 'alx', name: ['سموحة', 'Smouha'], meet: ['ميدان فيكتور عمانويل', 'Victor Emmanuel Square'] },
  raml: { city: 'alx', name: ['محطة الرمل', 'Raml Station'], meet: ['محطة ترام الرمل', 'Raml tram station'] },
  mansoura: { city: 'man', name: ['المنصورة', 'Mansoura'], meet: ['بوابة الجامعة', 'University gate'] },
};

export const TEAM_ROLES = {
  dev: ['مطوّر', 'Developer'],
  des: ['مصمّم', 'Designer'],
  data: ['بيانات وذكاء اصطناعي', 'Data & AI'],
  pm: ['منتج وعرض', 'Product & pitch'],
};

export const SKILLS = ['Python', 'JavaScript', 'React', 'Node.js', 'Flutter', 'Kotlin', 'PyTorch', 'SQL', 'Figma', 'UX research', 'Pitching', 'Data viz', 'Security', 'Unity', 'Cloud', 'Arduino'];

export const ROLES = ['attendee', 'organizer', 'admin'];

export const TEAM_MAX = 4;
export const TEAM_MIN = 3;

export const meta = () => ({ KINDS, TAGS, CITIES, AREAS, TEAM_ROLES, SKILLS, TEAM_MAX, TEAM_MIN });
