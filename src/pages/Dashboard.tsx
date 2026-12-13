// Dashboard: active initiatives, their stage, the next action and any blockers.
// What the user needs to do comes first; counts come last.
import { Link, useSearchParams } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Blockers, StageBar } from '../components/Progress.tsx';
import { Ready } from '../components/Layout.tsx';
import { Ring } from '../components/Motion.tsx';
import { PortfolioCapability } from '../components/PortfolioCapability.tsx';
import { useApp } from '../state.tsx';
import { formatDate, viewOf, type InitiativeView } from '../view.ts';
import { stepPath } from '../../shared/model.ts';
import { taxonomyNeedsReview } from '../../shared/taxonomy.ts';
import { ATTENTION_FILTERS, ago, attentionCounts, attentionOf, matchesAttention, mostRecent, type Attention, type AttentionFilter } from '../../shared/rules/attention.ts';

// The four counts at the top. Each is a filter on the list below.
const COUNTS: Record<AttentionFilter, { label: string; icon: IconName; unit: (n: number) => string; none: string; showing: string }> = {
  progress: { label: 'Initiatives in progress', icon: 'progress', unit: () => 'with steps still open', none: 'Every design is complete', showing: 'in progress' },
  blockers: { label: 'Open blockers', icon: 'warn', unit: n => `in ${n} initiative${n === 1 ? '' : 's'}`, none: 'Nothing is blocked', showing: 'with open blockers' },
  review: { label: 'Items needing review', icon: 'eye', unit: n => `in ${n} initiative${n === 1 ? '' : 's'}`, none: 'Nothing changed under a confirmed item', showing: 'with items needing review' },
  approval: { label: 'Designs waiting for approval', icon: 'shield', unit: () => 'ready for a decision', none: 'No design is ready for a decision', showing: 'waiting for approval' }
};

function Changed({ at, lead = false }: { at: string; lead?: boolean }) {
  return <time dateTime={at} title={formatDate(at)}>{lead ? `Last changed ${ago(at)}` : ago(at)}</time>;
}

// Shortcuts to the places people go back to. A link is shown only when it leads somewhere useful;
// what is not there yet is said in words.
function Shortcuts({ v }: { v: InitiativeView }) {
  const d = v.row.data, base = `/i/${v.row.id}`;
  const journeys = d.journeys.length, packages = d.packages.length;
  const later = [!journeys && 'No journey yet', !packages && 'No package yet'].filter(Boolean).join(' · ');
  return (
    <div className="dash-short">
      {journeys > 0 && <Link to={`${base}/journeys`} aria-label={`Journeys of ${d.name} (${journeys})`}><Icon name="route" /> Journeys ({journeys})</Link>}
      {journeys > 0 && <Link to={`${base}/authoring`} aria-label={`Authoring floor of ${d.name}`}><Icon name="people" /> Authoring floor</Link>}
      {packages > 0 && <Link to={`${base}/handoff`} aria-label={`Packages of ${d.name} (${packages})`}><Icon name="file" /> Packages ({packages})</Link>}
      {later && <span className="faint">{later}</span>}
    </div>
  );
}

function nextLink(v: InitiativeView) {
  return v.progress.current ? stepPath(v.row.id, v.progress.current.step.n) : `/i/${v.row.id}/summary`;
}

