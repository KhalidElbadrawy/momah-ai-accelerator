// The authoring engine's floor, played as a simulated day. Nothing here is live: the frames come
// from simulateDay, which works the design's plan through by fixed rules. The roster beside the
// scene, and the sign-off desk and the feed under it, say the same thing in words, so the picture is
// never the only way to follow it. One label on the scene says that it is a simulation.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'motion/react';
import { Icon } from './Icon.tsx';
import { Drawer } from './Form.tsx';
import { teamImage } from '../media.ts';
import { ChairBack, DESK, FloorPerson, FloorRoom, LOUNGE, MEETING, MEETING_MID, SIGN, TABLE, facingOf, pileAt, route, seat, type Facing, type Pose, type Screen, type Spot, type XY } from './FloorScene.tsx';
import { AGENTS, AGENT_IDS, AGENT_ROLE, PERSON, type AgentId, type WorkPlan } from '../../shared/authoring.ts';
import { CREDITS, STATUS_FIELDS, dayVerdict, frameStatuses, simulateDay, type AgentNow, type Frame, type RejectRule, type SendBack } from '../../shared/floor.ts';

const SEATS = Object.fromEntries(AGENT_IDS.map(a => [a, seat(a)])) as Record<AgentId, Spot>;
type Body = { p: XY; facing: Facing; moving: boolean; pose: Pose; t: number };
const rest = (s: Spot): Body => ({ p: s.p, facing: s.pose === 'seat' ? 'up' : 'down', moving: false, pose: s.pose, t: 0 });
// How fast people walk, in scene units a second, and how long one step of the day lasts.
const PACE = 320, TICK = 5000;
const z = (y: number) => 10 + Math.round(y / 10);
// Where each face sits in its portrait, as a fraction of the picture.
const FACE: Record<AgentId, XY> = { producer: [0.55, 0.27], writer: [0.47, 0.17], assessor: [0.52, 0.22], media: [0.47, 0.3], localiser: [0.41, 0.3], reviewer: [0.5, 0.27] };
const ZOOM = 3.6;
const face = (a: AgentId): React.CSSProperties => {
  const [fx, fy] = FACE[a], sy = ZOOM * 9 / 16, clamp = (n: number) => Math.max(0, Math.min(100, n));
  return { backgroundImage: `url(${teamImage(a)})`, backgroundSize: `${ZOOM * 100}% auto`, backgroundPosition: `${clamp((fx * ZOOM - 0.5) / (ZOOM - 1) * 100)}% ${clamp((fy * sy - 0.5) / (sy - 1) * 100)}%` };
};
const xy = ([x, y]: XY) => ({ '--x': x / 16, '--y': y / 9 }) as React.CSSProperties;

const START: AgentNow = { doing: 'waiting', credits: 0, waiting: 0, finished: 0 };
const short = (s: string, n = 34) => s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
function words(s: AgentNow, started: boolean): { state: string; line: string } {
  if (!started) return { state: 'At the desk', line: 'The day has not started.' };
  if (s.doing === 'working') return { state: 'Working', line: `${s.verb} “${s.asset}”` };
  if (s.doing === 'chatting') return { state: 'Talking', line: `${s.verb} “${s.asset}” with ${PERSON[s.with!].name}` };
  if (s.doing === 'meeting') return { state: 'In a meeting', line: `${s.verb}, with the whole team` };
  if (s.doing === 'waiting') return { state: 'Waiting', line: 'At the desk, waiting for work' };
  return s.why === 'credits' ? { state: 'On a break', line: `Out of credits, with ${s.waiting} waiting` } : { state: 'On a break', line: 'Nothing waiting' };
}

export const FLOOR_LABEL = 'Simulation · the engine is not connected';
export const AI_TAG = 'AI agent';

