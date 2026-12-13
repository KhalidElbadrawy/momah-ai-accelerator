// The authoring engine, shown as a concept. No agent runs here and nothing is produced. The work
// plan is real: it is worked out from the design, and can be downloaded as a production brief.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Drawer, Select } from '../components/Form.tsx';
import { Crumbs, Missing, useInit } from '../components/InitFrame.tsx';
import { useApp } from '../state.tsx';
import { api, ApiError } from '../api.ts';
import { teamImage } from '../media.ts';
import { LiveFloor } from '../components/LiveFloor.tsx';
import { download } from './Manifest.tsx';
import { minutes } from '../../shared/names.ts';
import { AGENT_ROLE, AGENTS, AGENT_IDS, AGENT_TOPICS, CONCEPT_NOTE, ENGINE_FLOW, HUMAN_CHECKS, MAX_AGENT_QUESTION, PERSON, TOPIC_QUESTIONS, productionBrief, workPlan, type AgentId, type AgentTopic, type WorkPlan } from '../../shared/authoring.ts';

const ICON: Record<AgentId, IconName> = { producer: 'route', writer: 'edit', assessor: 'target', media: 'play', localiser: 'book', reviewer: 'shield' };
interface Turn { from: 'you' | 'agent'; text: string; source?: 'ai' | 'rules'; note?: string; failed?: boolean }
type Threads = Partial<Record<AgentId, Turn[]>>;
const load = (plan: WorkPlan, a: AgentId) => a === 'producer' ? { n: plan.assets.length, word: 'to plan', helps: 0 } : { n: plan.byAgent[a].owns, word: 'to build', helps: plan.byAgent[a].helps };
const WHY: Record<string, string> = {
  ai_off: 'I can only take typed questions when Rafeeq’s AI is switched on. The suggested questions work without it.',
  too_long: `That is too long for me. Keep a question under ${MAX_AGENT_QUESTION} characters.`,
  ai_declined: 'I cannot answer that one. Ask me about my part in building this design.',
  ai_busy: 'The AI service is busy just now. Try again in a moment, or use a suggested question.',
  offline: 'The studio could not reach the server. Check the connection and try again.'
};
const why = (e: unknown) => WHY[e instanceof ApiError ? e.code : ''] ?? 'I could not answer just now. Try again, or use a suggested question.';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'initiative';

