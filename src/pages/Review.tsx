// Design review (step 14): what stands in the way of approval, the items waiting for review, and
// the decision log. A decision names the record version it applies to.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Text } from '../components/Form.tsx';
import { Crumbs, InitTabs, Missing, useInit } from '../components/InitFrame.tsx';
import { newId, formatDate } from '../view.ts';
import { useApp } from '../state.tsx';
import { taxonomyNeedsReview } from '../../shared/taxonomy.ts';
import type { Decision } from '../../shared/model.ts';
import { validateJourney, dapBlocked } from '../../shared/rules/graph.ts';
import { KIND_NAMES, confirmBasis, entries, needsReview } from '../../shared/rules/review.ts';

const KIND: Record<Decision['kind'], { name: string; cls: string; icon: 'check' | 'back' | 'flag' }> = {
  approved: { name: 'Approved', cls: 'tag', icon: 'check' }, returned: { name: 'Returned for changes', cls: 'tag warn', icon: 'back' }, exception: { name: 'Exception recorded', cls: 'tag info', icon: 'flag' }
};

export function ReviewPage() { return <Ready><Review /></Ready>; }
function Review() {
  const { view, init, update } = useInit();
  const [by, setBy] = useState('');
  const [note, setNote] = useState('');
  const { taxonomy: currentTax } = useApp();
  if (!view || !init) return <Missing />;
  const flags = needsReview(init);
  const labels = new Map([...entries(init)].map(([k, e]) => [k, e.label]));
  const openSteps = view.progress.steps.filter(s => s.step.n < 14 && s.state !== 'complete');
  const findings = init.journeys.flatMap(j => validateJourney(j, init.dap).map(f => ({ j, f })));
  const critical = findings.filter(x => x.f.severity === 'critical');
  const blocked = init.journeys.flatMap(j => j.nodes.filter(n => dapBlocked(n, init.dap)).map(n => ({ j, n })));
  const stops = [
    openSteps.length && `${openSteps.length} step${openSteps.length === 1 ? ' is' : 's are'} incomplete`,
    flags.length && `${flags.length} item${flags.length === 1 ? ' needs' : 's need'} review`,
    critical.length && `${critical.length} critical journey problem${critical.length === 1 ? '' : 's'}`,
    taxonomyNeedsReview(init, currentTax) && 'the capability taxonomy changed and nobody has decided whether to move this initiative'
  ].filter(Boolean) as string[];
  const last = init.decisions.filter(d => d.kind !== 'exception').at(-1);
  const decide = (kind: Decision['kind']) => {
    update(d => { d.decisions.push({ id: newId('dec'), at: new Date().toISOString(), by: by.trim(), kind, note: note.trim(), snapshotVersion: view.row.version + 1 }); });
    setNote('');
  };
  const who = by.trim().length > 0;
  return (
    <div className="wrap page">
      <Crumbs init={init} trail={[{ label: 'Review' }]} />
      <div className="page-head"><div>
        <h1 className="heading-xl">Design review</h1>
        <p className="muted">Check what is open, confirm what changed, and record the decision. A decision applies to one version of the record.</p>
      </div></div>
      <InitTabs view={view} />

      <div className="two-col">
        <div className="stack">
          <section className={`card stack-sm verdict ${stops.length ? 'no' : 'yes'}`} aria-labelledby="rv-h">
            <div className="row"><span className="verdict-icon"><Icon name={stops.length ? 'warn' : 'check'} /></span>
              <div><h2 className="heading-sm" id="rv-h">{stops.length ? 'Not ready to approve' : 'Ready for a decision'}</h2>
                <p className="body-sm muted">{stops.length ? `${stops.join(', ')}.` : 'Steps 1 to 13 are complete, nothing is waiting for review and the journeys have no critical problems.'}</p></div></div>
            {last && <p className="body-sm"><span className={KIND[last.kind].cls}><Icon name={KIND[last.kind].icon} /> {KIND[last.kind].name}</span> at version {last.snapshotVersion}{view.row.version > (last.snapshotVersion ?? 0) && last.kind === 'approved' ? `. The record is now at version ${view.row.version}; if the design itself has changed since, ask for review again.` : '.'}</p>}
          </section>

          {openSteps.length > 0 && (
            <section className="card stack-sm" aria-labelledby="rv-steps">
              <h2 className="heading-sm" id="rv-steps">Incomplete steps</h2>
              <ul className="checklist">{openSteps.map(s => <li key={s.step.n}><Icon name="warn" /><span><Link to={`/i/${init.id}/steps/${s.step.n}`}>Step {s.step.n}: {s.step.title}</Link><br /><span className="muted">{s.missing[0]}</span></span></li>)}</ul>
            </section>
          )}

          <section className="card stack-sm" aria-labelledby="rv-review">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 className="heading-sm" id="rv-review">Needs review</h2>
              {flags.length > 1 && <button className="btn btn-outline btn-sm" type="button" onClick={() => update(d => confirmBasis(d, new Set(needsReview(d).map(f => f.key))))}><Icon name="check" /> Confirm all {flags.length}</button>}
            </div>
            {flags.length === 0
              ? <p className="body-sm faint">Nothing is waiting. When an earlier decision changes, the items built on it are listed here with their values kept.</p>
              : <ul className="review-list">{flags.map(f => (
                <li key={f.key}>
                  <div><b>{KIND_NAMES[f.kind]}: {f.label}</b>
                    <span className="body-sm muted">{f.reason === 'changed' ? 'Changed since it was confirmed: ' : 'Depends on an item waiting for review: '}{f.because.map(k => labels.get(k) ?? 'a removed item').join('; ')}</span></div>
                  <button className="btn btn-outline btn-sm" type="button" onClick={() => update(d => confirmBasis(d, new Set([f.key])))} aria-label={`Confirm ${f.label} is still correct`}><Icon name="check" /> Still correct</button>
                </li>))}</ul>}
          </section>

          <section className="card stack-sm" aria-labelledby="rv-j">
            <h2 className="heading-sm" id="rv-j">Journey checks</h2>
            {init.journeys.length === 0 ? <p className="body-sm faint">No journey has been built.</p> : findings.length === 0
              ? <p className="body-sm"><span className="tag"><Icon name="check" /> All journey checks pass</span></p>
              : <ul className="checklist">{findings.map(({ j, f }, i) => <li key={i}><Icon name={f.severity === 'critical' ? 'warn' : 'info'} /><span><Link to={`/i/${init.id}/journeys/${j.id}`}>{j.title}</Link>: {f.message} <span className={`tag ${f.severity === 'critical' ? 'warn' : 'neutral'}`}>{f.severity === 'critical' ? 'Critical' : 'Advisory'}</span></span></li>)}</ul>}
            {blocked.length > 0 && <>
              <h3 className="label">DAP-dependent items delivered through their alternative</h3>
              <ul className="checklist">{blocked.map(({ j, n }) => { const fb = j.nodes.find(x => x.id === n.fallbackNodeId); return <li key={n.id}><Icon name="lock" /><span><b>{n.title}</b> in {j.title}. {fb ? <>Alternative: {fb.title}.</> : <span className="danger-text">No alternative set.</span>}</span></li>; })}</ul>
            </>}
          </section>
        </div>

        <aside className="stack">
          <section className="card stack-sm" aria-labelledby="rv-d">
            <h2 className="heading-sm" id="rv-d">Record a decision</h2>
            <Text label="Reviewer" required hint="Sign-in is not part of this build, so the name is typed." value={by} onChange={setBy} />
            <Text label="Note" hint="Required for a return or an exception." multiline value={note} onChange={setNote} />
            <div className="stack-sm">
              <button className="btn btn-primary" type="button" disabled={!who || stops.length > 0} onClick={() => decide('approved')}><Icon name="check" /> Approve this design</button>
              <button className="btn btn-outline" type="button" disabled={!who || !note.trim()} onClick={() => decide('returned')}><Icon name="back" /> Return for changes</button>
              <button className="btn btn-outline" type="button" disabled={!who || !note.trim()} onClick={() => decide('exception')}><Icon name="flag" /> Record an exception</button>
            </div>
            <p className="body-sm faint">{!who ? 'Enter the reviewer name to record a decision.' : stops.length ? 'Approval is unavailable until the open points on the left are resolved. A return or an exception can still be recorded.' : 'Approval records the version it applies to.'}</p>
          </section>
          <section className="card stack-sm" aria-labelledby="rv-log">
            <h2 className="heading-sm" id="rv-log">Decision log</h2>
            {init.decisions.length === 0 ? <p className="body-sm faint">No decision has been recorded.</p>
              : <ol className="log">{[...init.decisions].reverse().map(d => (
                <li key={d.id}><span className={KIND[d.kind].cls}><Icon name={KIND[d.kind].icon} /> {KIND[d.kind].name}</span>
                  <b>{d.by || 'Unnamed reviewer'}</b><span className="body-sm muted">{formatDate(d.at)} · version {d.snapshotVersion}</span>
                  {d.note && <p className="body-sm">{d.note}</p>}</li>))}</ol>}
          </section>
          <Link className="btn btn-outline" to={`/i/${init.id}/handoff`}><Icon name="file" /> Go to the handoff package</Link>
        </aside>
      </div>
    </div>
  );
}
