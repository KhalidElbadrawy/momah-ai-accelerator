// The DAP register. A guided walkthrough or in-workflow practice can be proposed at any time, but
// it is delivery-ready only when an overlay is implemented and validated for the exact task, with
// its launch address and access approved. This screen is where that is recorded.
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Crumbs, InitTabs, Missing, useInit } from '../components/InitFrame.tsx';
import { Check, ConfirmDelete, Text } from '../components/Form.tsx';
import { newId } from '../view.ts';
import type { DapCoverage, DapState } from '../../shared/model.ts';
import { DAP_STATE_NAMES, dapReadiness } from '../../shared/rules/dap.ts';
import { confirmBasis } from '../../shared/rules/review.ts';
import { MODALITY_NAMES } from '../../shared/names.ts';

const STATE_ICON: Record<DapState, IconName> = { notAssessed: 'help', unavailable: 'x', planned: 'clock', unvalidated: 'progress', validated: 'check' };
const STATES = Object.keys(DAP_STATE_NAMES) as DapState[];

export function DapPage() { return <Ready><Dap /></Ready>; }
function Dap() {
  const { view, init, update } = useInit();
  if (!view || !init) return <Missing />;
  const set = (id: string, fn: (c: DapCoverage) => void) => update(d => { const c = d.dap.find(x => x.id === id); if (c) fn(c); });
  const uncovered = init.tasks.filter(t => !init.dap.some(c => c.taskId === t.id));
  const add = (taskId: string) => update(d => {
    const id = newId('d');
    d.dap.push({ id, taskId, product: '', environment: '', state: 'notAssessed', owner: '', plannedDate: '', validationEvidence: '', validationDate: '', launchUrl: '', accessApproved: false, fallback: '', risk: '', revalidationDate: '' });
    confirmBasis(d, new Set([`dap:${id}`]));
  });
  return (
    <div className="wrap page">
      <Crumbs init={init} trail={[{ label: 'Learning journey' }, { label: 'Guidance readiness' }]} />
      <div className="page-head">
        <div><h1 className="heading-xl">Guidance readiness</h1><p className="muted">This design uses a guided walkthrough, which runs on a Digital Adoption Platform (DAP) overlay. This register records which tasks have that overlay, how far along it is, and what learners get instead while it is not ready.</p></div>
      </div>
      <InitTabs view={view} at={11} />
      <div className="dap-legend" aria-label="The five states">
        {STATES.map(s => <span key={s} className={`dap-state s-${s}`}><Icon name={STATE_ICON[s]} /> {DAP_STATE_NAMES[s]}</span>)}
        <span className="body-sm faint">Only the last state, with a launch address and approved access, is delivery-ready.</span>
      </div>

      {init.dap.length === 0 && <div className="state"><Icon name="shield" /><h2 className="heading-sm">No DAP coverage recorded</h2><p>Add a record for each task where a guided walkthrough or in-workflow practice is proposed.</p></div>}
      <div className="stack">
        {init.dap.map(c => {
          const r = dapReadiness(c), task = init.tasks.find(t => t.id === c.taskId);
          const nodes = init.journeys.flatMap(j => j.nodes.filter(n => n.dapCoverageId === c.id).map(n => ({ j, n })));
          const modes = init.interventions.filter(x => x.dapCoverageId === c.id);
          return (
            <section className={`card dap-card ${r.deliveryReady ? 'ready' : 'not-ready'}`} key={c.id} aria-labelledby={`dap-${c.id}`}>
              <header className="dap-head">
                <div>
                  <span className="caption faint">Task</span>
                  <h2 className="heading-md" id={`dap-${c.id}`}>{task?.name ?? 'Task removed'}</h2>
                </div>
                <div className={`dap-verdict ${r.deliveryReady ? 'ok' : 'no'}`} role="status">
                  <Icon name={r.deliveryReady ? 'check' : 'lock'} />
                  <div><b>{r.deliveryReady ? 'Delivery-ready' : 'Not delivery-ready'}</b><span>{r.reason}</span></div>
                </div>
              </header>
              <div className="dap-grid">
                <fieldset className="field dap-states">
                  <legend>State</legend>
                  {STATES.map(s => (
                    <label key={s} className={c.state === s ? `dap-state s-${s} on` : `dap-state s-${s}`}>
                      <input type="radio" className="sr-only" name={`state-${c.id}`} checked={c.state === s} onChange={() => set(c.id, x => { x.state = s; })} />
                      <Icon name={STATE_ICON[s]} /> {DAP_STATE_NAMES[s]}
                    </label>
                  ))}
                </fieldset>
                <div className="grid-2">
                  <Text label="DAP product" value={c.product} onChange={v => set(c.id, x => { x.product = v; })} />
                  <Text label="Environment" value={c.environment} onChange={v => set(c.id, x => { x.environment = v; })} hint="For example: training, production" />
                  <Text label="Owner" value={c.owner} onChange={v => set(c.id, x => { x.owner = v; })} />
                  <Text label="Planned date" type="date" value={c.plannedDate} onChange={v => set(c.id, x => { x.plannedDate = v; })} />
                  <Text label="Validation evidence" value={c.validationEvidence} onChange={v => set(c.id, x => { x.validationEvidence = v; })} hint="What showed that the overlay works on this exact task" />
                  <Text label="Validation date" type="date" value={c.validationDate} onChange={v => set(c.id, x => { x.validationDate = v; })} />
                  <Text label="Launch address" value={c.launchUrl} onChange={v => set(c.id, x => { x.launchUrl = v; })} hint="Recorded for the delivery team. This tool never opens it." />
                  <Text label="Revalidation due" type="date" value={c.revalidationDate} onChange={v => set(c.id, x => { x.revalidationDate = v; })} />
                </div>
                <Check label="Access approved" checked={c.accessApproved} onChange={v => set(c.id, x => { x.accessApproved = v; })} hint="Learners in the affected roles are approved to use the overlay." />
                <div className="grid-2">
                  <Text label="Alternative while not ready" multiline value={c.fallback} onChange={v => set(c.id, x => { x.fallback = v; })} />
                  <Text label="Risk" multiline value={c.risk} onChange={v => set(c.id, x => { x.risk = v; })} />
                </div>
              </div>
              <div className="dap-used">
                <h3 className="label">Depends on this record</h3>
                {nodes.length + modes.length === 0 && <p className="body-sm faint">Nothing depends on it yet.</p>}
                <ul>
                  {nodes.map(({ j, n }) => {
                    const fb = j.nodes.find(x => x.id === n.fallbackNodeId);
                    return <li key={n.id}><Icon name="route" /><span><Link to={`/i/${init.id}/journeys/${j.id}`}>{n.title}</Link> in {j.title}. {r.deliveryReady ? 'Deliverable.' : fb ? <>Shown as blocked; learners get <b>{fb.title}</b> instead.</> : <b>Blocked with no alternative.</b>}</span></li>;
                  })}
                  {modes.map(m => <li key={m.id}><Icon name="layers" /><span>Learning mode: {MODALITY_NAMES[m.modality]}{m.fallbackModality ? <>, with {MODALITY_NAMES[m.fallbackModality]} as the alternative</> : <b>, with no alternative</b>}.</span></li>)}
                </ul>
              </div>
              {nodes.length + modes.length === 0 && <ConfirmDelete label="Delete record" what="Nothing depends on this record." onConfirm={() => update(d => { d.dap = d.dap.filter(x => x.id !== c.id); })} />}
            </section>
          );
        })}
      </div>
      {uncovered.length > 0 && (
        <section className="card" style={{ marginBlockStart: 24 }} aria-labelledby="add-dap">
          <h2 className="heading-sm" id="add-dap">Add a coverage record</h2>
          <p className="body-sm muted" style={{ marginBlock: '4px 12px' }}>Tasks with no record yet:</p>
          <div className="row">{uncovered.map(t => <button key={t.id} className="btn btn-outline btn-sm" type="button" onClick={() => add(t.id)}><Icon name="plus" /> {t.name}</button>)}</div>
        </section>
      )}
    </div>
  );
}
