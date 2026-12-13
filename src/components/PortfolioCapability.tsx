// Capability across solutions: one row per solution, one column per capability domain, and in each
// cell the largest gap any role has between its target and the recorded evidence. Selecting a cell
// lists the roles behind it. The view shows gaps in the designs; it never says anyone is ready.
// Nothing is told by colour alone: every state is written out, and unknown has its own pattern.
import { useEffect, useRef, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { useApp } from '../state.tsx';
import { stepPath } from '../../shared/model.ts';
import { levelName } from '../../shared/taxonomy.ts';
import { capabilityAcrossSolutions, cellWords, roleGapWords, type PortfolioCell, type PortfolioRow } from '../../shared/rules/portfolio.ts';

// The step that holds the gap register: step 6, Current capability.
const GAP_STEP = 6;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const tone = (c: PortfolioCell) => c.state === 'gap' ? `g${Math.min(c.largest ?? 1, 3)}` : c.state;

const KEY: { cls: string; text: string }[] = [
  { cls: 'g1', text: 'Gap of 1 level' },
  { cls: 'g2', text: 'Gap of 2 levels' },
  { cls: 'g3', text: 'Gap of 3 levels' },
  { cls: 'unknown', text: 'Unknown: no evidence recorded' },
  { cls: 'met', text: 'No gap recorded' },
  { cls: 'notRequired', text: 'Not required' },
  { cls: 'unset', text: 'No target set' }
];

export function PortfolioCapability() {
  const { solutions, initiatives, taxonomy } = useApp();
  // Solutions with a capability design come first, then those still to be designed. Order within each is kept.
  const p = useMemo(() => {
    const all = capabilityAcrossSolutions(solutions.filter(s => !s.data.archived).map(s => s.data), initiatives.map(i => i.data), taxonomy);
    const order = { designed: 0, noTargets: 1, noInitiative: 2 };
    return { ...all, rows: [...all.rows].sort((x, y) => order[x.status] - order[y.status]) };
  }, [solutions, initiatives, taxonomy]);
  const [open, setOpen] = useState<{ solutionId: string; domainId: string } | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const cellId = (solutionId: string, domainId: string) => `pc-cell-${solutionId}-${domainId}`;

  const row = open ? p.rows.find(r => r.solution.id === open.solutionId) : undefined;
  const cell = open ? row?.cells.find(c => c.domain.id === open.domainId) : undefined;
  const shown = !!cell;

  const close = () => {
    const back = open && document.getElementById(cellId(open.solutionId, open.domainId));
    setOpen(null);
    back?.focus();
  };
  const closeRef = useRef(close); closeRef.current = close;

  // The panel takes the focus when it opens or changes, so a keyboard user lands on what they asked for.
  useEffect(() => { if (shown) headRef.current?.focus(); }, [shown, open?.solutionId, open?.domainId]);
  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); closeRef.current(); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shown]);

  return (
    <section className="pc stack" id="capability-view" aria-labelledby="pc-h">
      <div className="pc-intro">
        <h2 className="heading-md" id="pc-h">Capability across solutions</h2>
        <p className="muted" id="pc-about">
          For each solution and capability domain, this shows the largest gap between the target level and the evidence recorded in the designs. It shows gaps only: it does not say that anyone is ready.
        </p>
      </div>

      {p.rows.length === 0 ? (
        <div className="state">
          <Icon name="grid" />
          <h3 className="heading-sm">No AI solution yet</h3>
          <p>Capability gaps appear here once a solution has an initiative with roles and target levels.</p>
          <Link className="btn btn-primary" to="/solutions?add=1"><Icon name="plus" /> Add an AI solution</Link>
        </div>
      ) : (
        <>
          <div className="pc-key-wrap">
            <h3 className="caption faint" id="pc-key-h">What the cells mean</h3>
            <ul className="pc-key" aria-labelledby="pc-key-h" id="pc-legend">
              {KEY.map(k => <li key={k.cls}><span className={`pc-sw ${k.cls}`} aria-hidden="true" />{k.text}</li>)}
              <li><span className="pc-sw g1 part" aria-hidden="true" />A hatched strip: some roles unknown</li>
            </ul>
          </div>

          <div className="table-scroll pc-scroll" tabIndex={0} role="region" aria-label="Capability across solutions, matrix">
            <table className="pc-table" id="pc-matrix" aria-describedby="pc-about">
              <caption className="sr-only">Largest capability gap for each solution and capability domain. Select a cell to list the roles behind it.</caption>
              <thead>
                <tr>
                  <th scope="col" className="pc-corner">Solution</th>
                  {p.domains.map(d => <th scope="col" key={d.id}>{d.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {p.rows.map(r => (
                  <tr key={r.solution.id} data-status={r.status}>
                    <th scope="row">
                      <span className="pc-sol">{r.solution.name}</span>
                      <span className="pc-meta">
                        {r.solution.demo && <span className="tag demo"><Icon name="play" /> Demo</span>}
                        <span className="caption faint">{r.initiatives.length === 0 ? 'No initiative' : plural(r.initiatives.length, 'initiative')}</span>
                      </span>
                    </th>
                    {r.status === 'designed' ? r.cells.map(c => {
                      const w = cellWords(c), on = open?.solutionId === r.solution.id && open.domainId === c.domain.id;
                      return (
                        <td key={c.domain.id}>
                          <button type="button" id={cellId(r.solution.id, c.domain.id)} className={`pc-cell ${tone(c)}${on ? ' on' : ''}`}
                            aria-pressed={on} aria-controls="pc-panel"
                            onClick={() => on ? close() : setOpen({ solutionId: r.solution.id, domainId: c.domain.id })}>
                            <span className="sr-only">{r.solution.name}, {c.domain.name}: </span><b>{w.main}</b>
                            <small>{w.detail}</small>
                            {w.unknown && <span className="pc-unk">{w.unknown}</span>}
                          </button>
                        </td>
                      );
                    }) : (
                      <td colSpan={p.domains.length} className="pc-empty">
                        {r.status === 'noInitiative'
                          ? <p><b>No design yet</b><span>No initiative has been started for this solution. <Link to={`/initiatives/new?solution=${r.solution.id}`} aria-label={`Start an initiative for ${r.solution.name}`}>Start an initiative</Link></span></p>
                          : <p><b>No capability targets yet</b><span>The design has no roles with target levels so far. <Link to={`/i/${r.initiatives[0].id}`} aria-label={`Open the initiative ${r.initiatives[0].name}`}>Open the initiative</Link></span></p>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div id="pc-panel">
            {row && cell
              ? <RolesPanel row={row} cell={cell} headRef={headRef} onClose={close} />
              : <p className="body-sm muted pc-hint">Select a cell to list the roles behind it.</p>}
          </div>
        </>
      )}
    </section>
  );
}

function RolesPanel({ row, cell, headRef, onClose }: { row: PortfolioRow; cell: PortfolioCell; headRef: React.RefObject<HTMLHeadingElement | null>; onClose: () => void }) {
  const { taxonomy } = useApp();
  const w = cellWords(cell);
  return (
    <section className="card pc-panel" aria-labelledby="pc-panel-h">
      <div className="pc-panel-head">
        <div>
          <span className="caption faint">Roles behind this cell</span>
          <h3 className="heading-sm" id="pc-panel-h" tabIndex={-1} ref={headRef}>{row.solution.name}: {cell.domain.name}</h3>
          <p className="body-sm muted">{w.spoken.charAt(0).toUpperCase() + w.spoken.slice(1)}.</p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" id="pc-panel-close" onClick={onClose}><Icon name="x" /> Close</button>
      </div>
      {cell.roles.length === 0 ? (
        <p className="body-sm muted">No role has a target on this domain.</p>
      ) : (
        <div className="table-scroll pc-roles-scroll" tabIndex={0} role="region" aria-label={`Roles for ${row.solution.name}, ${cell.domain.name}`}>
          <table className="list pc-roles">
            <thead><tr><th scope="col">Role</th><th scope="col">Initiative</th><th scope="col">Target level</th><th scope="col">Current level</th><th scope="col">Gap</th><th scope="col"><span className="sr-only">Open</span></th></tr></thead>
            <tbody>
              {cell.roles.map(r => (
                <tr key={`${r.initiativeId}-${r.roleId}`}>
                  <th scope="row">{r.roleName}</th>
                  <td data-label="Initiative">{r.initiativeName}</td>
                  <td data-label="Target level">{levelName(taxonomy, r.target)}</td>
                  <td data-label="Current level">{r.current === null ? 'Does not apply' : r.current === 'unknown' ? 'Unknown: no evidence recorded' : levelName(taxonomy, r.current)}</td>
                  <td data-label="Gap"><span className={`pc-gap ${r.gap.kind === 'gap' ? `g${Math.min(r.gap.levels, 3)}` : r.gap.kind}`}>{roleGapWords(r.gap)}</span></td>
                  <td><Link to={stepPath(r.initiativeId, GAP_STEP)} aria-label={`Open current capability in ${r.initiativeName}`}>Open current capability <Icon name="arrow" flip /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
