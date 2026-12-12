// Initiatives: search, open, delete and restore. New initiative: choose a solution and a name.
import { isApproved, startFromArchitecture } from '../../shared/rules/architecture.ts';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { StageBar } from '../components/Progress.tsx';
import { Ready } from '../components/Layout.tsx';
import { useApp } from '../state.tsx';
import { formatDate, newId, viewOf } from '../view.ts';
import { newInitiative } from '../../shared/model.ts';
import { copyInitiative, copySummary } from '../../shared/rules/copy.ts';

export function Initiatives() {
  const { initiatives, solutions, deleted, deleteInitiative, restoreInitiative, taxonomyRecord } = useApp();
  const [q, setQ] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const views = useMemo(() => initiatives.map(r => viewOf(r, solutions, taxonomyRecord)), [initiatives, solutions, taxonomyRecord]);
  const shown = views.filter(v => `${v.row.data.name} ${v.solution?.name ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <Ready>
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1 className="heading-xl">Initiatives</h1>
            <p className="muted">There is no sign-in yet, so everyone with the link sees and can change the same initiatives.</p>
          </div>
          <Link className="btn btn-primary" to="/initiatives/new"><Icon name="plus" /> Start a new initiative</Link>
        </div>

        <div className="stack">
          <div className="field" style={{ maxWidth: 420 }}>
            <label htmlFor="q">Search initiatives</label>
            <input className="input" id="q" type="search" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} placeholder="Name or AI solution" />
          </div>

          {views.length === 0 ? (
            <div className="state"><Icon name="route" /><h2 className="heading-sm">No initiatives yet</h2><p>Start one from an AI solution in the library.</p><Link className="btn btn-primary" to="/initiatives/new">Start a new initiative</Link></div>
          ) : shown.length === 0 ? (
            <div className="state" role="status"><Icon name="search" /><h2 className="heading-sm">Nothing matches “{q}”</h2><button className="btn btn-outline" type="button" onClick={() => setQ('')}>Clear the search</button></div>
          ) : (
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Initiatives table">
              <table className="list">
                <thead><tr><th>Initiative</th><th>Stage</th><th>Last changed</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {shown.map(v => (
                    <tr key={v.row.id}>
                      <td><Link className="title" to={`/i/${v.row.id}`}>{v.row.data.name}</Link><div className="faint">{v.solution?.name}</div></td>
                      <td data-label="Stage"><StageBar view={v} /></td>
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
      </div>
    </Ready>
  );
}

export function NewInitiative() {
  const { solutions, initiatives, taxonomy, saveInitiative } = useApp();
  const [reuse, setReuse] = useState(true);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [fromId, setFromId] = useState(params.get('from') ?? '');
  const from = initiatives.find(r => r.id === fromId);
  const [solutionId, setSolutionId] = useState(params.get('solution') ?? from?.data.solutionId ?? '');
  const [name, setName] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const chosen = solutions.find(s => s.id === solutionId) ?? (solutions.length === 1 ? solutions[0] : undefined);
  // The newest approved design on the same solution: its roles and target levels can be the start.
  const earlier = !from && chosen && initiatives.filter(r => r.data.solutionId === chosen.id && isApproved(r.data) && r.data.targets.length > 0)[0];
  const finalName = name.trim() || (chosen ? `${chosen.data.name}: capability and adoption design` : '');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!chosen || !finalName) return;
    setBusy(true);
    // A copy keeps the taxonomy version its levels were written against.
    const init = from ? copyInitiative(from.data, newId('init'), finalName, chosen.data, from.data.taxonomyVersion) : newInitiative(newId('init'), finalName, chosen.id, taxonomy.version);
    if (!from && earlier && reuse) startFromArchitecture(init, earlier.data, newId);
    const ok = await saveInitiative(init, null);
    setBusy(false);
    if (ok) navigate(`/i/${init.id}`);
  }

  return (
    <Ready>
      <div className="wrap page" style={{ maxWidth: 760 }}>
        <nav className="crumbs" aria-label="Breadcrumb"><Link to="/initiatives">Initiatives</Link><span aria-hidden="true">/</span><span>New</span></nav>
        <h1 className="heading-xl">Start a new initiative</h1>
        <p className="muted" style={{ marginBlock: '8px 32px' }}>Choose the AI solution this design is for. Nothing is assumed about people: current levels and adoption needs always start empty.</p>
        {solutions.length === 0 ? (
          <div className="state"><Icon name="grid" /><h2 className="heading-sm">No AI solutions to choose from</h2><p>The solutions library is empty, so an initiative cannot be started.</p><Link className="btn btn-primary" to="/solutions?add=1"><Icon name="plus" /> Add an AI solution</Link></div>
        ) : (
          <form className="stack" onSubmit={submit} noValidate>
            <fieldset className="field">
              <legend>AI solution</legend>
              <div className="stack-sm" style={{ marginBlockStart: 8 }}>
                {solutions.map(({ data: s }) => (
                  <label className="choice" key={s.id}>
                    <input type="radio" name="solution" value={s.id} checked={chosen?.id === s.id} onChange={() => setSolutionId(s.id)} />
                    <span><b>{s.name}</b><span className="body-sm muted" style={{ display: 'block' }}>{s.sector} · {s.purpose}</span></span>
                  </label>
                ))}
              </div>
              {tried && !chosen && <p className="field-error" role="alert"><Icon name="error" /> Choose an AI solution.</p>}
            </fieldset>
            <div className="field">
              <label htmlFor="name">Initiative name</label>
              <input className="input" id="name" value={name} onChange={e => setName(e.target.value)} maxLength={160} placeholder={chosen ? `${chosen.data.name}: capability and adoption design` : ''} aria-describedby="name-hint" />
              <span className="hint" id="name-hint">Leave it empty to use the suggested name.</span>
            </div>
            {initiatives.length > 0 && (
              <div className="field">
                <label htmlFor="from">Start from</label>
                <select className="input" id="from" value={from ? fromId : ''} onChange={e => { setFromId(e.target.value); const src = initiatives.find(r => r.id === e.target.value); if (src && !solutionId) setSolutionId(src.data.solutionId); }} aria-describedby="from-hint">
                  <option value="">An empty design</option>
                  {initiatives.map(r => <option key={r.id} value={r.id}>A copy of: {r.data.name}</option>)}
                </select>
                <span className="hint" id="from-hint">A copy brings the design and leaves behind what was found out about people.</span>
                {from && (() => { const s = copySummary(from.data); return (
                  <div className="copy-note" role="status">
                    <div><b><Icon name="copy" /> Copied</b><p className="body-sm">{s.copied.length ? s.copied.join(' · ') : 'That design is empty.'}</p></div>
                    <div><b><Icon name="x" /> Not copied</b><p className="body-sm">{s.left.join(' · ')}</p></div>
                  </div>
                ); })()}
              </div>
            )}
            {earlier && (
              <label className="choice">
                <input type="checkbox" checked={reuse} onChange={e => setReuse(e.target.checked)} />
                <span><b>Start from the approved capability architecture</b><span className="body-sm muted" style={{ display: 'block' }}>Copies the {earlier.data.roles.length} role{earlier.data.roles.length === 1 ? '' : 's'} and their target levels from “{earlier.data.name}”. Every level arrives to confirm. Tasks, current levels and adoption evidence are not copied.</span></span>
              </label>
            )}
            <div className="row">
              <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create initiative'}</button>
              <Link className="btn btn-outline" to="/initiatives">Cancel</Link>
            </div>
          </form>
        )}
      </div>
    </Ready>
  );
}
