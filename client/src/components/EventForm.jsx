import { useState } from 'react';
import { useApp } from '../lib/app.jsx';
import { api } from '../lib/api.js';
import { toLocalInput, fromLocalInput } from '../lib/format.js';
import { Modal, AiStar } from './ui.jsx';

const blank = { type: 'work', title: '', start: '', end: '', city: 'cai', venue: '', capacity: 40, tags: [], tracks: '', description: '' };

// Add or edit an event. `initial` is a serialized event when editing.
export default function EventForm({ initial, onClose, onSaved }) {
  const { L, tx, meta, errText, toast } = useApp();
  const [f, setF] = useState(() => initial ? {
    type: initial.type, title: initial.title, start: toLocalInput(initial.start_at), end: toLocalInput(initial.end_at), city: initial.city,
    venue: initial.venue || '', capacity: initial.capacity, tags: initial.tags, tracks: (initial.tracks || []).join('، '), description: initial.description,
  } : blank);
  const [paste, setPaste] = useState('');
  const [aiOpen, setAiOpen] = useState(!initial);
  const [aiBusy, setAiBusy] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));

  const fill = async () => {
    if (paste.trim().length < 30) { setErr(L('الصق نص الإعلان كامل (٣٠ حرف على الأقل).', 'Paste the full announcement (30+ characters).')); return; }
    setAiBusy(true); setErr('');
    try {
      const { draft: d } = await api('/organizer/ai/extract', { method: 'POST', body: { text: paste } });
      set({
        type: d.type, title: d.title || f.title, description: d.description || f.description, tags: d.tags.length ? d.tags : f.tags,
        city: d.city, venue: d.venue || f.venue, start: d.start || f.start, end: d.end || f.end, capacity: d.capacity || f.capacity,
        tracks: d.tracks.length ? d.tracks.join('، ') : f.tracks,
      });
      setAiOpen(false);
      toast(L('Gemini ملالك الفورم. راجع البيانات قبل ما تنشر.', 'Gemini filled the form. Review it before publishing.'));
    } catch (x) { setErr(errText(x)); } finally { setAiBusy(false); }
  };

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (f.title.trim().length < 4) return setErr(L('اسم الفعالية لازم يكون ٤ حروف على الأقل.', 'The title needs at least 4 characters.'));
    if (!f.start) return setErr(L('حدد ميعاد البداية.', 'Set a start time.'));
    if (!f.tags.length) return setErr(L('اختار موضوع واحد على الأقل عشان توصل للناس الصح.', 'Pick at least one topic so the right people see it.'));
    if (f.description.trim().length < 20) return setErr(L('اكتب وصف من ٢٠ حرف على الأقل.', 'Write a description of at least 20 characters.'));
    setBusy(true);
    const body = {
      type: f.type, title: f.title.trim(), description: f.description.trim(), tags: f.tags, city: f.city, venue: f.venue.trim(),
      start_at: fromLocalInput(f.start), end_at: f.end ? fromLocalInput(f.end) : null, capacity: Number(f.capacity),
      tracks: f.type === 'hack' ? f.tracks.split(/[,،\n]/).map((s) => s.trim()).filter(Boolean) : [],
    };
    try {
      const r = await api(initial ? `/organizer/events/${initial.id}` : '/organizer/events', { method: initial ? 'PUT' : 'POST', body });
      onSaved(r.event, r.promoted);
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };

  return (
    <Modal onClose={onClose} label={initial ? L('عدّل الفعالية', 'Edit event') : L('أضف فعالية', 'Add event')}>
      <form className="sheet wide-sheet" onSubmit={submit} noValidate>
        <h2>{initial ? L('عدّل الفعالية', 'Edit event') : L('أضف فعالية جديدة', 'Add a new event')}</h2>
        {meta?.ai !== false && (
          <div className={`ai-fill ${aiOpen ? 'open' : ''}`}>
            <button type="button" className="ai-toggle" onClick={() => setAiOpen(!aiOpen)} aria-expanded={aiOpen}><AiStar /> {L('املا الفورم من بوست الإعلان (Gemini)', 'Fill the form from your announcement post (Gemini)')}</button>
            {aiOpen && (<>
              <p className="small mute">{L('الصق البوست اللي نزلته على فيسبوك أو لينكدإن، والذكاء الاصطناعي هيطلّع الاسم والميعاد والمكان والمواضيع.', 'Paste your Facebook or LinkedIn post and AI pulls out the name, time, place and topics.')}</p>
              <div className="field"><textarea value={paste} onChange={(e) => setPaste(e.target.value)} maxLength={6000} placeholder={L('مثلاً: ورشة Git للمبتدئين يوم السبت ٢٠ ديسمبر الساعة ٦ في مساحة الميناء، محطة الرمل…', 'e.g. Git for beginners workshop on Saturday 20 December at 6pm at Port Space, Raml…')} /></div>
              <button type="button" className="btn sm mat" style={{ marginTop: 8 }} disabled={aiBusy} onClick={fill}>{aiBusy ? L('بيقرا…', 'Reading…') : L('املا الفورم', 'Fill the form')}</button>
            </>)}
          </div>
        )}
        <span className="lbl">{L('النوع', 'Type')}</span>
        <div className="ktabs" role="group">{meta && Object.entries(meta.KINDS).map(([k, v]) => <button key={k} type="button" aria-pressed={f.type === k} onClick={() => set({ type: k })}>{tx(v)}</button>)}</div>
        <label className="lbl" htmlFor="nft">{L('اسم الفعالية', 'Event name')}</label>
        <div className="field"><input id="nft" maxLength={120} value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder={L('مثلاً: ورشة أساسيات Git', 'e.g. Git basics workshop')} /></div>
        <div className="two">
          <div><label className="lbl" htmlFor="nfs">{L('البداية', 'Starts')}</label><div className="field"><input id="nfs" type="datetime-local" value={f.start} onChange={(e) => set({ start: e.target.value })} /></div></div>
          <div><label className="lbl" htmlFor="nfe">{L('النهاية (اختياري)', 'Ends (optional)')}</label><div className="field"><input id="nfe" type="datetime-local" value={f.end} min={f.start} onChange={(e) => set({ end: e.target.value })} /></div></div>
        </div>
        <div className="two">
          <div><label className="lbl" htmlFor="nfc">{L('المدينة', 'City')}</label><div className="field"><select id="nfc" value={f.city} onChange={(e) => set({ city: e.target.value })}>
            {meta && Object.entries(meta.CITIES).filter(([k]) => k !== 'intl').map(([k, v]) => <option key={k} value={k}>{tx(v)}</option>)}
          </select></div></div>
          <div><label className="lbl" htmlFor="nfcap">{L('عدد المقاعد', 'Seats')}</label><div className="field"><input id="nfcap" type="number" min="1" max="5000" inputMode="numeric" value={f.capacity} onChange={(e) => set({ capacity: e.target.value })} /></div></div>
        </div>
        {f.city !== 'onl' && (<>
          <label className="lbl" htmlFor="nfv">{L('المكان', 'Venue')}</label>
          <div className="field"><input id="nfv" maxLength={120} value={f.venue} onChange={(e) => set({ venue: e.target.value })} placeholder={L('اسم المكان والمنطقة', 'Venue and area')} /></div>
        </>)}
        <span className="lbl">{L('المواضيع (لحد ٤)', 'Topics (up to 4)')}</span>
        <div className="chiprow">{meta && Object.entries(meta.TAGS).map(([k, v]) => (
          <button key={k} type="button" className="chip" aria-pressed={f.tags.includes(k)} onClick={() => set({ tags: f.tags.includes(k) ? f.tags.filter((x) => x !== k) : [...f.tags, k].slice(-4) })}>{tx(v)}</button>
        ))}</div>
        {f.type === 'hack' && (<>
          <label className="lbl" htmlFor="nftr">{L('التراكات (افصل بفاصلة)', 'Tracks (comma separated)')}</label>
          <div className="field"><input id="nftr" value={f.tracks} onChange={(e) => set({ tracks: e.target.value })} placeholder={L('صحة، تعليم، مدن ذكية', 'Health, Education, Smart cities')} /></div>
        </>)}
        <label className="lbl" htmlFor="nfdesc">{L('الوصف', 'Description')}</label>
        <div className="field"><textarea id="nfdesc" maxLength={4000} value={f.description} onChange={(e) => set({ description: e.target.value })} /></div>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="acts">
          <button className="btn mat" disabled={busy}>{initial ? L('احفظ التعديلات', 'Save changes') : L('انشر الفعالية', 'Publish event')}</button>
          <button className="btn ghost" type="button" onClick={onClose}>{L('إلغاء', 'Cancel')}</button>
        </div>
      </form>
    </Modal>
  );
}
