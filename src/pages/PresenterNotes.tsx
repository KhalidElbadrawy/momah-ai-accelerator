// The presenter's notes for the guided demo, in a window of their own. The room sees the main
// window and its strip; this window is for the presenter's screen or phone. It follows the demo
// when the two are in the same browser, and Next and Back here move the main window too.
import { useEffect } from 'react';
import { Icon } from '../components/Icon.tsx';
import { ANSWER_PARTS, WALKS, setWalk, useWalk } from '../demo/walk.ts';

export function PresenterNotes() {
  const walk = useWalk();
  const WALK = WALKS[walk.kind].steps;
  const step = WALK[walk.step], next = WALK[walk.step + 1];
  useEffect(() => { const t = document.title; document.title = 'Presenter notes · Guided demo'; return () => { document.title = t; }; }, []);
  const go = (k: number) => setWalk({ step: Math.min(Math.max(0, k), WALK.length - 1) });
  // A new step starts at the top, where the note to read is.
  useEffect(() => { window.scrollTo(0, 0); }, [walk.step]);

  return (
    <main className="pn" id="main">
      <header className="pn-head">
        <h1>Presenter notes · {WALKS[walk.kind].name}</h1>
        <p>For your eyes only. Keep this window off the shared screen.</p>
      </header>

      <section className="pn-now" aria-live="polite" aria-atomic="true" aria-label="The current step">
        <p className="pn-where"><span>{step.stage}</span><span>Step {walk.step + 1} of {WALK.length}</span></p>
        <h2>{step.title}</h2>
        {step.answer && <p className="pn-answer"><Icon name="flag" /> {step.answer === 4 ? 'The question is answered here.' : `Answer, part ${step.answer} of 3: ${ANSWER_PARTS[step.answer - 1].toLowerCase()}.`}</p>}
        <p className="pn-say">{step.notice}</p>
        <p className="pn-room"><b>The room reads:</b> {step.show}</p>
        {(step.press || step.more || step.fill) && <p className="pn-room"><b>Buttons on the strip:</b> {[...(step.empty ? [step.empty.label] : []), ...(step.fill ? ['Fill in the data'] : []), ...(step.press ?? []).map(a => a.label), ...(step.more ? [step.more.label] : [])].join(' · ')}{step.fill && step.press ? '. The last ones appear once the data is filled in.' : ''}</p>}
        {next && <p className="pn-next"><b>Next:</b> {next.title}</p>}
      </section>

      <div className="pn-acts">
        <button className="btn btn-outline" type="button" disabled={walk.step === 0} onClick={() => go(walk.step - 1)}><Icon name="back" flip /> Back</button>
        <button className="btn btn-primary" type="button" disabled={!next} onClick={() => go(walk.step + 1)}>Next <Icon name="arrow" flip /></button>
      </div>
      <p className="pn-status" role="status">{walk.on
        ? 'The demo is running. Next and Back here also move the main window when it is open in this browser.'
        : 'The demo is not running in this browser. You can still read the notes here, for example on a phone, and step through them yourself.'}</p>

      <section aria-labelledby="pn-all-h">
        <h2 id="pn-all-h" className="pn-all-h">All steps</h2>
        <ol className="pn-all">
          {WALK.map((s, k) => (
            <li key={s.id} id={`pn-${k}`} className={k === walk.step ? 'on' : undefined} aria-current={k === walk.step ? 'step' : undefined}>
              <button type="button" onClick={() => go(k)}><span>{k + 1}</span><b>{s.title}</b></button>
              <p>{s.notice}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