export function AuthoringPage() { return <Ready><Authoring /></Ready>; }
function Authoring() {
  const { view, init } = useInit();
  const { standards, adoption } = useApp();
  const [agent, setAgent] = useState<'' | AgentId>('');
  const [journey, setJourney] = useState('');
  const [desk, setDesk] = useState<AgentId | null>(null);
  const [threads, setThreads] = useState<Threads>({});
  const plan = useMemo(() => init ? workPlan(init, standards, adoption) : null, [init, standards, adoption]);
  if (!view || !init || !plan) return <Missing />;
  const shown = plan.assets.filter(a => (!agent || a.owner === agent || a.withAgents.includes(agent)) && (!journey || a.journeyId === journey));
  const brief = () => download(`${slug(init.name)}-production-brief.json`, JSON.stringify(productionBrief(init, standards, adoption), null, 2), 'application/json');
  return (
    <div className="wrap page ae">
      <Crumbs init={init} trail={[{ label: 'Handoff', to: `/i/${init.id}/handoff` }, { label: 'Authoring engine' }]} />
      <div className="page-head">
        <div>
          <span className="tag warn"><Icon name="info" /> Concept preview · not functional</span>
          <h1 className="heading-xl">Authoring engine</h1>
          <p className="muted">How a connected team of agents would take this design and build its learning assets, and exactly what they would have to build.</p>
        </div>
      </div>
      <div className="alert warn" role="note"><Icon name="info" /><div><b>Conceptual, not functional</b>{CONCEPT_NOTE.replace('Conceptual, not functional. ', '')}</div></div>

      <section className="stack" aria-labelledby="ae-flow">
        <h2 className="heading-md" id="ae-flow">How it would work</h2>
        <ol className="ae-flow">{ENGINE_FLOW.map((s, i) => <li key={s.title} data-reveal style={{ '--i': i } as React.CSSProperties}><span className="ae-n" aria-hidden="true">{i + 1}</span><b>{s.title}</b><span>{s.text}</span></li>)}</ol>
      </section>

      <section className="stack" aria-labelledby="ae-day">
        <div><h2 className="heading-md" id="ae-day">A simulated day on the floor</h2><p className="muted body-sm">Watch how the team would move through this design’s work plan: who works on what, who hands over to whom, and who ends up in the break area because the work or the credits ran out. Select anyone to talk to them.</p></div>
        <LiveFloor plan={plan} onTalk={setDesk} />
      </section>

      <section className="stack" aria-labelledby="ae-team">
        <div><h2 className="heading-md" id="ae-team">Meet the team</h2><p className="muted body-sm">Six agents, each at a desk with one job. Walk up to any of them and ask what they would do with this design. They explain; they do not build.</p></div>
        <div className="office">
          <div className="office-bar">
            <span className="office-sign"><Icon name="layers" /> Authoring studio · production floor</span>
            <span className="office-state"><Icon name="circle" /> Concept · nobody is working yet</span>
          </div>
          <ul className="ae-team">
            {AGENT_IDS.map((a, i) => {
              const l = load(plan, a), talked = (threads[a]?.length ?? 0) > 0;
              return (
                <li className="ae-agent desk" key={a} style={{ '--i': i } as React.CSSProperties}>
                  <div className="desk-photo">
                    <img src={teamImage(a)} alt={`${PERSON[a].name}, the ${AGENTS[a].name === 'Arabic localiser' ? AGENTS[a].name : AGENTS[a].name.toLowerCase()}, at a desk. Illustration.`} width={1024} height={576} loading="lazy" />
                    <span className="desk-bubble" aria-hidden="true">{PERSON[a].hello}</span>
                    <span className="desk-plate"><Icon name={ICON[a]} /><span><b>{PERSON[a].name}</b>{AGENTS[a].name}</span></span>
                  </div>
                  <div className="desk-body">
                    <h3 className="sr-only">{PERSON[a].name}, {AGENTS[a].name}</h3>
                    <p className="body-sm">{AGENTS[a].does}</p>
                    <p className="ae-load"><b>{l.n}</b> {l.n === 1 ? 'asset' : 'assets'} {l.word}{l.helps > 0 && <> · <b>{l.helps}</b> to help with</>}</p>
                    <div className="desk-foot">
                      <span className="tag neutral"><Icon name="circle" /> Not running in this version</span>
                      <button className="btn btn-primary btn-sm" type="button" onClick={() => setDesk(a)}><Icon name="send" /> {talked ? 'Continue with' : 'Talk to'} {PERSON[a].name}</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="card stack-sm">
          <h3 className="heading-sm">What stays with people</h3>
          <ul className="checklist">{HUMAN_CHECKS.map(h => <li key={h.who}><Icon name="people" /><span><b>{h.who}.</b> {h.what}</span></li>)}</ul>
        </div>
      </section>

      <section className="stack" aria-labelledby="ae-plan">
        <div><h2 className="heading-md" id="ae-plan">The work plan for this design</h2><p className="muted body-sm">Every asset the design calls for, worked out from its journeys, support tracks and narration scripts. It changes when the design changes.</p></div>
        {plan.assets.length === 0 ? (
          <div className="state"><Icon name="route" /><h3 className="heading-sm">Nothing to produce yet</h3><p>The work plan is built from the journeys. Build a journey and its assets appear here.</p><Link className="btn btn-primary" to={`/i/${init.id}/journeys`}>Open the journeys</Link></div>
        ) : <>
          <dl className="ae-stats">
            <div><dt>Assets to build</dt><dd>{plan.assets.length}</dd></div>
            <div><dt>Learner time they cover</dt><dd>{minutes(plan.learnerMinutes)}</dd></div>
            <div><dt>Journeys</dt><dd>{init.journeys.length}</dd></div>
            <div><dt>Delivery standards</dt><dd>Version {standards.version}</dd></div>
          </dl>
          <ul className="fd-chips" aria-label="Assets by kind">{plan.byMode.map(m => <li key={m.name}>{m.count} × {m.name}</li>)}</ul>
          <div className="ae-filters">
            <Select label="Show the work of" value={agent} onChange={setAgent} options={[['', 'The whole team'], ...AGENT_IDS.filter(a => a !== 'producer').map(a => [a, AGENTS[a].name] as const)]} />
            <Select label="Journey" value={journey} onChange={setJourney} options={[['', 'All journeys'], ...init.journeys.map(j => [j.id, j.title] as const)]} />
          </div>
          <p className="body-sm muted" role="status">{shown.length} of {plan.assets.length} assets shown.</p>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Work plan">
            <table className="list ae-table">
              <thead><tr><th scope="col">Asset</th><th scope="col">Where it sits</th><th scope="col">What is produced</th><th scope="col">Built by</th><th scope="col">Standard to meet</th></tr></thead>
              <tbody>{shown.map(a => (
                <tr key={a.id}>
                  <th scope="row"><b>{a.title}</b><small>{a.modeName}{a.learnerMinutes > 0 ? ` · ${minutes(a.learnerMinutes)}` : ''}{a.kind === 'journey item' ? (a.mandatory ? ' · mandatory' : ' · optional') : ''}</small>
                    {a.notes.map(n => <span className="ae-note" key={n}><Icon name="warn" /> {n}</span>)}</th>
                  <td>{a.journey}<small>{a.where}</small></td>
                  <td>{a.deliverable}</td>
                  <td><b>{AGENTS[a.owner].name}</b><small>with {a.withAgents.map(x => AGENTS[x].name).join(', ')}</small></td>
                  <td>{a.standard ? <>{a.standard.name}<small>{a.standard.acceptChecks} acceptance check{a.standard.acceptChecks === 1 ? '' : 's'}{a.standard.exception ? ' · exception recorded' : ''}</small></> : <span className="faint">No standard applies</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </>}
      </section>

      <section className="card stack-sm" aria-labelledby="ae-open">
        <h2 className="heading-sm" id="ae-open">What the engine would ask before starting</h2>
        {plan.openPoints.length === 0 ? <p className="body-sm muted"><Icon name="check" /> Nothing. The design gives the team what it needs to start.</p>
          : <ul className="checklist">{plan.openPoints.map(p => <li key={p}><Icon name="warn" /><span>{p}</span></li>)}</ul>}
      </section>

      <section className="card stack-sm" aria-labelledby="ae-hand">
        <h2 className="heading-sm" id="ae-hand">Hand over</h2>
        <p className="body-sm muted">The production brief is the work plan as a file: the team, every asset, its owner and its standard. A production team can use it today, with or without an engine.</p>
        <div className="row">
          <button className="btn btn-primary" type="button" onClick={brief} disabled={plan.assets.length === 0}><Icon name="download" /> Download production brief</button>
          <Link className="btn btn-outline" to={`/i/${init.id}/handoff`}><Icon name="file" /> Back to the handoff package</Link>
          <button className="btn btn-outline" type="button" disabled aria-describedby="ae-why"><Icon name="send" /> Send to authoring engine</button>
        </div>
        <p className="caption faint" id="ae-why">Sending is unavailable: no authoring engine is connected in this version. This page is a concept of how one would work.</p>
      </section>
      <DeskTalk initiativeId={init.id} plan={plan} desk={desk} onDesk={setDesk} threads={threads} setThreads={setThreads} />
    </div>
  );
}

// A conversation at one desk. Suggested questions are answered from the design by rule, so they
// work with AI off; a typed question needs the AI. Each answer says which of the two it came from.
function DeskTalk({ initiativeId, plan, desk, onDesk, threads, setThreads }: { initiativeId: string; plan: WorkPlan; desk: AgentId | null; onDesk: (a: AgentId | null) => void; threads: Threads; setThreads: React.Dispatch<React.SetStateAction<Threads>> }) {
  const { status } = useApp();
  const reduce = useReducedMotion();
  const ai = !!status?.rafeeq.ai;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<AgentId | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const shown = useRef<AgentId>('producer');
  if (desk) shown.current = desk;
  const a = shown.current, person = PERSON[a], thread = threads[a] ?? [], l = load(plan, a);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }, [thread.length, busy, desk, reduce]);
  useEffect(() => { setText(''); }, [desk]);

  const add = (who: AgentId, turn: Turn) => setThreads(t => ({ ...t, [who]: [...(t[who] ?? []), turn] }));
  const ask = async (who: AgentId, q: { topic: AgentTopic } | { question: string }) => {
    if (busy) return;
    const said = 'topic' in q ? TOPIC_QUESTIONS[q.topic] : q.question;
    const history = (threads[who] ?? []).filter(t => !t.failed).slice(-6).map(t => ({ from: t.from, text: t.text }));
    add(who, { from: 'you', text: said });
    setBusy(who);
    try {
      const r = await api.rafeeq<{ answer: string; source: 'ai' | 'rules'; note?: string }>('agent', { initiativeId, agent: who, ...q, history });
      add(who, { from: 'agent', text: r.answer, source: r.source, note: r.note });
    } catch (e) { add(who, { from: 'agent', text: why(e), failed: true }); }
    finally { setBusy(null); }
  };
  const send = (e: React.FormEvent) => { e.preventDefault(); const q = text.trim(); if (q.length < 2 || !ai || busy) return; setText(''); void ask(a, { question: q }); };
  const asked = new Set(thread.filter(t => t.from === 'you').map(t => t.text));
  const pop = reduce ? { opacity: 0 } : { opacity: 0, transform: 'translateY(8px) scale(0.98)' };

  return (
    <Drawer open={!!desk} wide onClose={() => onDesk(null)} kicker={`${AGENTS[a].name} · concept, not running`} title={`At ${person.name}’s desk`}
      footer={
        <form className="talk-form" onSubmit={send}>
          <div className="talk-ask">
            <span className="caption faint" id="talk-sug">Suggested questions for {person.name}</span>
            <div className="talk-chips" role="group" aria-labelledby="talk-sug">
              {AGENT_TOPICS.map(t => <button key={t} type="button" className={asked.has(TOPIC_QUESTIONS[t]) ? 'chip-q asked' : 'chip-q'} disabled={!!busy} onClick={() => void ask(a, { topic: t })}>{TOPIC_QUESTIONS[t]}</button>)}
            </div>
          </div>
          <label className="sr-only" htmlFor="talk-q">Your question for {person.name}</label>
          <input id="talk-q" className="input" value={text} onChange={e => setText(e.target.value)} maxLength={MAX_AGENT_QUESTION} disabled={!ai} placeholder={ai ? `Ask ${person.name} something about this design` : 'Typed questions are unavailable'} aria-describedby="talk-why" autoComplete="off" />
          <button className="btn btn-primary" type="submit" disabled={!ai || !!busy || text.trim().length < 2}><Icon name="send" /> Ask</button>
          <p className="caption faint" id="talk-why">{ai ? `Answered by AI from this design only. ${person.name} explains the work and builds nothing.` : 'Typing your own question needs Rafeeq’s AI, which is off. The suggested questions are answered from the studio’s rules.'}</p>
        </form>
      }>
      <div className="talk">
        <aside className="talk-side" aria-label={`About ${person.name}`}>
          <div className="talk-photo"><img src={teamImage(a)} alt={`${person.name} at a desk. Illustration.`} width={1024} height={576} /></div>
          <div className="talk-who"><b>{person.name}</b><span>{AGENTS[a].name}</span></div>
          <dl className="talk-facts">
            <div><dt>Receives</dt><dd>{AGENTS[a].receives}</dd></div>
            <div><dt>Produces</dt><dd>{AGENTS[a].produces}</dd></div>
            <div><dt>In this design</dt><dd>{l.n} {l.n === 1 ? 'asset' : 'assets'} {l.word}{l.helps > 0 ? `, ${l.helps} to help with` : ''}</dd></div>
          </dl>
          <nav className="talk-desks" aria-label="Walk to another desk">
            {AGENT_IDS.map(x => (
              <button key={x} type="button" className={x === a ? 'on' : ''} aria-current={x === a ? 'true' : undefined} aria-label={`${PERSON[x].name}, ${AGENTS[x].name}`} title={`${PERSON[x].name} · ${AGENTS[x].name}`} onClick={() => onDesk(x)}>
                <img src={teamImage(x)} alt="" width={96} height={54} /><span>{PERSON[x].name}</span>
              </button>
            ))}
          </nav>
        </aside>
        <div className="talk-main">
          <section className="talk-role" aria-label={`${person.name}’s responsibilities and skills in the engine`}>
            <div>
              <h3>Responsibilities in the engine</h3>
              <ul className="talk-duties">{AGENT_ROLE[a].duties.map(d => <li key={d}>{d}</li>)}</ul>
            </div>
            <div>
              <h3>Skills</h3>
              <ul className="talk-skills">{AGENT_ROLE[a].skills.map(k => <li key={k}>{k}</li>)}</ul>
              <p className="talk-limit"><Icon name="shield" /><span>{AGENT_ROLE[a].limit}</span></p>
            </div>
          </section>
          <p className="talk-note"><Icon name="info" /> Concept preview. {person.name} is not running: the answers describe what this agent would do, worked out from your design.</p>
          <div className="talk-log" role="log" aria-live="polite" aria-label={`Conversation with ${person.name}`}>
            <div className="bubble agent"><span className="bubble-who">{person.name}</span><p>{person.hello}</p></div>
            <AnimatePresence initial={false}>
              {thread.map((t, i) => (
                <motion.div key={`${a}-${i}`} className={`bubble ${t.from}${t.failed ? ' failed' : ''}`} initial={pop} animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
                  <span className="bubble-who">{t.from === 'you' ? 'You' : person.name}</span>
                  <p>{t.text}</p>
                  {t.from === 'agent' && !t.failed && <span className="bubble-src"><Icon name={t.source === 'ai' ? 'sparkle' : 'settings'} /> {t.source === 'ai' ? 'Answered by AI from this design' : 'From the studio’s rules'}{t.note ? ' · the AI could not be reached' : ''}</span>}
                  {t.failed && <span className="bubble-src"><Icon name="warn" /> Not answered</span>}
                </motion.div>
              ))}
            </AnimatePresence>
            {busy === a && <div className="bubble agent typing" role="status"><span className="bubble-who">{person.name}</span><p><span className="sr-only">{person.name} is answering</span><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /></p></div>}
            <div ref={end} />
          </div>
        </div>
      </div>
    </Drawer>
  );
}
