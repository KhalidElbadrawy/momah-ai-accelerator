// Design review (step 14): what stands in the way of approval, the items waiting for review, and
// the decision log. A decision names the record version it applies to.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SecondReviewer } from '../components/Assist.tsx';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Text } from '../components/Form.tsx';
import { Crumbs, FlowFoot, InitTabs, Missing, useInit } from '../components/InitFrame.tsx';
import { newId } from '../view.ts';
import { longDate } from './Handoff.tsx';
import { useApp, useTaxonomy } from '../state.tsx';
import { CHANGE_KIND_NAMES, changePath, changesSince, snapshotOf, standingApproval, type Change } from '../../shared/rules/changes.ts';
import { taxonomyNeedsReview } from '../../shared/taxonomy.ts';
import { stepPath, type Decision } from '../../shared/model.ts';
import { validateJourney, dapBlocked } from '../../shared/rules/graph.ts';
import { KIND_NAMES, causeWords, confirmBasis, needsReview, reviewCauses } from '../../shared/rules/review.ts';

const KIND: Record<Decision['kind'], { name: string; cls: string; icon: 'check' | 'back' | 'flag' }> = {
  approved: { name: 'Approved', cls: 'tag', icon: 'check' }, returned: { name: 'Returned for changes', cls: 'tag warn', icon: 'back' }, exception: { name: 'Exception recorded', cls: 'tag info', icon: 'flag' }
};

