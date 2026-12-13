// The authoring engine, shown as a simulation. No agent runs here and nothing is produced. The page
// opens on the simulated floor; the work plan and the rules are in tabs beside it. The work plan is
// real: it is worked out from the design, and can be downloaded as a production brief.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Drawer, Select } from '../components/Form.tsx';
import { Crumbs, Missing, useInit } from '../components/InitFrame.tsx';
import { useApp } from '../state.tsx';
import { api, ApiError } from '../api.ts';
import { teamImage } from '../media.ts';
import { AI_TAG, LiveFloor } from '../components/LiveFloor.tsx';
import { download } from './Manifest.tsx';
import { minutes } from '../../shared/names.ts';
import { AGENTS, AGENT_IDS, AGENT_TOPICS, ENGINE_FLOW, HUMAN_CHECKS, MAX_AGENT_QUESTION, PERSON, TOPIC_QUESTIONS, groupPlan, productionBrief, workPlan, type AgentId, type AgentTopic, type WorkPlan } from '../../shared/authoring.ts';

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

const TABS = ['floor', 'plan', 'rules'] as const;
type Tab = (typeof TABS)[number];
const PANEL: Record<Tab, string> = { floor: 'floor', plan: 'ae-plan', rules: 'ae-rules' };

export function AuthoringPage() { return <Ready><Authoring /></Ready>; }
function Authoring() {
  const { view, init } = useInit();
  const { standards, adoption } = useApp();
  const [tab, setTab] = useState<Tab>('floor');
  const [agent, setAgent] = useState<'' | AgentId>('');
  const [journey, setJourney] = useState('');
  // Which journeys are open in the work plan. Until someone chooses, only the first is.
  const [opened, setOpened] = useState<string[] | null>(null);
  // The asset picked in the floor's feed, shown and marked in the work plan.
  const [target, setTarget] = useState<{ id: string; n: number } | null>(null);
  const [desk, setDesk] = useState<AgentId | null>(null);
  const [threads, setThreads] = useState<Threads>({});
  const [signAsk, setSignAsk] = useState(0);
  const planHead = useRef<HTMLHeadingElement>(null);
  const plan = useMemo(() => init ? workPlan(init, standards, adoption) : null, [init, standards, adoption]);
  const talked = useMemo(() => AGENT_IDS.filter(a => (threads[a]?.length ?? 0) > 0), [threads]);
  useEffect(() => {
    if (!target || tab !== 'plan') return;
    const row = document.getElementById(`asset-${target.id}`);
    if (!row) return;
    row.scrollIntoView({ block: 'center', behavior: 'auto' });
    row.focus({ preventScroll: true });
  }, [target, tab]);
  if (!view || !init || !plan) return <Missing />;
  const shown = plan.assets.filter(a => (!agent || a.owner === agent || a.withAgents.includes(agent)) && (!journey || a.journeyId === journey));
  const grouped = groupPlan(shown);
  const firstOpen = plan.assets[0] ? [plan.assets[0].journeyId] : [];
  // A journey chosen in the filter is always open; so is the only journey left after filtering.
  const openIds = [...new Set([...(opened ?? firstOpen), ...(journey ? [journey] : []), ...(grouped.length === 1 ? [grouped[0].journeyId] : [])])];
  const isOpen = (id: string) => openIds.includes(id);
  const allOpen = grouped.every(j => isOpen(j.journeyId));
  const picked = target ? plan.assets.find(a => a.id === target.id) : undefined;
  const brief = () => download(`${slug(init.name)}-production-brief.json`, JSON.stringify(productionBrief(init, standards, adoption), null, 2), 'application/json');
  const n = plan.assets.length;
  const LABEL: Record<Tab, string> = { floor: 'Floor', plan: `Work plan · ${n} ${n === 1 ? 'asset' : 'assets'}`, rules: 'Rules' };
  const TAB_ICON: Record<Tab, IconName> = { floor: 'grid', plan: 'file', rules: 'shield' };
  const onTabKey = (e: React.KeyboardEvent) => {
    const rtl = document.documentElement.dir === 'rtl', i = TABS.indexOf(tab);
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : e.key === (rtl ? 'ArrowLeft' : 'ArrowRight') ? (i + 1) % TABS.length : e.key === (rtl ? 'ArrowRight' : 'ArrowLeft') ? (i + TABS.length - 1) % TABS.length : -1;
    if (to < 0) return;
    e.preventDefault();
    setTab(TABS[to]);
    document.getElementById(`ae-tab-${TABS[to]}`)?.focus();
  };
  const showAsset = (id: string) => {
    const a = plan.assets.find(x => x.id === id);
    if (!a) return;
    // Filters that would hide the asset are cleared, and its journey is opened.
    if (agent && a.owner !== agent && !a.withAgents.includes(agent)) setAgent('');
    if (journey && a.journeyId !== journey) setJourney('');
    setOpened(o => [...new Set([...(o ?? firstOpen), a.journeyId])]);
    setTarget(t => ({ id, n: (t?.n ?? 0) + 1 }));
    setTab('plan');
  };
  const showWork = (a: AgentId) => { setAgent(a === 'producer' ? '' : a); setJourney(''); setTarget(null); if (a !== 'producer') setOpened(init.journeys.map(j => j.id)); setTab('plan'); setTimeout(() => planHead.current?.focus(), 60); };
  const toSign = () => { setTab('floor'); setSignAsk(k => k + 1); };
  const toggle = (id: string) => setOpened(isOpen(id) ? openIds.filter(j => j !== id) : [...openIds, id]);
  return (
    <div className="wrap page ae">
      <Crumbs init={init} trail={[{ label: 'Handoff', to: `/i/${init.id}/handoff` }, { label: 'Authoring engine' }]} />
      <div className="page-head ae-head">
        <div className="ae-title">
          <h1 className="heading-xl">Authoring engine</h1>
          <p className="muted body-sm">A simulation of how six AI agents would build this design.</p>
        </div>
        <div className="ae-actions">
          <button className="btn btn-primary" type="button" onClick={brief} disabled={n === 0} aria-describedby={n === 0 ? 'ae-nobrief' : undefined}><Icon name="download" /> Download production brief</button>
          <button className="btn btn-outline" type="button" disabled aria-describedby="ae-why"><Icon name="send" /> Send to authoring engine</button>
        </div>
      </div>

      <div className="ae-bar">
        <div className="tabs ae-tabs" role="tablist" aria-label="Authoring engine" onKeyDown={onTabKey}>
          {TABS.map(t => <button key={t} type="button" role="tab" id={`ae-tab-${t}`} className={tab === t ? 'active' : ''} aria-selected={tab === t} aria-controls={PANEL[t]} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}><Icon name={TAB_ICON[t]} /> {LABEL[t]}</button>)}
        </div>
        <p className="caption faint ae-why" id="ae-why"><Icon name="lock" /> Sending is unavailable: no authoring engine is connected.</p>
        {n === 0 && <p className="caption faint ae-why" id="ae-nobrief"><Icon name="lock" /> There is no brief to download until a journey is built.</p>}
      </div>

      <section id="floor" role="tabpanel" aria-labelledby="ae-tab-floor" hidden={tab !== 'floor'} className="ae-panel">
        <h2 className="sr-only">A simulated day on the floor</h2>
        <ol className="ae-strip" aria-label="How it would work, in six steps">
          <li className="ae-strip-h" aria-hidden="true">How it would work</li>
          {ENGINE_FLOW.map((s, i) => <li key={s.title} title={s.text}><span className="ae-n" aria-hidden="true">{i + 1}</span>{s.title}</li>)}
          <li className="ae-strip-more"><button type="button" className="ae-link" onClick={() => setTab('rules')}>The six steps and the rules</button></li>
        </ol>
        <LiveFloor plan={plan} active={tab === 'floor'} talking={!!desk} talked={talked} onTalk={setDesk} onAsset={showAsset} onWork={showWork} signAsk={signAsk} />
      </section>

      <section id="ae-plan" role="tabpanel" aria-labelledby="ae-tab-plan" hidden={tab !== 'plan'} className="ae-panel">
        <div className="ae-plan-head">
          <div><h2 className="heading-md" tabIndex={-1} ref={planHead}>The work plan for this design</h2><p className="muted body-sm">Every asset the design calls for, worked out from its journeys, support tracks and narration scripts. It is real, and it changes when the design changes.</p></div>
          {n > 0 && <dl className="ae-facts">
            <div><dt>Assets to build</dt><dd>{n}</dd></div>
            <div><dt>Learner time</dt><dd>{minutes(plan.learnerMinutes)}</dd></div>
            <div><dt>Journeys</dt><dd>{init.journeys.length}</dd></div>
            <div><dt>Delivery standards</dt><dd>Version {standards.version}</dd></div>
          </dl>}
        </div>
        {n === 0 ? (
          <div className="state"><Icon name="route" /><h3 className="heading-sm">Nothing to produce yet</h3><p>The work plan is built from the journeys. Build a journey and its assets appear here.</p><Link className="btn btn-primary" to={`/i/${init.id}/journeys`}>Open the journeys</Link></div>
        ) : <>
          <ul className="fd-chips" aria-label="Assets by kind">{plan.byMode.map(m => <li key={m.name}>{m.count} × {m.name}</li>)}</ul>
          <div className="ae-filters">
            <Select label="Show the work of" value={agent} onChange={v => { setAgent(v); setTarget(null); }} options={[['', 'The whole team'], ...AGENT_IDS.filter(a => a !== 'producer').map(a => [a, AGENTS[a].name] as const)]} />
            <Select label="Journey" value={journey} onChange={v => { setJourney(v); setTarget(null); }} options={[['', 'All journeys'], ...init.journeys.map(j => [j.id, j.title] as const)]} />
            <div className="ae-count">
              <p className="body-sm muted" role="status">{shown.length} of {n} assets{grouped.length > 1 ? ` in ${grouped.length} journeys` : ''}.{picked ? ` “${picked.title}” is marked: it was selected on the floor.` : ''}</p>
              {grouped.length > 1 && <button className="btn btn-outline btn-sm" type="button" onClick={() => setOpened(allOpen ? [] : init.journeys.map(j => j.id))}><Icon name={allOpen ? 'up' : 'down'} /> {allOpen ? 'Close all journeys' : 'Open all journeys'}</button>}
            </div>
          </div>
          {shown.length === 0 ? <div className="state"><Icon name="search" /><h3 className="heading-sm">No asset matches these filters</h3><p>Nothing in this journey is built or helped by this agent.</p><button className="btn btn-outline" type="button" onClick={() => { setAgent(''); setJourney(''); }}>Show the whole work plan</button></div> : (
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Work plan">
              <table className="list ae-table">
                <colgroup><col className="c-asset" /><col className="c-made" /><col className="c-by" /><col className="c-std" /></colgroup>
                <thead><tr><th scope="col">Asset</th><th scope="col">What is produced</th><th scope="col">Built by</th><th scope="col">Standard to meet</th></tr></thead>
                {grouped.map(j => { const open = isOpen(j.journeyId); return (
                  <tbody key={j.journeyId}>
                    <tr className="ae-journey"><th colSpan={4} scope="rowgroup">
                      <button type="button" aria-expanded={open} onClick={() => toggle(j.journeyId)}><Icon name="chevron" /><b>{j.journey}</b><span>{j.count} {j.count === 1 ? 'asset' : 'assets'}</span></button>
                    </th></tr>
                    {open && j.groups.map(g => <Fragment key={g.name}>
                      <tr className="ae-ms"><th colSpan={4} scope="rowgroup">{g.name}</th></tr>
                      {g.assets.map(a => { const hit = target?.id === a.id, when = a.kind === 'support' ? a.where.split(' · ').slice(2).join(' · ') : ''; return (
                        <tr key={a.id} id={`asset-${a.id}`} tabIndex={-1} className={hit ? 'ae-row is-target' : 'ae-row'}>
                          <th scope="row"><b>{a.title}</b>{hit && <span className="tag info ae-hit"><Icon name="flag" /> Selected on the floor</span>}
                            <small>{a.modeName}{when ? ` · ${when}` : ''}{a.learnerMinutes > 0 ? ` · ${minutes(a.learnerMinutes)}` : ''}{a.kind === 'journey item' ? (a.mandatory ? ' · mandatory' : ' · optional') : ''}</small>
                            {a.notes.map(x => <span className="ae-note" key={x}><Icon name="warn" /> {x}</span>)}</th>
                          <td data-label="What is produced">{a.deliverable}</td>
                          <td data-label="Built by"><b>{AGENTS[a.owner].name}</b><small>with {a.withAgents.map(x => AGENTS[x].name).join(', ')}</small></td>
                          <td data-label="Standard to meet">{a.standard ? <>{a.standard.name}<small>{a.standard.acceptChecks} acceptance check{a.standard.acceptChecks === 1 ? '' : 's'}{a.standard.exception ? ' · exception recorded' : ''}</small></> : <span className="faint">No standard applies</span>}</td>
                        </tr>
                      ); })}
                    </Fragment>)}
                  </tbody>
                ); })}
              </table>
            </div>
          )}
          <p className="caption faint">The production brief is this work plan as a file: the team, every asset, its owner and its standard. A production team can use it today, with or without an engine. Download it from the top of the page.</p>
        </>}
      </section>

      <section id="ae-rules" role="tabpanel" aria-labelledby="ae-tab-rules" hidden={tab !== 'rules'} className="ae-panel">
        <h2 className="sr-only">Rules</h2>
        <div className="ae-rules">
          <section className="card stack-sm" aria-labelledby="ae-flow">
            <h3 className="heading-sm" id="ae-flow">How it would work</h3>
            <ol className="ae-flow">{ENGINE_FLOW.map((s, i) => <li key={s.title}><span className="ae-n" aria-hidden="true">{i + 1}</span><span><b>{s.title}.</b> {s.text}</span></li>)}</ol>
          </section>
          <div className="ae-rules-col">
            <section className="card stack-sm" aria-labelledby="ae-desk">
              <h3 className="heading-sm" id="ae-desk">Sign-off desk</h3>
              <p className="body-sm">Nothing leaves the floor without a person. Every finished asset stops at the sign-off desk, where people either sign it off or send it back to the agent who built it.</p>
              <p className="body-sm muted">In the simulation you stand in for those people. An asset can be sent back once in a simulated day, and signing off there approves nothing real.</p>
              <div className="row"><button className="btn btn-outline btn-sm" type="button" onClick={toSign}><Icon name="people" /> Open the sign-off desk on the floor</button></div>
            </section>
            <section className="card stack-sm" aria-labelledby="ae-people">
              <h3 className="heading-sm" id="ae-people">What stays with people</h3>
              <ul className="checklist ae-people">{HUMAN_CHECKS.map(h => <li key={h.who}><Icon name="people" /><span><b>{h.who}.</b> {h.what}</span></li>)}</ul>
            </section>
            <section className="card stack-sm" aria-labelledby="ae-open">
              <h3 className="heading-sm" id="ae-open">What the engine would ask before starting</h3>
              {plan.openPoints.length === 0 ? <p className="body-sm muted ae-none"><Icon name="check" /> Nothing. The design gives the team what it needs to start.</p>
                : <ul className="checklist">{plan.openPoints.map(p => <li key={p}><Icon name="warn" /><span>{p}</span></li>)}</ul>}
            </section>
          </div>
        </div>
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
    <Drawer open={!!desk} wide onClose={() => onDesk(null)} kicker={`${AGENTS[a].name} · ${AI_TAG}`} title={`At ${person.name}’s desk`}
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
          <div className="talk-photo"><img src={teamImage(a)} alt={`${person.name} at a desk. Illustration.`} width={1024} height={576} /><span className="tag ai"><Icon name="sparkle" /> {AI_TAG}</span></div>
          <div className="talk-who"><b>{person.name}</b><span>{AGENTS[a].name}</span><small>{person.name} is an AI agent that explains its part of the work. It builds nothing here.</small></div>
          <dl className="talk-facts">
            <div><dt>Receives</dt><dd>{AGENTS[a].receives}</dd></div>
            <div><dt>Produces</dt><dd>{AGENTS[a].produces}</dd></div>
            <div><dt>In this design</dt><dd>{l.n} {l.n === 1 ? 'asset' : 'assets'} {l.word}{l.helps > 0 ? `, ${l.helps} to help with` : ''}</dd></div>
          </dl>
          <nav className="talk-desks" aria-label="Walk to another desk">
            {AGENT_IDS.map(x => (
              <button key={x} type="button" className={x === a ? 'on' : ''} aria-current={x === a ? 'true' : undefined} aria-label={`${PERSON[x].name}, ${AGENTS[x].name}, ${AI_TAG}`} title={`${PERSON[x].name} · ${AGENTS[x].name}`} onClick={() => onDesk(x)}>
                <span className="desk-face"><img src={teamImage(x)} alt="" width={96} height={54} /><span className="face-ai" aria-hidden="true">AI</span></span><span>{PERSON[x].name}</span>
              </button>
            ))}
          </nav>
        </aside>
        <div className="talk-main">
          <div className="talk-log" role="log" aria-live="polite" aria-label={`Conversation with ${person.name}`}>
            <div className="bubble agent"><span className="bubble-who">{person.name} · {AI_TAG}</span><p>{person.hello}</p></div>
            <AnimatePresence initial={false}>
              {thread.map((t, i) => (
                <motion.div key={`${a}-${i}`} className={`bubble ${t.from}${t.failed ? ' failed' : ''}`} initial={pop} animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
                  <span className="bubble-who">{t.from === 'you' ? 'You' : `${person.name} · ${AI_TAG}`}</span>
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
