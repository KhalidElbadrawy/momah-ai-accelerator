// An initiative is its flow. Opening one goes to the step that needs attention next; the summary
// shows where the whole design stands. Each step shows its status, what is still needed, and its editor.
import { Link, Navigate, useParams } from 'react-router-dom';
import { BriefCard } from '../components/Assist.tsx';
import { Icon } from '../components/Icon.tsx';
import { StepTag } from '../components/Progress.tsx';
import { Ready } from '../components/Layout.tsx';
import { StepEditor } from './StepEditors.tsx';
import { Crumbs, FlowFoot, InitTabs, Missing, useInit } from '../components/InitFrame.tsx';
import { KIND_NAMES, needsReview } from '../../shared/rules/review.ts';
import { stepPath } from '../../shared/model.ts';
import { useTaxonomy } from '../state.tsx';
import { changePath, changesSince, standingApproval } from '../../shared/rules/changes.ts';
import { openBlockers, plainWords, savedTimes } from '../../shared/rules/summary.ts';
import { shortDate, shortDay } from '../../shared/lists.ts';

const useView = () => useInit().view;

// /i/:id: straight into the flow, at the first step whose gate does not pass.
export function InitiativeOpen() {
  return <Ready><Open /></Ready>;
}
function Open() {
  const v = useView();
  if (!v) return <Missing />;
  return <Navigate to={v.progress.current ? stepPath(v.row.id, v.progress.current.step.n) : `/i/${v.row.id}/summary`} replace />;
}

