// Home: what the tool does, with Start and Continue immediately visible.
import { imageUrl, introFilm, rafeeqImage } from '../media.ts';
import { stepPath } from '../../shared/model.ts';
import { HeroCity } from '../components/HeroCity';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { CountUp, spotlight, useTilt } from '../components/Motion.tsx';
import { useApp } from '../state.tsx';
import { viewOf } from '../view.ts';

// Each stage, what it holds, and the first of its steps.
const STAGES: [string, string, number][] = [
  ['Solution and business', 'The AI solution, the tasks it changes and the human checkpoints.', 1],
  ['Change impact', 'What changes for people, how much, and what could hold them back.', 3],
  ['People and capability', 'Affected roles, target and current capability, and adoption needs.', 4],
  ['Learning design', 'Measurable objectives, learning and assessment modes, and the activity catalogue.', 8],
  ['Learning journey', 'The interactive journey for each role, and the reinforcement around it.', 11],
  ['Readiness and handoff', 'The evidence that would show readiness, design review, and one versioned package.', 13]
];

// The six AI agents of the authoring engine concept, as they appear on its floor.
const TEAM: [string, string][] = [['team-writer', 'Writer'], ['team-media', 'Media'], ['team-assessor', 'Assessment'], ['team-localiser', 'Arabic'], ['team-reviewer', 'Review'], ['team-producer', 'Production']];

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'route', title: 'An interactive learning journey', text: 'Milestones, modules, activities, prerequisites, branches and assessment gates on one canvas.' },
  { icon: 'eye', title: 'A learner preview', text: 'Walk the journey as a learner would. Progress and scores are simulated and labelled as such.' },
  { icon: 'grid', title: 'Capability targets by role', text: 'The role and its tasks set the target. Evidence of current level sets the gap. Unknown stays unknown.' },
  { icon: 'people', title: 'Adoption support, kept separate', text: 'Cohort evidence shapes coaching and reinforcement. It never changes the capability standard.' },
  { icon: 'warn', title: 'Nothing goes stale quietly', text: 'When an earlier decision changes, everything built on it is flagged for review with its values kept.' },
  { icon: 'file', title: 'A versioned handoff package', text: 'A journey manifest, the catalogue, matrices and a design document, all from one snapshot.' }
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
  const { initiatives, solutions: allSolutions, taxonomyRecord } = useApp();
  const solutions = allSolutions.filter(s => !s.data.archived);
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
                ? <Link className="btn btn-outline btn-lg" to={`/i/${latest.id}`} title={latest.data.name}>Continue your latest initiative</Link>
                : <Link className="btn btn-outline btn-lg" to="/dashboard">Open the dashboard</Link>}
              <Link className="btn btn-outline btn-lg hero-demo-btn" to="/demo"><Icon name="play" /> Watch the guided demo</Link>
            </div>
            <p className="caption faint hero-demo-note">The guided demo takes about 12 minutes and runs on synthetic data.</p>
          </div>
          <div className="pathway-stage">
            <div className="pathway city" ref={tilt} role="img" aria-label="Illustration of what the studio does, set in a city district. An AI solution arrives, the roles it touches are identified, a learning journey with stops to learn, practise and get support on the job is drawn for each role, and the journeys end at a checkpoint where the evidence of readiness is defined.">
              <span className="cap" aria-hidden="true">Illustration · from an AI solution to each role’s journey</span>
              <HeroCity />
            </div>
            <span className="float-chip a" aria-hidden="true"><Icon name="route" /> Fast-track branch when the target is already met</span>
            <span className="float-chip b" aria-hidden="true"><Icon name="check" /> Assessed against a rubric</span>
          </div>
        </div>
      </div>

      <section className="section band-dark film-band" aria-labelledby="film-title">
        <div className="wrap film-wrap">
          <div className="film-head" data-reveal>
            <span className="kicker">Watch first</span>
            <h2 className="heading-xl" id="film-title">See the whole studio in under a minute</h2>
          </div>
          <video className="video-frame" src={introFilm.src} poster={introFilm.poster} controls playsInline preload="metadata" data-reveal
            aria-label="Introduction video, about 55 seconds, with music and no speech. It opens on the number 15, for the fifteen steps from an AI solution to a learning journey. Four chapters follow, each over screens of the studio: it maps impact, it defines capability with a target for every role and the gaps to close, it designs journeys, and it runs production with six AI agents. It closes on the name of the studio." />
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <span className="kicker">How it works</span>
            <h2 className="heading-xl">One flow, from the AI solution to the learning journey</h2>
            <p className="muted">Every activity and assessment can be traced back to the task and the capability it supports.</p>
          </div>
          <ol className="stages">
            {STAGES.map(([name, text, n], i) => (
              <li key={name} data-reveal style={{ '--i': i } as React.CSSProperties}>
                <Link className="stage-link" to={latest ? stepPath(latest.id, n) : '/initiatives/new'}>
                  <i aria-hidden="true">{i + 1}</i>
                  <b>{name}</b><span>{text}</span>
                  <em>{latest ? 'Open this stage' : 'Start an initiative'} <Icon name="arrow" flip /></em>
                </Link>
              </li>
            ))}
          </ol>
          <p className="caption faint stages-note" data-reveal>{latest ? `Each stage opens in your latest initiative, ${latest.data.name}.` : 'No initiative exists yet, so each stage leads to starting one.'}</p>
        </div>
      </section>

      <div className="wrap">
        <dl className="facts facts-low" data-reveal>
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
            <span className="kicker">What you get</span>
            <h2 className="heading-xl">What the studio gives you</h2>
            <p className="muted"><Icon name="check" /> All six are in this build.</p>
          </div>
          <div className="grid-3">
            {FEATURES.map((f, i) => (
              <article className="card feature glow" key={f.title} data-reveal style={{ '--i': i % 3 } as React.CSSProperties} onPointerMove={spotlight}>
                <div className="tile"><Icon name={f.icon} /></div>
                <h3 className="heading-sm">{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section home-rafeeq" aria-labelledby="rafeeq-h">
        <div className="wrap home-split">
          <div className="home-rafeeq-pic" data-reveal><img src={rafeeqImage} alt="" width="220" height="220" loading="lazy" /></div>
          <div data-reveal>
            <span className="kicker">The assistant</span>
            <h2 className="heading-xl" id="rafeeq-h">Rafeeq suggests. A person decides.</h2>
            <p className="muted">Rafeeq is the studio's assistant. It points out what needs attention, drafts a journey from the objectives, reads a document you import and writes a first version of narration and Arabic text.</p>
            <ul className="home-points">
              <li><Icon name="check" /><span><b>Every suggestion explains itself.</b> It shows its reason, its source and what it assumed, with Accept, Edit and Dismiss.</span></li>
              <li><Icon name="check" /><span><b>The rules govern, not the model.</b> Targets, gaps and checks are worked out by fixed rules that anyone can read.</span></li>
              <li><Icon name="check" /><span><b>It is optional.</b> The whole studio works with AI switched off.</span></li>
            </ul>
          </div>
        </div>
      </section>

      <section className="section band-dark home-office" aria-labelledby="office-h">
        <div className="wrap home-split">
          <div data-reveal>
            <span className="kicker">After the handoff · a concept</span>
            <h2 className="heading-xl" id="office-h">A virtual office for building the assets</h2>
            <p>Every design ends with a work plan: each asset the journeys call for, and the standard it must meet. The authoring floor shows how a team of six AI agents would work through it, as a simulation. No engine is connected and nothing is produced.</p>
            <Link className="btn btn-light btn-lg" to={latest ? `/i/${latest.id}/authoring` : '/demo'}>{latest ? 'Open the authoring floor' : 'See it in the guided demo'} <Icon name="arrow" flip /></Link>
          </div>
          <ul className="home-team" data-reveal aria-label="The six AI agents on the authoring floor">
            {TEAM.map(([key, job]) => (
              <li key={key}><img src={imageUrl(key) ?? undefined} alt="" width="96" height="96" loading="lazy" /><b>{job}</b><span>AI agent</span></li>
            ))}
          </ul>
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
