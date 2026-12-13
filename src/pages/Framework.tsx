// The capability framework: what each proficiency level looks like in each capability domain, as
// behaviours that can be observed at work. Open to everyone to read; edited in Settings.
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { GuideHead, GuideStatus } from '../components/GuideParts.tsx';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Stairs } from '../components/Architecture.tsx';
import { useApp } from '../state.tsx';
import { behaviours } from '../../shared/taxonomy.ts';

export function FrameworkPage() { return <Ready><Framework /></Ready>; }
export function Framework({ embedded = false }: { embedded?: boolean }) {
  const { taxonomy } = useApp();
  const { hash } = useLocation();
  const domains = taxonomy.domains.filter(d => !d.retired);
  const [focus, setFocus] = useState<number | null>(null);
  // "#level-mastery" opens the page with that level picked out across the grid.
  const asked = embedded ? -1 : taxonomy.levels.findIndex(l => hash === `#level-${l.id}`);
  useEffect(() => {
    if (asked < 0) return;
    setFocus(asked);
    const frame = requestAnimationFrame(() => document.getElementById('fw-levels')?.scrollIntoView({ block: 'start', behavior: 'auto' }));
    return () => cancelAnimationFrame(frame);
  }, [asked]);
  const lead = `${domains.length} capability domains at ${taxonomy.levels.length} levels. Each cell says what a person at that level can be seen doing. A solution's capability architecture places its roles on this grid.`;
  return (
    <div className={embedded ? 'framework stack' : 'wrap page framework'}>
      {embedded
        ? <div className="page-head"><div><p className="muted">{lead}</p></div><span className="tag"><Icon name="layers" /> Version {taxonomy.version}</span></div>
        : <GuideHead title="Capability framework" lead={lead} edit="/settings/framework"
            status={<GuideStatus version={taxonomy.version} state="working definitions" scope="One framework for the whole ministry" />} />}
      {!embedded && <div className="alert info" role="note"><Icon name="info" /><div><b>Working definitions</b>These behaviours are proposed wording, not validated MoMAH standards. Each change in Settings makes a new framework version, and designs built on the earlier one are marked for review.</div></div>}

      <div className="fw-levels guide-target" id={embedded ? undefined : 'fw-levels'} role="group" aria-label="Highlight a level">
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
