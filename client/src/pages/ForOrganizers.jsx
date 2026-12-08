import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app.jsx';
import { api } from '../lib/api.js';

export default function ForOrganizers() {
  const { L, user, refreshMe, errText, toast } = useApp();
  const [f, setF] = useState({ org_name: '', about: '', link: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const req = user?.organizer_request;

  const send = async (e) => {
    e.preventDefault(); setErr('');
    if (f.about.trim().length < 20) { setErr(L('اكتب سطرين على الأقل عن اللي بتنظّمه (٢٠ حرف أو أكتر).', 'Write a couple of lines about what you run (20+ characters).')); return; }
    setBusy(true);
    try {
      await api('/organizer-requests', { method: 'POST', body: f });
      await refreshMe();
      toast(L('طلبك وصل للأدمن. هيوصلك إشعار أول ما يرد.', 'Your request reached the admin. You’ll be notified when they reply.'));
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };

  let body;
  if (!user) {
    body = <><p>{L('سجّل دخولك الأول، وبعدها ابعت طلبك.', 'Sign in first, then send your request.')}</p><div className="acts"><Link className="btn mat" to="/signup?next=/for-organizers">{L('اعمل حساب', 'Create an account')}</Link><Link className="btn ghost" to="/login?next=/for-organizers">{L('دخول', 'Sign in')}</Link></div></>;
  } else if (user.role !== 'attendee') {
    body = <><p>{L('حسابك عنده صلاحية المنظّم بالفعل.', 'Your account already has organizer access.')}</p><div className="acts"><Link className="btn mat" to="/organizer">{L('روح للوحة المنظّم', 'Open the dashboard')}</Link></div></>;
  } else if (req?.status === 'pending') {
    body = <div className="state"><span className="pillst warn">{L('طلبك تحت المراجعة', 'Under review')}</span><span>{L(`باسم «${req.org_name}». هيوصلك إشعار أول ما الأدمن يرد.`, `As “${req.org_name}”. You’ll be notified when the admin replies.`)}</span></div>;
  } else {
    body = (
      <form onSubmit={send}>
        {req?.status === 'rejected' && <p className="pillst pink" style={{ marginBottom: 8 }}>{L('طلبك اللي فات ماتقبلش. تقدر تبعت تاني بتفاصيل أكتر.', 'Your last request wasn’t approved. You can apply again with more detail.')}</p>}
        <label className="lbl" htmlFor="on">{L('اسم الجهة أو المجتمع', 'Organization or community name')}</label>
        <div className="field"><input id="on" required minLength={2} maxLength={80} value={f.org_name} onChange={(e) => setF({ ...f, org_name: e.target.value })} /></div>
        <label className="lbl" htmlFor="ab">{L('بتنظّموا إيه؟ وبقالكم قد إيه؟', 'What do you run, and for how long?')}</label>
        <div className="field"><textarea id="ab" required maxLength={1000} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} placeholder={L('مثلاً: بنعمل لقاء شهري عن الداتا في القاهرة من ٢٠٢٤، وحضرنا حوالي ٨٠ شخص كل مرة.', 'e.g. We have run a monthly data meetup in Cairo since 2024, about 80 people each time.')} /></div>
        <label className="lbl" htmlFor="lk">{L('لينك صفحتكم (اختياري)', 'Link to your page (optional)')}</label>
        <div className="field"><input id="lk" type="url" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="https://" dir="ltr" /></div>
        {err && <p className="err">{err}</p>}
        <div className="acts"><button className="btn mat" disabled={busy}>{L('ابعت الطلب', 'Send request')}</button></div>
      </form>
    );
  }

  return (
    <section className="band org-simple"><div className="wrap">
      <div className="org-intro">
        <span className="org-kicker">{L('للمنظّمين', 'FOR ORGANIZERS')}</span>
        <h1>{L('خلّي الناس تتجمع حوالين فعاليتك.', 'Bring people together around your event.')}</h1>
        <p>{L('على لمّة، الأدمن بس هو اللي بيضيف المنظّمين، عشان كل فعالية منشورة تكون من جهة حقيقية. ابعت طلبك وهنراجعه.', 'On Lamma only the admin adds organizers, so every published event comes from a real group. Send your request and we’ll review it.')}</p>
        <ul className="perks">
          <li>{L('انشر ورش وهاكاثونز ولقاءات، والذكاء الاصطناعي يملالك الفورم من البوست بتاعك.', 'Publish workshops, hackathons and talks; AI fills the form from your post.')}</li>
          <li>{L('قايمة انتظار أوتوماتيك، وتحرير المقاعد اللي ماتأكدتش بضغطة.', 'Automatic waitlist, and release unconfirmed seats in one click.')}</li>
          <li>{L('تسجيل حضور على الباب، ومنحنى تسجيلات، وملخص لتقييمات الناس.', 'Door check-in, a registrations curve, and a summary of ratings.')}</li>
        </ul>
      </div>
      <div className="panel form-card" style={{ marginTop: 28 }}>{body}</div>
    </div></section>
  );
}
