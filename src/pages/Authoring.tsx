// The authoring engine, shown as a concept. No agent runs here and nothing is produced. The work
// plan is real: it is worked out from the design, and can be downloaded as a production brief.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Select } from '../components/Form.tsx';
import { Crumbs, Missing, useInit } from '../components/InitFrame.tsx';
import { useApp } from '../state.tsx';
import { download } from './Manifest.tsx';
import { minutes } from '../../shared/names.ts';
import { AGENTS, AGENT_IDS, CONCEPT_NOTE, ENGINE_FLOW, HUMAN_CHECKS, productionBrief, workPlan, type AgentId } from '../../shared/authoring.ts';

const ICON: Record<AgentId, IconName> = { producer: 'route', writer: 'edit', assessor: 'target', media: 'play', localiser: 'book', reviewer: 'shield' };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'initiative';

export function AuthoringPage() { return <Ready><Authoring /></Ready>; }
function Authoring() {
  const { view, init } = useInit();
  const { standards, adoption } = useApp();
  const [agent, setAgent] = useState<'' | AgentId>('');
  const [journey, setJourney] = useState('');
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

      <section className="stack" aria-labelledby="ae-team">
        <div><h2 className="heading-md" id="ae-team">The team</h2><p className="muted body-sm">Six agents, each with one job. The numbers are for this design: assets an agent would own, and assets it would help with.</p></div>
        <ul className="ae-team">
          {AGENT_IDS.map(a => (
            <li className="card ae-agent" key={a}>
              <div className="ae-agent-head"><span className="help-icon"><Icon name={ICON[a]} /></span><div><h3 className="heading-sm">{AGENTS[a].name}</h3><p className="body-sm muted">{AGENTS[a].does}</p></div></div>
              <dl>
                <div><dt>Receives</dt><dd>{AGENTS[a].receives}</dd></div>
                <div><dt>Produces</dt><dd>{AGENTS[a].produces}</dd></div>
              </dl>
              <p className="ae-load"><b>{a === 'producer' ? plan.assets.length : plan.byAgent[a].owns}</b> {a === 'producer' ? 'assets to plan' : 'to build'}{a !== 'producer' && plan.byAgent[a].helps > 0 && <> · <b>{plan.byAgent[a].helps}</b> to help with</>}</p>
              <span className="tag neutral"><Icon name="circle" /> Not running in this version</span>
            </li>
          ))}
        </ul>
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
    </div>
  );
}
