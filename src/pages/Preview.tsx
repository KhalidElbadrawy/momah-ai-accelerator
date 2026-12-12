// The learner preview: the journey as a learner would meet it. Progress, passes and prior
// proficiency are simulated on this screen only; nothing is recorded and nobody is enrolled.
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Missing, useInit } from '../components/InitFrame.tsx';
import { Cover } from '../components/Cover.tsx';
import { AudioPlayer } from '../components/AudioPlayer.tsx';
import { Ring } from '../components/Motion.tsx';
import { useApp, useTaxonomy } from '../state.tsx';
import { personaImage } from '../components/Adoption.tsx';
import { SEGMENT_IDS, type Journey, type SegmentId } from '../../shared/model.ts';
import { timingName, trackOf, type AdoptionModel } from '../../shared/adoption.ts';
import { arabicCount, confirmedArabic } from '../../shared/assist.ts';
import { audioUrl, modalityCover, pathFilm } from '../media.ts';
import { KIND_ICON } from './Journeys.tsx';
import { emptySim, simulate, type NodeStatus, type SimState } from '../../shared/rules/preview.ts';
import { journeyDuration } from '../../shared/rules/graph.ts';
import { MODALITY_NAMES, NODE_KIND_NAMES, minutes } from '../../shared/names.ts';
import { domainName } from '../../shared/taxonomy.ts';

const STATUS: Record<NodeStatus, { icon: IconName; word: string }> = {
  done: { icon: 'check', word: 'Completed' }, available: { icon: 'circle', word: 'Open' }, locked: { icon: 'lock', word: 'Locked' },
  blocked: { icon: 'lock', word: 'Not available yet' }, bypassed: { icon: 'branch', word: 'Optional on your fast track' }
};

type Stage = { type: 'welcome' } | { type: 'milestone'; id: string } | { type: 'node'; id: string } | { type: 'finish' };