export interface FloorProps {
  plan: WorkPlan;
  // False while another tab of the page is shown: the day pauses.
  active: boolean;
  // True while a conversation is open over the floor.
  talking: boolean;
  talked: AgentId[];
  onTalk: (a: AgentId) => void;
  onAsset: (assetId: string) => void;
  onWork: (a: AgentId) => void;
  // Counts up each time the page asks for the sign-off desk to be shown.
  signAsk: number;
}
export function LiveFloor({ plan, active, talking, talked, onTalk, onAsset, onWork, signAsk }: FloorProps) {
  const reduce = useReducedMotion();
  const [credits, setCredits] = useState<number>(CREDITS.start);
  const [reject, setReject] = useState<RejectRule>(5);
  const [sendBacks, setSendBacks] = useState<SendBack[]>([]);
  // What the person at the sign-off desk approved, and at which step.
  const [approved, setApproved] = useState<Record<string, number>>({});
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [sel, setSel] = useState<AgentId | null>(null);
  const [present, setPresent] = useState(false);
  const day = useMemo(() => simulateDay(plan, credits, { reject, sendBacks }), [plan, credits, reject, sendBacks]);
  const last = day.frames.length;
  const scene = useRef<HTMLDivElement>(null);
  const signPanel = useRef<HTMLElement>(null);
  const auto = useRef(false);
  const presentBtn = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const wasPresent = useRef(false);
  const toSign = useRef(false);
  const lastSel = useRef<AgentId>('producer');
  if (sel) lastSel.current = sel;
  const title = useMemo(() => Object.fromEntries(plan.assets.map(a => [a.id, a])), [plan]);

  // A new plan or new rules start a new day; decisions at the sign-off desk belong to the old one.
  useEffect(() => { setStep(0); setSendBacks([]); setApproved({}); }, [plan, credits, reject]);
  // The day starts by itself the first time the floor comes into view, unless motion is reduced.
  useEffect(() => {
    if (reduce || !scene.current || last === 0 || auto.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !auto.current) { auto.current = true; setPlaying(true); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(scene.current);
    return () => io.disconnect();
  }, [reduce, last]);
  useEffect(() => { if (!active) { setPlaying(false); setPresent(false); } }, [active]);
  // Present mode: the floor alone, over the whole window. Esc leaves it, and Tab stays inside it.
  useEffect(() => {
    if (!present) {
      if (wasPresent.current) {
        wasPresent.current = false;
        if (toSign.current) { toSign.current = false; signPanel.current?.scrollIntoView({ block: 'center', behavior: 'auto' }); signPanel.current?.focus({ preventScroll: true }); }
        else presentBtn.current?.focus();
      }
      return;
    }
    wasPresent.current = true;
    presentBtn.current?.focus();
    const root = document.documentElement, before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = before; };
  }, [present]);
  useEffect(() => {
    if (!present || sel || talking) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); setPresent(false); return; }
      if (e.key !== 'Tab' || !stage.current) return;
      const els = [...stage.current.querySelectorAll<HTMLElement>('button:not([disabled]), input, select, [tabindex="0"]')].filter(el => el.offsetParent !== null);
      if (els.length === 0) return;
      const first = els[0], lastEl = els[els.length - 1], at = document.activeElement as HTMLElement | null;
      if (!at || !stage.current.contains(at)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && at === first) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && at === lastEl) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [present, sel, talking]);
  // On a wide screen the floor is kept short enough for its controls to stay on the first screen,
  // whatever sits above the page; the team beside it takes the room that is left.
  useEffect(() => {
    if (present) return;
    const fit = () => {
      const el = stage.current;
      if (!el) return;
      const bar = el.querySelector<HTMLElement>('.floor-controls');
      if (window.innerWidth <= 1100 || el.offsetWidth === 0) { el.style.removeProperty('--fw'); return; }
      const top = el.getBoundingClientRect().top + window.scrollY, room = window.innerHeight - top - (bar?.offsetHeight ?? 60) - 16;
      el.style.setProperty('--fw', `${Math.round(Math.max(560, Math.min(el.offsetWidth - 352, room * 16 / 9)))}px`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(document.body);
    window.addEventListener('resize', fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); };
  }, [present, active]);
  const goSign = () => {
    if (present) { toSign.current = true; setPresent(false); return; }
    signPanel.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); signPanel.current?.focus({ preventScroll: true });
  };
  const asked = useRef(signAsk);
  useEffect(() => {
    if (asked.current === signAsk) return;
    asked.current = signAsk;
    const t = setTimeout(() => { signPanel.current?.scrollIntoView({ block: 'center', behavior: 'auto' }); signPanel.current?.focus({ preventScroll: true }); }, 60);
    return () => clearTimeout(t);
  }, [signAsk]);
  useEffect(() => {
    if (!playing) return;
    if (step >= last) { setPlaying(false); return; }
    const t = setTimeout(() => setStep(s => Math.min(last, s + 1)), TICK / speed);
    return () => clearTimeout(t);
  }, [playing, step, last, speed]);

  const started = step > 0;
  const frame: Frame | null = started ? day.frames[Math.min(step, last) - 1] ?? null : null;
  const now = (a: AgentId): AgentNow => frame ? frame.agents[a] : { ...START, credits };
  const ended = started && step >= last;
  const desk = frame?.desk ?? [];
  const signed = desk.filter(id => approved[id] !== undefined && approved[id] <= step);
  const waiting = desk.filter(id => !signed.includes(id));
  const reworked = new Set(sendBacks.map(s => s.assetId));
  const sentBackSoFar = useMemo(() => day.frames.slice(0, step).reduce((n, f) => n + f.moves.filter(m => m.back).length, 0), [day, step]);
  const feed = useMemo(() => day.frames.slice(0, step).flatMap(f => f.events.map((e, i) => ({ step: f.step, text: e, ref: f.refs[i] ?? null }))).slice(-30).reverse(), [day, step]);
  const jam = frame ? AGENT_IDS.map(a => ({ a, n: frame.agents[a].waiting })).sort((p, q) => q.n - p.n)[0] : null;

  // Where everyone is headed: their own desk, the lounge, or a pair of spots at the table.
  const place = useMemo(() => {
    const at = {} as Record<AgentId, Spot>;
    let pair = 0; const seen = new Set<AgentId>();
    for (const a of AGENT_IDS) {
      const s = frame ? frame.agents[a] : START;
      if (s.doing === 'break') at[a] = LOUNGE[(AGENT_IDS.indexOf(a) + Math.floor((frame?.step ?? 0) / 6)) % LOUNGE.length];
      else if (s.doing === 'meeting') at[a] = MEETING[AGENT_IDS.indexOf(a)];
      else if (s.doing === 'chatting' && s.with) {
        if (seen.has(a)) continue;
        const spots = TABLE[Math.min(pair++, TABLE.length - 1)];
        const giver = s.verb === 'Sending back' ? a : s.with;
        const taker = giver === a ? s.with : a;
        at[giver] = spots[0]; at[taker] = spots[1]; seen.add(a); seen.add(s.with);
      } else at[a] = SEATS[a];
    }
    return at;
  }, [frame]);
  // Where everyone is right now. While the day plays, people walk the aisles from spot to spot, one stretch at a time.
  const [body, setBody] = useState<Record<AgentId, Body>>(() => Object.fromEntries(AGENT_IDS.map(a => [a, rest(SEATS[a])])) as Record<AgentId, Body>);
  const spotNow = useRef<Record<AgentId, Spot>>({ ...SEATS });
  const timers = useRef<Partial<Record<AgentId, ReturnType<typeof setTimeout>[]>>>({});
  useEffect(() => {
    const put = (a: AgentId, b: Body) => setBody(prev => ({ ...prev, [a]: b }));
    for (const a of AGENT_IDS) {
      const from = spotNow.current[a], to = place[a];
      if (from === to) continue;
      spotNow.current[a] = to;
      timers.current[a]?.forEach(clearTimeout);
      if (!playing || reduce) { timers.current[a] = []; put(a, rest(to)); continue; }
      const mine: ReturnType<typeof setTimeout>[] = []; let t = 0, last = from.p;
      for (const pt of route(from, to)) {
        const d = Math.hypot(pt[0] - last[0], pt[1] - last[1]) / (PACE * speed), facing = facingOf(last, pt);
        mine.push(setTimeout(() => put(a, { p: pt, facing, moving: true, pose: 'stand', t: d }), t * 1000));
        t += d; last = pt;
      }
      mine.push(setTimeout(() => put(a, rest(to)), t * 1000 + 30));
      timers.current[a] = mine;
    }
  }, [place, playing, reduce, speed]);
  useEffect(() => () => { Object.values(timers.current).forEach(l => l?.forEach(clearTimeout)); }, []);
  // Work that changes desks this step without a conversation flies across as a folder.
  const flights = useMemo(() => {
    if (!frame || !playing || reduce) return [];
    const after = day.frames[frame.step];
    return frame.moves.filter(m => !(m.from !== 'people' && m.to !== 'people' && after?.agents[m.from].doing === 'chatting' && after.agents[m.from].assetId === m.assetId))
      .map(m => ({ key: `${frame.step}-${m.assetId}`, from: m.from === 'people' ? SIGN : pileAt(m.from), to: m.to === 'people' ? SIGN : pileAt(m.to), back: m.back }));
  }, [frame, playing, reduce, day]);

  if (day.outcome === 'empty') return <div className="state"><Icon name="route" /><h3 className="heading-sm">The floor is empty</h3><p>The simulated day plays out the work plan. Build a journey and the team has something to do.</p></div>;
  const play = () => { if (step >= last) setStep(0); setPlaying(true); };
  const more = Math.min(CREDITS.max, credits + 20);
  const approve = (ids: string[]) => setApproved(m => ({ ...m, ...Object.fromEntries(ids.map(id => [id, step])) }));
  const sendBack = (id: string) => { setSendBacks(s => [...s, { assetId: id, step }]); auto.current = true; setPlaying(true); };
  const example = frame ? frameStatuses(frame, new Date().toISOString().slice(0, 19) + 'Z').slice(0, 2) : null;
  const counts = (s: AgentNow) => `${s.waiting} waiting · ${s.finished} done · ${s.credits} of ${credits} credits`;

  const theStage = (
    <div className={`floor-stage${present ? ' is-present' : ''}`} ref={stage}>
      <div className="floor-main">
        <div className="floor-scroll" tabIndex={0} role="group" aria-label="The office floor, seen from above. On a narrow screen, scroll sideways to see all of it.">
          <div className={`floor${playing ? ' is-playing' : ''}`} ref={scene}>
            <FloorRoom screens={Object.fromEntries(AGENT_IDS.map(a => [a, body[a].pose !== 'seat' || body[a].moving || body[a].p[0] !== DESK[a][0] ? 'off' : started && now(a).doing === 'working' ? 'busy' : 'idle'])) as Record<AgentId, Screen>} meeting={started && AGENT_IDS.some(a => now(a).doing === 'meeting' && !body[a].moving)} />
            <div className="floor-pin"><div className="floor-board">
              <p className="board-top"><Icon name="info" /> {FLOOR_LABEL}</p>
              <dl aria-label="The simulated day so far">
                <div><dt>Step</dt><dd>{step}<small> / {last}</small></dd></div>
                <div><dt>At sign-off</dt><dd>{desk.length}<small> / {day.assets}</small></dd></div>
                <div><dt>Signed off</dt><dd>{signed.length}</dd></div>
                <div><dt>Sent back</dt><dd>{sentBackSoFar}</dd></div>
                <div><dt>Credits used</dt><dd>{frame?.spent ?? 0}<small> / {credits * AGENT_IDS.length}</small></dd></div>
              </dl>
            </div></div>
            <span className="floor-zone" style={xy([350, 226])}>Desks</span>
            <span className="floor-zone" style={xy([1316, 848])}>Meeting room</span>
            <span className="floor-zone" style={xy([1470, 214])}>Break area</span>
            {AGENT_IDS.map(a => { const n = now(a).waiting; return n > 0 && (
              <span key={a} className={`floor-pile${n > 3 ? ' tall' : ''}`} style={xy(pileAt(a))} aria-hidden="true"><i /><i /><i /><b>{n}</b></span>
            ); })}
            {flights.map(f => <span key={f.key} className={`floor-fly${f.back ? ' back' : ''}`} style={{ '--x0': f.from[0] / 16, '--y0': f.from[1] / 9, '--x1': f.to[0] / 16, '--y1': f.to[1] / 9 } as React.CSSProperties} aria-hidden="true" />)}
            {AGENT_IDS.map(a => { const [x, y] = DESK[a]; return <span key={a} className="floor-chair" style={{ ...xy([x, y + 170]), zIndex: z(y + 156) }} aria-hidden="true"><ChairBack /></span>; })}
            {AGENT_IDS.map((a, i) => {
              const s = now(a), w = words(s, started), b = body[a], pose: Pose = b.moving ? 'stand' : b.pose;
              const talkingNow = started && s.doing === 'chatting' && !b.moving, speaks = talkingNow && s.verb === 'Sending back', replies = talkingNow && !speaks;
              const pct = Math.round(s.credits / credits * 100);
              const onBreak = started && s.doing === 'break', others = AGENT_IDS.filter(o => o !== a && frame?.agents[o].doing === 'break');
              // Which way they face: the way they walk, the screen, the person they talk to, or a look around on a break.
              const partnerX = talkingNow && s.with ? place[s.with].p[0] : null;
              const facing: Facing = b.moving ? b.facing : pose === 'seat' ? 'up' : pose === 'sofa' ? 'down' : s.doing === 'meeting' ? (b.p[0] < MEETING_MID ? 'right' : 'left') : partnerX !== null ? (partnerX < b.p[0] ? 'left' : 'right') : onBreak && s.why !== 'credits' ? (['down', 'left', 'right'] as const)[(Math.floor(step / 2) + i) % 3] : 'down';
              const chatter = onBreak && !b.moving && s.why !== 'credits' && others.length > 0 && (step + i) % 3 === 0;
              return (
                <button key={a} type="button" className={`tok is-${started ? s.doing : 'waiting'}${s.why === 'credits' ? ' no-credits' : ''}${b.moving ? ' is-moving' : ''}${speaks ? ' speaks' : ''}${replies ? ' replies' : ''}${pose === 'seat' ? ' is-seated' : ''}${pose === 'sofa' ? ' is-sofa' : ''}`}
                  style={{ ...xy(b.p), zIndex: z(b.p[1]), '--d': `${-i * 0.37}s`, '--walk': `${b.t}s` } as React.CSSProperties}
                  onClick={() => setSel(a)} aria-label={`${PERSON[a].name}, ${AGENTS[a].name}. ${AI_TAG}. ${w.state}: ${w.line}. Open ${PERSON[a].name}’s panel.`}>
                  {started && s.doing === 'working' && pose === 'seat' && <span className="tok-say" aria-hidden="true"><b>{s.verb}<i className="typing"><i /><i /><i /></i></b><em>{short(s.asset!)}</em></span>}
                  {speaks && <span className="tok-say" aria-hidden="true"><em>“{short(s.asset!, 28)}” is not there yet, {PERSON[s.with!].name}.</em></span>}
                  {replies && <span className="tok-say late" aria-hidden="true"><em>Understood, {PERSON[s.with!].name}. I’ll rework it.</em></span>}
                  {started && s.doing === 'meeting' && !b.moving && i === 1 && <span className="tok-say meet" aria-hidden="true"><b>Team meeting</b><em>{s.verb}</em></span>}
                  {started && s.doing === 'meeting' && !b.moving && i !== 1 && (step + i) % 3 === 0 && <span className="tok-say small" aria-hidden="true"><i className="typing"><i /><i /><i /></i></span>}
                  {chatter && <span className="tok-say small" aria-hidden="true"><i className="typing"><i /><i /><i /></i></span>}
                  <span className="tok-body" aria-hidden="true"><FloorPerson agent={a} facing={facing} pose={pose} />{onBreak && !b.moving && s.why === 'credits' && <i className="tok-empty" />}</span>
                  <span className="tok-name" aria-hidden="true"><span>{PERSON[a].name} <b className="tok-ai">AI</b></span>{onBreak && <small>{s.why === 'credits' ? 'no credits' : 'break'}</small>}<i><i style={{ transform: `scaleX(${pct / 100})` }} /></i></span>
                </button>
              );
            })}
            <button type="button" className={`floor-sign${waiting.length ? ' has-work' : ''}`} style={xy(SIGN)} onClick={goSign} title={present ? 'Leave present mode and go to the sign-off desk' : 'Go to the sign-off desk'}>
              <span className="sign-icon" aria-hidden="true"><Icon name="people" /></span>
              <span><b>Sign-off desk</b><small>{waiting.length ? `${waiting.length} waiting for you` : signed.length ? `${signed.length} signed off` : 'People decide here'}</small></span>
              {waiting.length > 0 && <span className="floor-pile on-sign" aria-hidden="true"><i /><i /><i /><b>{waiting.length}</b></span>}
            </button>
          </div>
        </div>
        {ended && (
          <div className={`floor-verdict ${day.outcome === 'finished' ? 'ok' : 'warn'}`} role="status">
            <Icon name={day.outcome === 'finished' ? 'check' : 'warn'} />
            <p><b>{day.outcome === 'finished' ? 'The simulated day is done' : 'The simulated day stalled'}</b> {dayVerdict(day)}</p>
            {day.outcome === 'stalled' && more > credits && <button className="btn btn-light btn-sm" type="button" onClick={() => { setCredits(more); auto.current = true; setTimeout(() => setPlaying(true), 50); }}><Icon name="refresh" /> Give each agent {more} credits and play again</button>}
          </div>
        )}
      </div>

      <aside className="floor-side" aria-labelledby="floor-team-h">
        <div className="floor-side-in">
          <div className="floor-side-h"><h3 id="floor-team-h">The team <span className="tag ai">Six AI agents</span></h3>
            <p>Longest queue: {jam && jam.n > 0 ? <b>{PERSON[jam.a].name}, {jam.n} waiting</b> : 'none'}</p></div>
          <p className="sr-only">What each agent is doing at step {step} of the simulated day. Select an agent to open their panel.</p>
          <ul className="floor-roster">{AGENT_IDS.map(a => { const s = now(a), w = words(s, started); return (
            <li key={a}>
              <button type="button" className="roster-row" onClick={() => setSel(a)}>
                <span className="roster-face" style={face(a)}><span className="face-ai" aria-hidden="true">AI</span></span>
                <span className="roster-who"><b>{PERSON[a].name}</b><span className="sr-only">, {AI_TAG},</span> <small>{AGENTS[a].name}</small></span>
                <span className={`tag ${s.why === 'credits' ? 'warn' : started && s.doing === 'working' ? '' : 'neutral'}`}>{w.state}</span>
                <span className="roster-line">{w.line}</span>
                <span className="roster-nums">{counts(s)}</span>
              </button>
            </li>
          ); })}</ul>
        </div>
      </aside>

      <div className="floor-controls" role="group" aria-label="Simulation controls">
        <div className="row">
          {playing
            ? <button className="btn btn-primary" type="button" onClick={() => setPlaying(false)}><Icon name="pause" /> Pause</button>
            : <button className="btn btn-primary" type="button" onClick={play}><Icon name="play" /> {ended ? 'Play the day again' : started ? 'Resume' : 'Play the day'}</button>}
          <button className="btn btn-outline icon-btn" type="button" onClick={() => { setPlaying(false); setStep(0); }} disabled={!started} aria-label="Back to the start" title={started ? 'Back to the start' : 'The day is at the start'}><Icon name="restore" /></button>
          <div className="seg" role="group" aria-label="Speed">
            {[1, 2, 4].map(n => <button key={n} type="button" className={speed === n ? 'on' : ''} aria-pressed={speed === n} onClick={() => setSpeed(n)}>{n}×</button>)}
          </div>
          <button className="btn btn-outline" type="button" ref={presentBtn} onClick={() => setPresent(p => !p)} aria-pressed={present} title={present ? 'Leave present mode (Esc)' : 'Show the floor over the whole window'}>
          <Icon name={present ? 'x' : 'eye'} /> {present ? 'Exit' : 'Present'}</button>
        </div>
        <label className="floor-range"><span>Step <b>{step}</b> of {last}</span>
          <input type="range" min={0} max={last} value={step} onChange={e => { setPlaying(false); setStep(Number(e.target.value)); }} aria-valuetext={`Step ${step} of ${last}`} /></label>
        <label className="floor-range"><span>Credits for each agent: <b>{credits}</b></span>
          <input type="range" min={CREDITS.min} max={CREDITS.max} step={CREDITS.step} value={credits} onChange={e => { setPlaying(false); setCredits(Number(e.target.value)); }} aria-describedby="floor-credits" /></label>
        <label className="floor-range floor-pick"><span>Majed sends work back</span>
          <select className="input" value={String(reject)} onChange={e => { setPlaying(false); setReject(Number(e.target.value) as RejectRule); }} aria-describedby="floor-credits">
            <option value="0">Never</option><option value="5">One asset in five</option><option value="3">One asset in three</option>
          </select></label>
      </div>
    </div>
  );

  const sa = lastSel.current, ss = now(sa), sw = words(ss, started), own = sa === 'producer' ? plan.assets : plan.assets.filter(x => x.owner === sa), helps = sa === 'producer' ? 0 : plan.byAgent[sa].helps;
  return (
    <div className="floor-wrap">
      {present
        ? <>{createPortal(<div className="floor-present" role="dialog" aria-modal="true" aria-label="The simulated floor, in present mode. Press Escape to leave.">{theStage}</div>, document.body)}
          <div className="floor-away" role="note"><Icon name="eye" /> The floor is shown in present mode.</div></>
        : theStage}
      <p className="caption faint floor-hint" id="floor-credits">One credit is one step of an agent’s work. Credits and send-backs are illustrative, not a price or a forecast. Changing either starts the day again.</p>

      <div className="floor-below">
        <section className="card floor-signoff" ref={signPanel} tabIndex={-1} aria-labelledby="floor-sign-h">
          <div className="signoff-head">
            <div><h3 className="heading-sm" id="floor-sign-h">Sign-off desk</h3>
              <p className="body-sm muted">You stand in for the people who decide. Nothing you do here approves anything real.</p></div>
            <div className="signoff-count"><span><b>{waiting.length}</b> waiting</span><span><b>{signed.length}</b> signed off</span></div>
          </div>
          {waiting.length === 0
            ? <p className="body-sm muted signoff-empty"><Icon name={signed.length ? 'check' : 'clock'} /> {signed.length ? 'Nothing is waiting for you at this step.' : started ? 'Nothing has reached the desk yet.' : 'Play the day and finished assets arrive here.'}</p>
            : <>
              <ul className="signoff-list">{waiting.map(id => { const a = title[id]; return (
                <li key={id}>
                  <span><b>{a.title}</b><small>{a.modeName} · built by {PERSON[a.owner].name}{a.standard ? ` · ${a.standard.name} standard, ${a.standard.acceptChecks} acceptance check${a.standard.acceptChecks === 1 ? '' : 's'}` : ''}{reworked.has(id) ? ' · reworked after you sent it back' : ''}</small></span>
                  <span className="row">
                    <button className="btn btn-primary btn-sm" type="button" onClick={() => approve([id])} aria-label={`Sign off ${a.title}`}><Icon name="check" /> Sign off</button>
                    <button className="btn btn-outline btn-sm" type="button" onClick={() => sendBack(id)} disabled={reworked.has(id)} aria-label={`Send back ${a.title}`} title={reworked.has(id) ? 'Already reworked once in this simulated day' : undefined}><Icon name="restore" /> Send back</button>
                  </span>
                </li>
              ); })}</ul>
              <div className="row"><button className="btn btn-outline btn-sm" type="button" onClick={() => approve(waiting)}><Icon name="check" /> Sign off all {waiting.length}</button>
                <span className="caption faint">An asset can be sent back once in a simulated day.</span></div>
            </>}
        </section>
        <section className="floor-feed" aria-labelledby="floor-feed-h">
          <div><h3 className="heading-sm" id="floor-feed-h">What just happened</h3>
            {feed.length > 0 && <p className="caption faint">Select an entry to open its asset in the work plan.</p>}</div>
          {feed.length === 0 ? <p className="body-sm muted">Nothing yet. Play the day to watch the team work through the plan.</p>
            : <div className="feed-scroll" tabIndex={0} role="region" aria-labelledby="floor-feed-h"><ol>{feed.map((e, i) => (
              <li key={`${e.step}-${e.text}`} className={i === 0 ? 'new' : ''}>
                {e.ref
                  ? <button type="button" className="feed-go" onClick={() => onAsset(e.ref!)}><span>Step {e.step}</span>{e.text}<span className="sr-only"> Open this asset in the work plan.</span><Icon name="arrow" flip /></button>
                  : <><span>Step {e.step}</span>{e.text}</>}
              </li>
            ))}</ol></div>}
        </section>
      </div>

      <details className="std floor-feed-spec">
        <summary><Icon name="chevron" /><span><b>How this floor would show real work</b><small>The status message a connected engine would send.</small></span></summary>
        <div className="stack-sm">
          <p className="body-sm">When an authoring engine is connected, each agent would report its own status in the message below, and the floor would show those reports in place of the simulation. It would show only what agents report, and mark a report as stale when it is old. The same definition is in the production brief.</p>
          <dl className="spec-fields">{STATUS_FIELDS.map(f => <div key={f.field}><dt><code>{f.field}</code></dt><dd>{f.meaning}</dd></div>)}</dl>
          <p className="caption faint">{example ? `Step ${frame!.step} of the simulation, said in that message (first two agents):` : 'Play the day to see a step of the simulation said in that message.'}</p>
          {example && <pre className="spec-code" tabIndex={0}>{JSON.stringify(example, null, 2)}</pre>}
        </div>
      </details>

      <Drawer open={!!sel} onClose={() => setSel(null)} kicker={`${AGENTS[sa].name} · ${AI_TAG}`} title={PERSON[sa].name}
        footer={<button className="btn btn-primary" type="button" onClick={() => { setSel(null); onTalk(sa); }}><Icon name="send" /> {talked.includes(sa) ? 'Continue with' : 'Talk to'} {PERSON[sa].name}</button>}>
        <div className="agent-card">
          <div className="agent-photo"><img src={teamImage(sa)} alt={`${PERSON[sa].name}, the ${AGENTS[sa].name === 'Arabic localiser' ? AGENTS[sa].name : AGENTS[sa].name.toLowerCase()}, at a desk. Illustration.`} width={1024} height={576} /><span className="tag ai"><Icon name="sparkle" /> {AI_TAG}</span></div>
          <p className="agent-does">{AGENTS[sa].does}</p>
          <dl className="talk-facts">
            <div><dt>Receives</dt><dd>{AGENTS[sa].receives}</dd></div>
            <div><dt>Produces</dt><dd>{AGENTS[sa].produces}</dd></div>
          </dl>
          <section className="agent-box" aria-labelledby="agent-queue-h">
            <h3 id="agent-queue-h">Queue at step {step} of the simulated day</h3>
            <p className="agent-now"><span className={`tag ${ss.why === 'credits' ? 'warn' : started && ss.doing === 'working' ? '' : 'neutral'}`}>{sw.state}</span> {sw.line}</p>
            <dl className="agent-nums">
              <div><dt>Waiting</dt><dd>{ss.waiting}</dd></div>
              <div><dt>Done</dt><dd>{ss.finished}</dd></div>
              <div><dt>Credits left</dt><dd>{ss.credits}<small> of {credits}</small></dd></div>
            </dl>
          </section>
          <section className="agent-box" aria-labelledby="agent-work-h">
            <h3 id="agent-work-h">In this design</h3>
            <p className="body-sm"><b>{own.length}</b> {own.length === 1 ? 'asset' : 'assets'} {sa === 'producer' ? 'to plan' : 'to build'}{helps > 0 && <>, <b>{helps}</b> to help with</>}.</p>
            {own.length > 0 && <ul className="agent-list">{own.slice(0, 4).map(x => <li key={x.id}>{x.title}<small>{x.modeName}</small></li>)}{own.length > 4 && <li className="more">and {own.length - 4} more</li>}</ul>}
            <button className="btn btn-outline btn-sm" type="button" onClick={() => { setSel(null); onWork(sa); }}><Icon name="file" /> {sa === 'producer' ? 'Open the whole work plan' : `Show ${PERSON[sa].name}’s work in the work plan`}</button>
          </section>
          <section className="agent-box" aria-label={`${PERSON[sa].name}’s responsibilities and skills in the engine`}>
            <h3>Responsibilities in the engine</h3>
            <ul className="talk-duties">{AGENT_ROLE[sa].duties.map(d => <li key={d}>{d}</li>)}</ul>
            <h3>Skills</h3>
            <ul className="talk-skills">{AGENT_ROLE[sa].skills.map(k => <li key={k}>{k}</li>)}</ul>
            <p className="talk-limit"><Icon name="shield" /><span>{AGENT_ROLE[sa].limit}</span></p>
          </section>
        </div>
      </Drawer>
    </div>
  );
}
