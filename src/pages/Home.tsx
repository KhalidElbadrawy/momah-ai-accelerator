// Home: what the tool does, with Start and Continue immediately visible.
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { CountUp, spotlight, useTilt } from '../components/Motion.tsx';
import { useApp } from '../state.tsx';
import { viewOf } from '../view.ts';

const MILESTONES: [string, string, string?][] = [
  ['Understand', 'AI fundamentals and a responsible use scenario'],
  ['Prepare', 'Workflow demonstration and a verification job aid'],
  ['Apply', 'Sandbox review lab and output verification'],
  ['Demonstrate', 'Applied permit review, assessed against a rubric'],
  ['Reinforce', 'Supervisor coaching, checklist and peer clinic']
];

const STAGES: [string, string][] = [
  ['Solution and business', 'The AI solution, the tasks it changes and the human checkpoints.'],
  ['Change impact', 'What changes for people, how much, and what could hold them back.'],
  ['People and capability', 'Affected roles, target and current capability, and adoption needs.'],
  ['Learning design', 'Measurable objectives, learning and assessment modes, and the activity catalogue.'],
  ['Learning journey', 'The interactive journey for each role, and the reinforcement around it.'],
  ['Readiness and handoff', 'The evidence that would show readiness, design review, and one versioned package.']
];

const FEATURES: { icon: IconName; title: string; text: string; built: boolean }[] = [
  { icon: 'route', title: 'An interactive learning journey', text: 'Milestones, modules, activities, prerequisites, branches and assessment gates on one canvas.', built: true },
  { icon: 'eye', title: 'A learner preview', text: 'Walk the journey as a learner would. Progress and scores are simulated and labelled as such.', built: true },
  { icon: 'grid', title: 'Capability targets by role', text: 'The role and its tasks set the target. Evidence of current level sets the gap. Unknown stays unknown.', built: true },
  { icon: 'people', title: 'Adoption support, kept separate', text: 'Cohort evidence shapes coaching and reinforcement. It never changes the capability standard.', built: true },
  { icon: 'warn', title: 'Nothing goes stale quietly', text: 'When an earlier decision changes, everything built on it is flagged for review with its values kept.', built: true },
  { icon: 'file', title: 'A versioned handoff package', text: 'A journey manifest, the catalogue, matrices and a design document, all from one snapshot.', built: true }
];

// The headline arrives word by word. The words stay ordinary text, so it reads the same to
// assistive technology and to search.
const HEAD_PLAIN = "From an AI solution's impact on work to";
const HEAD_ACCENT = 'a learning journey people can follow';
function Headline() {
  const plain = HEAD_PLAIN.split(' '), accent = HEAD_ACCENT.split(' ');
  return (
    <h1 className="display-lg">
      {plain.map((w, i) => <span key={i}><span className="w" style={{ '--i': i } as React.CSSProperties}>{w}</span> </span>)}
      {accent.map((w, i) => <span key={`a${i}`}><span className="w accent" style={{ '--i': plain.length + i } as React.CSSProperties}>{w}</span>{i < accent.length - 1 ? ' ' : ''}</span>)}
    </h1>
  );
}

