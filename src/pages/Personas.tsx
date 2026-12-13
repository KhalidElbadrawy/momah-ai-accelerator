// Adoption personas: who they are, a day with the tool, what helps, and the pulse survey that
// places a person in one. Open to everyone to read; the wording and the survey are edited in
// Settings. The "Try it" survey is a simulation: nothing is recorded.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { personaImage } from '../components/Adoption.tsx';
import { useReveal } from '../components/Motion.tsx';
import { EditInSettings, OnThisPage, useHashTarget, type PageItem } from '../components/GuideParts.tsx';
import { useApp } from '../state.tsx';
import { SEGMENT_IDS, type SegmentId } from '../../shared/model.ts';
import { DIMENSIONS, DIMENSION_NAMES, SCALE, pulsePersona, unreachablePersonas, type AdoptionModel, type Dimension } from '../../shared/adoption.ts';

// The adoption curve: openness first, then use, then advocacy. Four stops along one line.
const CURVE = 'M 24 104 C 240 104, 330 96, 500 62 S 800 16, 976 16';
const STOPS = [0.05, 0.36, 0.66, 0.96];

function Curve({ model, active, progress, onPick, compact = false }: { model: AdoptionModel; active: number; progress?: number; onPick?: (i: number) => void; compact?: boolean }) {
  const path = useRef<SVGPathElement>(null);
  const reduce = useReducedMotion();
  const [pts, setPts] = useState<{ x: number; y: number }[]>([]);
  const [len, setLen] = useState(0);
  useEffect(() => {
    const p = path.current; if (!p) return;
    const l = p.getTotalLength();
    setLen(l); setPts(STOPS.map(t => { const q = p.getPointAtLength(t * l); return { x: q.x, y: q.y }; }));
  }, []);
  const at = progress ?? STOPS[active];
  const m = path.current && len && Number.isFinite(at) ? path.current.getPointAtLength(Math.max(0, Math.min(1, at)) * len) : null;
  return (
    <div className={compact ? 'curve compact' : 'curve'}>
      <svg viewBox="0 0 1000 128" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs><linearGradient id={compact ? 'cg-c' : 'cg'} x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#5b7a86" /><stop offset=".45" stopColor="#0f8f8a" /><stop offset="1" stopColor="#88b925" /></linearGradient></defs>
        <path d={CURVE} className="curve-track" />
        <motion.path ref={path} d={CURVE} className="curve-line" stroke={`url(#${compact ? 'cg-c' : 'cg'})`} vectorEffect="non-scaling-stroke"
          initial={reduce || compact ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: [0.77, 0, 0.175, 1] }} />
      </svg>
      {m && <span className="curve-marker" style={{ left: `${m.x / 10}%`, top: `${m.y / 1.28}%` }} aria-hidden="true" />}
      <ol>
        {SEGMENT_IDS.map((s, i) => (
          <li key={s} className={`p-${s}${i === active ? ' on' : ''}`} style={pts[i] ? { left: `${pts[i].x / 10}%`, top: `${pts[i].y / 1.28}%` } : undefined}>
            {onPick
              ? <button type="button" aria-current={i === active ? 'step' : undefined} onClick={() => onPick(i)}><i aria-hidden="true">{i + 1}</i><span>{model.personas[s].name}</span></button>
              : <span><i aria-hidden="true">{i + 1}</i><span>{model.personas[s].name}</span></span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function PersonasPage() { return <Ready><Personas /></Ready>; }
export function Personas() {
  const { adoption } = useApp();
  const root = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [view, setView] = useState<'story' | 'compare'>('story');
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(STOPS[0]);
  useReveal(root);

  const { scrollYProgress } = useScroll({ target: story, offset: ['start 0.55', 'end 0.55'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 });
  useMotionValueEvent(reduce ? scrollYProgress : smooth, 'change', v => {
    const t = Math.max(0, Math.min(1, v));
    // The marker sits on a stop while that persona's section is in the middle of the screen.
    const x = Math.max(0, Math.min(3, t * 4 - 0.5)), i = Math.floor(x), j = Math.min(3, i + 1);
    setProgress(STOPS[i] + (x - i) * (STOPS[j] - STOPS[i]));
    setActive(Math.min(3, Math.floor(t * 4)));
  });
  useHashTarget();
  const page: PageItem[] = [
    ...SEGMENT_IDS.map(s => ({ id: `persona-${s}`, label: adoption.personas[s].name })),
    { id: 'survey', label: 'Try the pulse survey' },
    { id: 'scoring', label: 'How the answers are scored' },
    { id: 'pz-used', label: 'Where personas are used' }
  ];
  const go = (i: number) => {
    setView('story');
    requestAnimationFrame(() => document.getElementById(`persona-${SEGMENT_IDS[i]}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }));
  };

  return (
    <div className="personas" ref={root}>
      <section className="pz-hero">
        <div className="pz-hero-bg" aria-hidden="true"><i /><i /></div>
        <div className="wrap">
          <span className="kicker">Guides</span>
          <h1>Adoption personas</h1>
          <p className="pz-sub">Four ways people meet a new AI solution</p>
          <p>A persona describes the support a person needs to adopt the solution. It is found from evidence, the pulse survey or the change team's assessment, never from a job title. A role decides which journey someone follows. A persona decides which support they get inside it.</p>
          <div className="row">
            <a className="btn btn-primary" href="#survey"><Icon name="target" /> Try the pulse survey</a>
            <EditInSettings to="/settings/personas" />
          </div>
          <p className="guide-status"><span className="tag neutral"><Icon name="layers" /> Version {adoption.version} · working definitions</span><span className="caption">One set for the whole ministry</span></p>
          <OnThisPage className="inline dark" items={page} before={id => { if (id.startsWith('persona-')) setView('story'); }} />
          <Curve model={adoption} active={-1} onPick={go} />
          <div className="pz-axis" aria-hidden="true"><span>Openness</span><span>Use and confidence</span><span>Advocacy</span></div>
        </div>
      </section>

      <div className="pz-rail">
        <div className="wrap">
          <Curve model={adoption} active={view === 'story' ? active : -1} progress={view === 'story' ? progress : undefined} onPick={go} compact />
          <div className="pz-rail-tools">
          <div className="seg" role="group" aria-label="How to read the personas">
            <button type="button" aria-pressed={view === 'story'} onClick={() => setView('story')}><Icon name="book" /> Story</button>
            <button type="button" aria-pressed={view === 'compare'} onClick={() => setView('compare')}><Icon name="grid" /> Compare</button>
          </div>
          <a className="pz-jump" href="#survey"><Icon name="target" /> Survey</a>
          </div>
        </div>
      </div>

      {view === 'story' ? (
        <div className="pz-story" ref={story}>
          {SEGMENT_IDS.map((s, i) => <Scene key={s} id={s} n={i} model={adoption} />)}
        </div>
      ) : <Compare model={adoption} />}

      <Survey model={adoption} />

      <section className="wrap pz-foot" id="pz-used">
        <div className="alert info" role="note"><Icon name="info" /><div><b>Where personas are used in a design</b>The change team records the mix of personas for each cohort in “Adoption needs”. Each journey then carries a support track per persona. The studio does not place named people: the handoff package states the rule the learning platform follows at launch. The wording here and the survey are edited in <Link to="/settings/personas">Settings</Link>.</div></div>
      </section>
    </div>
  );
}

function Scene({ id, n, model }: { id: SegmentId; n: number; model: AdoptionModel }) {
  const p = model.personas[id];
  return (
    <section className={`pz-scene p-${id}${n % 2 ? ' flip' : ''}`} id={`persona-${id}`} aria-labelledby={`pz-${id}`}>
      <div className="wrap">
        <div className="pz-top">
          <figure className="pz-art" data-reveal>
            <img src={personaImage(id)} alt="" loading={n ? 'lazy' : undefined} width={1024} height={576} />
            <span className="pz-glow" aria-hidden="true"><i /><i /><i /></span>
            <figcaption>Illustrative picture</figcaption>
          </figure>
          <div className="pz-intro" data-reveal style={{ '--i': 1 } as React.CSSProperties}>
            <span className="pz-num" aria-hidden="true">{n + 1}</span>
            <span className="kicker">Persona {n + 1} of 4</span>
            <h2 id={`pz-${id}`}>{p.name}</h2>
            <p className="pz-tag">{p.tagline}</p>
            <p>{p.who}</p>
            <ul className="pz-says" aria-label="What they say">{p.says.map(q => <li key={q}>{q}</li>)}</ul>
          </div>
        </div>

        {p.day.length > 0 && (
          <div className="pz-day" data-reveal>
            <h3><Icon name="clock" /> A day with the tool</h3>
            <ol>{p.day.map((d, i) => <li key={i} style={{ '--i': i } as React.CSSProperties}><time>{d.time}</time><span>{d.text}</span></li>)}</ol>
          </div>
        )}

        <div className="pz-cols">
          <div className="pz-col" data-reveal><h3><Icon name="eye" /> Signals to look for</h3><ul>{p.signals.map(x => <li key={x}>{x}</li>)}</ul></div>
          <div className="pz-col good" data-reveal style={{ '--i': 1 } as React.CSSProperties}><h3><Icon name="check" /> What helps</h3><ul>{p.helps.map(x => <li key={x}>{x}</li>)}</ul></div>
          <div className="pz-col bad" data-reveal style={{ '--i': 2 } as React.CSSProperties}><h3><Icon name="error" /> What backfires</h3><ul>{p.backfires.map(x => <li key={x}>{x}</li>)}</ul></div>
        </div>
        <p className="pz-next" data-reveal><Icon name="arrow" flip /><span><b>Where they go next.</b> {p.next}</span></p>
      </div>
    </section>
  );
}

export function Compare({ model }: { model: AdoptionModel }) {
  const rows: [string, (s: SegmentId) => React.ReactNode][] = [
    ['Who they are', s => model.personas[s].who],
    ['What they say', s => <ul>{model.personas[s].says.map(x => <li key={x}>{x}</li>)}</ul>],
    ['Signals', s => <ul>{model.personas[s].signals.map(x => <li key={x}>{x}</li>)}</ul>],
    ['What helps', s => <ul>{model.personas[s].helps.map(x => <li key={x}>{x}</li>)}</ul>],
    ['What backfires', s => <ul>{model.personas[s].backfires.map(x => <li key={x}>{x}</li>)}</ul>],
    ['Where they go next', s => model.personas[s].next]
  ];
  return (
    <section className="wrap pz-compare" aria-label="The four personas side by side">
      <div className="table-scroll" tabIndex={0} role="region" aria-label="The four personas compared">
        <table>
          <caption className="sr-only">The four adoption personas compared</caption>
          <thead><tr><td />{SEGMENT_IDS.map((s, i) => <th scope="col" key={s} className={`p-${s}`}><img src={personaImage(s)} alt="" loading="lazy" /><span><small>Persona {i + 1}</small>{model.personas[s].name}</span><em>{model.personas[s].tagline}</em></th>)}</tr></thead>
          <tbody>{rows.map(([label, cell]) => <tr key={label}><th scope="row">{label}</th>{SEGMENT_IDS.map(s => <td key={s} data-label={model.personas[s].name}>{cell(s)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

// Example answers that land in each persona with the starting cut-offs, to show how scoring works.
const EXAMPLES: Record<SegmentId, Record<Dimension, number>> = {
  skeptics: { openness: 2, use: 2, advocacy: 1 }, learners: { openness: 4, use: 2, advocacy: 2 },
  practitioners: { openness: 4, use: 4, advocacy: 3 }, roleModels: { openness: 5, use: 5, advocacy: 5 }
};

function Survey({ model }: { model: AdoptionModel }) {
  const { survey } = model;
  const [answers, setAnswers] = useState<Record<string, number | undefined>>({});
  const result = useMemo(() => pulsePersona(survey, answers), [survey, answers]);
  const unreachable = useMemo(() => unreachablePersonas(survey), [survey]);
  const answered = survey.questions.filter(q => typeof answers[q.id] === 'number').length;
  const persona = result.persona === 'unassessed' ? null : result.persona;
  return (
    <section className="pz-survey" id="survey" aria-labelledby="survey-h">
      <div className="wrap">
        <div className="pz-survey-head">
          <div>
            <span className="kicker">Adoption pulse survey · version {model.version}</span>
            <h2 id="survey-h">Try the survey</h2>
            <p>{survey.questions.length} statements, each answered from 1 to 5. The same statements serve the change team's group assessment and the pulse each learner answers when the learning is launched.</p>
          </div>
          <span className="tag info"><Icon name="eye" /> Simulation: nothing is recorded</span>
        </div>
        {unreachable.length > 0 && <div className="alert warn" role="alert"><Icon name="warn" /><div><b>A persona cannot be reached</b>With the current cut-offs no set of answers gives: {unreachable.map(s => model.personas[s].name).join(', ')}. Change the cut-offs in <Link to="/settings/personas">Settings</Link>.</div></div>}

        <div className="pz-survey-grid">
          <div className="pz-questions">
            <div className="row pz-examples">
              <span className="body-sm muted">Fill in an example:</span>
              {SEGMENT_IDS.map(s => <button key={s} type="button" className="pick" onClick={() => setAnswers(Object.fromEntries(survey.questions.map(q => [q.id, EXAMPLES[s][q.dimension]])))}>{model.personas[s].name}</button>)}
              <button type="button" className="btn btn-ghost btn-sm" disabled={answered === 0} onClick={() => setAnswers({})}><Icon name="refresh" /> Clear</button>
            </div>
            <ol>
              {survey.questions.map((q, i) => (
                <li key={q.id}>
                  <fieldset>
                    <legend><span className="pz-qn" aria-hidden="true">{i + 1}</span>{q.text}<small>{DIMENSION_NAMES[q.dimension]}</small></legend>
                    <div className="pz-scale">
                      {SCALE.map((word, v) => (
                        <label key={v} className={answers[q.id] === v + 1 ? 'on' : ''}>
                          <input type="radio" className="sr-only" name={`pulse-${q.id}`} checked={answers[q.id] === v + 1} onChange={() => setAnswers(a => ({ ...a, [q.id]: v + 1 }))} />
                          <b aria-hidden="true">{v + 1}</b><span className="sr-only">{v + 1}, {word}</span>
                        </label>
                      ))}
                    </div>
                    <div className="pz-ends" aria-hidden="true"><span>{SCALE[0]}</span><span>{SCALE[4]}</span></div>
                  </fieldset>
                </li>
              ))}
            </ol>
          </div>

          <aside className={`pz-result${persona ? ` p-${persona}` : ''}`} aria-live="polite" aria-label="Result">
            {persona ? <img src={personaImage(persona)} alt="" /> : <div className="pz-result-empty"><Icon name="target" /></div>}
            <div className="pz-result-body">
              <span className="caption">Simulated result · {answered} of {survey.questions.length} answered</span>
              <h3>{persona ? model.personas[persona].name : 'Unassessed'}</h3>
              <p>{result.reason}</p>
              <dl>
                {DIMENSIONS.map(d => { const v = result.scores[d], cut = survey.cutoffs[d]; return (
                  <div key={d}>
                    <dt>{DIMENSION_NAMES[d]}</dt>
                    <dd>
                      <span className="pz-meter" aria-hidden="true"><i style={{ transform: `scaleX(${v === null ? 0 : (v - 1) / 4})` }} /><u style={{ left: `${(cut - 1) * 25}%` }} /></span>
                      <span>{v === null ? 'Incomplete' : `${v.toFixed(1)} · ${v >= cut ? 'at or above' : 'below'} the cut-off of ${cut}`}</span>
                    </dd>
                  </div>
                ); })}
              </dl>
              {persona && <a className="btn btn-outline btn-sm" href={`#persona-${persona}`}>Read about {model.personas[persona].name} <Icon name="arrow" flip /></a>}
            </div>
          </aside>
        </div>

        <div className="pz-rubric" id="scoring">
          <h3>How the answers are scored</h3>
          <ol>
            <li><b>Any statement unanswered</b><span>No persona is assigned. The learner gets the core journey with standard support.</span></li>
            <li><b>Openness below {survey.cutoffs.openness}</b><span>{model.personas.skeptics.name}</span></li>
            <li><b>Open, and use and confidence below {survey.cutoffs.use}</b><span>{model.personas.learners.name}</span></li>
            <li><b>Open and using, advocacy below {survey.cutoffs.advocacy}</b><span>{model.personas.practitioners.name}</span></li>
            <li><b>Open and using, advocacy {survey.cutoffs.advocacy} or more</b><span>{model.personas.roleModels.name}</span></li>
          </ol>
          <p className="body-sm faint">The cut-offs are starting values, not validated thresholds. Tune them in Settings once real answers are in; each change makes a new version and earlier versions are kept.</p>
        </div>
      </div>
    </section>
  );
}
