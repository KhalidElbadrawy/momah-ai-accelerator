// Dashboard: active initiatives, their stage, the next action and any blockers.
// What the user needs to do comes first; counts come last.
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Blockers, StageBar } from '../components/Progress.tsx';
import { Ready } from '../components/Layout.tsx';
import { Ring } from '../components/Motion.tsx';
import { PortfolioCapability } from '../components/PortfolioCapability.tsx';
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
          {v.row.data.demo && <span className="tag demo"><Icon name="play" /> Demo</span>}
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
  // The view is in the address (/dashboard?view=capability) so it can be linked to directly.
  const [params, setParams] = useSearchParams();
  const capability = params.get('view') === 'capability';
  const show = (view: 'work' | 'capability') => setParams(prev => {
    const next = new URLSearchParams(prev);
    if (view === 'capability') next.set('view', 'capability'); else next.delete('view');
    return next;
  }, { replace: true });
  return (
    <Ready>
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1 className="heading-xl">Dashboard</h1>
            <p className="muted">Progress across every solution and initiative: where each stands and what it needs next.</p>
          </div>
          <Link className="btn btn-primary" to="/initiatives/new"><Icon name="plus" /> Start an initiative</Link>
        </div>

        <div className="seg dash-switch" role="group" aria-label="Dashboard view" id="dash-view">
          <button type="button" id="dash-view-work" aria-pressed={!capability} onClick={() => show('work')}>
            <Icon name={!capability ? 'check' : 'route'} /> Work in progress
          </button>
          <button type="button" id="dash-view-capability" aria-pressed={capability} onClick={() => show('capability')}>
            <Icon name={capability ? 'check' : 'grid'} /> Capability across solutions
          </button>
        </div>

        {capability ? <PortfolioCapability /> : views.length === 0 ? (
          <div className="state">
            <Icon name="route" />
            <h2 className="heading-sm">No initiatives yet</h2>
            <p>An initiative takes one AI solution from the tasks it changes to a learning and adoption design.{solutions.length === 0 && ' No AI solution has been added, so the first thing to do is add the AI solution.'}</p>
            {solutions.length === 0
              ? <Link className="btn btn-primary" to="/solutions?add=1"><Icon name="plus" /> Add an AI solution</Link>
              : <Link className="btn btn-primary" to="/initiatives/new">Start an initiative</Link>}
          </div>
        ) : (
          <div className="stack">
            <NextCard v={views[0]} />
            <section aria-labelledby="all-h">
              <h2 className="heading-md" id="all-h" style={{ marginBlockEnd: 16 }}>By solution</h2>
              {[...solutions.map(s => ({ id: s.id, name: s.data.name, mine: views.filter(v => v.row.data.solutionId === s.id) })),
                { id: 'none', name: 'Solution no longer in the list', mine: views.filter(v => !v.solution) }]
                .filter(g => g.id !== 'none' || g.mine.length)
                .map(g => {
                  const done = g.mine.reduce((n, v) => n + v.progress.completeCount, 0);
                  const open = g.mine.reduce((n, v) => n + v.progress.blockers.length, 0);
                  return (
                    <div key={g.id}>
                      <div className="dash-sol">
                        <h3 className="heading-sm">{g.name}</h3>
                        <span className="body-sm muted">{g.mine.length} initiative{g.mine.length === 1 ? '' : 's'}{g.mine.length > 0 && ` · ${done} of ${g.mine.length * 15} steps complete · ${open} blocker${open === 1 ? '' : 's'}`}</span>
                      </div>
                      {g.mine.length === 0 ? (
                        <p className="body-sm muted">No initiative has been started for this solution. <Link to={`/initiatives/new?solution=${g.id}`}>Start one</Link>.</p>
                      ) : (
                        <div className="table-scroll" tabIndex={0} role="region" aria-label={`Initiatives for ${g.name}`}>
                          <table className="list">
                            <thead><tr><th>Initiative</th><th>Progress</th><th>Next action</th><th>Blockers</th></tr></thead>
                            <tbody>
                              {g.mine.map(v => (
                        <tr key={v.row.id}>
                          <td><Link className="title" to={`/i/${v.row.id}`}>{v.row.data.name}</Link></td>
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
                      )}
                    </div>
                  );
                })}
            </section>
          </div>
        )}
      </div>
    </Ready>
  );
}