function NextCard({ v }: { v: InitiativeView }) {
  const cur = v.progress.current;
  return (
    <section className="card next-card" aria-labelledby="next-h">
      <div className="stack-sm">
        <span className="caption faint">Continue where you left off · <Changed at={v.row.updatedAt} lead /></span>
        <h2 className="heading-md" id="next-h"><Link to={`/i/${v.row.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{v.row.data.name}</Link></h2>
        <div className="row">
          <span className="tag neutral">{v.solution?.name ?? 'No solution chosen'}</span>
          {v.row.data.demo && <span className="tag demo"><Icon name="play" /> Demo</span>}
          {v.row.data.synthetic && <span className="tag info"><Icon name="info" /> Synthetic data</span>}
        </div>
        <StageBar view={v} />
        <div>
          <h3 className="label" style={{ marginBlock: '8px 4px' }}>Blockers</h3>
          <Blockers view={v} links />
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
  const { initiatives, solutions, taxonomy, taxonomyRecord } = useApp();
  const views = initiatives.map(r => viewOf(r, solutions, taxonomyRecord));
  const attention = new Map<string, Attention>(views.map(v => [v.row.id, attentionOf(v.row.data, v.progress, taxonomyNeedsReview(v.row.data, taxonomy))]));
  const counts = attentionCounts([...attention.values()]);
  // The view and the filter are in the address (/dashboard?view=capability, /dashboard?show=blockers) so they can be linked to.
  const [params, setParams] = useSearchParams();
  const capability = params.get('view') === 'capability';
  const filter = ATTENTION_FILTERS.find(f => f === params.get('show')) ?? null;
  const set = (key: string, value: string | null) => setParams(prev => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });
  const show = (view: 'work' | 'capability') => set('view', view === 'capability' ? 'capability' : null);
  // The initiative edited most recently goes in the card at the top.
  const recentId = mostRecent(initiatives)?.id;
  const recent = views.find(v => v.row.id === recentId);
  const listed = filter ? views.filter(v => matchesAttention(attention.get(v.row.id)!, filter)) : views;
  const groups = [...solutions.filter(s => !s.data.archived || views.some(v => v.row.data.solutionId === s.id)).map(s => ({ id: s.id, name: s.data.name, mine: listed.filter(v => v.row.data.solutionId === s.id) })),
    { id: 'none', name: 'Solution no longer in the list', mine: listed.filter(v => !v.solution) }]
    // With a filter on, only the solutions that have a matching initiative are listed.
    .filter(g => g.mine.length || (!filter && g.id !== 'none'));
  return (
    <Ready>
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1 className="heading-xl">Dashboard</h1>
            <p className="muted">Progress across every solution and initiative: where each stands and what it needs next.</p>
          </div>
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
              : <Link className="btn btn-primary" to="/initiatives/new"><Icon name="plus" /> Start an initiative</Link>}
          </div>
        ) : (
          <div className="stack">
            <section aria-labelledby="attn-h" id="attention">
              <h2 className="sr-only" id="attn-h">Needs attention</h2>
              <ul className="dash-counts">
                {ATTENTION_FILTERS.map(f => {
                  const c = COUNTS[f], n = counts.count[f], on = filter === f;
                  return (
                    <li key={f}>
                      <button type="button" id={`dash-count-${f}`} className={`dash-count${on ? ' on' : ''}${n ? '' : ' zero'}`} aria-pressed={on} aria-controls="all-list"
                        onClick={() => set('show', on ? null : f)}>
                        <span className="dash-count-top"><Icon name={c.icon} /><span className="dash-count-label">{c.label}</span></span>
                        <b>{n}</b>
                        <span className="dash-count-sub">{n ? c.unit(counts.initiatives[f]) : c.none}</span>
                        <span className="dash-count-state">{on ? <><Icon name="check" /> Filter on. Select to clear</> : 'Select to filter the list'}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {recent && <NextCard v={recent} />}

            <section aria-labelledby="all-h" id="all-list">
              <div className="dash-list-head">
                <h2 className="heading-md" id="all-h">By solution</h2>
                <p className="body-sm muted" role="status">
                  {filter
                    ? <>Showing {listed.length} of {views.length} initiative{views.length === 1 ? '' : 's'}: {COUNTS[filter].showing}.</>
                    : <>Showing all {views.length} initiative{views.length === 1 ? '' : 's'}.</>}
                </p>
                {filter && <button type="button" className="btn btn-outline btn-sm" id="dash-clear" onClick={() => set('show', null)}><Icon name="x" /> Clear filter</button>}
              </div>
              {filter && listed.length === 0 && (
                <div className="state">
                  <Icon name="check" />
                  <h3 className="heading-sm">No initiative is {COUNTS[filter].showing}</h3>
                  <p>{COUNTS[filter].none}. Clear the filter to see every initiative.</p>
                  <button type="button" className="btn btn-outline" onClick={() => set('show', null)}>Show all initiatives</button>
                </div>
              )}
              {groups.map(g => {
                  const done = g.mine.reduce((n, v) => n + v.progress.completeCount, 0);
                  const open = g.mine.reduce((n, v) => n + v.progress.blockers.length, 0);
                  return (
                    <div key={g.id}>
                      <div className="dash-sol">
                        <h3 className="heading-sm">{g.name}</h3>
                        <span className="body-sm muted">{g.mine.length} initiative{g.mine.length === 1 ? '' : 's'}{filter ? ' shown' : ''}{g.mine.length > 0 && ` · ${done} of ${g.mine.length * 15} steps complete · ${open} blocker${open === 1 ? '' : 's'}`}</span>
                      </div>
                      {g.mine.length === 0 ? (
                        <p className="body-sm muted">No initiative has been started for this solution. <Link to={`/initiatives/new?solution=${g.id}`}>Start one</Link>.</p>
                      ) : (
                        <div className="table-scroll" tabIndex={0} role="region" aria-label={`Initiatives for ${g.name}`}>
                          <table className="list dash-table">
                            <thead><tr><th>Initiative</th><th>Progress</th><th>Next action</th><th>Blockers</th><th>Last changed</th></tr></thead>
                            <tbody>
                              {g.mine.map(v => {
                                const a = attention.get(v.row.id)!;
                                return (
                        <tr key={v.row.id}>
                          <td>
                            <Link className="title" to={`/i/${v.row.id}`}>{v.row.data.name}</Link>
                            {(v.row.id === recentId || a.awaitingApproval || a.review > 0) && (
                              <div className="dash-marks">
                                {v.row.id === recentId && <span className="tag neutral"><Icon name="up" /> Shown above</span>}
                                {a.awaitingApproval && <Link className="tag info" to={`/i/${v.row.id}/review`}><Icon name="shield" /> Waiting for approval</Link>}
                                {a.review > 0 && <Link className="tag warn" to={`/i/${v.row.id}/review`}><Icon name="eye" /> {a.review} to review</Link>}
                              </div>
                            )}
                          </td>
                          <td data-label="Progress"><StageBar view={v} /></td>
                          <td data-label="Next action">
                            {v.progress.current
                              ? <Link to={nextLink(v)}>{v.progress.current.step.title}</Link>
                              : 'Design complete'}
                            <div className="faint">{v.progress.nextAction}</div>
                            <Shortcuts v={v} />
                          </td>
                          <td data-label="Blockers">
                            {v.progress.blockers.length
                              ? <><span className="tag warn"><Icon name="warn" /> {v.progress.blockers.length} to resolve</span><Blockers view={v} links max={3} /></>
                              : <span className="tag neutral">None</span>}
                          </td>
                          <td data-label="Last changed"><Changed at={v.row.updatedAt} /></td>
                        </tr>
                                );
                              })}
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