export function Home() {
  const { initiatives, solutions, taxonomyRecord } = useApp();
  const latest = initiatives[0];
  // The strip under the hero shows the state of the work, and each figure leads to where it is handled.
  const views = initiatives.map(r => viewOf(r, solutions, taxonomyRecord));
  const done = views.filter(v => !v.progress.current).length;
  const blockers = views.reduce((n, v) => n + v.progress.blockers.length, 0);
  const packages = initiatives.reduce((n, r) => n + r.data.packages.length, 0);
  const plural = (n: number, one: string, many = `${one}s`) => n === 1 ? one : many;
  const FACTS: [number, string, string, string][] = [
    [solutions.length, plural(solutions.length, 'AI solution'), solutions.length ? 'set up and ready to design for' : 'add the first one to begin', solutions.length ? '/solutions' : '/solutions?add=1'],
    [initiatives.length, plural(initiatives.length, 'Initiative'), initiatives.length ? `${initiatives.length - done} in progress · ${done} complete` : 'start one from a solution', initiatives.length ? '/dashboard' : '/initiatives/new'],
    [blockers, plural(blockers, 'Blocker'), blockers ? 'to resolve before handoff' : 'nothing is holding a design back', '/dashboard'],
    [packages, plural(packages, 'Design package'), packages ? 'generated for handoff' : 'none generated yet', '/packages']
  ];
  const tilt = useTilt<HTMLDivElement>(4);
  return (
    <>
      <div className="hero">
        <div className="hero-bg" aria-hidden="true"><i /><i /></div>
        <div className="wrap">
          <div className="hero-copy">
            <span className="eyebrow"><span className="pulse" aria-hidden="true" /> Design studio for AI capability and adoption</span>
            <Headline />
            <p className="lede body-lg">A design studio for learning designers and change practitioners. Start from the tasks an AI solution changes, and end with what each role needs to learn, how they will practise, what support they need, and what evidence would show they are ready.</p>
            <div className="row hero-actions">
              <Link className="btn btn-primary btn-lg" to="/initiatives/new">Start an initiative <Icon name="arrow" flip /></Link>
              {latest
                ? <Link className="btn btn-outline btn-lg" to={`/i/${latest.id}`}>Continue: {latest.data.name}</Link>
                : <Link className="btn btn-outline btn-lg" to="/dashboard">Open the dashboard</Link>}
            </div>
          </div>
          <div className="pathway-stage">
            <div className="pathway" ref={tilt} aria-label="Illustrative learning journey for the Permit & Licensing Agent">
              <span className="cap">Illustrative journey · Licensing Officer</span>
              <ol>
                {MILESTONES.map(([title, text, blocked], i) => (
                  <li key={title} style={{ '--i': i } as React.CSSProperties}>
                    <span aria-hidden="true">{i + 1}</span>
                    <div>
                      <b>{title}</b>
                      <small>{text}</small>
                      {blocked && <div><em><Icon name="lock" /> {blocked}</em></div>}
                    </div>
                  </li>
                ))}
              </ol>
              <span className="comet" aria-hidden="true"><i /></span>
            </div>
            <span className="float-chip a" aria-hidden="true"><Icon name="route" /> Fast-track branch when the target is already met</span>
            <span className="float-chip b" aria-hidden="true"><Icon name="check" /> Assessed against a rubric</span>
          </div>
        </div>
      </div>

      <div className="wrap">
        <dl className="facts" data-reveal>
          {FACTS.map(([n, label, note, to]) => (
            <div key={to + label}>
              <dt><CountUp to={n} /></dt>
              <dd><Link to={to}><b>{label}</b></Link><span>{note}</span></dd>
            </div>
          ))}
        </dl>
      </div>

      <section className="section">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <span className="kicker">How it works</span>
            <h2 className="heading-xl">One flow, from the AI solution to the learning journey</h2>
            <p className="muted">Every activity and assessment can be traced back to the task and the capability it supports.</p>
          </div>
          <ol className="stages">
            {STAGES.map(([name, text], i) => (
              <li key={name} data-reveal style={{ '--i': i } as React.CSSProperties}>
                <i aria-hidden="true">{i + 1}</i>
                <b>{name}</b><span>{text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section band-dark">
        <div className="wrap split">
          <div data-reveal>
            <span className="kicker">Two-minute tour</span>
            <h2 className="heading-xl">Introduction video</h2>
            <p>A short walk through the studio, from choosing an AI solution to handing over the design.</p>
          </div>
          <div className="video-slot" role="img" aria-label="Placeholder for the introduction video" data-reveal>
            <span className="play"><Icon name="play" /></span>
            <b className="label">The introduction video is not ready yet</b>
            <span className="body-sm">It will play here once it has been produced.</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <span className="kicker">What you get</span>
            <h2 className="heading-xl">What the studio gives you</h2>
            <p className="muted">This is an early build. Each item says whether it is available now.</p>
          </div>
          <div className="grid-3">
            {FEATURES.map((f, i) => (
              <article className="card feature glow" key={f.title} data-reveal style={{ '--i': i % 3 } as React.CSSProperties} onPointerMove={spotlight}>
                <div className="tile"><Icon name={f.icon} /></div>
                <h3 className="heading-sm">{f.title}</h3>
                <p>{f.text}</p>
                {f.built
                  ? <span className="tag"><Icon name="check" /> In this build</span>
                  : <span className="tag neutral"><Icon name="progress" /> Not built yet</span>}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section cta-wrap">
        <div className="wrap">
          <div className="cta" data-reveal>
            <div>
              <h2 className="heading-xl">Start from the work the AI solution changes</h2>
              <p>Choose a solution, name the tasks it changes, and the studio walks you through the rest. A sample initiative for the Permit &amp; Licensing Agent is ready to explore.</p>
            </div>
            <Link className="btn btn-light btn-lg" to="/initiatives/new">Start an initiative <Icon name="arrow" flip /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