export function ReviewPage() { return <Ready><Review /></Ready>; }
function Review() {
  const { view, init, update } = useInit();
  const [by, setBy] = useState('');
  const [note, setNote] = useState('');
  const { taxonomy: currentTax } = useApp();
  const tax = useTaxonomy(init);
  if (!view || !init) return <Missing />;
  const flags = needsReview(init);
  const openSteps = view.progress.steps.filter(s => s.step.n < 14 && s.state !== 'complete');
  const findings = init.journeys.flatMap(j => validateJourney(j, init.dap).map(f => ({ j, f })));
  const critical = findings.filter(x => x.f.severity === 'critical');
  const blocked = init.journeys.flatMap(j => j.nodes.filter(n => dapBlocked(n, init.dap)).map(n => ({ j, n })));
  const taxOpen = taxonomyNeedsReview(init, currentTax);
  // Each open point names the part of this page that lists it.
  const stops = [
    openSteps.length && { text: `${openSteps.length} step${openSteps.length === 1 ? ' is' : 's are'} incomplete`, to: '#rv-steps' },
    flags.length && { text: `${flags.length} item${flags.length === 1 ? ' needs' : 's need'} review`, to: '#rv-review' },
    critical.length && { text: `${critical.length} critical journey problem${critical.length === 1 ? '' : 's'}`, to: '#rv-j' },
    taxOpen && { text: 'the capability framework changed and nobody has decided whether to move this initiative', to: '' }
  ].filter(Boolean) as { text: string; to: string }[];
  const last = init.decisions.filter(d => d.kind !== 'exception').at(-1);
  const decide = (kind: Decision['kind']) => {
    update(d => { d.decisions.push({ id: newId('dec'), at: new Date().toISOString(), by: by.trim(), kind, note: note.trim(), snapshotVersion: view.row.version + 1, ...(kind === 'approved' ? { snapshot: snapshotOf(d, tax) } : {}) }); });
    setNote('');
  };
  const who = by.trim().length > 0;
  const standing = standingApproval(init);
  const diff = standing?.snapshot ? changesSince(init, standing.snapshot, tax) : null;
  const group = (title: string, icon: 'plus' | 'edit' | 'trash', list: Change[]) => list.length > 0 && (
    <div>
      <h3 className="label"><Icon name={icon} /> {title} ({list.length})</h3>
      <ul className="change-list">{list.map(c => (
        <li key={c.key}><span><b>{CHANGE_KIND_NAMES[c.kind]}:</b> {icon === 'trash' ? c.label : <Link to={changePath(init, c)}>{c.label}</Link>}</span>{c.detail && <span className="body-sm muted">{c.detail}</span>}</li>
      ))}</ul>
    </div>
  );
  const step = view.progress.steps.find(x => x.step.n === 14)!.step;
  const noNote = !note.trim();
  const jump = (e: React.MouseEvent<HTMLAnchorElement>) => { const el = document.querySelector<HTMLElement>(e.currentTarget.hash); if (el) { e.preventDefault(); el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true }); } };
  // What each decision still waits for. Shown beside its button from the start.
  const needName = !who ? ['the reviewer name'] : [];
  const waits = {
    approved: [...needName, ...stops.map(x => x.text)],
    returned: [...needName, ...(noNote ? ['a note saying what must change'] : [])],
    exception: [...needName, ...(noNote ? ['a note describing the exception'] : [])]
  };
  const choice = (kind: Decision['kind'], label: string, icon: 'check' | 'back' | 'flag', ready: string) => (
    <div className="rv-choice">
      <button className={kind === 'approved' ? 'btn btn-primary' : 'btn btn-outline'} type="button" disabled={waits[kind].length > 0} aria-describedby={`rv-why-${kind}`} onClick={() => decide(kind)}><Icon name={icon} /> {label}</button>
      <p className="body-sm rv-why" id={`rv-why-${kind}`}>
        {waits[kind].length === 0 ? <span className="rv-ok"><Icon name="check" /> {ready}</span>
          : <><span className="rv-wait"><Icon name="lock" /> Unavailable.</span> Still needed: {waits[kind].join('; ')}.</>}
      </p>
    </div>
  );
  return (
    <div className="wrap page rv">
      <Crumbs init={init} trail={[{ label: step.stage }, { label: step.title }]} />
      <InitTabs view={view} at={14} />
      <header className="stack-sm rv-head">
        <h1 className="heading-xl">Design review</h1>
        <p className="muted">Check what is open, confirm what changed, and record the decision.</p>
        <div className="rv-subject">
          <span className="tag neutral"><Icon name="file" /> Under review: version {view.row.version} of the record</span>
          <span className="body-sm muted">Last changed {longDate(view.row.updatedAt)}. A decision is saved with the record, as version {view.row.version + 1}.</span>
          <Link className="btn btn-outline btn-sm" to={`/i/${init.id}/document`}><Icon name="file" /> Read the design document</Link>
          <a className="btn btn-ghost btn-sm rv-jump" href="#rv-d" onClick={jump}><Icon name="arrow" /> Go to the decision</a>
        </div>
      </header>

      <div className="two-col">
        <div className="stack">
          <section className={`card stack-sm verdict ${stops.length ? 'no' : 'yes'}`} aria-labelledby="rv-h">
            <div className="row"><span className="verdict-icon"><Icon name={stops.length ? 'warn' : 'check'} /></span>
              <div><h2 className="heading-sm" id="rv-h">{stops.length ? 'Not ready to approve' : 'Ready for a decision'}</h2>
                {stops.length ? <ul className="rv-stops">{stops.map(x => <li key={x.text}>{x.to ? <a href={x.to} onClick={jump}>{x.text[0].toUpperCase() + x.text.slice(1)}</a> : <span>{x.text[0].toUpperCase() + x.text.slice(1)}. Decide in the notice at the top of this page.</span>}</li>)}</ul>
                  : <p className="body-sm muted">Steps 1 to 13 are complete, nothing is waiting for review and the journeys have no critical problems.</p>}</div></div>
            {last && <p className="body-sm"><span className={KIND[last.kind].cls}><Icon name={KIND[last.kind].icon} /> {KIND[last.kind].name}</span> at version {last.snapshotVersion}{last.kind === 'approved' && diff ? diff.total ? `. ${diff.total} change${diff.total === 1 ? '' : 's'} since then, listed below.` : '. Nothing in the design has changed since.' : view.row.version > (last.snapshotVersion ?? 0) && last.kind === 'approved' ? `. The record is now at version ${view.row.version}; if the design itself has changed since, ask for review again.` : '.'}</p>}
          </section>

          {standing && (
            <section className="card stack-sm" aria-labelledby="rv-ch" id="changes">
              <h2 className="heading-sm" id="rv-ch">Changed since approval (version {standing.snapshotVersion})</h2>
              {!diff ? <p className="body-sm faint">This approval was recorded before the studio kept a record of the approved design, so changes cannot be listed. Approve again to start keeping one.</p>
                : diff.total === 0 ? <p className="body-sm"><span className="tag"><Icon name="check" /> Nothing has changed</span> The approval by {standing.by || 'the reviewer'} covers the design as it is now.</p>
                  : <>
                    <p className="body-sm muted">The approval by {standing.by || 'the reviewer'} does not cover these. Re-read them, then approve again or return the design.</p>
                    {group('Added', 'plus', diff.added)}
                    {group('Changed', 'edit', diff.changed)}
                    {group('Removed', 'trash', diff.removed)}
                  </>}
            </section>
          )}

          {openSteps.length > 0 && (
            <section className="card stack-sm" aria-labelledby="rv-steps-h" id="rv-steps" tabIndex={-1}>
              <h2 className="heading-sm" id="rv-steps-h">Incomplete steps</h2>
              <ul className="checklist">{openSteps.map(s => <li key={s.step.n}><Icon name="warn" /><span><Link to={stepPath(init.id, s.step.n)}>Step {s.step.n}: {s.step.title}</Link><br /><span className="muted">{s.missing[0]}</span></span></li>)}</ul>
            </section>
          )}

          <SecondReviewer init={init} onAdd={t => setNote(n => n.trim() ? `${n.trim()}\n${t}` : t)} />

          <section className="card stack-sm" aria-labelledby="rv-review-h" id="rv-review" tabIndex={-1}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 className="heading-sm" id="rv-review-h">Needs review</h2>
              {flags.length > 1 && <button className="btn btn-outline btn-sm" type="button" onClick={() => update(d => confirmBasis(d, new Set(needsReview(d).map(f => f.key))))}><Icon name="check" /> Confirm all {flags.length}</button>}
            </div>
            {flags.length === 0
              ? <p className="body-sm faint">Nothing is waiting. When an earlier decision changes, the items built on it are listed here with their values kept.</p>
              : <ul className="review-list rv-flags">{flags.map(f => { const causes = reviewCauses(init, f); return (
                <li key={f.key}>
                  <div><b>{KIND_NAMES[f.kind]}: {f.label}</b>
                    <span className="body-sm muted">{f.reason === 'changed' ? 'Something it was confirmed against has changed. Its own values are kept.' : 'It depends on an item that is waiting for review.'}</span>
                    <ul className="rv-causes">{causes.map(c => (
                      <li key={c.key}>
                        {c.fields.length === 0 ? <span>{causeWords(c)}</span> : <>
                          <span>{KIND_NAMES[c.kind]} “{c.label}” changed:</span>
                          <dl className="rv-diff">{c.fields.map(x => <div key={x.field}><dt>{x.name}</dt><dd><span className="rv-was"><span className="sr-only">was </span>{x.was || 'empty'}</span><Icon name="arrow" flip /><span className="rv-now"><span className="sr-only">now </span>{x.now || 'empty'}</span></dd></div>)}</dl>
                        </>}
                        {!c.removed && <Link className="rv-open" to={changePath(init, c)}>Open {KIND_NAMES[c.kind].toLowerCase()}<span className="sr-only">: {c.label}</span></Link>}
                      </li>))}</ul>
                  </div>
                  <div className="row rv-acts">
                    <Link className="btn btn-ghost btn-sm" to={changePath(init, f)} aria-label={`Open ${f.label} to edit it`}><Icon name="edit" /> Open it</Link>
                    <button className="btn btn-outline btn-sm" type="button" onClick={() => update(d => confirmBasis(d, new Set([f.key])))} aria-label={`Confirm ${f.label} is still correct`}><Icon name="check" /> Still correct</button>
                  </div>
                </li>); })}</ul>}
          </section>

          <section className="card stack-sm" aria-labelledby="rv-j-h" id="rv-j" tabIndex={-1}>
            <h2 className="heading-sm" id="rv-j-h">Journey checks</h2>
            {init.journeys.length === 0 ? <p className="body-sm faint">No journey has been built. <Link to={`/i/${init.id}/journeys`}>Open the journey builder</Link>.</p> : findings.length === 0
              ? <p className="body-sm"><span className="tag"><Icon name="check" /> All journey checks pass</span></p>
              : <ul className="checklist">{findings.map(({ j, f }, i) => <li key={i}><Icon name={f.severity === 'critical' ? 'warn' : 'info'} /><span><Link to={`/i/${init.id}/journeys/${j.id}`}>{j.title}</Link>: {f.message} <span className={`tag ${f.severity === 'critical' ? 'warn' : 'neutral'}`}>{f.severity === 'critical' ? 'Critical' : 'Advisory'}</span></span></li>)}</ul>}
            {blocked.length > 0 && <>
              <h3 className="label">Items that wait for on-screen guidance, delivered through their alternative</h3>
              <ul className="checklist">{blocked.map(({ j, n }) => { const fb = j.nodes.find(x => x.id === n.fallbackNodeId); return <li key={n.id}><Icon name="lock" /><span><b>{n.title}</b> in <Link to={`/i/${init.id}/journeys/${j.id}`}>{j.title}</Link>. {fb ? <>Alternative: {fb.title}.</> : <span className="danger-text">No alternative set.</span>} <Link to={`/i/${init.id}/dap`}>Guidance readiness</Link></span></li>; })}</ul>
            </>}
          </section>
          <section className="card stack-sm" aria-labelledby="rv-log">
            <h2 className="heading-sm" id="rv-log">Decision log</h2>
            {init.decisions.length === 0 ? <p className="body-sm faint">No decision has been recorded.</p>
              : <ol className="log">{[...init.decisions].reverse().map(d => (
                <li key={d.id}><span className={KIND[d.kind].cls}><Icon name={KIND[d.kind].icon} /> {KIND[d.kind].name}</span>
                  <b>{d.by || 'Unnamed reviewer'}</b><span className="body-sm muted">{longDate(d.at)} · version {d.snapshotVersion}</span>
                  {d.note && <p className="body-sm">{d.note}</p>}</li>))}</ol>}
          </section>
        </div>

        <aside className="stack rv-side">
          <section className="card stack-sm" aria-labelledby="rv-d-h" id="rv-d" tabIndex={-1}>
            <h2 className="heading-sm" id="rv-d-h">Record a decision</h2>
            <p className="body-sm muted">Applies to version {view.row.version}, the design as it is now.</p>
            <Text label="Reviewer" required hint="Sign-in is not part of this build, so the name is typed." value={by} onChange={setBy} />
            <Text label="Note" hint="Required for a return or an exception." multiline value={note} onChange={setNote} />
            <div className="stack-sm">
              {choice('approved', 'Approve this design', 'check', 'Ready. Approval records the version it applies to.')}
              {choice('returned', 'Return for changes', 'back', 'Ready. The note goes into the decision log.')}
              {choice('exception', 'Record an exception', 'flag', 'Ready. The exception is written into the package caveats.')}
            </div>
          </section>
        </aside>
      </div>
      <FlowFoot id={init.id} n={14} />
    </div>
  );
}
