// Solutions Library: the AI solutions an initiative can start from.
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { useApp } from '../state.tsx';

const STATUS = { unknown: 'Status unknown', planned: 'Planned', pilot: 'In pilot', live: 'Live' } as const;

export function Solutions() {
  const { solutions, initiatives } = useApp();
  return (
    <Ready>
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1 className="heading-xl">Solutions library</h1>
            <p className="muted">Every initiative starts from one AI solution. Adding and editing solutions is not part of this build yet; it arrives with step 1 of the guided workflow.</p>
          </div>
        </div>
        {solutions.length === 0 ? (
          <div className="state"><Icon name="grid" /><h2 className="heading-sm">The library is empty</h2><p>No AI solutions have been added, so an initiative cannot be started yet.</p></div>
        ) : (
          <div className="grid-3">
            {solutions.map(({ data: s }) => {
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
                    <div><dt className="label">Expected primary users</dt><dd className="muted">{s.expectedUsers.join(', ') || 'Not recorded'} <span className="faint">(not validated; roles are confirmed in step 4)</span></dd></div>
                    <div><dt className="label">Planning note</dt><dd className="muted">{s.planningNote || 'None'}</dd></div>
                    <div><dt className="label">Used by</dt><dd className="muted">{used} initiative{used === 1 ? '' : 's'}</dd></div>
                  </dl>
                  <div><Link className="btn btn-primary" to={`/initiatives/new?solution=${s.id}`}>Start an initiative with this solution</Link></div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </Ready>
  );
}
