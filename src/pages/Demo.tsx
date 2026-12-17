// The Demo page: where the guided demo starts and resumes. It tells the story in one sentence,
// draws the finished journey from the live record, and lists the stages with a way into each.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { DemoData } from '../components/DemoData.tsx';
import { useApp } from '../state.tsx';
import { KIND_ICON } from './Journeys.tsx';
import { journeyDuration } from '../../shared/rules/graph.ts';
import type { Journey } from '../../shared/model.ts';
import { NODE_KIND_NAMES } from '../../shared/names.ts';
import { WALKS, WALK_INITIATIVE, WALK_ITEM, WALK_JOURNEY, openNotes, setWalk, useWalk } from '../demo/walk.ts';
import { LIVE_ID, LIVE_SOLUTION_ID, blankLive, blankSolution, replaceWith } from '../../shared/demoLive.ts';
import type { WalkKind } from '../demo/walk.ts';

const hm = (min: number) => { const h = Math.floor(min / 60), m = min % 60; return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`; };

// The finished journey, drawn from the record itself: milestones in order, one mark per item.
function JourneyPicture({ journey, to }: { journey: Journey; to: string }) {
  const d = journeyDuration(journey);
  const node = (id: string) => journey.nodes.find(n => n.id === id);
  return (
    <figure className="demo-picture">
      <ol className="demo-path" aria-label={`The milestones of ${journey.title}`}>
        {journey.milestones.map((ms, k) => {
          const ids = ms.modules.flatMap(m => m.nodeIds).filter(id => node(id));
          return (
            <li key={ms.id}>
              <span className="demo-ms"><i aria-hidden="true">{k + 1}</i><b>{ms.title}</b></span>
              <ul>
                {ids.map(id => { const n = node(id)!; return (
                  <li key={id} className={`${n.mandatory ? '' : 'opt'}${id === WALK_ITEM ? ' thread' : ''}`.trim() || undefined}>
                    <Icon name={KIND_ICON[n.kind]} /><span>{n.title}</span>
                    <span className="sr-only">, {NODE_KIND_NAMES[n.kind]}, {n.mandatory ? 'mandatory' : 'optional'}{id === WALK_ITEM ? ', the lesson the demo asks about' : ''}</span>
                  </li>
                ); })}
              </ul>
            </li>
          );
        })}
      </ol>
      <figcaption>
        <span><b>{journey.title}</b> · {journey.milestones.length} milestones · {journey.nodes.length} items · {hm(d.mandatoryMin)} mandatory{d.optionalMin ? ` · ${hm(d.optionalMin)} optional` : ''}</span>
        <Link to={to}>Open this journey <Icon name="arrow" flip /></Link>
      </figcaption>
    </figure>
  );
}

// One button that starts the demo, with a menu to choose which one: the short story or every screen.
function StartMenu({ disabled, start }: { disabled: boolean; start: (kind: WalkKind) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const key = (e: React.KeyboardEvent) => {
    const all = [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])], i = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); btn.current?.focus(); }
    else if (e.key === 'Tab') setOpen(false);
    else if (e.key === 'ArrowDown') { e.preventDefault(); all[(i + 1) % all.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); all[(i - 1 + all.length) % all.length]?.focus(); }
  };
  return (
    <div className="demo-start" ref={box} onKeyDown={key}>
      <button className="btn btn-primary btn-lg" type="button" ref={btn} disabled={disabled} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}><Icon name="play" /> Start the demo <Icon name="down" /></button>
      {open && (
        <div className="demo-start-menu" role="menu" aria-label="Choose a demo">
          {(Object.keys(WALKS) as WalkKind[]).map(k => (
            <button key={k} type="button" role="menuitem" tabIndex={-1} onClick={() => { setOpen(false); start(k); }}>
              <b>{WALKS[k].name} · {WALKS[k].steps.length} steps</b><span>{WALKS[k].about}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function DemoPage() { return <Ready><Demo /></Ready>; }
function Demo() {
  const { initiatives, hasDemo, hideDemo, setHideDemo, status, updateInitiative, solutions, saveSolution } = useApp();
  const walk = useWalk();
  const nav = useNavigate();
  const init = initiatives.find(r => r.id === WALK_INITIATIVE)?.data;
  const journey = init?.journeys.find(j => j.id === WALK_JOURNEY);
  const ready = !!init;
  // Starting the full demo from the top empties its own solution and initiative. If it is not there yet, the
  // strip makes it. Resuming keeps what was filled.
  const start = (k: number, kind: WalkKind = walk.kind) => {
    if (kind === 'full' && k === 0 && init) {
      if (initiatives.some(r => r.id === LIVE_ID)) updateInitiative(LIVE_ID, d => replaceWith(d, blankLive(init)));
      const sol = solutions.find(r => r.id === LIVE_SOLUTION_ID);
      if (sol) void saveSolution(blankSolution(), sol.version);
    }
    setWalk({ on: true, small: false, step: k, kind }); nav(WALKS[kind].steps[k].to);
  };
  // The list of stages below shows one demo at a time; it opens on the one last run.
  const [listed, setListed] = useState<WalkKind>(walk.kind);
  const stages = WALKS[listed].steps.reduce<{ stage: string; steps: { k: number; title: string; show: string }[] }[]>((list, s, k) => {
    const last = list[list.length - 1];
    if (last && last.stage === s.stage) last.steps.push({ k, title: s.title, show: s.show }); else list.push({ stage: s.stage, steps: [{ k, title: s.title, show: s.show }] });
    return list;
  }, []);

  return (
    <div className="wrap page demo-page">
      <div className="demo-hero">
        <div className="stack-sm">
          <span className="kicker">Guided demo · 12 or 30 minutes · synthetic data</span>
          <h1 className="heading-xl">One finished design, walked from start to handoff</h1>
          <p className="body-lg muted">The Permit &amp; Licensing Agent changes how 174 people in five roles work. The demo follows that change through the studio, stage by stage, until every lesson in the journey can say why it is there.</p>
          <div className="row">
            <StartMenu disabled={!ready} start={kind => start(0, kind)} />
            {walk.step > 0 && ready && <button className="btn btn-outline btn-lg" type="button" onClick={() => start(walk.step)}>Resume at step {walk.step + 1}: {WALKS[walk.kind].steps[walk.step].title}</button>}
          </div>
          {!ready && <p className="body-sm" id="demo-why">{!hasDemo ? 'The demo data is not loaded yet. Load it below to start.' : hideDemo ? 'Demo records are hidden in this browser. Show them to start.' : 'The demonstration initiative is missing. Reset the demo data below to put it back.'}
            {hasDemo && hideDemo && <> <button className="btn btn-outline btn-sm" type="button" onClick={() => setHideDemo(false)}>Show demo records</button></>}</p>}
        </div>
        <blockquote className="demo-question">
          <span className="caption">The question the demo answers</span>
          <p>Why is this lesson here, for this person, at this point?</p>
          <span className="body-sm">Asked at the start about one lesson, the Sandbox review lab. Answered at stage 5 in three parts: the change, the gap and the objective.</span>
        </blockquote>
      </div>

      {journey && (
        <section aria-labelledby="demo-pic-h" className="stack-sm">
          <h2 className="heading-md" id="demo-pic-h">The finished journey</h2>
          <p className="muted">Drawn from the live record, not a picture. The marked item is the lesson the demo asks about.</p>
          <JourneyPicture journey={journey} to={`/i/${WALK_INITIATIVE}/journeys/${WALK_JOURNEY}`} />
        </section>
      )}

      <section aria-labelledby="demo-stages-h" className="stack-sm">
        <h2 className="heading-md" id="demo-stages-h">The stages</h2>
        <p className="muted">Both demos follow the order a designer works in. Every stop is the real screen, with a strip along the bottom that says what the screen is. "Show me" starts that demo at that stop.</p>
        <div className="demo-kinds" role="group" aria-label="Which demo to list">
          {(Object.keys(WALKS) as WalkKind[]).map(k => <button key={k} type="button" className={listed === k ? 'on' : undefined} aria-pressed={listed === k} onClick={() => setListed(k)}>{WALKS[k].name} · {WALKS[k].steps.length} steps</button>)}
        </div>
        <ol className="demo-stages">
          {stages.map(g => (
            <li key={g.stage} className="card">
              <h3 className="heading-sm">{g.stage}</h3>
              <ul>
                {g.steps.map(s => (
                  <li key={s.k}>
                    <div><b>{s.title}</b><span className="body-sm muted">{s.show}</span></div>
                    <button className="btn btn-outline btn-sm" type="button" disabled={!ready} aria-label={`Show me: ${s.title}`} onClick={() => start(s.k, listed)}>Show me <Icon name="arrow" flip /></button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="demo-before-h" className="grid-2 demo-foot">
        <div className="card stack-sm">
          <h2 className="heading-sm" id="demo-before-h">Before you present</h2>
          <ul className="demo-notes">
            <li><Icon name="book" /><span><b>Your notes stay off the shared screen.</b> The strip shows one plain line for the room. What to point at and say is in the presenter notes, which open in their own window and follow the demo. Share only the main window, or open the notes on your phone. <button className="btn btn-outline btn-sm" type="button" onClick={openNotes}>Open presenter notes</button></span></li>
            <li><Icon name={status?.rafeeq.ai ? 'check' : 'info'} /><span><b>Rafeeq's AI drafting is {status?.rafeeq.ai ? 'on' : 'off'}.</b> {status?.rafeeq.ai ? 'At stage 5 Rafeeq drafts a journey live.' : 'At stage 5 the draft comes from the studio\'s rules. An administrator switches AI on by setting the key on the server.'}</span></li>
            <li><Icon name="sparkle" /><span><b>The full demo starts on empty screens.</b> It runs on a solution and an initiative of its own, tagged Demo. On each screen the strip can show the empty form, then "Fill in the data" loads that step. Starting it again empties it. One presenter at a time: two people running it together would fill the same record.</span></li>
            <li><Icon name="restore" /><span><b>Reset afterwards.</b> If you change anything on the way, "Reset demo data" puts every demo record back as it started and touches nothing else.</span></li>
            <li><Icon name="info" /><span><b>Everything is synthetic.</b> People are roles, the figures are illustrative, and progress in the learner preview is simulated and labelled.</span></li>
            <li><Icon name="x" /><span><b>The strip can be left at any time.</b> Close it to explore freely; this page offers to resume at the same step.</span></li>
          </ul>
        </div>
        <DemoData />
      </section>
    </div>
  );
}