export function InitiativeOverview() {
  return <Ready><Overview /></Ready>;
}
function Overview() {
  const { view: v, update } = useInit();
  const tax = useTaxonomy(v?.row.data);
  if (!v) return <Missing />;
  const i = v.row.data, cur = v.progress.current;
  const review = needsReview(i);
  const standing = standingApproval(i);
  const drift = standing?.snapshot ? changesSince(i, standing.snapshot, tax).total : 0;
  // Each number opens the place where those items are edited.
  const counts: [number, string, string][] = [
    [i.tasks.length, 'Tasks changed', stepPath(i.id, 2)], [i.roles.length, 'Affected roles', stepPath(i.id, 4)], [i.objectives.length, 'Objectives', stepPath(i.id, 8)],
    [i.activities.length, 'Activities', stepPath(i.id, 10)], [i.journeys.length, 'Journeys', stepPath(i.id, 11)]];
  const open = openBlockers(i.id, v.progress);
  const created = Number.isNaN(Date.parse(i.createdAt)) ? '' : shortDay(i.createdAt);
  return (
    <div className="wrap page">
      <Crumbs init={i} trail={[{ label: 'Summary' }]} />
      <div className="page-head">
        <div>
          <h1 className="heading-xl">{i.name}</h1>
          <div className="row" style={{ marginBlockStart: 12 }}>
            {i.demo && <span className="tag demo"><Icon name="play" /> Demo</span>}
            {i.synthetic && <span className="tag info"><Icon name="info" /> Synthetic data</span>}
            {drift > 0 && <Link className="tag warn" to={`/i/${i.id}/review#changes`}><Icon name="warn" /> {drift} change{drift === 1 ? '' : 's'} since approval</Link>}
            {standing && drift === 0 && <span className="tag"><Icon name="check" /> Approved</span>}
          </div>
          <dl className="sum-facts">
            <div><dt>Solution</dt><dd>{v.solution ? <Link to={stepPath(i.id, 1)}>{v.solution.name}</Link> : <Link to={stepPath(i.id, 1)}>No solution chosen</Link>}</dd></div>
            <div><dt>Owner</dt><dd>{i.owner.trim() || <Link to={stepPath(i.id, 1)}>Not set</Link>}</dd></div>
            {created && <div><dt>Created</dt><dd><time dateTime={i.createdAt}>{created}</time></dd></div>}
            <div><dt>Last changed</dt><dd><time dateTime={v.row.updatedAt} title={savedTimes(v.row.version)}>{shortDate(v.row.updatedAt)}</time><span className="sr-only"> ({savedTimes(v.row.version)})</span></dd></div>
          </dl>
        </div>
        <div className="row">
          <Link className="btn btn-outline" to={`/initiatives/new?from=${i.id}`}><Icon name="copy" /> Start a new design from this one</Link>
          {cur && <Link className="btn btn-primary" to={stepPath(i.id, cur.step.n)}>Continue: {cur.step.title} <Icon name="arrow" flip /></Link>}
        </div>
      </div>
      <InitTabs view={v} />
      {i.copiedFrom && i.decisions.length === 0 && (
        <div className="alert info" role="note" style={{ marginBlockEnd: 24 }}><Icon name="copy" /><div><b>Started from “{i.copiedFrom.name}”</b>The design was copied; what was known about people was not. Target levels are to confirm, current capability is empty, cohorts are not assessed and on-screen guidance is not validated. Check each step before the design review.</div></div>
      )}

      <div className="two-col">
        <div className="stack">
          <ul className="sum-counts" aria-label="What the design holds">
            {counts.map(([n, label, to]) => <li key={label}><Link to={to} aria-label={`${n} ${label.toLowerCase()}`}><b>{n}</b><span>{label} <Icon name="arrow" flip /></span></Link></li>)}
          </ul>
          <BriefCard init={i} update={update} solution={v.solution} savedAt={v.row.updatedAt} />
          <section className="stack-sm" aria-labelledby="groups-h">
            <h2 className="heading-sm" id="groups-h">The six groups of steps</h2>
            <ol className="sum-groups">
              {v.stages.map((g, gi) => {
                const done = g.steps.filter(s => s.state === 'complete').length;
                const next = g.steps.find(s => s.state !== 'complete');
                return (
                  <li key={g.name} className={g.state}>
                    <Link to={stepPath(i.id, (next ?? g.steps[0]).step.n)}>
                      <span className="num" aria-hidden="true">{g.state === 'done' ? <Icon name="check" /> : gi + 1}</span>
                      <span className="sum-group-text">
                        <b>{g.name}</b>
                        <small>{next ? `${next.step.title}: ${next.missing[0]}` : 'All steps complete'}</small>
                      </span>
                      <span className={g.state === 'done' ? 'tag' : g.state === 'part' ? 'tag warn' : 'tag neutral'}><Icon name={g.state === 'done' ? 'check' : g.state === 'part' ? 'progress' : 'circle'} /> {done} of {g.steps.length}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <aside className="stack">
          <section className="card stack-sm" aria-labelledby="where-h">
            <h2 className="heading-sm" id="where-h">Next action</h2>
            {cur ? <>
              <p className="body-sm"><Link className="sum-next" to={stepPath(i.id, cur.step.n)}><b>Step {cur.step.n} of 15: {cur.step.title}</b></Link></p>
              {cur.missing.length === 1
                ? <p className="body-sm">{cur.missing[0]}</p>
                : <><p className="caption faint">This step still needs:</p><ul className="blockers">{cur.missing.map((m, n) => <li key={n}><Icon name="circle" /><span>{m}</span></li>)}</ul></>}
            </> : <>
              <p className="body-sm">{v.progress.nextAction}</p>
              <p className="body-sm"><Link to={`/i/${i.id}/handoff`}>Open the handoff package</Link></p>
            </>}
          </section>
          <section className="card stack-sm" aria-labelledby="block-h">
            <h2 className="heading-sm" id="block-h">Blockers</h2>
            {open.length === 0
              ? <p className="body-sm faint">No blockers.</p>
              : <ul className="blockers">{open.map(b => <li key={b.key}><Icon name="warn" /><Link to={b.to}>{b.lead && <b>{b.lead}: </b>}{b.message}</Link></li>)}</ul>}
          </section>
          <section className="card stack-sm" aria-labelledby="review-h">
            <h2 className="heading-sm" id="review-h">Needs review</h2>
            {review.length === 0
              ? <p className="body-sm faint">Nothing is waiting for review. When an earlier decision changes, the items built on it are listed here with their values kept.</p>
              : <ul className="blockers">{review.map(f => <li key={f.key}><Icon name="warn" /><Link to={changePath(i, f)}><b>{plainWords(KIND_NAMES[f.kind])}:</b> {f.label}</Link></li>)}</ul>}
          </section>
        </aside>
      </div>
    </div>
  );
}

export function StepPage() {
  return <Ready><Step /></Ready>;
}
function Step() {
  const { view: v, update } = useInit();
  const raw = useParams().n;
  const n = Number(raw);
  if (!v) return <Missing />;
  const st = v.progress.steps.find(s => s.step.n === n);
  if (!st) {
    return (
      <div className="wrap page"><div className="state" role="alert"><Icon name="search" /><h1 className="heading-sm">That step does not exist</h1><p>The address may be mistyped.</p><Link className="btn btn-primary" to={`/i/${v.row.id}`}>Continue the initiative</Link></div></div>
    );
  }
  // The journey builder, the design review and the handoff are screens of their own.
  if (n === 11 || n === 14 || n === 15) return <Navigate to={stepPath(v.row.id, n)} replace />;
  const i = v.row.data;
  // The group bar and the step tabs already say where this step sits, so the page starts with its
  // title. What is still needed is listed by the editor, which can offer the fix beside each line.
  return (
    <div className="wrap page step-page">
      <Crumbs init={i} trail={[{ label: `Step ${n} of ${v.progress.steps.length}` }]} />
      <InitTabs view={v} at={n} />
      <div className="step-body">
        <header className="step-head">
          <h1 className="heading-lg">{st.step.title}</h1>
          <StepTag state={st.state} />
          <p className="body-sm muted">Output: {st.step.output}</p>
        </header>
        <StepEditor n={n} init={i} view={v} update={update} status={st} />
        <FlowFoot id={i.id} n={n} />
      </div>
    </div>
  );
}
