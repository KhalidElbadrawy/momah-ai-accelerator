// New initiative: choose a solution and a name. The list of initiatives lives on the Solutions page.
import { isApproved, startFromArchitecture } from '../../shared/rules/architecture.ts';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { useApp } from '../state.tsx';
import { newId } from '../view.ts';
import { newInitiative } from '../../shared/model.ts';
import { copyInitiative, copySummary } from '../../shared/rules/copy.ts';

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
    // A design started on a demonstration solution belongs to the demonstration set, so a reset removes it.
    if (chosen.data.demo) init.demo = true; else delete init.demo;
    const ok = await saveInitiative(init, null);
    setBusy(false);
    if (ok) navigate(`/i/${init.id}`);
  }

  return (
    <Ready>
      <div className="wrap page" style={{ maxWidth: 760 }}>
        <nav className="crumbs" aria-label="Breadcrumb"><Link to="/solutions">Initiatives</Link><span aria-hidden="true">/</span><span>New initiative</span></nav>
        <h1 className="heading-xl">Start an initiative</h1>
        <p className="muted" style={{ marginBlock: '8px 32px' }}>Choose the AI solution this design is for. Nothing is assumed about people: current levels and adoption needs always start empty.</p>
        {solutions.length === 0 ? (
          <div className="state"><Icon name="grid" /><h2 className="heading-sm">No AI solutions to choose from</h2><p>No AI solution has been added, so an initiative cannot be started.</p><Link className="btn btn-primary" to="/solutions?add=1"><Icon name="plus" /> Add an AI solution</Link></div>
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
              <Link className="btn btn-outline" to="/solutions">Cancel</Link>
            </div>
          </form>
        )}
      </div>
    </Ready>
  );
}
