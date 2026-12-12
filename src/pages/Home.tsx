// Home: what the tool does, with Start and Continue immediately visible.
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { useApp } from '../state.tsx';

const MILESTONES: [string, string, string?][] = [
  ['Understand', 'AI fundamentals and a responsible use scenario'],
  ['Prepare', 'Workflow demonstration and a verification job aid'],
  ['Apply', 'Sandbox review lab and output verification', 'Guided walkthrough blocked: DAP overlay not validated. Alternative: sandbox lab'],
  ['Demonstrate', 'Applied permit review, assessed against a rubric'],
  ['Reinforce', 'Supervisor coaching, checklist and peer clinic']
];

const STAGES: [string, string][] = [
  ['Discover', 'The AI solution, the tasks it changes and the human checkpoints.'],
  ['Diagnose', 'Affected roles, target and current capability, and adoption needs.'],
  ['Architect', 'Measurable objectives, with learning and assessment modes.'],
  ['Design', 'The activity catalogue, the journey and reinforcement.'],
  ['Validate', 'The evidence that would show readiness, then design review.'],
  ['Handover', 'One versioned package for the people who will deliver it.']
];

const FEATURES: { icon: IconName; title: string; text: string; built: boolean }[] = [
  { icon: 'route', title: 'An interactive learning journey', text: 'Milestones, modules, activities, prerequisites, branches and assessment gates on one canvas.', built: false },
  { icon: 'eye', title: 'A learner preview', text: 'Walk the journey as a learner would. Progress and scores are simulated and labelled as such.', built: false },
  { icon: 'grid', title: 'Capability targets by role', text: 'The role and its tasks set the target. Evidence of current level sets the gap. Unknown stays unknown.', built: true },
  { icon: 'people', title: 'Adoption support, kept separate', text: 'Cohort evidence shapes coaching and reinforcement. It never changes the capability standard.', built: true },
  { icon: 'shield', title: 'DAP dependencies in the open', text: 'A guided walkthrough is shown as blocked, with its alternative, until the overlay is validated for that exact task.', built: true },
  { icon: 'file', title: 'A versioned handoff package', text: 'A journey manifest, the catalogue, matrices and a design document, all from one snapshot.', built: false }
];

export function Home() {
  const { initiatives } = useApp();
  const latest = initiatives[0];
  return (
    <>
      <div className="hero">
        <div className="wrap">
          <div>
            <div className="rule" aria-hidden="true" />
            <h1 className="display-lg">From an AI solution's impact on work to a learning journey people can follow</h1>
            <p className="lede body-lg">A design studio for learning designers and change practitioners. Start from the tasks an AI solution changes, and end with what each role needs to learn, how they will practise, what support they need, and what evidence would show they are ready.</p>
            <div className="row">
              <Link className="btn btn-primary" to="/initiatives/new">Start a new initiative <Icon name="arrow" flip /></Link>
              {latest
                ? <Link className="btn btn-outline" to={`/i/${latest.id}`}>Continue: {latest.data.name}</Link>
                : <Link className="btn btn-outline" to="/dashboard">Open the dashboard</Link>}
            </div>
          </div>
          <div className="pathway" aria-label="Illustrative learning journey for the Permit & Licensing Agent">
            <span className="cap">Illustrative journey · Licensing Officer</span>
            <ol>
              {MILESTONES.map(([title, text, blocked], i) => (
                <li key={title}>
                  <span aria-hidden="true">{i + 1}</span>
                  <div>
                    <b>{title}</b>
                    <small>{text}</small>
                    {blocked && <div><em><Icon name="lock" /> {blocked}</em></div>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <h2 className="heading-lg">Six stages, fifteen steps</h2>
            <p className="muted">Every activity and assessment can be traced back to the task and the capability it supports.</p>
          </div>
          <ol className="stages">
            {STAGES.map(([name, text]) => <li key={name}><b>{name}</b><span>{text}</span></li>)}
          </ol>
        </div>
      </section>

      <section className="section band">
        <div className="wrap split">
          <div>
            <h2 className="heading-lg">Introduction video</h2>
            <p className="muted" style={{ marginBlockStart: 8 }}>A short walk through the studio, from choosing an AI solution to handing over the design.</p>
          </div>
          <div className="video-slot" role="img" aria-label="Placeholder for the introduction video">
            <Icon name="play" />
            <b className="label">The introduction video is not ready yet</b>
            <span className="body-sm">It will play here once it has been produced.</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <h2 className="heading-lg">What the studio gives you</h2>
            <p className="muted">This is an early build. Each item says whether it is available now.</p>
          </div>
          <div className="grid-3">
            {FEATURES.map(f => (
              <article className="card feature" key={f.title}>
                <div className="tile"><Icon name={f.icon} /></div>
                <h3 className="heading-sm">{f.title}</h3>
                <p>{f.text}</p>
                {f.built
                  ? <span className="tag"><Icon name="check" /> In this build, as rules and sample data</span>
                  : <span className="tag neutral"><Icon name="progress" /> Not built yet</span>}
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
