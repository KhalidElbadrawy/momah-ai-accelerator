// Initiative Overview and the Guided Step frame.
// The step editors are not built yet; each step shows its status and what is still needed.
import { Link, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Blockers, StageBar, StepTag } from '../components/Progress.tsx';
import { Ready } from '../components/Layout.tsx';
import { useApp } from '../state.tsx';
import { viewOf, type InitiativeView } from '../view.ts';
import { KIND_NAMES, needsReview } from '../../shared/rules/review.ts';
import { STEPS } from '../../shared/model.ts';

function useView(): InitiativeView | null {
  const { id } = useParams();
  const { initiatives, solutions } = useApp();
  const row = initiatives.find(i => i.id === id);
  return row ? viewOf(row, solutions) : null;
}

function Missing() {
  return (
    <div className="wrap page">
      <div className="state" role="alert">
        <Icon name="search" />
        <h1 className="heading-sm">This initiative could not be found</h1>
        <p>It may have been deleted. Deleted initiatives can be restored from the Initiatives screen for 90 days.</p>
        <Link className="btn btn-primary" to="/initiatives">Go to Initiatives</Link>
      </div>
    </div>
  );
}

export function InitiativeOverview() {
  return <Ready><Overview /></Ready>;
}
function Overview() {
  const v = useView();
  if (!v) return <Missing />;
  const i = v.row.data, cur = v.progress.current;
  const review = needsReview(i);
  const counts: [number, string][] = [[i.tasks.length, 'Tasks changed'], [i.roles.length, 'Affected roles'], [i.objectives.length, 'Objectives'], [i.activities.length, 'Activities'], [i.journeys.length, 'Journeys']];
  return (
    <div className="wrap page">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/initiatives">Initiatives</Link><span aria-hidden="true">/</span><span>{i.name}</span></nav>
      <div className="page-head">
        <div>
          <h1 className="heading-xl">{i.name}</h1>
          <div className="row" style={{ marginBlockStart: 12 }}>
            <span className="tag neutral">{v.solution?.name ?? 'No solution chosen'}</span>
            {i.synthetic && <span className="tag info"><Icon name="info" /> Synthetic data</span>}
            <span className="tag neutral">Version {v.row.version}</span>
          </div>
        </div>
        {cur && <Link className="btn btn-primary" to={`/i/${i.id}/steps/${cur.step.n}`}>Continue: step {cur.step.n} <Icon name="arrow" flip /></Link>}
      </div>

      <div className="two-col">
        <div className="stack">
          <div className="counts">{counts.map(([n, label]) => <div key={label}><b>{n}</b><span>{label}</span></div>)}</div>
          {v.stages.map((s, si) => (
            <section className="stage-block" key={s.name} aria-labelledby={`stage-${si}`}>
              <h3 className="heading-sm" id={`stage-${si}`}>{s.name} <small>Stage {si + 1} of 6</small></h3>
              <ol className="steps">
                {s.steps.map(st => (
                  <li key={st.step.n} className={`${st.state}${cur?.step.n === st.step.n ? ' current' : ''}`}>
                    <Link to={`/i/${i.id}/steps/${st.step.n}`}>
                      <span className="num" aria-hidden="true">{st.step.n}</span>
                      <span><b>{st.step.title}</b><small>{st.state === 'complete' ? st.step.output : st.missing[0]}</small></span>
                      <StepTag state={st.state} />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>

        <aside className="stack">
          <section className="card stack-sm" aria-labelledby="where-h">
            <h2 className="heading-sm" id="where-h">Where this stands</h2>
            <StageBar view={v} />
            <p className="body-sm"><b>Next action.</b> {cur ? `Step ${cur.step.n}: ` : ''}{v.progress.nextAction}</p>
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
  const v = useView();
  const raw = useParams().n;
  const n = Number(raw);
  if (!v) return <Missing />;
  const st = v.progress.steps.find(s => s.step.n === n);
  if (!st) {
    return (
      <div className="wrap page"><div className="state" role="alert"><Icon name="search" /><h1 className="heading-sm">There is no step {raw}</h1><p>The workflow has fifteen steps.</p><Link className="btn btn-primary" to={`/i/${v.row.id}`}>Back to the overview</Link></div></div>
    );
  }
  const i = v.row.data;
  return (
    <div className="wrap page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/initiatives">Initiatives</Link><span aria-hidden="true">/</span>
        <Link to={`/i/${i.id}`}>{i.name}</Link><span aria-hidden="true">/</span><span>Step {n}</span>
      </nav>
      <div className="step-layout">
        <nav className="rail" aria-label="Steps">
          {v.stages.map(s => (
            <div key={s.name}>
              <h4>{s.name}</h4>
              {s.steps.map(x => (
                <Link key={x.step.n} to={`/i/${i.id}/steps/${x.step.n}`} aria-current={x.step.n === n ? 'step' : undefined}>
                  <Icon name={x.state === 'complete' ? 'check' : x.state === 'draft' ? 'progress' : 'circle'} />
                  <span>{x.step.n}. {x.step.title}<span className="sr-only">, {x.state === 'complete' ? 'complete' : x.state === 'draft' ? 'in progress' : 'not started'}</span></span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="stack">
          <header className="stack-sm">
            <span className="caption faint">{st.step.stage} · Step {n} of 15</span>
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

          <div className="alert info" role="note"><Icon name="info" /><div><b>The editor for this step is not built yet</b>This build checks each step against its rules and shows what is missing. Entering and changing the data arrives in a later stage of the build.</div></div>

          <div className="step-foot">
            {n > 1 ? <Link className="btn btn-outline" to={`/i/${i.id}/steps/${n - 1}`}><Icon name="back" flip /> Step {n - 1}: {STEPS[n - 2].title}</Link> : <span />}
            {n < 15 ? <Link className="btn btn-outline" to={`/i/${i.id}/steps/${n + 1}`}>Step {n + 1}: {STEPS[n].title} <Icon name="arrow" flip /></Link> : <span />}
          </div>
        </div>
      </div>
    </div>
  );
}
