// The authoring engine's floor, played as a simulated day. Nothing here is live: the frames come
// from simulateDay, which works the design's plan through by fixed rules. The roster under the
// scene says the same thing in words, so the picture is never the only way to follow it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { Icon } from './Icon.tsx';
import { teamImage, teamFloor } from '../media.ts';
import { AGENTS, AGENT_IDS, PERSON, type AgentId, type WorkPlan } from '../../shared/authoring.ts';
import { CREDITS, FLOOR_NOTE, dayVerdict, simulateDay, type AgentNow, type Frame } from '../../shared/floor.ts';

type XY = [number, number];
// Places on the picture, as percentages of its width and height.
const DESK: Record<AgentId, XY> = { producer: [10.2, 36.5], writer: [27.2, 36.5], assessor: [43.6, 36.5], media: [7.4, 62], localiser: [26.6, 62.5], reviewer: [44, 62.5] };
const LOUNGE: Record<AgentId, XY> = { producer: [67.5, 34], writer: [75, 27], assessor: [82.5, 31], media: [86, 50.5], localiser: [90.5, 37], reviewer: [75, 51] };
const TABLE: [XY, XY][] = [[[55.5, 47.5], [57, 65]], [[72.5, 62], [74.5, 78]], [[46, 82], [54, 86]]];
// Where each face sits in its portrait, as a fraction of the picture.
const FACE: Record<AgentId, XY> = { producer: [0.55, 0.27], writer: [0.47, 0.17], assessor: [0.52, 0.22], media: [0.47, 0.3], localiser: [0.41, 0.3], reviewer: [0.5, 0.27] };
const ZOOM = 3.6;
const face = (a: AgentId): React.CSSProperties => {
  const [fx, fy] = FACE[a], sy = ZOOM * 9 / 16, clamp = (n: number) => Math.max(0, Math.min(100, n));
  return { backgroundImage: `url(${teamImage(a)})`, backgroundSize: `${ZOOM * 100}% auto`, backgroundPosition: `${clamp((fx * ZOOM - 0.5) / (ZOOM - 1) * 100)}% ${clamp((fy * sy - 0.5) / (sy - 1) * 100)}%` };
};

const START: AgentNow = { doing: 'waiting', credits: 0, waiting: 0, finished: 0 };
const short = (s: string, n = 34) => s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
function words(s: AgentNow, started: boolean): { state: string; line: string } {
  if (!started) return { state: 'At the desk', line: 'The day has not started.' };
  if (s.doing === 'working') return { state: 'Working', line: `${s.verb} “${s.asset}”` };
  if (s.doing === 'chatting') return { state: 'Talking', line: `${s.verb} “${s.asset}” with ${PERSON[s.with!].name}` };
  if (s.doing === 'waiting') return { state: 'Waiting', line: 'At the desk, waiting for work' };
  return s.why === 'credits' ? { state: 'On a break', line: `Out of credits, with ${s.waiting} waiting` } : { state: 'On a break', line: 'Nothing waiting' };
}

