// The capability framework: what each proficiency level looks like in each capability domain, as
// behaviours that can be observed at work. Open to everyone to read; edited in Settings.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Stairs } from '../components/Architecture.tsx';
import { useApp } from '../state.tsx';
import { behaviours } from '../../shared/taxonomy.ts';

export function FrameworkPage() { return <Ready><Framework /></Ready>; }
export function Framework({ embedded = false }: { embedded?: boolean }) {
  const { taxonomy } = useApp();
  const domains = taxonomy.domains.filter(d => !d.retired);
  const [focus, setFocus] = useState<number | null>(null);
  return (
    <div className={embedded ? 'framework stack' : 'wrap page framework'}>
      <div className="page-head">
        <div>
          {!embedded && <h1 className="heading-xl">Capability framework</h1>}
          <p className="muted">{domains.length} capability domains at {taxonomy.levels.length} levels. Each cell says what a person at that level can be seen doing. A solution's capability architecture places its roles on this grid.</p>
        </div>
        <span className="tag"><Icon name="layers" /> Version {taxonomy.version}</span>
      </div>
      {!embedded && <div className="alert info" role="note"><Icon name="info" /><div><b>Working definitions</b>These behaviours are proposed wording, not validated MoMAH standards. They are edited in <Link to="/settings">Settings</Link>; each change makes a new version, and designs built on the earlier one are marked for review.</div></div>}

      <div className="fw-levels" role="group" aria-label="Highlight a level">
        {taxonomy.levels.map((l, i) => (
          <button key={l.id} type="button" className={focus === i ? 'fw-level on' : 'fw-level'} aria-pressed={focus === i} onClick={() => setFocus(f => f === i ? null : i)}>
            <Stairs value={i + 1} />
            <span><b>{l.name}</b><small>{l.definition}</small></span>
          </button>
        ))}
      </div>

      <div className="table-scroll" tabIndex={0} role="region" aria-label="Capability framework table">
        <table className={focus === null ? 'fw-grid' : 'fw-grid has-focus'}>
          <caption className="sr-only">Observable behaviours by capability domain and proficiency level</caption>
          <thead><tr><th scope="col">Domain</th>{taxonomy.levels.map((l, i) => <th scope="col" key={l.id} className={focus === i ? 'on' : ''}><span className="fw-n">{i + 1}</span>{l.name}</th>)}</tr></thead>
          <tbody>
            {domains.map(d => (
              <tr key={d.id}>
                <th scope="row"><b>{d.name}</b><small>{d.description}</small></th>
                {taxonomy.levels.map((l, i) => {
                  const list = behaviours(taxonomy, d.id, l.id);
                  return <td key={l.id} className={focus === i ? 'on' : ''}>{list.length ? <ul>{list.map(b => <li key={b}>{b}</li>)}</ul> : <span className="faint">Not written yet</span>}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="body-sm faint">A level includes the levels before it: a person at Mastery also shows the behaviours of Awareness and Application.</p>
    </div>
  );
}
