// The guide strip: a bar along the bottom of the live screen while the guided demo runs. It names
// the stage, says in one line what the screen is, and moves the presenter to the next screen. The
// presenter's own notes are not here: the room reads this strip. It never covers the
// work with a picture: every step is the real page underneath.
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { ANSWER_PARTS, WALKS, WALK_INITIATIVE, closePanels, needsOf, onStep, openNotes, pressOnPage, setWalk, takeRemoteStep, useWalk } from '../demo/walk.ts';
import { LIVE_ID, LIVE_SOLUTION_ID, blankLive, blankSolution, fillStep, fillThrough, filledSolution, isFilled, solutionFilled } from '../../shared/demoLive.ts';
import { useApp } from '../state.tsx';

// What appears on the page in the moment after "Fill in the data" is marked, so the room sees
// what arrived. The mark is a short highlight in the stylesheet and removes itself.
function markNew() {
  const main = document.querySelector('main'); if (!main) return;
  let k = 0;
  const mark = (el: Element | null) => {
    if (!(el instanceof HTMLElement) || el.closest('.guide-strip') || el.classList.contains('just-filled') || el.closest('.just-filled')) return;
    el.style.setProperty('--fill-delay', `${Math.min(k++ * 45, 540)}ms`);
    el.classList.add('just-filled');
    window.setTimeout(() => { el.classList.remove('just-filled'); el.style.removeProperty('--fill-delay'); }, 2400);
  };
  const seen = new MutationObserver(list => { for (const m of list) { if (m.type === 'characterData') mark(m.target.parentElement); else m.addedNodes.forEach(n => mark(n instanceof HTMLElement ? n : n.parentElement)); } });
  seen.observe(main, { childList: true, subtree: true, characterData: true });
  window.setTimeout(() => seen.disconnect(), 700);
}

