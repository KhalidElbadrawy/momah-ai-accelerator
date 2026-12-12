// Dashboard: active initiatives, their stage, the next action and any blockers.
// What the user needs to do comes first; counts come last.
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Blockers, StageBar } from '../components/Progress.tsx';
import { Ready } from '../components/Layout.tsx';
import { Ring } from '../components/Motion.tsx';
import { useApp } from '../state.tsx';
import { viewOf, type InitiativeView } from '../view.ts';
import { stepPath } from '../../shared/model.ts';

function nextLink(v: InitiativeView) {
  return v.progress.current ? stepPath(v.row.id, v.progress.current.step.n) : `/i/${v.row.id}/summary`;
}

function NextCard({ v }: { v: InitiativeView }) {
  const cur = v.progress.current;
  return (
    <section className="card next-card" aria-labelledby="next-h">
      <div className="stack-sm">
        <span className="caption faint">Continue where you left off</span>
        <h2 className="heading-md" id="next-h"><Link to={`/i/${v.row.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{v.row.data.name}</Link></h2>
        <div className="row">
          <span className="tag neutral">{v.solution?.name ?? 'No solution chosen'}</span>
          {v.row.data.synthetic && <span className="tag info"><Icon name="info" /> Synthetic data</span>}
        </div>
        <StageBar view={v} />
        <div>
          <h3 className="label" style={{ marginBlock: '8px 4px' }}>Blockers</h3>
          <Blockers view={v} />
        </div>
      </div>
      <div className="action">
        <div className="action-head">
          <Ring value={v.progress.completeCount} total={15} />
          <span className="caption faint">Next action</span>
        </div>
        <p><b>{cur ? `${cur.step.stage}: ${cur.step.title}` : 'Design complete'}</b></p>
        <p className="body-sm muted">{v.progress.nextAction}</p>
        <Link className="btn btn-primary" to={nextLink(v)}>{cur ? 'Continue' : 'Open the summary'} <Icon name="arrow" flip /></Link>
      </div>
    </section>
  );
}

export function Dashboard() {
  const { initiatives, solutions, taxonomyRecord } = useApp();
  const views = initiatives.map(r => viewOf(r, solutions, taxonomyRecord));
  return (
    <Ready>
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1 className="heading-xl">Dashboard</h1>
            <p className="muted">Every initiative, where it stands and what it needs next.</p>
          </div>
          <Link className="btn btn-primary" to="/initiatives/new"><Icon name="plus" /> Start a new initiative</Link>
        </div>

        {views.length === 0 ? (
          <div className="state">
            <Icon name="route" />
            <h2 className="heading-sm">No initiatives yet</h2>
            <p>An initiative takes one AI solution from the tasks it changes to a learning and adoption design.{solutions.length === 0 && ' The solutions library is empty, so the first thing to do is add the AI solution.'}</p>
            {solutions.length === 0
              ? <Link className="btn btn-primary" to="/solutions?add=1"><Icon name="plus" /> Add an AI solution</Link>
              : <Link className="btn btn-primary" to="/initiatives/new">Start a new initiative</Link>}
          </div>
        ) : (
          <div className="stack">
            <NextCard v={views[0]} />
            <section aria-labelledby="all-h">
              <h2 className="heading-md" id="all-h" style={{ marginBlockEnd: 16 }}>Active initiatives ({views.length})</h2>
              <div className="table-scroll" tabIndex={0} role="region" aria-label="Initiatives table">
                <table className="list">
                  <thead><tr><th>Initiative</th><th>Progress</th><th>Next action</th><th>Blockers</th></tr></thead>
                  <tbody>
                    {views.map(v => (
                      <tr key={v.row.id}>
                        <td><Link className="title" to={`/i/${v.row.id}`}>{v.row.data.name}</Link><div className="faint">{v.solution?.name}</div></td>
                        <td data-label="Progress"><StageBar view={v} /></td>
                        <td data-label="Next action">
                          {v.progress.current
                            ? <Link to={nextLink(v)}>{v.progress.current.step.title}</Link>
                            : 'Design complete'}
                          <div className="faint">{v.progress.nextAction}</div>
                        </td>
                        <td data-label="Blockers">
                          {v.progress.blockers.length
                            ? <span className="tag warn"><Icon name="warn" /> {v.progress.blockers.length} to resolve</span>
                            : <span className="tag neutral">None</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </Ready>
  );
}
