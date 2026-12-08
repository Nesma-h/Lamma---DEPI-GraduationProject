import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp, reducedMotion } from '../lib/app.jsx';
import { api } from '../lib/api.js';
import { fullDate, firstName, avColor, initial } from '../lib/format.js';
import { Loading, ErrorBox, Kind, Av, ROLE_ICON, AiStar } from '../components/ui.jsx';

const RORD = ['dev', 'des', 'data', 'pm'];
const RS = { dev: ['مطوّر', 'Developer'], des: ['مصمّم', 'Designer'], data: ['بيانات', 'Data'], pm: ['منتج', 'Product'] };

function Steps({ cur }) {
  const { L } = useApp();
  const st = [L('اختار الهاكاثون', 'Pick a hackathon'), L('عندك تيم؟', 'Got a team?'), L('بروفايلك', 'Your profile'), L('كوّن التيم', 'Build the team')];
  return <ol className="steps">{st.map((s, i) => <li key={s} className={i < cur ? 'done' : i === cur ? 'cur' : ''}><i>{i < cur ? '✓' : i + 1}</i>{s}</li>)}</ol>;
}

function HackPicker({ onPick }) {
  const { L, ar, tx, meta, errText } = useApp();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => {
    api('/events?type=hack&source=local&sort=date').then((r) => setItems(r.items)).catch((e) => setErr(errText(e)));
  }, [errText]);
  if (err) return <p className="err">{err}</p>;
  if (!items) return <Loading />;
  if (!items.length) return <p className="empty">{L('مفيش هاكاثونز جاية منشورة على لمّة دلوقتي. ارجع قريب أو شوف الهاكاثونز اللي من Devpost في صفحة الاكتشاف.', 'No upcoming hackathons on Lamma right now. Check back soon, or browse Devpost hackathons on Discover.')}</p>;
  return (
    <div className="hgrid">
      {items.map((h) => (
        <button key={h.id} type="button" className="hcard" onClick={() => onPick(h.id)}>
          <Kind type="hack" />
          <h3>{h.title}</h3>
          <p className="small mute">{fullDate(h.start_at, ar)}{ar ? '، ' : ', '}{tx(meta?.CITIES?.[h.city])}</p>
          <div className="tracks">{(h.tracks || []).map((t) => <span key={t} className="tag">{t}</span>)}</div>
          <p className="small" style={{ marginTop: 4 }}>{L(`${h.taken} مسجّلين من ${h.capacity}`, `${h.taken} of ${h.capacity} registered`)}</p>
        </button>
      ))}
    </div>
  );
}

function Badge({ ev, draft, tracks }) {
  const { L, ar, tx, meta, user } = useApp();
  const nm = draft.mode === 'team' ? (draft.team_name || L('اسم تيمك هنا', 'Your team name')) : user.name;
  return (
    <div className="badge-card">
      <div className={`bc-top r-${draft.role}`}><span className="bc-hole" /><span className="bc-ev">{ev.title}</span></div>
      <div className="bc-body">
        <div className="bc-ic">{ROLE_ICON[draft.role]}</div>
        <small className="mute">{draft.mode === 'team' ? L('تيم', 'Team') : L('مشارك', 'Participant')}</small>
        <b className={`bc-nm ${draft.mode === 'team' && !draft.team_name ? 'ph' : ''}`}>{nm}</b>
        <span className="bc-role">{tx(meta?.TEAM_ROLES?.[draft.role])}</span>
        <div className="bc-row"><small className="mute">{L('التراك', 'Track')}</small><b>{tracks[draft.track] || tracks[0]}</b></div>
        <div className="bc-sk">{draft.skills.length ? draft.skills.map((s) => <span key={s}>{s}</span>) : <em>{L('اختار مهاراتك…', 'Pick your skills…')}</em>}</div>
      </div>
      <div className="bc-foot"><span>{fullDate(ev.start_at, ar)}</span><b className="bc-brand">{L('لمّة', 'lamma')}</b></div>
    </div>
  );
}

