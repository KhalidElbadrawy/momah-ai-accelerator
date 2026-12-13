// The authoring engine's floor, played as a simulated day. Nothing here is live: the frames come
// from simulateDay, which works the design's plan through by fixed rules. The roster, the sign-off
// desk and the feed under the scene say the same thing in words, so the picture is never the only
// way to follow it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { Icon } from './Icon.tsx';
import { Select } from './Form.tsx';
import { teamImage } from '../media.ts';
import { ChairBack, DESK, FloorPerson, FloorRoom, LOUNGE, MEETING, MEETING_MID, SIGN, TABLE, facingOf, pileAt, route, seat, type Facing, type Pose, type Screen, type Spot, type XY } from './FloorScene.tsx';
import { AGENTS, AGENT_IDS, HUMAN_CHECKS, PERSON, type AgentId, type WorkPlan } from '../../shared/authoring.ts';
import { CREDITS, FLOOR_NOTE, STATUS_FIELDS, dayVerdict, frameStatuses, simulateDay, type AgentNow, type Frame, type RejectRule, type SendBack } from '../../shared/floor.ts';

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

export function LiveFloor({ plan, onTalk }: { plan: WorkPlan; onTalk: (a: AgentId) => void }) {
  const reduce = useReducedMotion();
  const [credits, setCredits] = useState<number>(CREDITS.start);
  const [reject, setReject] = useState<RejectRule>(5);
  const [sendBacks, setSendBacks] = useState<SendBack[]>([]);
  // What the person at the sign-off desk approved, and at which step.
  const [approved, setApproved] = useState<Record<string, number>>({});
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const day = useMemo(() => simulateDay(plan, credits, { reject, sendBacks }), [plan, credits, reject, sendBacks]);
  const last = day.frames.length;
  const scene = useRef<HTMLDivElement>(null);
  const signPanel = useRef<HTMLElement>(null);
  const auto = useRef(false);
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
  const feed = useMemo(() => day.frames.slice(0, step).flatMap(f => f.events.map(e => ({ step: f.step, text: e }))).slice(-7).reverse(), [day, step]);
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

  return (
    <div className="floor-wrap">
      <p className="floor-note"><Icon name="info" /><span><b>Simulation.</b> {FLOOR_NOTE.replace('A simulation, not live work. ', '')}</span></p>
      <div className="floor-scroll" tabIndex={0} role="group" aria-label="The office floor. Scroll sideways to see all of it.">
        <div className={`floor${playing ? ' is-playing' : ''}`} ref={scene}>
          <FloorRoom screens={Object.fromEntries(AGENT_IDS.map(a => [a, body[a].pose !== 'seat' || body[a].moving || body[a].p[0] !== DESK[a][0] ? 'off' : started && now(a).doing === 'working' ? 'busy' : 'idle'])) as Record<AgentId, Screen>} meeting={started && AGENT_IDS.some(a => now(a).doing === 'meeting' && !body[a].moving)} />
          <div className="floor-board" aria-hidden="true">
            <span className="board-top"><i /> Engine not connected · simulated day</span>
            <dl>
              <div><dt>Step</dt><dd>{step}<small> / {last}</small></dd></div>
              <div><dt>At sign-off</dt><dd>{desk.length}<small> / {day.assets}</small></dd></div>
              <div><dt>Signed off</dt><dd>{signed.length}</dd></div>
              <div><dt>Sent back</dt><dd>{sentBackSoFar}</dd></div>
              <div><dt>Credits used</dt><dd>{frame?.spent ?? 0}<small> / {credits * AGENT_IDS.length}</small></dd></div>
              <div className="wide"><dt>Longest queue</dt><dd>{jam && jam.n > 0 ? <>{PERSON[jam.a].name}<small> · {jam.n} waiting</small></> : <small>none</small>}</dd></div>
            </dl>
          </div>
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
            const talking = started && s.doing === 'chatting' && !b.moving, speaks = talking && s.verb === 'Sending back', replies = talking && !speaks;
            const pct = Math.round(s.credits / credits * 100);
            const onBreak = started && s.doing === 'break', others = AGENT_IDS.filter(o => o !== a && frame?.agents[o].doing === 'break');
            // Which way they face: the way they walk, the screen, the person they talk to, or a look around on a break.
            const partnerX = talking && s.with ? place[s.with].p[0] : null;
            const facing: Facing = b.moving ? b.facing : pose === 'seat' ? 'up' : pose === 'sofa' ? 'down' : s.doing === 'meeting' ? (b.p[0] < MEETING_MID ? 'right' : 'left') : partnerX !== null ? (partnerX < b.p[0] ? 'left' : 'right') : onBreak && s.why !== 'credits' ? (['down', 'left', 'right'] as const)[(Math.floor(step / 2) + i) % 3] : 'down';
            const chatter = onBreak && !b.moving && s.why !== 'credits' && others.length > 0 && (step + i) % 3 === 0;
            return (
              <button key={a} type="button" className={`tok is-${started ? s.doing : 'waiting'}${s.why === 'credits' ? ' no-credits' : ''}${b.moving ? ' is-moving' : ''}${speaks ? ' speaks' : ''}${replies ? ' replies' : ''}${pose === 'seat' ? ' is-seated' : ''}${pose === 'sofa' ? ' is-sofa' : ''}`}
                style={{ ...xy(b.p), zIndex: z(b.p[1]), '--d': `${-i * 0.37}s`, '--walk': `${b.t}s` } as React.CSSProperties}
                onClick={() => onTalk(a)} aria-label={`${PERSON[a].name}, ${AGENTS[a].name}. ${w.state}: ${w.line}. Open a conversation.`}>
                {started && s.doing === 'working' && pose === 'seat' && <span className="tok-say" aria-hidden="true"><b>{s.verb}<i className="typing"><i /><i /><i /></i></b><em>{short(s.asset!)}</em></span>}
                {speaks && <span className="tok-say" aria-hidden="true"><em>“{short(s.asset!, 28)}” is not there yet, {PERSON[s.with!].name}.</em></span>}
                {replies && <span className="tok-say late" aria-hidden="true"><em>Understood, {PERSON[s.with!].name}. I’ll rework it.</em></span>}
                {started && s.doing === 'meeting' && !b.moving && i === 1 && <span className="tok-say meet" aria-hidden="true"><b>Team meeting</b><em>{s.verb}</em></span>}
                {started && s.doing === 'meeting' && !b.moving && i !== 1 && (step + i) % 3 === 0 && <span className="tok-say small" aria-hidden="true"><i className="typing"><i /><i /><i /></i></span>}
                {chatter && <span className="tok-say small" aria-hidden="true"><i className="typing"><i /><i /><i /></i></span>}
                <span className="tok-body" aria-hidden="true"><FloorPerson agent={a} facing={facing} pose={pose} />{onBreak && !b.moving && s.why === 'credits' && <i className="tok-empty" />}</span>
                <span className="tok-name" aria-hidden="true">{PERSON[a].name}{onBreak && <small>{s.why === 'credits' ? 'no credits' : 'break'}</small>}<i><i style={{ transform: `scaleX(${pct / 100})` }} /></i></span>
              </button>
            );
          })}
          <button type="button" className={`floor-sign${waiting.length ? ' has-work' : ''}`} style={xy(SIGN)} onClick={() => { signPanel.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); signPanel.current?.focus({ preventScroll: true }); }}
            title="Go to the sign-off desk">
            <span className="sign-icon" aria-hidden="true"><Icon name="people" /></span>
            <span><b>Sign-off desk</b><small>{waiting.length ? `${waiting.length} waiting for you` : signed.length ? `${signed.length} signed off` : 'People decide here'}</small></span>
            {waiting.length > 0 && <span className="floor-pile on-sign" aria-hidden="true"><i /><i /><i /><b>{waiting.length}</b></span>}
          </button>
        </div>
      </div>

      <div className="floor-controls">
        <div className="row">
          {playing
            ? <button className="btn btn-primary" type="button" onClick={() => setPlaying(false)}><Icon name="pause" /> Pause</button>
            : <button className="btn btn-primary" type="button" onClick={play}><Icon name="play" /> {ended ? 'Play the day again' : started ? 'Resume' : 'Play the day'}</button>}
          <button className="btn btn-outline" type="button" onClick={() => { setPlaying(false); setStep(0); }} disabled={!started}><Icon name="restore" /> Back to the start</button>
          <div className="seg" role="group" aria-label="Speed">
            {[1, 2, 4].map(n => <button key={n} type="button" className={speed === n ? 'on' : ''} aria-pressed={speed === n} onClick={() => setSpeed(n)}>{n}×</button>)}
          </div>
        </div>
        <label className="floor-range"><span>Step <b>{step}</b> of {last}</span>
          <input type="range" min={0} max={last} value={step} onChange={e => { setPlaying(false); setStep(Number(e.target.value)); }} aria-valuetext={`Step ${step} of ${last}`} /></label>
        <label className="floor-range"><span>Credits for each agent: <b>{credits}</b></span>
          <input type="range" min={CREDITS.min} max={CREDITS.max} step={CREDITS.step} value={credits} onChange={e => { setPlaying(false); setCredits(Number(e.target.value)); }} aria-describedby="floor-credits" /></label>
        <Select label="Majed sends work back" value={String(reject)} onChange={v => { setPlaying(false); setReject(Number(v) as RejectRule); }} options={[['0', 'Never'], ['5', 'One asset in five'], ['3', 'One asset in three']]} />
        <p className="caption faint" id="floor-credits">One credit is one step of an agent’s work. Credits and send-backs are illustrative, not a price or a forecast. Changing either starts the day again.</p>
      </div>

      {ended && (
        <div className={`alert ${day.outcome === 'finished' ? 'ok' : 'warn'}`} role="status">
          <Icon name={day.outcome === 'finished' ? 'check' : 'warn'} />
          <div><b>{day.outcome === 'finished' ? 'The simulated day is done' : 'The simulated day stalled'}</b>{dayVerdict(day)}
            {day.outcome === 'stalled' && more > credits && <div><button className="btn btn-outline btn-sm" type="button" onClick={() => { setCredits(more); auto.current = true; setTimeout(() => setPlaying(true), 50); }}><Icon name="refresh" /> Give each agent {more} credits and play again</button></div>}
          </div>
        </div>
      )}

      <section className="card floor-signoff" ref={signPanel} tabIndex={-1} aria-labelledby="floor-sign-h">
        <div className="signoff-head">
          <div><h3 className="heading-sm" id="floor-sign-h">Sign-off desk: needs people</h3>
            <p className="body-sm muted">Nothing leaves the floor without a person. In this simulation you stand in for them: {HUMAN_CHECKS.map(h => h.who.toLowerCase().replace('arabic', 'Arabic')).join(', ')}.</p></div>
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
              <span className="caption faint">An asset can be sent back once in a simulated day. Signing off here is part of the simulation and approves nothing real.</span></div>
          </>}
      </section>

      <div className="floor-below">
        <div className="table-scroll" tabIndex={0} role="region" aria-label="What each agent is doing">
          <table className="list floor-roster">
            <caption className="sr-only">What each agent is doing at step {step} of the simulated day</caption>
            <thead><tr><th scope="col">Agent</th><th scope="col">Now</th><th scope="col">Waiting</th><th scope="col">Done</th><th scope="col">Credits left</th></tr></thead>
            <tbody>{AGENT_IDS.map(a => { const s = now(a), w = words(s, started); return (
              <tr key={a}>
                <th scope="row"><span className="roster-face" style={face(a)} aria-hidden="true" /><span><b>{PERSON[a].name}</b><small>{AGENTS[a].name}</small></span></th>
                <td data-label="Now"><span className={`tag ${s.why === 'credits' ? 'warn' : started && s.doing === 'working' ? '' : 'neutral'}`}>{w.state}</span><small>{w.line}</small></td>
                <td data-label="Waiting">{s.waiting}</td><td data-label="Done">{s.finished}</td>
                <td data-label="Credits left"><span className="roster-bar" aria-hidden="true"><i style={{ transform: `scaleX(${s.credits / credits})` }} /></span>{s.credits} of {credits}</td>
              </tr>
            ); })}</tbody>
          </table>
        </div>
        <div className="floor-feed">
          <h3 className="heading-sm">What just happened</h3>
          {feed.length === 0 ? <p className="body-sm muted">Nothing yet. Play the day to watch the team work through the plan.</p>
            : <ol>{feed.map((e, i) => <li key={`${e.step}-${e.text}`} className={i === 0 ? 'new' : ''}><span>Step {e.step}</span>{e.text}</li>)}</ol>}
        </div>
      </div>

      <details className="std floor-feed-spec">
        <summary><Icon name="chevron" /><span><b>How this floor would show real work</b><small>The status message a connected engine would send. Not connected in this version.</small></span></summary>
        <div className="stack-sm">
          <p className="body-sm">When an authoring engine is connected, each agent would report its own status in the message below, and the floor would show those reports in place of the simulation. It would show only what agents report, and mark a report as stale when it is old. The same definition is in the production brief.</p>
          <dl className="spec-fields">{STATUS_FIELDS.map(f => <div key={f.field}><dt><code>{f.field}</code></dt><dd>{f.meaning}</dd></div>)}</dl>
          <p className="caption faint">{example ? `Step ${frame!.step} of the simulation, said in that message (first two agents):` : 'Play the day to see a step of the simulation said in that message.'}</p>
          {example && <pre className="spec-code" tabIndex={0}>{JSON.stringify(example, null, 2)}</pre>}
        </div>
      </details>
    </div>
  );
}