export function GuideStrip() {
  const walk = useWalk();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const WALK = WALKS[walk.kind].steps;
  const step = WALK[walk.step];
  const hasAnswer = WALK.some(s => s.answer);
  // A control the strip was asked to press was not on the screen, for example after the page was changed by hand.
  const [missed, setMissed] = useState('');
  // Said to screen readers when the step's data has been filled in.
  const [said, setSaid] = useState('');
  useEffect(() => { setMissed(''); setSaid(''); }, [walk.step, pathname]);
  const live = useRef<HTMLParagraphElement>(null);

  // The page leaves room for the strip so nothing at the bottom is hidden behind it.
  useEffect(() => {
    document.body.classList.toggle('walk-on', walk.on);
    document.body.classList.toggle('walk-small', walk.on && walk.small);
    return () => { document.body.classList.remove('walk-on', 'walk-small'); };
  }, [walk.on, walk.small]);

  // Side panels end where the strip begins, whatever height the strip takes at this width.
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current; if (!el) return;
    const set = () => document.body.style.setProperty('--guide-h', `${el.offsetHeight}px`);
    set(); const ro = new ResizeObserver(set); ro.observe(el);
    return () => { ro.disconnect(); document.body.style.removeProperty('--guide-h'); };
  }, [walk.on, walk.small, walk.step]);

  // The presenter pressed Next in the notes window: this screen goes to that step.
  useEffect(() => { const k = takeRemoteStep(); if (k >= 0 && walk.on && WALK[k]) { closePanels(); nav(WALK[k].to); } }, [walk.step, walk.on, nav, WALK]);

  // The full demo fills a solution and an initiative of its own, step by step, from the finished design.
  const { solutions, initiatives, loading, updateInitiative, saveInitiative, saveSolution } = useApp();
  const source = initiatives.find(r => r.id === WALK_INITIATIVE)?.data;
  const sourceSol = solutions.find(r => r.id === source?.solutionId)?.data;
  const liveRow = initiatives.find(r => r.id === LIVE_ID)?.data;
  const liveSol = solutions.find(r => r.id === LIVE_SOLUTION_ID);
  const full = walk.on && walk.kind === 'full';
  // If the demo's own records are not there (the demo data was reset, or the demo was resumed in
  // another browser), they are made again, empty: the solution first, then the initiative on it.
  const busy = useRef(false);
  const once = (job: () => Promise<unknown>) => { if (busy.current) return; busy.current = true; void job().finally(() => { busy.current = false; }); };
  useEffect(() => {
    if (!full || loading || !source) return;
    if (!liveSol) once(() => saveSolution(blankSolution(), null));
    else if (!liveRow) once(() => saveInitiative(blankLive(source), null));
  }, [full, loading, source, liveSol, liveRow, saveSolution, saveInitiative]);
  // A screen needs the steps before it. Whatever was skipped is filled quietly on arrival.
  const need = step ? needsOf(step) : 0;
  useEffect(() => {
    if (!full || !source || !sourceSol || !liveRow || !liveSol || need < 1) return;
    if (!solutionFilled(liveSol.data)) once(() => saveSolution(filledSolution(sourceSol), liveSol.version));
    let short = false; for (let n = 2; n <= need; n++) if (!isFilled(liveRow, n, source)) short = true;
    if (short) updateInitiative(LIVE_ID, d => fillThrough(d, source, need));
  }, [full, source, sourceSol, liveRow, liveSol, need, updateInitiative, saveSolution]);

  if (!walk.on || !step) return null;
  const canFill = full && !!step.fill && !!source && !!sourceSol && !!liveRow && !!liveSol;
  const filled = canFill && (step.fill === 1 ? solutionFilled(liveSol.data) : isFilled(liveRow, step.fill!, source));
  const fill = () => {
    if (!source || !sourceSol || !liveSol || !step.fill) return;
    closePanels(); setMissed(''); markNew();
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const n = step.fill;
    if (n === 1) once(() => saveSolution(filledSolution(sourceSol), liveSol.version)); else updateInitiative(LIVE_ID, d => fillStep(d, source, n));
    setSaid(`Step ${n} is filled in.`);
  };
  const go = (n: number) => { const k = Math.min(Math.max(0, n), WALK.length - 1); closePanels(); setWalk({ step: k }); nav(WALK[k].to); };
  // An open panel closes first; the press waits a moment so the page has settled.
  const press = (a: { label: string; find: string }) => { closePanels(); setMissed(''); window.setTimeout(() => { if (!pressOnPage(a.find)) setMissed(a.label); }, 260); };
  const here = onStep(step, pathname);
  const last = walk.step === WALK.length - 1;
  // Parts of the answer reached so far: the highest mark on any step up to this one.
  const reached = WALK.slice(0, walk.step + 1).reduce((m, s) => Math.max(m, s.answer ?? 0), 0);

  if (walk.small) {
    return (
      <aside className="guide-strip small" aria-label="Guided demo">
        <button className="guide-pill" type="button" onClick={() => setWalk({ small: false })} aria-expanded="false">
          <Icon name="play" /> <span>{WALKS[walk.kind].name} · step {walk.step + 1} of {WALK.length}</span> <b>Show</b>
        </button>
      </aside>
    );
  }

  return (
    <aside className="guide-strip" aria-label="Guided demo" ref={bar}>
      <div className="guide-bar" role="progressbar" aria-label="Demo progress" aria-valuemin={1} aria-valuemax={WALK.length} aria-valuenow={walk.step + 1}><i style={{ inlineSize: `${((walk.step + 1) / WALK.length) * 100}%` }} /></div>
      <div className="guide-in">
        <div className="guide-where">
          <span className="guide-stage">{step.stage}</span>
          <span className="guide-count">Step {walk.step + 1} of {WALK.length}</span>
        </div>
        <div className="guide-say" aria-live="polite" aria-atomic="true">
          <p className="guide-title" ref={live}><b>{step.title}</b>
            {step.answer && <span className="guide-answer">{step.answer === 4 ? <><Icon name="check" /> The question is answered</> : <>Answer, part {step.answer} of 3: {ANSWER_PARTS[step.answer - 1].toLowerCase()}</>}</span>}
          </p>
          <p className="guide-notice">{step.show}</p>
          {said && <p className="sr-only" role="status">{said}</p>}
          {missed && <p className="guide-notice guide-missed" role="status">“{missed}” is not on this screen as it stands. Use “Back to this step” or open it by hand.</p>}
        </div>
        {hasAnswer && <ol className="guide-parts" aria-label="Parts of the answer found so far">
          {ANSWER_PARTS.map((p, k) => (
            <li key={p} className={reached > k ? 'got' : undefined}><i aria-hidden="true">{reached > k ? <Icon name="check" /> : k + 1}</i><span>{p}</span><span className="sr-only">{reached > k ? ': found' : ': not yet'}</span></li>
          ))}
        </ol>}
        <div className="guide-acts">
          {!here && <Link className="btn btn-sm guide-btn" to={step.to}><Icon name="back" flip /> Back to this step</Link>}
          {here && canFill && !filled && step.empty && <button className="btn btn-sm guide-btn" type="button" onClick={() => press(step.empty!)}>{step.empty.label}</button>}
          {here && canFill && !filled && <button className="btn btn-sm guide-fill" type="button" onClick={fill}><Icon name="sparkle" /> Fill in the data</button>}
          {here && (!step.fill || filled) && step.press?.map(a => <button key={a.find} className="btn btn-sm guide-btn" type="button" onClick={() => press(a)}>{a.label}</button>)}
          {here && step.more && <Link className="btn btn-sm guide-btn" to={step.more.to}>{step.more.label}</Link>}
          <button className="btn btn-sm guide-btn" type="button" disabled={walk.step === 0} onClick={() => go(walk.step - 1)}><Icon name="back" flip /> Back</button>
          {last
            ? <button className="btn btn-sm guide-next" type="button" onClick={() => setWalk({ on: false, step: 0 })}><Icon name="check" /> Finish</button>
            : <button className="btn btn-sm guide-next" type="button" onClick={() => go(walk.step + 1)}>Next <Icon name="arrow" flip /></button>}
          <button className="btn btn-sm guide-icon" type="button" aria-label="Open the presenter notes in a separate window" title="Presenter notes" onClick={openNotes}><Icon name="book" /></button>
          <button className="btn btn-sm guide-icon" type="button" aria-label="Minimise the guide" title="Minimise" onClick={() => setWalk({ small: true })}><Icon name="down" /></button>
          <button className="btn btn-sm guide-icon" type="button" aria-label="Leave the guided demo. You can resume it from the Demo page." title="Leave the demo" onClick={() => setWalk({ on: false })}><Icon name="x" /></button>
        </div>
      </div>
    </aside>
  );
}