export function PreviewPage() { return <Ready><Preview /></Ready>; }
function Preview() {
  const { view, init } = useInit();
  const { jid } = useParams();
  const taxonomy = useTaxonomy(init);
  const reduce = useReducedMotion();
  const [sim, setSim] = useState<SimState>(emptySim);
  const [stage, setStage] = useState<Stage>({ type: 'welcome' });
  const [menu, setMenu] = useState(false);
  // The journey's own text in Arabic, where a person has confirmed it. Anything else stays in English.
  const [arabic, setArabic] = useState(false);
  const jr = init?.journeys.find(j => j.id === jid);
  const ar = useMemo(() => jr ? confirmedArabic(jr) : {}, [jr]);
  const tx = (key: string, en: string | undefined): ReactNode => arabic && ar[key] ? <span lang="ar" dir="rtl" className="lp-ar">{ar[key]}</span> : en;
  const { adoption } = useApp();
  const [persona, setPersona] = useState<SegmentId | ''>('');
  const journey = init?.journeys.find(j => j.id === jid);
  const p = useMemo(() => journey && init ? simulate(journey, init.dap, sim) : null, [journey, init, sim]);
  if (!view || !init) return <Missing />;
  if (!journey || !p) return <div className="wrap page"><div className="state" role="alert"><Icon name="search" /><h1 className="heading-sm">This journey could not be found</h1><Link className="btn btn-primary" to={`/i/${init.id}/journeys`}>All journeys</Link></div></div>;

  const back = `/i/${init.id}/journeys/${journey.id}`;
  const branchDomains = [...new Set(journey.edges.flatMap(e => e.kind === 'branch' && e.condition.type === 'proficiencyMeetsTarget' ? [e.condition.domainId] : []))];
  const d = journeyDuration(journey);
  const open = (s: Stage) => { setStage(s); setMenu(false); window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); };
  const complete = (id: string) => {
    const next = { ...sim, done: [...new Set([...sim.done, id])], failed: sim.failed.filter(x => x !== id) };
    setSim(next);
    if (simulate(journey, init.dap, next).complete && !p.complete) open({ type: 'finish' });
  };
  const undo = (id: string) => setSim(s => ({ ...s, done: s.done.filter(x => x !== id) }));
  const fail = (id: string) => setSim(s => ({ ...s, failed: [...new Set([...s.failed, id])] }));
  const idx = stage.type === 'node' ? p.order.indexOf(stage.id) : -1;
  const pct = p.mandatoryTotal ? Math.round(100 * p.mandatoryDone / p.mandatoryTotal) : 0;
  const stageKey = stage.type === 'node' || stage.type === 'milestone' ? stage.id : stage.type;

  return (
    <div className="lp">
      <div className="lp-banner" role="note">
        <div className="wrap">
          <span className="lp-sim"><Icon name="eye" /> <b>Learner preview.</b> Progress, scores and prior proficiency on this screen are simulated. Nothing is recorded and no one is enrolled.</span>
          <span className="row">
            {Object.keys(ar).length > 0 && <button className="btn btn-sm lp-btn" type="button" aria-pressed={arabic} onClick={() => setArabic(a => !a)} title="Shows the confirmed Arabic for the journey's own text. The screen's buttons and labels stay in English, and so does recorded narration."><Icon name="book" /> {arabic ? 'Show English' : `Show Arabic (${Object.keys(ar).length} of ${arabicCount(journey).total} lines confirmed)`}</button>}
            <button className="btn btn-sm lp-btn" type="button" onClick={() => { setSim(emptySim()); open({ type: 'welcome' }); }}><Icon name="refresh" /> Reset</button>
            <Link className="btn btn-sm lp-btn" to={back}><Icon name="back" flip /> Back to the builder</Link>
          </span>
        </div>
      </div>

      <div className="wrap lp-grid">
        <aside className={menu ? 'lp-side open' : 'lp-side'} aria-label="Your path">
          <button className="lp-side-toggle" type="button" aria-expanded={menu} onClick={() => setMenu(m => !m)}><Icon name="route" /> Your path · {pct}% <Icon name="chevron" /></button>
          <div className="lp-side-in">
            <div className="lp-progress">
              <Ring value={p.mandatoryDone} total={p.mandatoryTotal} size={64} />
              <div><b>{pct}% of mandatory items</b><span>Simulated progress</span></div>
            </div>
            {branchDomains.map(dom => (
              <label className="lp-switch" key={dom}>
                <input type="checkbox" checked={sim.meets.includes(dom)} onChange={e => setSim(s => ({ ...s, meets: e.target.checked ? [...s.meets, dom] : s.meets.filter(x => x !== dom) }))} />
                <span><b>Simulate a fast track</b>Prior proficiency in {domainName(taxonomy, dom)} already meets the target.</span>
              </label>
            ))}
            <label className="lp-persona">
              <span><b>Preview as</b>Simulated. In delivery the platform places each learner from the pulse survey.</span>
              <select value={persona} onChange={e => setPersona(e.target.value as SegmentId | '')}>
                <option value="">No persona: core journey, standard support</option>
                {SEGMENT_IDS.map(s => <option key={s} value={s}>{adoption.personas[s].name}</option>)}
              </select>
            </label>
            <button className={stage.type === 'welcome' ? 'lp-item on' : 'lp-item'} type="button" onClick={() => open({ type: 'welcome' })}><Icon name="flag" /><span>Welcome</span></button>
            <ol className="lp-path">
              {journey.milestones.map((ms, mi) => {
                const ids = ms.modules.flatMap(m => m.nodeIds).filter(id => p.views.has(id));
                const done = ids.length > 0 && ids.filter(id => journey.nodes.find(n => n.id === id)?.mandatory).every(id => p.views.get(id)!.status === 'done');
                return (
                  <li key={ms.id} className={done ? 'ms done' : 'ms'}>
                    <button className={stage.type === 'milestone' && stage.id === ms.id ? 'lp-ms on' : 'lp-ms'} type="button" onClick={() => open({ type: 'milestone', id: ms.id })}>
                      <span className="lp-ms-num" aria-hidden="true">{done ? <Icon name="check" /> : mi + 1}</span><span>{tx(`m:${ms.id}:title`, ms.title)}<span className="sr-only">{done ? ', mandatory items completed' : ''}</span></span>
                    </button>
                    <ul>
                      {ids.map(id => { const v = p.views.get(id)!; return (
                        <li key={id}>
                          <button className={`lp-item s-${v.status}${stage.type === 'node' && stage.id === id ? ' on' : ''}`} type="button" onClick={() => open({ type: 'node', id })}>
                            <Icon name={STATUS[v.status].icon} /><span>{tx(`n:${v.node.id}:title`, v.node.title)}<span className="sr-only">, {STATUS[v.status].word}</span></span>
                          </button>
                        </li>
                      ); })}
                    </ul>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        <div className="lp-stage">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={stageKey} initial={reduce ? { opacity: 0 } : { opacity: 0, transform: 'translateY(14px)' }} animate={{ opacity: 1, transform: 'translateY(0px)' }} exit={{ opacity: 0 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
              {stage.type === 'welcome' && (
                <section className="lp-hero">
                  <div className="lp-film">
                    {reduce ? <img src={pathFilm.poster} alt="" /> : <video src={pathFilm.src} poster={pathFilm.poster} autoPlay muted loop playsInline aria-hidden="true" />}
                    <div className="lp-film-shade" />
                    <div className="lp-film-text">
                      <span className="kicker">Your learning journey</span>
                      <h1>{tx('title', journey.title)}</h1>
                      <p>{tx('outcomes', journey.outcomes)}</p>
                    </div>
                  </div>
                  <dl className="lp-facts">
                    <div><dt>{journey.milestones.length}</dt><dd>milestones</dd></div>
                    <div><dt>{p.order.length}</dt><dd>items</dd></div>
                    <div><dt>{minutes(d.mandatoryMin)}</dt><dd>mandatory</dd></div>
                    <div><dt>{minutes(d.optionalMin)}</dt><dd>optional</dd></div>
                  </dl>
                  {journey.welcome && (
                    <div className="lp-narration">
                      {audioUrl(journey.welcomeAudio) ? <AudioPlayer dark src={audioUrl(journey.welcomeAudio)!} label="Welcome, read aloud" /> : <span className="tag neutral"><Icon name="volume" /> Narration script, not yet recorded</span>}
                      <p>{tx('welcome', journey.welcome)}</p>
                      <span className="caption">Narration is an illustrative, computer-generated voice.</span>
                    </div>
                  )}
                  <div className="lp-milestones">
                    {journey.milestones.map((ms, mi) => (
                      <button key={ms.id} type="button" className="lp-mcard" onClick={() => open({ type: 'milestone', id: ms.id })}>
                        <Cover k={ms.cover} lazy />
                        <span className="lp-mcard-num">{mi + 1}</span><b>{tx(`m:${ms.id}:title`, ms.title)}</b><span>{tx(`m:${ms.id}:outcome`, ms.outcome)}</span>
                      </button>
                    ))}
                  </div>
                  <Support journey={journey} model={adoption} persona={persona} tx={tx} when="all" />
                  <div className="row">{p.next && <button className="btn btn-primary btn-lg" type="button" onClick={() => open({ type: 'node', id: p.next! })}>{sim.done.length ? 'Continue' : 'Start the journey'} <Icon name="arrow" flip /></button>}</div>
                </section>
              )}

              {stage.type === 'milestone' && (() => {
                const ms = journey.milestones.find(m => m.id === stage.id); if (!ms) return null;
                const mi = journey.milestones.indexOf(ms);
                return (
                  <section className="lp-card">
                    <div className="lp-cover"><Cover k={ms.cover} /><div className="lp-film-shade" /><div className="lp-film-text"><span className="kicker">Milestone {mi + 1} of {journey.milestones.length}</span><h1>{tx(`m:${ms.id}:title`, ms.title)}</h1><p>{tx(`m:${ms.id}:outcome`, ms.outcome)}</p></div></div>
                    <div className="lp-body">
                      {ms.narration && (
                        <div className="lp-narration">
                          {audioUrl(ms.audio) ? <AudioPlayer dark src={audioUrl(ms.audio)!} label={`${ms.title}, read aloud`} /> : <span className="tag neutral"><Icon name="volume" /> Narration script, not yet recorded</span>}
                          <p>{tx(`m:${ms.id}:narration`, ms.narration)}</p>
                        </div>
                      )}
                      <Support journey={journey} model={adoption} persona={persona} tx={tx} when={ms.id} />
                      {ms.modules.map(mod => (
                        <div key={mod.id} className="lp-module">
                          <h2>{tx(`d:${mod.id}:title`, mod.title)} <span className={mod.mandatory ? 'tag' : 'tag neutral'}>{mod.mandatory ? 'Mandatory' : 'Optional'}</span></h2>
                          <ul>
                            {mod.nodeIds.filter(id => p.views.has(id)).map(id => { const v = p.views.get(id)!; return (
                              <li key={id}><button type="button" className={`lp-row s-${v.status}`} onClick={() => open({ type: 'node', id })}>
                                <span className="lp-row-icon"><Icon name={KIND_ICON[v.node.kind]} /></span>
                                <span className="lp-row-text"><b>{tx(`n:${v.node.id}:title`, v.node.title)}</b><small>{NODE_KIND_NAMES[v.node.kind]} · {minutes(v.node.durationMin)}</small></span>
                                <span className="lp-status"><Icon name={STATUS[v.status].icon} /> {STATUS[v.status].word}</span>
                              </button></li>
                            ); })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })()}

              {stage.type === 'node' && (() => {
                const v = p.views.get(stage.id); if (!v) return null;
                const n = v.node, a = init.activities.find(x => x.id === n.activityId);
                const ms = journey.milestones.find(m => m.modules.some(x => x.nodeIds.includes(n.id)))!;
                const mod = ms.modules.find(x => x.nodeIds.includes(n.id))!;
                const fb = v.fallbackId ? p.views.get(v.fallbackId) : undefined;
                const failed = sim.failed.includes(n.id);
                const remediation = n.assessment?.remediationNodeId ? p.views.get(n.assessment.remediationNodeId) : undefined;
                const prev = idx > 0 ? p.order[idx - 1] : null, next = idx < p.order.length - 1 ? p.order[idx + 1] : null;
                return (
                  <section className="lp-card">
                    <div className="lp-cover small"><img src={modalityCover(a?.type)} alt="" /><div className="lp-film-shade" />
                      <div className="lp-film-text"><span className="kicker">{tx(`m:${ms.id}:title`, ms.title)} · {tx(`d:${mod.id}:title`, mod.title)}</span><h1>{tx(`n:${n.id}:title`, n.title)}</h1>
                        <div className="row"><span className="lp-pill"><Icon name={KIND_ICON[n.kind]} /> {NODE_KIND_NAMES[n.kind]}</span>{a && <span className="lp-pill">{MODALITY_NAMES[a.type]}</span>}<span className="lp-pill"><Icon name="clock" /> {minutes(n.durationMin)}</span><span className="lp-pill">{n.mandatory ? 'Mandatory' : 'Optional'}</span></div>
                      </div>
                    </div>
                    <div className="lp-body">
                      <div className={`lp-state s-${v.status}`} role="status">
                        <Icon name={STATUS[v.status].icon} />
                        <div>
                          <b>{STATUS[v.status].word}{v.viaBranch ? ' on your fast track' : ''}</b>
                          {v.status === 'locked' && <span>{v.reason}</span>}
                          {v.status === 'bypassed' && <span>{v.reason} You can still take it.</span>}
                          {v.status === 'blocked' && <span>This guided activity runs inside the live system and is not ready to be delivered. {v.reason}</span>}
                          {v.status === 'done' && <span>Simulated completion. No real record exists.</span>}
                          {v.status === 'available' && v.viaBranch && <span>Opened early because prior proficiency already meets the target.</span>}
                          {v.status === 'available' && failed && <span>Simulated result: not yet passed. {n.assessment ? `${n.assessment.attempts} attempts are allowed.` : ''}</span>}
                        </div>
                      </div>

                      {v.status === 'blocked' && (
                        <div className="lp-fallback">
                          <span className="kicker">Your alternative</span>
                          {fb ? (
                            <button type="button" className="lp-row" onClick={() => open({ type: 'node', id: fb.node.id })}>
                              <span className="lp-row-icon"><Icon name={KIND_ICON[fb.node.kind]} /></span>
                              <span className="lp-row-text"><b>{fb.node.title}</b><small>Do this instead. It covers the same objective.</small></span>
                              <span className="lp-status"><Icon name={STATUS[fb.status].icon} /> {STATUS[fb.status].word}</span>
                            </button>
                          ) : <p>No alternative has been set for this item. The design cannot be approved until one is.</p>}
                        </div>
                      )}

                      {a && a.objectiveIds.length > 0 && (
                        <div className="lp-block"><h2>What this builds</h2>
                          <ul className="lp-objectives">{a.objectiveIds.map(oid => { const o = init.objectives.find(x => x.id === oid); return o ? <li key={oid}><Icon name="target" /><span><b>{o.action}</b><small>{domainName(taxonomy, o.domainId)} · You have it when: {o.criterion}</small></span></li> : null; })}</ul>
                        </div>
                      )}
                      {n.assessment && (
                        <div className="lp-block"><h2>How it is assessed</h2>
                          <dl className="lp-dl"><div><dt>Rubric</dt><dd>{n.assessment.rubric || 'Not written yet'}</dd></div><div><dt>Pass threshold</dt><dd>{n.assessment.passThreshold || 'Not set yet'}</dd></div><div><dt>Attempts</dt><dd>{n.assessment.attempts}</dd></div></dl>
                        </div>
                      )}
                      {n.evidence && <div className="lp-block"><h2>What you leave behind</h2><p>{n.evidence}</p></div>}

                      <div className="lp-actions">
                        {(v.status === 'available' || v.status === 'bypassed') && (n.assessment ? (
                          <>
                            <button className="btn btn-primary" type="button" onClick={() => complete(n.id)}><Icon name="check" /> Simulate a pass</button>
                            <button className="btn lp-btn" type="button" onClick={() => fail(n.id)}>Simulate not yet passed</button>
                            {failed && remediation && <button className="btn lp-btn" type="button" onClick={() => open({ type: 'node', id: remediation.node.id })}>Go to: {remediation.node.title}</button>}
                          </>
                        ) : <button className="btn btn-primary" type="button" onClick={() => complete(n.id)}><Icon name="check" /> Mark as complete (simulated)</button>)}
                        {v.status === 'done' && <button className="btn lp-btn" type="button" onClick={() => undo(n.id)}><Icon name="refresh" /> Undo the simulated completion</button>}
                      </div>
                      <div className="lp-nav">
                        {prev ? <button className="btn lp-btn" type="button" onClick={() => open({ type: 'node', id: prev })}><Icon name="back" flip /> Previous</button> : <span />}
                        {p.complete ? <button className="btn btn-primary" type="button" onClick={() => open({ type: 'finish' })}>See the finish <Icon name="arrow" flip /></button>
                          : next ? <button className="btn lp-btn" type="button" onClick={() => open({ type: 'node', id: next })}>Next <Icon name="arrow" flip /></button> : <span />}
                      </div>
                    </div>
                  </section>
                );
              })()}

              {stage.type === 'finish' && (
                <section className="lp-card lp-finish">
                  <div className="lp-burst" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}</div>
                  <Ring value={p.mandatoryDone} total={p.mandatoryTotal} size={120} />
                  <h1>Journey complete</h1>
                  <p>Every mandatory item in this journey has been completed in the simulation. In delivery, readiness would be judged from the evidence each assessment produces, not from this screen.</p>
                  <Support journey={journey} model={adoption} persona={persona} tx={tx} when="end" />
                  <div className="row" style={{ justifyContent: 'center' }}>
                    <button className="btn lp-btn" type="button" onClick={() => { setSim(emptySim()); open({ type: 'welcome' }); }}><Icon name="refresh" /> Start again</button>
                    <Link className="btn btn-primary" to={back}>Back to the builder</Link>
                  </div>
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// The support a learner in the chosen persona would get, beside the core journey. "all" lists the
// whole track; a milestone id lists what follows that milestone; "end" what follows the journey.
function Support({ journey, model, persona, when, tx }: { journey: Journey; model: AdoptionModel; persona: SegmentId | ''; when: string; tx: (key: string, en: string | undefined) => ReactNode }) {
  if (!persona) return null;
  const t = trackOf(journey, persona);
  const list = (t?.supports ?? []).filter(s => when === 'all' || s.timing === when);
  if (when !== 'all' && list.length === 0) return null;
  return (
    <aside className={`lp-support p-${persona}`} aria-label={`Support for ${model.personas[persona].name}`}>
      <img src={personaImage(persona)} alt="" />
      <div>
        <span className="kicker">{when === 'all' ? 'Your support track' : 'Support at this point'} · simulated persona: {model.personas[persona].name}</span>
        {list.length === 0 ? <p>No extra support has been designed for this persona, so this learner gets the core journey with standard support.</p> : <>
          {when === 'all' && t?.focus && <p>{t.focus}</p>}
          <ul>{list.map(s => <li key={s.id}><b>{s.title ? tx(`s:${s.id}:title`, s.title) : 'Untitled support'}</b><small>{[s.format, timingName(journey, s.timing)].filter(Boolean).join(' · ')}</small>{s.message?.trim() && <span className="lp-msg">{tx(`s:${s.id}:message`, s.message.trim())}</span>}</li>)}</ul>
        </>}
        <span className="caption">The path, the mandatory items and the assessments are the same for every persona.</span>
      </div>
    </aside>
  );
}
