// An initiative is its flow. Opening one goes to the step that needs attention next; the summary
// shows where the whole design stands. Each step shows its status, what is still needed, and its editor.
import { Link, Navigate, useParams } from 'react-router-dom';
import { BriefCard } from '../components/Assist.tsx';
import { Icon } from '../components/Icon.tsx';
import { Blockers, StageBar, StepTag } from '../components/Progress.tsx';
import { Ready } from '../components/Layout.tsx';
import { StepEditor } from './StepEditors.tsx';
import { Crumbs, FlowFoot, InitTabs, Missing, useInit } from '../components/InitFrame.tsx';
import { KIND_NAMES, needsReview } from '../../shared/rules/review.ts';
import { stepPath } from '../../shared/model.ts';
import { useTaxonomy } from '../state.tsx';
import { changesSince, standingApproval } from '../../shared/rules/changes.ts';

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
  const counts: [number, string][] = [[i.tasks.length, 'Tasks changed'], [i.roles.length, 'Affected roles'], [i.objectives.length, 'Objectives'], [i.activities.length, 'Activities'], [i.journeys.length, 'Journeys']];
  return (
    <div className="wrap page">
      <Crumbs init={i} trail={[{ label: 'Summary' }]} />
      <div className="page-head">
        <div>
          <h1 className="heading-xl">{i.name}</h1>
          <div className="row" style={{ marginBlockStart: 12 }}>
            <span className="tag neutral">{v.solution?.name ?? 'No solution chosen'}</span>
            {i.demo && <span className="tag demo"><Icon name="play" /> Demo</span>}
            {i.synthetic && <span className="tag info"><Icon name="info" /> Synthetic data</span>}
            <span className="tag neutral">Version {v.row.version}</span>
            {drift > 0 && <Link className="tag warn" to={`/i/${i.id}/review#changes`}><Icon name="warn" /> {drift} change{drift === 1 ? '' : 's'} since approval</Link>}
            {standing && drift === 0 && <span className="tag"><Icon name="check" /> Approved</span>}
          </div>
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
          <div className="counts">{counts.map(([n, label]) => <div key={label}><b>{n}</b><span>{label}</span></div>)}</div>
          <ol className="groups">
            {v.stages.map((g, gi) => {
              const done = g.steps.filter(s => s.state === 'complete').length;
              const next = g.steps.find(s => s.state !== 'complete');
              return (
                <li key={g.name} className={g.state} style={{ '--i': gi } as React.CSSProperties}>
                  <Link to={stepPath(i.id, (next ?? g.steps[0]).step.n)}>
                    <span className="num" aria-hidden="true">{g.state === 'done' ? <Icon name="check" /> : gi + 1}</span>
                    <span>
                      <b>{g.name}</b>
                      <small>{next ? next.missing[0] : g.steps.map(s => s.step.output).join(' · ')}</small>
                    </span>
                    <span className={g.state === 'done' ? 'tag' : g.state === 'part' ? 'tag warn' : 'tag neutral'}><Icon name={g.state === 'done' ? 'check' : g.state === 'part' ? 'progress' : 'circle'} /> {done} of {g.steps.length}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <BriefCard init={i} update={update} solution={v.solution} />
        </div>

        <aside className="stack">
          <section className="card stack-sm" aria-labelledby="where-h">
            <h2 className="heading-sm" id="where-h">Where this stands</h2>
            <StageBar view={v} />
            <p className="body-sm"><b>Next action.</b> {cur ? `${cur.step.title}: ` : ''}{v.progress.nextAction}</p>
          </section>
          <section className="card stack-sm" aria-labelledby="block-h">
            <h2 className="heading-sm" id="block-h">Blockers</h2>
            <Blockers view={v} />
          </section>
          <section className="card stack-sm" aria-labelledby="review-h">
            <h2 className="heading-sm" id="review-h">Needs review</h2>
            {review.length === 0
              ? <p className="body-sm faint">Nothing is waiting for review. When an earlier decision changes, the items built on it are listed here with their values kept.</p>
              : <ul className="blockers">{review.map(f => <li key={f.key}><Icon name="warn" /><span><b>{KIND_NAMES[f.kind]}:</b> {f.label}</span></li>)}</ul>}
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
  const group = v.stages.find(g => g.name === st.step.stage)!;
  const pos = group.steps.findIndex(s => s.step.n === n) + 1;
  return (
    <div className="wrap page">
      <Crumbs init={i} trail={[{ label: st.step.stage }, { label: st.step.title }]} />
      <InitTabs view={v} at={n} />
      <div className="step-body">
        <header className="stack-sm">
          <span className="caption faint">{st.step.stage}{group.steps.length > 1 ? ` · ${pos} of ${group.steps.length}` : ''}</span>
          <h1 className="heading-xl">{st.step.title}</h1>
          <div className="row"><StepTag state={st.state} /><span className="body-sm muted">Output: {st.step.output}</span></div>
        </header>

        {st.state === 'complete' ? (
          <div className="alert ok" role="status"><Icon name="check" /><div><b>This step is complete</b>Its gate passes with the data recorded so far.</div></div>
        ) : (
          <section className="card" aria-labelledby="need-h">
            <h2 className="heading-sm" id="need-h" style={{ marginBlockEnd: 8 }}>Still needed to complete this step</h2>
            <ul className="checklist">{st.missing.map(m => <li key={m}><Icon name="warn" /><span>{m}</span></li>)}</ul>
          </section>
        )}

        <StepEditor n={n} init={i} view={v} update={update} />
        <FlowFoot id={i.id} n={n} />
      </div>
    </div>
  );
}
