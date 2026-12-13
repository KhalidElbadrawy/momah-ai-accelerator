// The guidance register. A guided walkthrough or in-workflow practice can be proposed at any time,
// but it is delivery-ready only when on-screen guidance is implemented and validated for the exact
// task, with its launch address and access approved. This screen is where that is recorded.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Crumbs, InitTabs, Missing, useInit } from '../components/InitFrame.tsx';
import { Check, ConfirmDelete, Text } from '../components/Form.tsx';
import { newId } from '../view.ts';
import type { DapCoverage, DapState } from '../../shared/model.ts';
import { DAP_STATE_HINTS, DAP_STATE_NAMES, dapChecklist, dapFieldGroups, dapReadiness, dapTaskNeeds, dapUnlinked, linkDapRecord, removeDapRecord, usesDap } from '../../shared/rules/dap.ts';
import { confirmBasis } from '../../shared/rules/review.ts';
import { MODALITY_NAMES } from '../../shared/names.ts';

const STATE_ICON: Record<DapState, IconName> = { notAssessed: 'help', unavailable: 'x', planned: 'clock', unvalidated: 'progress', validated: 'check' };
const STATES = Object.keys(DAP_STATE_NAMES) as DapState[];
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function DapPage() { return <Ready><Dap /></Ready>; }
function Dap() {
  const { view, init, update } = useInit();
  const [filter, setFilter] = useState<DapState | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  // A new record appears above the button that made it: take the reader, and the keyboard, to it.
  useEffect(() => {
    if (!added) return;
    const el = document.getElementById(`dap-${added}`);
    if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }); setAdded(null); }
  }, [added, init]);
  if (!view || !init) return <Missing />;
  const set = (id: string, fn: (c: DapCoverage) => void) => update(d => { const c = d.dap.find(x => x.id === id); if (c) fn(c); });
  const add = (taskId: string) => {
    const id = newId('d');
    update(d => {
      d.dap.push({ id, taskId, product: '', environment: '', state: 'notAssessed', owner: '', plannedDate: '', validationEvidence: '', validationDate: '', launchUrl: '', accessApproved: false, fallback: '', risk: '', revalidationDate: '' });
      confirmBasis(d, new Set([`dap:${id}`]));
    });
    setFilter(null); setAdded(id);
  };
  const needs = dapTaskNeeds(init).filter(n => !n.hasRecord).sort((a, b) => Number(!a.need) - Number(!b.need));
  const needed = needs.filter(n => n.need).length;
  const ready = init.dap.filter(c => dapReadiness(c).deliveryReady).length;
  const active = filter && init.dap.some(c => c.state === filter) ? filter : null;
  const shown = init.dap.filter(c => !active || c.state === active);
  const taskName = (id: string) => init.tasks.find(t => t.id === id)?.name ?? 'Task removed';
  return (
    <div className="wrap page">
      <Crumbs init={init} trail={[{ label: 'Learning journey' }, { label: 'Guidance readiness' }]} />
      <div className="page-head">
        <div><h1 className="heading-xl">Guidance readiness</h1><p className="muted">A guided walkthrough runs on on-screen guidance (a digital adoption platform, DAP) laid over the live system. This page records which tasks have it, how far along it is, and what learners get while it is not ready.</p></div>
      </div>
      <InitTabs view={view} at={11} />
      {!usesDap(init) && <div className="alert info gd-note" role="status"><Icon name="info" /><div><b>Nothing in this design needs on-screen guidance yet</b>This page matters once a guided walkthrough or in-workflow practice is chosen as a learning mode or placed in a journey.</div></div>}

      <div className="gd-summary">
        <p className="gd-rule"><Icon name="shield" /><span>{init.dap.length > 0 && <b>{count(init.dap.length, 'record', 'records')}, {ready} delivery-ready. </b>}Only the last state, with a launch address and approved access, is delivery-ready.</span></p>
        {init.dap.length > 1 && (
          <div className="gd-filter" role="group" aria-label="Show records by state">
            <button type="button" className="gd-chip" aria-pressed={!active} onClick={() => setFilter(null)}>All <span className="gd-n">{init.dap.length}</span></button>
            {STATES.map(s => { const n = init.dap.filter(c => c.state === s).length; return n > 0 && (
              <button key={s} type="button" className="gd-chip" aria-pressed={active === s} onClick={() => setFilter(active === s ? null : s)}><Icon name={STATE_ICON[s]} /> {DAP_STATE_NAMES[s]} <span className="gd-n">{n}</span></button>
            ); })}
          </div>
        )}
      </div>

      {init.dap.length === 0 && <div className="state"><Icon name="shield" /><h2 className="heading-sm">No guidance records yet</h2><p>{needed > 0 ? `${count(needed, 'task needs', 'tasks need')} a record, because a guided walkthrough depends on it. Add it below.` : 'Add a record for a task when a guided walkthrough or in-workflow practice is proposed for it.'}</p></div>}
      <div className="stack">
        {shown.map(c => {
          const r = dapReadiness(c), checks = dapChecklist(c), met = checks.filter(x => x.met).length, groups = dapFieldGroups(c);
          const nodes = init.journeys.flatMap(j => j.nodes.filter(n => n.dapCoverageId === c.id).map(n => ({ j, n })));
          const modes = init.interventions.filter(x => x.dapCoverageId === c.id);
          const open = dapUnlinked(init, c), unlinked = open.nodes.length + open.modeIds.length;
          const depends = nodes.length + modes.length;
          const later = [!groups.includes('plan') && 'plan', !groups.includes('launch') && 'launch', !groups.includes('validation') && 'validation'].filter(Boolean).join(', ').replace(/, ([a-z]+)$/, ' and $1').replace(/^./, x => x.toUpperCase());
          return (
            <section className={`card gd-card ${r.deliveryReady ? 'ready' : 'not-ready'}`} key={c.id} aria-labelledby={`dap-${c.id}`}>
              <header className="gd-head">
                <div>
                  <span className="caption faint">Task</span>
                  <h2 className="heading-md" id={`dap-${c.id}`} tabIndex={-1}>{taskName(c.taskId)}</h2>
                </div>
                <span className={`tag ${r.deliveryReady ? '' : 'warn'}`}><Icon name={r.deliveryReady ? 'check' : 'lock'} /> {r.deliveryReady ? 'Delivery-ready' : 'Not delivery-ready'}</span>
              </header>
              <div className="gd-body">
                <div className="gd-form">
                  <fieldset className="field gd-states">
                    <legend>State</legend>
                    <div className="gd-state-list">
                      {STATES.map(s => (
                        <label key={s} className={c.state === s ? 'gd-state on' : 'gd-state'}>
                          <input type="radio" name={`state-${c.id}`} checked={c.state === s} onChange={() => set(c.id, x => { x.state = s; })} />
                          <Icon name={STATE_ICON[s]} /><span>{DAP_STATE_NAMES[s]}</span>
                        </label>
                      ))}
                    </div>
                    <span className="hint" role="status">{DAP_STATE_HINTS[c.state]}</span>
                  </fieldset>
                  {groups.includes('plan') && (
                    <fieldset className="gd-group">
                      <legend className="label">Plan</legend>
                      <div className="gd-fields">
                        <Text label="Guidance product" value={c.product} onChange={v => set(c.id, x => { x.product = v; })} hint="The product the guidance is built in" />
                        <Text label="Environment" value={c.environment} onChange={v => set(c.id, x => { x.environment = v; })} hint="For example: training, production" />
                        <Text label="Owner" value={c.owner} onChange={v => set(c.id, x => { x.owner = v; })} hint="A role or team, not a person" />
                        <Text label="Planned date" type="date" value={c.plannedDate} onChange={v => set(c.id, x => { x.plannedDate = v; })} />
                      </div>
                    </fieldset>
                  )}
                  {groups.includes('launch') && (
                    <fieldset className="gd-group">
                      <legend className="label">Launch</legend>
                      <Text label="Launch address" value={c.launchUrl} onChange={v => set(c.id, x => { x.launchUrl = v; })} hint="Recorded for the delivery team. This tool never opens it." />
                      <Check label="Access approved" checked={c.accessApproved} onChange={v => set(c.id, x => { x.accessApproved = v; })} hint="Learners in the affected roles are approved to use the guidance." />
                    </fieldset>
                  )}
                  {groups.includes('validation') && (
                    <fieldset className="gd-group">
                      <legend className="label">Validation</legend>
                      <Text label="Validation evidence" value={c.validationEvidence} onChange={v => set(c.id, x => { x.validationEvidence = v; })} hint="What showed that the guidance works on this exact task" />
                      <div className="gd-fields">
                        <Text label="Validation date" type="date" value={c.validationDate} onChange={v => set(c.id, x => { x.validationDate = v; })} />
                        <Text label="Revalidation due" type="date" value={c.revalidationDate} onChange={v => set(c.id, x => { x.revalidationDate = v; })} />
                      </div>
                    </fieldset>
                  )}
                  {later && <p className="body-sm faint gd-later"><Icon name="info" /> <span>{c.state === 'unavailable' ? 'Nothing more to record while it is unavailable.' : `${later} fields appear as the state moves forward.`}</span></p>}
                  <fieldset className="gd-group">
                    <legend className="label">While it is not ready</legend>
                    <div className="gd-fields wide">
                      <Text label="Alternative while not ready" multiline value={c.fallback} onChange={v => set(c.id, x => { x.fallback = v; })} hint="What learners get instead" />
                      <Text label="Risk" multiline value={c.risk} onChange={v => set(c.id, x => { x.risk = v; })} />
                    </div>
                  </fieldset>
                </div>
                <aside className={`gd-checks ${r.deliveryReady ? 'ok' : 'no'}`} aria-label={`What ${taskName(c.taskId)} needs before it is delivery-ready`}>
                  <h3 className="label">{r.deliveryReady ? 'Delivery-ready' : 'Needed before it is delivery-ready'}</h3>
                  <p className="body-sm" role="status"><b>{met} of {checks.length} met.</b>{r.deliveryReady ? ' The delivery team can use the launch address.' : ''}</p>
                  <ol>
                    {checks.map(x => (
                      <li key={x.key} className={x.met ? 'met' : ''}>
                        <span className="gd-tick" aria-hidden="true">{x.met && <Icon name="check" />}</span>
                        <span><span className="sr-only">{x.met ? 'Met: ' : 'Still needed: '}</span>{x.label}{x.note && <small>{x.note}</small>}</span>
                      </li>
                    ))}
                  </ol>
                </aside>
              </div>
              <div className="gd-used">
                <h3 className="label">Depends on this record</h3>
                {depends === 0 && <p className="body-sm faint">Nothing depends on it yet.</p>}
                <ul>
                  {nodes.map(({ j, n }) => {
                    const fb = j.nodes.find(x => x.id === n.fallbackNodeId);
                    return <li key={n.id}><Icon name="route" /><span><Link to={`/i/${init.id}/journeys/${j.id}`}>{n.title}</Link> in {j.title}. {r.deliveryReady ? 'Deliverable.' : fb ? <>Shown as blocked; learners get <b>{fb.title}</b> instead.</> : <b>Blocked with no alternative.</b>}</span></li>;
                  })}
                  {modes.map(m => <li key={m.id}><Icon name="layers" /><span><Link to={`/i/${init.id}/steps/9`}>Learning mode: {MODALITY_NAMES[m.modality]}</Link>{m.fallbackModality ? <>, with {MODALITY_NAMES[m.fallbackModality]} as the alternative</> : <b>, with no alternative</b>}.</span></li>)}
                </ul>
                {unlinked > 0 && (
                  <div className="alert warn" role="status"><Icon name="warn" /><div><b>{count(unlinked, 'guided item for this task is', 'guided items for this task are')} not linked to this record</b>Until linked, the journey does not hold {unlinked === 1 ? 'it' : 'them'} back while the guidance is not ready.
                    <div><button className="btn btn-outline btn-sm" type="button" onClick={() => update(d => linkDapRecord(d, c.id))}><Icon name="plus" /> Link to this record</button></div></div></div>
                )}
              </div>
              {depends === 0
                ? <ConfirmDelete label="Remove record" what="Nothing depends on this record. Removing it changes nothing else in the design." onConfirm={() => update(d => { removeDapRecord(d, c.id); })} />
                : (
                  <details className="confirm gd-remove">
                    <summary className="btn btn-outline btn-sm"><Icon name="trash" /> Remove record</summary>
                    <div className="gd-blocked" role="group" aria-label="Why this record cannot be removed">
                      <p className="body-sm"><b>This record cannot be removed yet.</b> {[nodes.length > 0 && count(nodes.length, 'journey item', 'journey items'), modes.length > 0 && count(modes.length, 'learning mode', 'learning modes')].filter(Boolean).join(' and ')} {depends === 1 ? 'depends' : 'depend'} on it. Without the record nothing would hold {depends === 1 ? 'it' : 'them'} back, and a walkthrough with no guidance behind it would look deliverable.</p>
                      <p className="body-sm">To remove it, first take the dependency off each one listed above:</p>
                      <ul className="body-sm">
                        {nodes.length > 0 && <li>Journey item: open it in the journey builder and set its on-screen guidance to no dependency.</li>}
                        {modes.length > 0 && <li>Learning mode: open <Link to={`/i/${init.id}/steps/9`}>Learning and assessment modes</Link> and clear its coverage record.</li>}
                      </ul>
                    </div>
                  </details>
                )}
            </section>
          );
        })}
      </div>

      {needs.length > 0 && (
        <section className="card gd-add" aria-labelledby="add-dap">
          <h2 className="heading-sm" id="add-dap">Add a coverage record</h2>
          <p className="body-sm muted">{needed > 0
            ? 'A task needs a record when a guided walkthrough or in-workflow practice depends on it. The other tasks are optional.'
            : 'No task is waiting for a record. These tasks have no guided walkthrough, so a record is optional.'}</p>
          <ul className="gd-tasks">
            {needs.map(n => (
              <li key={n.taskId} className={n.need ? 'needed' : ''}>
                <div>
                  <b>{taskName(n.taskId)}</b>
                  <span className="body-sm muted">{n.need === 'journey' ? 'A journey has a guided item for this task.' : n.need === 'mode' ? 'A guided learning mode was chosen for this task.' : 'Nothing guided uses this task.'}</span>
                </div>
                <span className={n.need ? 'tag warn' : 'tag neutral'}>{n.need ? <><Icon name="warn" /> Needed</> : 'Optional'}</span>
                <button className={n.need ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm'} type="button" onClick={() => add(n.taskId)} aria-label={`Add a record for ${taskName(n.taskId)}`}><Icon name="plus" /> Add record</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
