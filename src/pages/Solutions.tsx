// Solutions: every AI solution with the initiatives designed for it underneath. Initiatives are
// opened, deleted and restored here.
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { useEffect, useState } from 'react';
import { useApp } from '../state.tsx';
import { Drawer } from '../components/Form.tsx';
import { SolutionForm } from './StepEditors.tsx';
import { formatDate, newId, viewOf } from '../view.ts';
import { StageBar } from '../components/Progress.tsx';
import { stepPath } from '../../shared/model.ts';
import type { Solution } from '../../shared/model.ts';

const STATUS = { unknown: 'Status unknown', planned: 'Planned', pilot: 'In pilot', live: 'Live' } as const;

export function Solutions() {
  const { solutions, initiatives, deleted, deleteInitiative, restoreInitiative, taxonomyRecord } = useApp();
  const [q, setQ] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const views = initiatives.map(r => viewOf(r, solutions, taxonomyRecord));
  const needle = q.trim().toLowerCase();
  const orphans = views.filter(v => !solutions.some(s => s.id === v.row.data.solutionId));
  const [params, setParams] = useSearchParams();
  const [edit, setEdit] = useState<{ data: Solution; version: number | null } | null>(null);
  const blank = (): Solution => ({ id: newId('sol'), name: '', sector: '', owner: '', purpose: '', purposeConfirmed: false, status: 'unknown', rolloutDate: '', expectedUsers: [], planningNote: '', synthetic: true, userTypes: [], roles: [] });
  // Arriving with ?add=1 (from an empty dashboard or initiative form) opens the form straight away.
  useEffect(() => { if (params.has('add')) { setEdit({ data: blank(), version: null }); setParams({}, { replace: true }); } }, []);
  return (
    <Ready>
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1 className="heading-xl">Initiatives</h1>
            <p className="muted">Each AI solution, with the initiatives designed for it. There is no sign-in yet, so everyone with the link sees and can change the same work.</p>
          </div>
          <button className="btn btn-outline" type="button" onClick={() => setEdit({ data: blank(), version: null })}><Icon name="plus" /> Add a solution</button>
        </div>
        {solutions.length === 0 ? (
          <div className="state"><Icon name="grid" /><h2 className="heading-sm">No AI solutions yet</h2><p>No AI solutions have been added, so an initiative cannot be started yet.</p><button className="btn btn-primary" type="button" onClick={() => setEdit({ data: blank(), version: null })}><Icon name="plus" /> Add a solution</button></div>
        ) : (
          <div className="stack">
            {(solutions.length > 1 || views.length > 3) && (
              <div className="field" style={{ maxWidth: 420 }}>
                <label htmlFor="q">Search solutions and initiatives</label>
                <input className="input" id="q" type="search" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} placeholder="Name of a solution or an initiative" />
              </div>
            )}
            {(() => {
              const groups = [...solutions.map(({ data: s, version }) => ({ s, version, mine: views.filter(v => v.row.data.solutionId === s.id) })),
                ...(orphans.length ? [{ s: null, version: null, mine: orphans }] : [])]
                .map(g => {
                  const whole = !needle || (g.s?.name ?? '').toLowerCase().includes(needle);
                  return { ...g, shown: whole ? g.mine : g.mine.filter(v => v.row.data.name.toLowerCase().includes(needle)), whole };
                })
                .filter(g => g.whole || g.shown.length > 0);
              if (!groups.length) return <div className="state" role="status"><Icon name="search" /><h2 className="heading-sm">Nothing matches “{q}”</h2><button className="btn btn-outline" type="button" onClick={() => setQ('')}>Clear the search</button></div>;
              return groups.map(({ s, version, mine, shown }) => (
                <article className="card sol" key={s?.id ?? 'none'} aria-labelledby={`sol-${s?.id ?? 'none'}`}>
                  <header className="sol-head">
                    <div className="stack-sm">
                      {s && <div className="row">
                        <span className="tag neutral">{s.sector || 'No sector'}</span>
                        <span className="tag neutral">{STATUS[s.status]}</span>
                        {s.demo && <span className="tag demo"><Icon name="play" /> Demo</span>}
                        {s.synthetic && <span className="tag info"><Icon name="info" /> Synthetic data</span>}
                      </div>}
                      <h2 className="heading-md" id={`sol-${s?.id ?? 'none'}`}>{s ? s.name : 'Solution no longer in the list'}</h2>
                      {s && <p className="body-sm muted">{s.purpose} {!s.purposeConfirmed && <span className="tag warn">Wording to be confirmed</span>}</p>}
                    </div>
                    {s && <div className="row">
                      <Link className="btn btn-primary" to={`/initiatives/new?solution=${s.id}`}><Icon name="plus" /> Start an initiative</Link>
                      <button className="btn btn-outline" type="button" onClick={() => setEdit({ data: s, version: version as number })} aria-label={`Edit ${s.name}`}><Icon name="edit" /> Edit</button>
                    </div>}
                  </header>
                  {s && (
                    <details className="sol-more">
                      <summary>Solution profile</summary>
                      <dl className="body-sm sol-facts">
                        <div><dt className="label">Expected primary users</dt><dd className="muted">{s.expectedUsers.join(', ') || 'Not recorded'} <span className="faint">(not validated; roles are confirmed in “Affected roles”)</span></dd></div>
                        <div><dt className="label">User types</dt><dd className="muted">{s.userTypes?.length ? s.userTypes.map(u => u.name).join(', ') : 'None defined'}</dd></div>
                        <div><dt className="label">Roles</dt><dd className="muted">{s.roles?.length ? s.roles.map(r => r.name).join(', ') : 'None defined'}</dd></div>
                        <div><dt className="label">Planning note</dt><dd className="muted">{s.planningNote || 'None'}</dd></div>
                      </dl>
                    </details>
                  )}
                  <h3 className="label sol-sub">Initiatives ({mine.length})</h3>
                  {mine.length === 0 ? (
                    <p className="body-sm muted">No initiative has been started for this solution.</p>
                  ) : (
                    <div className="table-scroll" tabIndex={0} role="region" aria-label={`Initiatives for ${s?.name ?? 'a removed solution'}`}>
                      <table className="list">
                        <thead><tr><th>Initiative</th><th>Progress</th><th>Next action</th><th>Last changed</th><th><span className="sr-only">Actions</span></th></tr></thead>
                        <tbody>
                          {shown.map(v => (
                            <tr key={v.row.id}>
                              <td><Link className="title" to={`/i/${v.row.id}`}>{v.row.data.name}</Link></td>
                              <td data-label="Progress"><StageBar view={v} /></td>
                              <td data-label="Next action">{v.progress.current ? <Link to={stepPath(v.row.id, v.progress.current.step.n)}>{v.progress.current.step.title}</Link> : 'Design complete'}</td>
                              <td data-label="Last changed">{formatDate(v.row.updatedAt)}</td>
                              <td>
                                {confirm === v.row.id ? (
                                  <div className="row" role="group" aria-label={`Delete ${v.row.data.name}?`}>
                                    <button className="btn btn-danger btn-sm" type="button" onClick={async () => { await deleteInitiative(v.row.id); setConfirm(null); }}>Delete</button>
                                    <button className="btn btn-outline btn-sm" type="button" onClick={() => setConfirm(null)}>Keep</button>
                                  </div>
                                ) : (
                                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => setConfirm(v.row.id)} aria-label={`Delete ${v.row.data.name}`}><Icon name="trash" /> Delete</button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </article>
              ));
            })()}
            {deleted.length > 0 && (
              <section aria-labelledby="del-h">
                <h2 className="heading-md" id="del-h">Recently deleted</h2>
                <p className="body-sm muted" style={{ marginBlock: '4px 12px' }}>Deleted initiatives are kept for 90 days and can be restored.</p>
                <ul className="stack-sm">
                  {deleted.map(d => (
                    <li className="row" key={d.id} style={{ justifyContent: 'space-between', borderBlockEnd: '1px solid var(--border)', paddingBlockEnd: 12 }}>
                      <span><b>{d.name || 'Untitled'}</b> <span className="faint body-sm">deleted {formatDate(d.deletedAt)}</span></span>
                      <button className="btn btn-outline btn-sm" type="button" onClick={() => restoreInitiative(d.id)}><Icon name="restore" /> Restore</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
        <Drawer open={!!edit} kicker="AI solution" title={edit?.version === null ? 'New solution' : edit?.data.name ?? ''} onClose={() => setEdit(null)}>
          {edit && <>
            <p className="body-sm muted">New solutions are labelled as synthetic data until real MoMAH data is approved for this tool.</p>
            <SolutionForm start={edit.data} version={edit.version} onSaved={() => setEdit(null)} />
          </>}
        </Drawer>
      </div>
    </Ready>
  );
}