export function LiveFloor({ plan, onTalk }: { plan: WorkPlan; onTalk: (a: AgentId) => void }) {
  const reduce = useReducedMotion();
  const [credits, setCredits] = useState<number>(CREDITS.start);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const day = useMemo(() => simulateDay(plan, credits), [plan, credits]);
  const last = day.frames.length;
  const scene = useRef<HTMLDivElement>(null);
  const auto = useRef(false);

  useEffect(() => { setStep(0); }, [day]);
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
    const t = setTimeout(() => setStep(s => Math.min(last, s + 1)), 1500 / speed);
    return () => clearTimeout(t);
  }, [playing, step, last, speed]);

  const started = step > 0;
  const frame: Frame | null = started ? day.frames[step - 1] : null;
  const now = (a: AgentId): AgentNow => frame ? frame.agents[a] : { ...START, credits };
  const ended = started && step >= last;
  const ready = frame?.ready ?? 0;
  const feed = useMemo(() => day.frames.slice(0, step).flatMap(f => f.events.map(e => ({ step: f.step, text: e }))).slice(-7).reverse(), [day, step]);

  // Who stands where: at the desk, in the lounge, or in pairs at the table.
  const place = useMemo(() => {
    const at = {} as Record<AgentId, XY>;
    let pair = 0; const seen = new Set<AgentId>();
    for (const a of AGENT_IDS) {
      const s = frame ? frame.agents[a] : START;
      if (s.doing === 'break') at[a] = LOUNGE[a];
      else if (s.doing === 'chatting' && s.with) {
        if (seen.has(a)) continue;
        const spots = TABLE[Math.min(pair++, TABLE.length - 1)];
        at[a] = spots[0]; at[s.with] = spots[1]; seen.add(a); seen.add(s.with);
      } else at[a] = DESK[a];
    }
    return at;
  }, [frame]);

  if (day.outcome === 'empty') return <div className="state"><Icon name="route" /><h3 className="heading-sm">The floor is empty</h3><p>The simulated day plays out the work plan. Build a journey and the team has something to do.</p></div>;
  const play = () => { if (step >= last) setStep(0); setPlaying(true); };
  const more = Math.min(CREDITS.max, credits + 20);

  return (
    <div className="floor-wrap">
      <p className="floor-note"><Icon name="info" /><span><b>Simulation.</b> {FLOOR_NOTE.replace('A simulation, not live work. ', '')}</span></p>
      <div className="floor-scroll" tabIndex={0} role="group" aria-label="The office floor. Scroll sideways to see all of it.">
        <div className={`floor${playing ? ' is-playing' : ''}`} ref={scene} style={{ backgroundImage: `url(${teamFloor})` }}>
          <span className="floor-zone" style={{ '--x': 27, '--y': 24.5 } as React.CSSProperties}>Desks</span>
          <span className="floor-zone" style={{ '--x': 64, '--y': 76 } as React.CSSProperties}>Handover table</span>
          <span className="floor-zone" style={{ '--x': 80, '--y': 61 } as React.CSSProperties}>Break area</span>
          {AGENT_IDS.map(a => {
            const s = now(a), w = words(s, started), [x, y] = place[a] ?? DESK[a];
            const speaks = s.doing === 'chatting' && s.verb === 'Handing over';
            const pct = Math.round(s.credits / credits * 100);
            return (
              <button key={a} type="button" className={`tok is-${started ? s.doing : 'waiting'}${s.why === 'credits' ? ' no-credits' : ''}`} style={{ '--x': x, '--y': y } as React.CSSProperties}
                onClick={() => onTalk(a)} aria-label={`${PERSON[a].name}, ${AGENTS[a].name}. ${w.state}: ${w.line}. Open a conversation.`}>
                {started && (s.doing === 'working' || speaks) && (
                  <span className="tok-say" aria-hidden="true">
                    {s.doing === 'working' && <><b>{s.verb}</b><em>{short(s.asset!)}</em></>}
                    {speaks && <em>“{short(s.asset!, 28)}” is yours, {PERSON[s.with!].name}.</em>}
                  </span>
                )}
                <span className="tok-face" style={face(a)} aria-hidden="true" />
                <span className="tok-name" aria-hidden="true">{PERSON[a].name}{started && s.doing === 'break' && <small>{s.why === 'credits' ? 'no credits' : 'break'}</small>}<i><i style={{ transform: `scaleX(${pct / 100})` }} /></i></span>
              </button>
            );
          })}
          <div className="floor-tray" aria-hidden="true"><Icon name="check" /><span><b>{ready}</b> of {day.assets}</span><small>ready for people to sign off</small><i><i style={{ transform: `scaleX(${ready / day.assets})` }} /></i></div>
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
        <p className="caption faint" id="floor-credits">One credit is one step of an agent’s work. The number is illustrative, not a price. Changing it starts the day again.</p>
      </div>

      {ended && (
        <div className={`alert ${day.outcome === 'finished' ? 'ok' : 'warn'}`} role="status">
          <Icon name={day.outcome === 'finished' ? 'check' : 'warn'} />
          <div><b>{day.outcome === 'finished' ? 'The simulated day is done' : 'The simulated day stalled'}</b>{dayVerdict(day)}
            {day.outcome === 'stalled' && more > credits && <div><button className="btn btn-outline btn-sm" type="button" onClick={() => { setCredits(more); auto.current = true; setTimeout(() => setPlaying(true), 50); }}><Icon name="refresh" /> Give each agent {more} credits and play again</button></div>}
          </div>
        </div>
      )}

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
    </div>
  );
}