function ProfileForm({ board, mode, onBack, onSaved }) {
  const { L, ar, tx, meta, errText } = useApp();
  const ev = board.event;
  const tracks = ev.tracks?.length ? ev.tracks : [L('عام', 'General')];
  const p = board.profile;
  const inTeamNotLeader = board.team && !board.isLeader;
  const [d, setD] = useState({
    mode, track: p?.track ?? 0, role: p?.role || 'dev', skills: p?.skills || [], visible: p ? p.visible : true,
    team_name: board.team?.name || '',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const badge = useRef();
  const pop = () => { if (!reducedMotion()) badge.current?.animate([{ transform: 'scale(.97)' }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.34,1.5,.64,1)' }); };

  const save = async () => {
    setErr('');
    if (d.mode === 'team' && !inTeamNotLeader && d.team_name.trim().length < 2) { setErr(L('اكتب اسم للتيم.', 'Give your team a name.')); return; }
    if (!d.skills.length) { setErr(L('اختار مهارة واحدة على الأقل.', 'Pick at least one skill.')); return; }
    setBusy(true);
    try {
      const mode2 = inTeamNotLeader ? 'team' : d.mode;
      const r = await api(`/events/${ev.id}/profile`, { method: 'PUT', body: { ...d, mode: mode2, team_name: d.team_name.trim() || board.team?.name } });
      onSaved(r, d.mode === 'solo' && d.visible);
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };

  let q = 0;
  const Q = (txt, hint) => (
    <div className="qh"><span className="qn">{++q}</span><div><h3>{txt}</h3>{hint && <p className="small mute">{hint}</p>}</div></div>
  );
  return (
    <div className="tf">
      <div className="tf-form">
        <h2>{d.mode === 'team' ? L('عرّفنا على تيمك', 'Tell us about your team') : L('عرّفنا بنفسك', 'Tell us about you')}</h2>
        <p className="mute" style={{ margin: '4px 0 6px' }}>{L('كام سؤال صغيرين، والكارت اللي جنبك بيتملى وإنت بتجاوب.', 'A few quick questions. The badge beside you fills in as you answer.')}</p>
        {d.mode === 'team' && !inTeamNotLeader && (
          <div className="qb">{Q(L('سمّي تيمك', 'Name your team'), L('اسم قصير يفتكره الناس.', 'Something short people remember.'))}
            <input className="uline" value={d.team_name} onChange={(e) => setD({ ...d, team_name: e.target.value })} placeholder={L('مثلاً: سنبلة', 'e.g. Sonbola')} maxLength={30} aria-label={L('اسم التيم', 'Team name')} />
          </div>
        )}
        <div className="qb">{Q(L('هتنافس في أنهي تراك؟', 'Which track are you entering?'))}
          <div className="trk" role="radiogroup">
            {tracks.map((tr, i) => (
              <button key={tr} type="button" role="radio" aria-checked={d.track === i} onClick={() => { setD({ ...d, track: i }); pop(); }}>
                <span className="rd" /><span>{tr}</span><small className="num">{String(i + 1).padStart(2, '0')}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="qb">{Q(L('إنت بتعمل إيه في التيم؟', 'What do you do on a team?'))}
          <div className="rgrid" role="radiogroup">
            {RORD.map((r) => (
              <button key={r} type="button" role="radio" className={`rt r-${r}`} aria-checked={d.role === r} onClick={() => { setD({ ...d, role: r }); pop(); }}>
                {ROLE_ICON[r]}<span>{tx(meta?.TEAM_ROLES?.[r])}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="qb">{Q(L('مهاراتك', 'Your skills'), L('اختار اللي بتعرفه كويس، مش لازم كله.', 'Pick what you’re actually good at, not everything.'))}
          <div className="stk">
            {(meta?.SKILLS || []).map((s, i) => (
              <button key={s} type="button" aria-pressed={d.skills.includes(s)} style={{ '--r': `${[-3, 2, -1, 3, -2, 1][i % 6]}deg`, '--c': ['var(--sage)', 'var(--strawsoft)', 'var(--buttersoft)'][i % 3] }}
                onClick={() => setD({ ...d, skills: d.skills.includes(s) ? d.skills.filter((x) => x !== s) : [...d.skills, s].slice(0, 12) })}>{s}</button>
            ))}
          </div>
        </div>
        {d.mode === 'solo' && (
          <label className="pool"><input type="checkbox" checked={d.visible} onChange={(e) => setD({ ...d, visible: e.target.checked })} /><span className="sw" aria-hidden="true" />
            {L('اظهر في قايمة الأفراد المتاحين عشان التيمات تلاقيني', 'Show me in the solo list so teams can find me')}</label>
        )}
        {err && <p className="err" role="alert">{err}</p>}
        <div className="tf-act">
          <button type="button" className="btn mat" disabled={busy} onClick={save}>{L('كمّل', 'Continue')} <span aria-hidden="true">{ar ? '←' : '→'}</span></button>
          <button type="button" className="lnk" onClick={onBack}>{L('رجوع', 'Back')}</button>
        </div>
      </div>
      <div className="tf-side"><div className="lan" aria-hidden="true" /><div ref={badge}><Badge ev={ev} draft={d} tracks={tracks} /></div></div>
    </div>
  );
}

function Ring({ members, myRole, leaderId, meId, canRemove, onRemove, chem }) {
  const { L, ar } = useApp();
  const box = useRef();
  const [size, setSize] = useState(null);
  const [shown, setShown] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    const m = () => setSize({ W: el.clientWidth, H: el.clientHeight });
    m();
    const ro = new ResizeObserver(m); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (chem == null) { setShown(0); return undefined; }
    if (reducedMotion()) { setShown(chem); return undefined; }
    const from = shown, t0 = performance.now();
    let raf;
    const step = (tm) => { const k = Math.min(1, (tm - t0) / 900); setShown(Math.round(from + (chem - from) * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [chem]); // eslint-disable-line react-hooks/exhaustive-deps

  const byRole = Object.fromEntries(RORD.map((r) => [r, members.filter((m) => m.role === r)]));
  let svg = null, slots = null;
  if (size) {
    const cx = size.W / 2, cy = size.H / 2, R = Math.min(size.W, size.H) / 2 - 58;
    const pol = (a) => [cx + R * Math.cos((a * Math.PI) / 180), cy + R * Math.sin((a * Math.PI) / 180)];
    svg = (
      <svg viewBox={`0 0 ${size.W} ${size.H}`} aria-hidden="true">
        {RORD.map((r, i) => {
          const a0 = -90 + i * 90 + 8, a1 = a0 + 74, [x0, y0] = pol(a0), [x1, y1] = pol(a1), d = `M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}`;
          const p = byRole[r][0];
          return (
            <g key={r}>
              <path className="arc" d={d} stroke="var(--line)" />
              {p && <path className="arc grow" pathLength="100" strokeDasharray="100" d={d} stroke={p.id === meId ? 'var(--straw)' : 'var(--mat)'} />}
            </g>
          );
        })}
      </svg>
    );
    slots = RORD.map((r, i) => {
      const [mx, my] = pol(-90 + i * 90 + 8 + 37);
      const p = byRole[r][0];
      const extra = byRole[r].length - 1;
      return (
        <div key={r} className="slot" style={{ left: mx, top: my }}>
          {p ? (p.id === meId
            ? <><span className="av" style={{ '--c': 'var(--straw)' }}>{L('أنت', 'You')}</span><small>{L(RS[r][0], RS[r][1])}{extra > 0 ? ` +${extra}` : ''}</small></>
            : <><button type="button" className="av" style={{ '--c': avColor(p.name) }} disabled={!canRemove} onClick={() => onRemove(p)} aria-label={canRemove ? `${L('شيل', 'Remove')} ${p.name}` : p.name} title={p.name}>{initial(p.name)}</button>
              <small>{firstName(p.name)}{ar ? '، ' : ', '}{L(RS[r][0], RS[r][1])}{extra > 0 ? ` +${extra}` : ''}{p.id === leaderId ? ' ★' : ''}</small></>)
            : <><span className="hole">+</span><small>{L(`محتاج ${RS[r][0]}`, `${RS[r][1]} needed`)}</small></>}
        </div>
      );
    });
  }
  return (
    <div className="ring" ref={box}>
      {svg}{slots}
      <div className="chem"><b className="num">{chem != null ? `${shown}%` : '—'}</b><span>{L('كيمياء التيم', 'Team chemistry')}</span></div>
      {!myRole && null}
    </div>
  );
}

function Board({ board, setBoard, onEdit }) {
  const { L, ar, tx, meta, user, toast, errText, lang } = useApp();
  const ev = board.event;
  const tracks = ev.tracks?.length ? ev.tracks : [L('عام', 'General')];
  const [tab, setTab] = useState('solo');
  const [ftr, setFtr] = useState('all');
  const [frole, setFrole] = useState('all');
  const [why, setWhy] = useState({});
  const [busy, setBusy] = useState(false);
  const [sugg, setSugg] = useState(null);
  const team = board.team;
  const me = { id: user.id, name: user.name, role: board.profile.role, track: board.profile.track };
  const members = team ? team.members : [me];
  const leader = !team || board.isLeader;
  const full = members.length >= board.limits.max;
  const needs = new Set(RORD.filter((r) => !members.some((m) => m.role === r)));
  const sep = ar ? '، ' : ', ';

  const call = async (path, body, msg) => {
    setBusy(true);
    try {
      const r = await api(path, { method: 'POST', body });
      setBoard(r);
      if (msg) toast(msg);
      return r;
    } catch (x) { toast(errText(x)); return null; } finally { setBusy(false); }
  };
  const invite = (p) => call(`/teams/${team?.id || 0}/invite`, { event_id: ev.id, user_id: p.id }, L(`الدعوة وصلت لـ${firstName(p.name)}. أول ما يوافق هيظهر في التيم.`, `Invite sent to ${firstName(p.name)}. They’ll appear once they accept.`));
  const askWhy = async (p) => {
    setWhy({ ...why, [p.id]: { loading: true } });
    try {
      const r = await api('/ai/team-why', { method: 'POST', body: { event_id: ev.id, user_id: p.id, lang } });
      setWhy((w) => ({ ...w, [p.id]: r }));
    } catch (x) { setWhy((w) => ({ ...w, [p.id]: { text: errText(x), engine: 'error' } })); }
  };
  const suggest = async () => {
    setBusy(true);
    try { setSugg(await api(`/events/${ev.id}/suggest`)); } catch (x) { toast(errText(x)); } finally { setBusy(false); }
  };

  const solos = board.solos
    .filter((p) => (ftr === 'all' || p.track === +ftr) && (frole === 'all' || p.role === frole))
    .sort((a, b) => (needs.has(b.role) - needs.has(a.role)) || ((b.track === me.track) - (a.track === me.track)) || ((b.reliability ?? 80) - (a.reliability ?? 80)));
  const teams = board.teams
    .filter((x) => ftr === 'all' || x.track === +ftr)
    .sort((a, b) => (b.needs.includes(me.role) - a.needs.includes(me.role)) || (a.members.length - b.members.length));
  const title = team ? team.name : L('لسه لوحدك', 'Just you so far');

  return (
    <>
      {board.invitesForMe.length > 0 && (
        <div className="panel soft reqs">
          <h3>{L('دعوات ليك', 'Invites for you')}</h3>
          {board.invitesForMe.map((q) => (
            <div key={q.id} className="req-row">
              <span>{L(`تيم «${q.team_name}» عايزك معاهم.`, `Team “${q.team_name}” wants you.`)}</span>
              <span className="req-acts">
                <button type="button" className="btn mat sm" disabled={busy} onClick={() => call(`/team-requests/${q.id}/respond`, { accept: true }, L('انضميت للتيم!', 'You joined the team!'))}>{L('موافق', 'Accept')}</button>
                <button type="button" className="btn ghost sm" disabled={busy} onClick={() => call(`/team-requests/${q.id}/respond`, { accept: false }, L('اعتذرت عن الدعوة.', 'Invite declined.'))}>{L('لأ شكراً', 'No thanks')}</button>
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="board">
        <div className="team-col panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'start', flexWrap: 'wrap' }}>
            <div><h2>{title}</h2><p className="small mute">{tracks[team ? team.track : me.track] || tracks[0]}{sep}{L('أنت', 'you')}: {tx(meta?.TEAM_ROLES?.[me.role])}</p></div>
            <button type="button" className="back" style={{ margin: 0, textDecoration: 'underline' }} onClick={onEdit}>{L('عدّل البروفايل', 'Edit profile')}</button>
          </div>
          <Ring members={members} myRole={me.role} leaderId={team?.leader_id} meId={user.id} canRemove={board.isLeader && !team?.locked}
            chem={team?.chemistry ?? null}
            onRemove={(p) => { if (confirm(L(`تشيل ${p.name} من التيم؟`, `Remove ${p.name} from the team?`))) call(`/teams/${team.id}/leave`, { user_id: p.id }, L('اتشال من التيم.', 'Removed from the team.')); }} />
          {team && (
            <ul className="mlist">
              {team.members.map((m) => (
                <li key={m.id}><Av name={m.name} /><span><b>{m.id === user.id ? L('أنت', 'You') : m.name}</b>{m.id === team.leader_id && <small className="pillst ok" style={{ marginInlineStart: 6 }}>{L('القائد', 'Lead')}</small>}<br /><small className="mute">{tx(meta?.TEAM_ROLES?.[m.role])}{m.reliability != null ? ` · ${m.reliability}% ${L('التزام', 'reliable')}` : ''}</small></span></li>
              ))}
            </ul>
          )}
          <p className="small mute" style={{ marginTop: 12 }}>
            {!team ? L('ادعو حد من الأفراد المتاحين وتبقى قائد التيم، أو اطلب تنضم لتيم ناقصه دورك.', 'Invite someone from the solo list to lead a new team, or ask to join a team that needs your role.')
              : L('الكيمياء بتزيد لما الأدوار تكمّل بعض، والتراك واحد، والناس قريبين من بعض وملتزمين.', 'Chemistry rises when roles complement each other, tracks match, and people live close and show up.')}
          </p>
          {board.incoming.length > 0 && (
            <div className="reqs" style={{ marginTop: 14 }}>
              <h3>{L('طلبات انضمام', 'Join requests')}</h3>
              {board.incoming.map((q) => (
                <div key={q.id} className="req-row">
                  <span><b>{q.user_name}</b> <small className="mute">{tx(meta?.TEAM_ROLES?.[q.user_role])}</small></span>
                  <span className="req-acts">
                    <button type="button" className="btn mat sm" disabled={busy || full} onClick={() => call(`/team-requests/${q.id}/respond`, { accept: true }, L('اتضاف للتيم.', 'Added to the team.'))}>{L('قبول', 'Accept')}</button>
                    <button type="button" className="btn ghost sm" disabled={busy} onClick={() => call(`/team-requests/${q.id}/respond`, { accept: false })}>{L('رفض', 'Decline')}</button>
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="cta">
            {team?.locked ? <span className="stamp">{L('التيم اتسجّل', 'Team registered')}</span> : (<>
              {team && board.isLeader && <button type="button" className="btn mat" disabled={busy || members.length < board.limits.min} onClick={() => { if (confirm(L('بعد التسجيل مش هتقدر تغيّر الأعضاء. تكمّل؟', 'After registering you can’t change members. Continue?'))) call(`/teams/${team.id}/lock`, {}, L('التيم اتسجّل في الهاكاثون، وكل الأعضاء وصلهم إشعار.', 'Team registered. Every member was notified.')); }}>{L('سجّل التيم في الهاكاثون', 'Register the team')}</button>}
              {team && board.isLeader && members.length < board.limits.min && <span className="small mute">{L(`أقل تيم ${board.limits.min} أفراد`, `Teams need at least ${board.limits.min}`)}</span>}
              {leader && !full && <button type="button" className="btn ghost" disabled={busy} onClick={suggest}>{L('اقترح لي تيم', 'Suggest a team')}</button>}
              {team && <button type="button" className="lnk" disabled={busy} onClick={() => { if (confirm(L('تسيب التيم؟', 'Leave the team?'))) call(`/teams/${team.id}/leave`, {}, L('سبت التيم.', 'You left the team.')); }}>{L('اسيب التيم', 'Leave team')}</button>}
            </>)}
          </div>
          {sugg && (
            <div className="sugg">
              <h3>{L('اقتراحنا ليك', 'Our suggestion')} {sugg.chemistry != null && <small className="mute">· {L('كيمياء متوقعة', 'expected chemistry')} {sugg.chemistry}%</small>}</h3>
              {sugg.picks.length === 0 ? <p className="small mute">{L('مفيش حد متاح يكمّل تيمك دلوقتي. جرّب تاني بعدين.', 'No one available fits right now. Try again later.')}</p>
                : sugg.picks.map((p) => (
                  <div key={p.id} className="req-row">
                    <span><Av name={p.name} /> <b>{p.name}</b> <small className="mute">{tx(meta?.TEAM_ROLES?.[p.role])}</small></span>
                    <button type="button" className="btn sm person-add" disabled={busy || board.outgoing.includes(p.id)} onClick={() => invite(p)}>{board.outgoing.includes(p.id) ? L('اتبعتت', 'Sent') : L('ادعو', 'Invite')}</button>
                  </div>
                ))}
              <button type="button" className="lnk" onClick={() => setSugg(null)}>{L('اقفل', 'Close')}</button>
            </div>
          )}
        </div>

        <div className="people-col">
          <div className="people-heading">
            <div>
              <span className="eyebrow">{L('خلّي اللمّة تكمل', 'FIND YOUR PEOPLE')}</span>
              <h2>{tab === 'solo' ? L('أفراد ممكن يكملوا تيمك', 'People who fit your team') : L('تيمات لسه بتدور على حد', 'Teams looking for someone')}</h2>
              <p>{tab === 'solo' ? L('مرتبين حسب الأدوار الناقصة والتراك والالتزام.', 'Ranked by missing roles, track and reliability.') : L('التيمات اللي محتاجة دورك الأول.', 'Teams that need your role come first.')}</p>
            </div>
            <span className="result-count">{tab === 'solo' ? solos.length : teams.length} {L('نتيجة', 'results')}</span>
          </div>
          <div className="ptabs" role="tablist">
            <button type="button" aria-pressed={tab === 'solo'} onClick={() => setTab('solo')}><span>{L('أفراد', 'People')}</span><b>{board.solos.length}</b></button>
            <button type="button" aria-pressed={tab === 'teams'} onClick={() => setTab('teams')}><span>{L('تيمات', 'Teams')}</span><b>{board.teams.length}</b></button>
          </div>
          <div className="team-filters">
            <div className="filter-group"><span className="filter-caption">{L('التراك', 'TRACK')}</span><div className="chiprow">
              <button type="button" className="chip" aria-pressed={ftr === 'all'} onClick={() => setFtr('all')}>{L('كل التراكات', 'All tracks')}</button>
              {tracks.map((tr, i) => <button key={tr} type="button" className="chip" aria-pressed={ftr === String(i)} onClick={() => setFtr(String(i))}>{tr}</button>)}
            </div></div>
            {tab === 'solo' && <div className="filter-group"><span className="filter-caption">{L('الدور', 'ROLE')}</span><div className="chiprow">
              <button type="button" className="chip" aria-pressed={frole === 'all'} onClick={() => setFrole('all')}>{L('كل الأدوار', 'All roles')}</button>
              {RORD.map((r) => <button key={r} type="button" className="chip role-chip" aria-pressed={frole === r} onClick={() => setFrole(r)}><i className={`role-dot role-${r}`} />{L(RS[r][0], RS[r][1])}</button>)}
            </div></div>}
          </div>
          {tab === 'solo' ? (
            <div className="plist">
              {solos.length === 0 && <p className="empty">{L('مفيش حد بالفلاتر دي. جرّب تغيّر التراك أو الدور.', 'No one matches these filters. Try another track or role.')}</p>}
              {solos.map((p) => {
                const sent = board.outgoing.includes(p.id);
                const w = why[p.id];
                return (
                  <article key={p.id} className="pc">
                    <Av name={p.name} />
                    <div className="person-info">
                      <div className="person-title"><h3>{p.name}</h3>{needs.has(p.role) && <span className="fit"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" /></svg>{L('مكمّل للتشكيلة', 'Good team fit')}</span>}</div>
                      <p className="person-meta">{tx(meta?.TEAM_ROLES?.[p.role])}<span>·</span>{tracks[p.track] || tracks[0]}{p.area && meta?.AREAS?.[p.area] && <><span>·</span>{tx(meta.AREAS[p.area].name)}</>}</p>
                      <div className="person-bottom">
                        <div className="sk">{p.skills.map((s) => <span key={s}>{s}</span>)}</div>
                        {p.reliability != null && <span className="reliability"><i />{p.reliability}% {L('التزام', 'reliable')}</span>}
                      </div>
                      {w ? <p className={`why ${w.loading ? 'loading' : ''}`}><AiStar /> {w.loading ? L('بنفكّر…', 'Thinking…') : w.text}</p>
                        : <button type="button" className="lnk why-btn" onClick={() => askWhy(p)}><AiStar /> {L('ليه مناسب ليا؟', 'Why a good fit?')}</button>}
                    </div>
                    <button type="button" className={`btn sm ${sent ? 'ghost' : 'person-add'}`} disabled={sent || busy || full || !leader || team?.locked} onClick={() => invite(p)}
                      title={!leader ? L('قائد التيم بس اللي يقدر يدعو', 'Only the team lead can invite') : undefined}>
                      {sent ? L('اتبعتت', 'Sent') : L('ادعو', 'Invite')}<span aria-hidden="true">{sent ? '✓' : '+'}</span>
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="plist team-results">
              {teams.length === 0 && <p className="empty">{L('مفيش تيمات بتدوّر في التراك ده.', 'No teams looking in this track.')}</p>}
              {teams.map((x) => {
                const needMe = x.needs.includes(me.role), sent = board.myJoinRequests.includes(x.id);
                return (
                  <article key={x.id} className="pc">
                    <div className="faces" style={{ margin: 0 }}>{x.members.map((m) => <Av key={m.id} name={m.name} />)}</div>
                    <div className="person-info">
                      <div className="person-title"><h3>{x.name}</h3>{needMe && <span className="fit"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" /></svg>{L('دورك مطلوب', 'Your role is needed')}</span>}</div>
                      <p className="person-meta">{tracks[x.track] || tracks[0]}<span>·</span>{L(`${x.members.length} أعضاء`, `${x.members.length} members`)}{x.chemistry != null && <><span>·</span>{L('كيمياء', 'chemistry')} {x.chemistry}%</>}</p>
                      <div className="sk">{x.needs.map((r) => <span key={r}>{L('محتاجين', 'Need')} {L(RS[r][0], RS[r][1])}</span>)}</div>
                    </div>
                    <button type="button" className={`btn sm ${sent ? 'ghost' : 'person-add'}`} disabled={sent || busy || !!team} onClick={() => call(`/teams/${x.id}/join`, {}, L('طلبك وصل لقائد التيم، وهيوصلك إشعار لما يرد.', 'Your request reached the team lead. You’ll be notified when they reply.'))}>
                      {sent ? L('اتبعت', 'Sent') : L('اطلب انضمام', 'Request')}<span aria-hidden="true">↗</span>
                    </button>
                  </article>
                );
              })}
              {team && <p className="small mute team-note">{L('طلبات الانضمام للي لسه من غير تيم.', 'Join requests are for people without a team.')}</p>}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default function Teams() {
  const { L, user, toast } = useApp();
  const [sp, setSp] = useSearchParams();
  const eventId = sp.get('event');
  const [board, setBoard] = useState(null);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(() => {
    if (!eventId || !user) return;
    setBoard(null); setError(null);
    api(`/events/${eventId}/teams`).then(setBoard).catch(setError);
  }, [eventId, user]);
  useEffect(() => { load(); setMode(null); setEditing(false); }, [load]);

  const head = (
    <>
      <h1 style={{ fontSize: 'clamp(28px,3.6vw,44px)' }}>{L('كوّن تيمك للهاكاثون', 'Build your hackathon team')}</h1>
      <p className="mute" style={{ marginTop: 6, maxWidth: '62ch' }}>{L('سجّل لوحدك بتراكك ومهاراتك، أو كمّل تيمك من الناس المتاحة. بنرشّحلك الناس اللي بتكمّل الأدوار الناقصة وفي نفس التراك.', 'Register solo with your track and skills, or complete your team from people who are available. We suggest people who fill your missing roles and share your track.')}</p>
    </>
  );

  if (!eventId) {
    return <section className="band"><div className="wrap">{head}<Steps cur={0} /><HackPicker onPick={(id) => setSp({ event: String(id) })} /></div></section>;
  }
  if (!user) {
    return (
      <section className="band"><div className="wrap">{head}<Steps cur={1} />
        <div className="lock panel"><h2>{L('سجّل دخولك الأول', 'Sign in first')}</h2><p className="mute">{L('عشان تظهر للتيمات وتدعو ناس، محتاجين نعرف إنت مين.', 'To appear to teams and invite people, we need to know who you are.')}</p>
          <Link className="btn mat" to={`/login?next=${encodeURIComponent(`/teams?event=${eventId}`)}`}>{L('دخول', 'Sign in')}</Link></div>
      </div></section>
    );
  }
  if (error) return <section className="band"><ErrorBox error={error} retry={load} /></section>;
  if (!board) return <Loading />;

  const hasProfile = !!board.profile && !editing;
  const curMode = mode || (editing ? (board.team ? 'team' : board.profile?.mode) : null);
  const cur = hasProfile ? 3 : curMode ? 2 : 1;
  let body;
  if (board.event.past) body = <p className="empty">{L('الهاكاثون ده خلص.', 'This hackathon has ended.')}</p>;
  else if (cur === 3) body = <Board board={board} setBoard={setBoard} onEdit={() => { setEditing(true); setMode(board.team ? 'team' : board.profile.mode); }} />;
  else if (cur === 2) {
    body = <ProfileForm board={board} mode={curMode} onBack={() => { if (board.profile) { setEditing(false); } setMode(null); }}
      onSaved={(r, pooled) => { setBoard(r); setEditing(false); setMode(null); if (pooled) toast(L('بقيت ظاهر في قايمة الأفراد المتاحين.', 'You now appear in the solo list.')); scrollTo({ top: 0 }); }} />;
  } else {
    body = (
      <div className="choice">
        <button type="button" onClick={() => setMode('team')}>
          <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="var(--matsoft)" /><circle cx="22" cy="27" r="7" fill="var(--mat)" /><circle cx="42" cy="27" r="7" fill="var(--straw)" /><path d="M10 48c2-8 7-11 12-11s9 2 10 6c1-4 5-6 10-6s10 3 12 11z" fill="var(--ink)" opacity=".85" /></svg>
          <h2>{L('معايا تيم، أو جزء منه', 'I have a team, or part of one')}</h2>
          <p className="mute">{L('سمّي تيمك واختار دورك، وبعدين كمّل الأدوار الناقصة من الناس المتاحة.', 'Name your team and pick your role, then fill the missing roles from people who are available.')}</p>
        </button>
        <button type="button" onClick={() => setMode('solo')}>
          <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="var(--strawsoft)" /><circle cx="32" cy="25" r="8" fill="var(--straw)" /><path d="M17 49c2-9 9-13 15-13s13 4 15 13z" fill="var(--ink)" opacity=".85" /><circle cx="49" cy="17" r="5" fill="none" stroke="var(--mat)" strokeWidth="2.5" strokeDasharray="3 3" /></svg>
          <h2>{L('أنا لوحدي', 'I’m solo')}</h2>
          <p className="mute">{L('سجّل تراكك ومهاراتك. هتظهر للتيمات اللي محتاجاك، وتقدر تجمّع تيم من الأفراد اللي زيك.', 'Add your track and skills. Teams that need you will see you, and you can form a team with other solo people.')}</p>
        </button>
      </div>
    );
  }

  return (
    <section className="band"><div className="wrap">
      {head}<Steps cur={cur} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 14px', alignItems: 'center', margin: '-6px 0 20px' }}>
        <Link className="kind k-hack" to={`/events/${board.event.id}`} style={{ textDecoration: 'none' }}>{board.event.title}</Link>
        <button type="button" className="back" style={{ margin: 0, textDecoration: 'underline' }} onClick={() => setSp({})}>{L('غيّر الهاكاثون', 'Change hackathon')}</button>
      </div>
      {body}
    </div></section>
  );
}
