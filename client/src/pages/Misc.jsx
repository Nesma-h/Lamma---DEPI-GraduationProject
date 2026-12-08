import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import EventList, { EMPTY_FILTERS } from '../components/EventList.jsx';
import { useEvents } from './Home.jsx';
import { Spark } from '../components/ui.jsx';

export function AllEvents() {
  const { L } = useApp();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [past, setPast] = useState(false);
  const list = useEvents(filters, past ? { past: 1 } : {});
  return (
    <section className="band"><div className="wrap">
      <div className="ktabs" role="group" style={{ marginBottom: 18 }}>
        <button type="button" aria-pressed={!past} onClick={() => setPast(false)}>{L('جاية', 'Upcoming')}</button>
        <button type="button" aria-pressed={past} onClick={() => setPast(true)}>{L('خلصت', 'Past')}</button>
      </div>
      {list.error && <p className="err">{list.error}</p>}
      <EventList items={list.items} loading={list.loading} filters={filters} setFilters={setFilters} title={past ? L('فعاليات خلصت', 'Past events') : L('كل الفعاليات', 'All events')} />
    </div></section>
  );
}

export function About() {
  const { L } = useApp();
  const items = [
    [L('اكتشف على مقاسك', 'Discover what fits'), L('الفعاليات بتترتب على حسب اهتماماتك ومدينتك. وتقدر تدوّر بكلامك العادي: «ورشة تصميم في اسكندرية الأسبوع ده».', 'Events are ranked by your interests and city. Search in plain words: “design workshop in Alexandria this week”.')],
    [L('مقعد حي وقايمة انتظار عادلة', 'Live seats and a fair waitlist'), L('لو الفعالية اتملت تدخل الطابور، وأول ما حد يلغي أو المنظّم يزوّد المقاعد، المقعد بيروح لأول واحد وبيوصله إشعار.', 'If an event is full you join the line; when someone cancels or seats are added, the first person gets the seat and a notification.')],
    [L('روحوا سوا', 'Go together'), L('اختار منطقتك، وشوف مين من نفس المنطقة رايح، واتقابلوا في نقطة عامة معروفة قبل البداية.', 'Pick your area, see who nearby is going, and meet at a well-known public spot before it starts.')],
    [L('كوّن تيمك', 'Build your team'), L('للهاكاثونز: سجّل دورك ومهاراتك، وادعي ناس أو اطلب تنضم لتيم، ولمّة بتحسب كيمياء التيم وبتقترح الناقص.', 'For hackathons: add your role and skills, invite people or ask to join, and Lamma scores team chemistry and suggests who’s missing.')],
    [L('للمنظّمين', 'For organizers'), L('الأدمن بيضيف المنظّمين، والمنظّم بينشر ويتابع التسجيلات ويسجّل الحضور ويشوف ملخص التقييمات.', 'The admin adds organizers; organizers publish, follow sign-ups, check people in and read a ratings summary.')],
    [L('ذكاء اصطناعي خفيف', 'Light-touch AI'), L('Gemini بيفهم البحث، وبيملا فورم الفعالية من البوست، وبيلخّص التقييمات، وبيقولك ليه شخص مناسب لتيمك. ولو مش متفعّل، الموقع بيشتغل بقواعد بسيطة.', 'Gemini understands search, fills the event form from a post, summarizes ratings and explains why someone fits your team. Without it, simple rules take over.')],
  ];
  return (
    <section className="band"><div className="wrap" style={{ maxWidth: 980 }}>
      <span className="org-kicker">{L('عن لمّة', 'ABOUT')}</span>
      <h1 className="ttl" style={{ maxWidth: '18ch' }}>{L('مكان واحد للفعاليات التقنية في مصر، والناس اللي رايحة معاك', 'One place for tech events in Egypt, and the people going with you')}<Spark /></h1>
      <div className="about-grid">{items.map(([h, p]) => <div key={h} className="panel"><h3>{h}</h3><p className="mute" style={{ marginTop: 6 }}>{p}</p></div>)}</div>
      <p className="small mute" style={{ marginTop: 24 }}>{L('الهاكاثونز اللي من برّه بنجيبها من Devpost وKaggle وEventbrite، وبتفتح على مواقعها الأصلية للتسجيل.', 'Outside hackathons come from Devpost, Kaggle and Eventbrite and open on their original sites for sign-up.')}</p>
      <div className="acts"><Link className="btn mat" to="/">{L('ابدأ اكتشف', 'Start exploring')}</Link><Link className="btn ghost" to="/for-organizers">{L('عايز تنظّم؟', 'Want to organize?')}</Link></div>
    </div></section>
  );
}

export function NotFound() {
  const { L } = useApp();
  return (
    <section className="band"><div className="lock panel">
      <h2>{L('الصفحة دي مش موجودة', 'This page doesn’t exist')}</h2>
      <p className="mute">{L('يمكن اللينك قديم أو فيه حرف غلط.', 'The link may be old or mistyped.')}</p>
      <Link className="btn mat" to="/">{L('ارجع للرئيسية', 'Back home')}</Link>
    </div></section>
  );
}

export function Footer() {
  const { L } = useApp();
  return (
    <footer className="band foot"><div className="wrap foot-in">
      <span>{L('لمّة · فعاليات تقنية وناس رايحة معاك', 'Lamma · tech events and the people going with you')}</span>
      <nav aria-label={L('روابط', 'Links')}>
        <Link to="/events">{L('كل الفعاليات', 'All events')}</Link>
        <Link to="/teams">{L('التيمات', 'Teams')}</Link>
        <Link to="/for-organizers">{L('للمنظّمين', 'For organizers')}</Link>
        <Link to="/about">{L('عن لمّة', 'About')}</Link>
      </nav>
    </div></footer>
  );
}
