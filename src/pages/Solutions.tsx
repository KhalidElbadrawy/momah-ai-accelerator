// Solutions Library: the AI solutions an initiative can start from.
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { useEffect, useState } from 'react';
import { useApp } from '../state.tsx';
import { Drawer } from '../components/Form.tsx';
import { SolutionForm } from './StepEditors.tsx';
import { newId } from '../view.ts';
import type { Solution } from '../../shared/model.ts';

const STATUS = { unknown: 'Status unknown', planned: 'Planned', pilot: 'In pilot', live: 'Live' } as const;

export function Solutions() {
  const { solutions, initiatives } = useApp();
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
            <h1 className="heading-xl">Solutions library</h1>
            <p className="muted">Every initiative starts from one AI solution. A solution profile is shared by all the initiatives that use it.</p>
          </div>
          <button className="btn btn-primary" type="button" onClick={() => setEdit({ data: blank(), version: null })}><Icon name="plus" /> Add a solution</button>
        </div>
        {solutions.length === 0 ? (
          <div className="state"><Icon name="grid" /><h2 className="heading-sm">The library is empty</h2><p>No AI solutions have been added, so an initiative cannot be started yet.</p><button className="btn btn-primary" type="button" onClick={() => setEdit({ data: blank(), version: null })}><Icon name="plus" /> Add a solution</button></div>
        ) : (
          <div className="grid-3">
            {solutions.map(({ data: s, version }) => {
              const used = initiatives.filter(i => i.data.solutionId === s.id).length;
              return (
                <article className="card stack-sm" key={s.id}>
                  <div className="row">
                    <span className="tag neutral">{s.sector}</span>
                    <span className="tag neutral">{STATUS[s.status]}</span>
                    {s.synthetic && <span className="tag info"><Icon name="info" /> Synthetic data</span>}
                  </div>
                  <h2 className="heading-sm">{s.name}</h2>
                  <p className="body-sm muted">{s.purpose} {!s.purposeConfirmed && <span className="tag warn">Wording to be confirmed</span>}</p>
                  <dl className="body-sm stack-sm">
                    <div><dt className="label">Expected primary users</dt><dd className="muted">{s.expectedUsers.join(', ') || 'Not recorded'} <span className="faint">(not validated; roles are confirmed in “Affected roles”)</span></dd></div>
                    <div><dt className="label">User types</dt><dd className="muted">{s.userTypes?.length ? s.userTypes.map(u => u.name).join(', ') : 'None defined'}</dd></div>
                    <div><dt className="label">Roles</dt><dd className="muted">{s.roles?.length ? s.roles.map(r => r.name).join(', ') : 'None defined'}</dd></div>
                    <div><dt className="label">Planning note</dt><dd className="muted">{s.planningNote || 'None'}</dd></div>
                    <div><dt className="label">Used by</dt><dd className="muted">{used} initiative{used === 1 ? '' : 's'}</dd></div>
                  </dl>
                  <div><div className="row"><Link className="btn btn-primary" to={`/initiatives/new?solution=${s.id}`}>Start an initiative</Link><button className="btn btn-outline" type="button" onClick={() => setEdit({ data: s, version })} aria-label={`Edit ${s.name}`}><Icon name="edit" /> Edit</button></div></div>
                </article>
              );
            })}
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
