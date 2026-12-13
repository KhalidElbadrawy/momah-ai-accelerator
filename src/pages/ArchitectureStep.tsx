// The capability architecture screen ("Capability architecture" and "Current capability").
// The matrix is the editor: every role on every domain. It can be read as levels or as a gap
// heat-map, and each role's shape is drawn as a pentagon beside the words that say the same.
import { RefButton } from '../components/Reference.tsx';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { ExportButton, ImportButton, OriginTag } from '../components/Import.tsx';
import { Check, Drawer, Select, Text } from '../components/Form.tsx';
import { Pentagon, Stairs, savePng } from '../components/Architecture.tsx';
import { newId } from '../view.ts';
import { download } from './Manifest.tsx';
import { editItem, ReviewNote, SaveNote, type Ctx, type NeedsApi, type Opt } from './StepEditors.tsx';
import type { CapabilityEvidence, CapabilityTarget, LevelId } from '../../shared/model.ts';
import { behaviours, domainName, levelName } from '../../shared/taxonomy.ts';
import { architecture, architectureCsv, gapWords, rank, roleSeries, type ArchCell } from '../../shared/rules/architecture.ts';
import { confirmBasis } from '../../shared/rules/review.ts';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'architecture';

export function ArchitectureStep({ ctx, mode, needs }: { ctx: Ctx; mode: 'target' | 'current'; needs?: (api: NeedsApi) => ReactNode }) {
  const { init, taxonomy, view: iv } = ctx;
  const a = architecture(init, taxonomy);
  const [view, setView] = useState<'levels' | 'gaps'>(mode === 'current' ? 'gaps' : 'levels');
  const [cell, setCell] = useState<{ roleId: string; domainId: string } | null>(null);
  const [shown, setShown] = useState<string[]>([]);
  const [said, setSaid] = useState('');
  const levels: Opt[] = taxonomy.levels.map(l => [l.id, l.name]);

  if (init.roles.length === 0) {
    return <div className="stack">{needs?.({})}<div className="state"><Icon name="people" /><h2 className="heading-sm">No roles yet</h2><p>The architecture has one row for each affected role. Add roles in “Affected roles” first.</p><Link className="btn btn-primary" to={`/i/${init.id}/steps/4`}>Go to Affected roles</Link></div></div>;
  }

  const row = cell && a.rows.find(r => r.role.id === cell.roleId);
  const cur = row && row.cells.find(c => c.domain.id === cell!.domainId);
  const t = cur?.target, e = cur?.evidence;
  const flag = mode === 'target' ? t && ctx.flags.get(`target:${t.id}`) : e && ctx.flags.get(`evidence:${e.id}`);
  const type = (roleId: string) => iv.solution?.userTypes?.find(u => u.id === init.roles.find(r => r.id === roleId)?.userTypeId);

  const setLevel = (v: string) => {
    if (!cell) return;
    ctx.update(d => {
      const i = d.targets.findIndex(x => x.roleId === cell.roleId && x.domainId === cell.domainId);
      if (!v) { if (i >= 0) d.targets.splice(i, 1); return; }
      if (i >= 0) { d.targets[i].level = v as LevelId | 'excluded'; d.targets[i].confirmed = false; }
      else { const id = newId('tg'); d.targets.push({ id, roleId: cell.roleId, domainId: cell.domainId, level: v as LevelId | 'excluded', rationale: '', source: '', confirmed: false, taskId: null, example: '' }); confirmBasis(d, new Set([`target:${id}`])); }
    });
  };
  const setCurrent = (v: string) => {
    if (!cell) return;
    ctx.update(d => {
      const i = d.evidence.findIndex(x => x.roleId === cell.roleId && x.domainId === cell.domainId);
      if (!v) { if (i >= 0) d.evidence.splice(i, 1); return; }
      if (i >= 0) d.evidence[i].current = v as LevelId | 'unknown';
      else { const id = newId('ev'); d.evidence.push({ id, roleId: cell.roleId, domainId: cell.domainId, current: v as LevelId | 'unknown', method: '', evidenceDate: '' }); confirmBasis(d, new Set([`evidence:${id}`])); }
    });
  };
  const editT = (change: (x: CapabilityTarget) => void) => t && editItem<CapabilityTarget>(ctx, 'target', 'targets', t.id, change);
  const editE = (change: (x: CapabilityEvidence) => void) => e && editItem<CapabilityEvidence>(ctx, 'evidence', 'evidence', e.id, change);
  // Confirms every target of a role that has a level and a reason, in one go.
  const unconfirmed = init.targets.filter(x => !x.confirmed).length;

  const body = (c: ArchCell, r: number, k: number): { cls: string; node: ReactNode } => {
    const g = c.gap, tg = c.target, wave = r + k;
    if (view === 'gaps') {
      if (g.kind === 'unset') return { cls: 'heat unset', node: <><b>Not set</b><small>No target yet</small></> };
      if (g.kind === 'notRequired') return { cls: 'heat na', node: <><b>Not required</b><small>Decided for this role</small></> };
      if (g.kind === 'unknown') return { cls: 'heat unknown', node: <><b>Unknown</b><small><Icon name="search" /> Target {levelName(taxonomy, g.target)} · diagnose first</small></> };
      if (g.kind === 'met') return { cls: 'heat g0', node: <><b>Met</b><small><Icon name="check" /> {levelName(taxonomy, g.current)}</small></> };
      return { cls: `heat g${g.levels}`, node: <><b>{g.levels} level{g.levels === 1 ? '' : 's'}</b><small>{levelName(taxonomy, g.current)} → {levelName(taxonomy, g.target)}</small></> };
    }
    if (mode === 'target') {
      if (!tg) return { cls: 'unset', node: <><Stairs value={0} wave={wave} /><span className="faint">Not set</span></> };
      if (tg.level === 'excluded') return { cls: 'excluded', node: <><b>Not required</b><small>{tg.confirmed ? 'Confirmed' : 'To confirm'}</small></> };
      return { cls: tg.confirmed ? 'ok' : 'pending', node: <><Stairs value={rank(tg.level)} wave={wave} /><b>{levelName(taxonomy, tg.level)}</b><small>{tg.confirmed ? <><Icon name="check" /> Confirmed</> : <><Icon name="progress" /> To confirm</>}</small></> };
    }
    if (g.kind === 'unset') return { cls: 'unset', node: <span className="faint">No target</span> };
    if (g.kind === 'notRequired') return { cls: 'excluded', node: <span className="faint">Not required</span> };
    if (g.kind === 'unknown') return { cls: `pending${c.evidence ? '' : ' unset'}`, node: <><Stairs value={0} outline={rank(g.target)} wave={wave} /><b>Unknown</b><small><Icon name="search" /> Target {levelName(taxonomy, g.target)}</small></> };
    if (g.kind === 'gap') return { cls: 'gap', node: <><Stairs value={rank(g.current)} outline={rank(g.target)} wave={wave} /><b>{levelName(taxonomy, g.current)} → {levelName(taxonomy, g.target)}</b><small><Icon name="target" /> Gap of {g.levels} level{g.levels === 1 ? '' : 's'}</small></> };
    return { cls: 'ok', node: <><Stairs value={rank(g.current)} wave={wave} /><b>{levelName(taxonomy, g.current)}</b><small><Icon name="check" /> Meets the target</small></> };
  };

  const picked = (shown.length ? shown : [a.rows[0].role.id]).filter(id => a.rows.some(r => r.role.id === id));
  const series = a.rows.filter(r => picked.includes(r.role.id)).map(roleSeries);
  const toggle = (id: string) => setShown(s => {
    const base = s.length ? s : [a.rows[0].role.id];
    if (base.includes(id)) return base.length === 1 ? base : base.filter(x => x !== id);
    return base.length >= 3 ? base : [...base, id];
  });
  const totals = a.rows.reduce((s, r) => ({ gaps: s.gaps + r.gaps, unknown: s.unknown + r.unknown, unset: s.unset + r.unset }), { gaps: 0, unknown: 0, unset: 0 });
  const chartId = `penta-${init.id}`;
  // Previous and next in the panel walk the cells that can be edited, row by row.
  const walk = a.rows.flatMap(r => r.cells.filter(c => !(mode === 'current' && (!c.target || c.target.level === 'excluded'))).map(c => ({ roleId: r.role.id, domainId: c.domain.id })));
  const at = cell ? walk.findIndex(c => c.roleId === cell.roleId && c.domainId === cell.domainId) : -1;

  return (
    <div className="stack arch">
      <p className="sr-only" role="status">{said}</p>
      {needs?.({ openCell: (roleId, domainId) => setCell({ roleId, domainId }) })}
      <div className="arch-bar">
        <div className="seg" role="group" aria-label="How to read the matrix">
          <button type="button" aria-pressed={view === 'levels'} onClick={() => setView('levels')}><Icon name="layers" /> Levels</button>
          <button type="button" aria-pressed={view === 'gaps'} onClick={() => setView('gaps')}><Icon name="grid" /> Gap heat-map</button>
        </div>
        <span className="body-sm muted">{totals.gaps} gap{totals.gaps === 1 ? '' : 's'} · {totals.unknown} unknown{totals.unset ? ` · ${totals.unset} not set` : ''}</span>
        {mode === 'target' && unconfirmed > 0 && (
          <button className="btn btn-outline btn-sm" type="button" title="Confirms every target that already has a reason written. Targets without a reason stay to confirm."
            onClick={() => { const ready = init.targets.filter(x => !x.confirmed && x.rationale.trim()); ctx.update(d => { for (const x of d.targets) if (!x.confirmed && x.rationale.trim()) x.confirmed = true; }); setSaid(`${ready.length} target${ready.length === 1 ? '' : 's'} confirmed.`); }}
            disabled={!init.targets.some(x => !x.confirmed && x.rationale.trim())}><Icon name="check" /> Confirm all that have a reason</button>
        )}
      </div>
      {mode === 'current' && init.roles.length > 0 && (
        <div className="imp-bar">
          <p className="body-sm muted">Diagnostic or assessment results can be imported. A level is taken only when the row gives how it was established and the date; otherwise it stays Unknown.</p>
          <div className="rec-tools"><ImportButton ctx={ctx} kind="evidence" /><ExportButton ctx={ctx} kind="evidence" /></div>
        </div>
      )}

      <div className="table-scroll" tabIndex={0} role="region" aria-label="Capability matrix">
        <table className={`list matrix view-${view}`}>
          <caption className="sr-only">{view === 'gaps' ? 'Gap between current and target proficiency, by role and capability domain' : mode === 'target' ? 'Target proficiency by role and capability domain' : 'Current proficiency against the target, by role and capability domain'}</caption>
          <thead><tr><th scope="col">Role</th>{a.domains.map(d => <th scope="col" key={d.id} title={d.description}>{d.name}{d.retired && <small>Retired</small>}</th>)}</tr></thead>
          <tbody>
            {a.rows.map((r, ri) => (
              <tr key={r.role.id}>
                <th scope="row">{r.role.name || 'Unnamed role'}<small>{[type(r.role.id)?.name, r.role.cohort].filter(Boolean).join(' · ')}</small></th>
                {r.cells.map((c, ci) => {
                  const b = body(c, ri, ci);
                  const fl = mode === 'target' ? c.target && ctx.flags.get(`target:${c.target.id}`) : c.evidence && ctx.flags.get(`evidence:${c.evidence.id}`);
                  const locked = mode === 'current' && (!c.target || c.target.level === 'excluded');
                  return (
                    <td key={c.domain.id} data-label={c.domain.name}>
                      {locked ? <span className={`cell static ${b.cls}`}>{b.node}</span> : (
                        <button type="button" className={`cell ${b.cls}`} onClick={() => setCell({ roleId: r.role.id, domainId: c.domain.id })}><span className="sr-only">{r.role.name}, {c.domain.name}: {gapWords(c.gap)}. Edit. </span>
                          {b.node}{fl && <span className="tag warn"><Icon name="warn" /> Needs review</span>}
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {view === 'gaps' && (
        <ul className="heat-key" aria-label="Key">
          <li><span className="sw g0" /> Met</li><li><span className="sw g1" /> 1 level</li><li><span className="sw g2" /> 2 levels</li><li><span className="sw g3" /> 3 levels</li>
          <li><span className="sw unknown" /> Unknown: no evidence yet</li><li><span className="sw na" /> Not required</li>
        </ul>
      )}
      <p className="body-sm faint">{mode === 'target'
        ? 'The role and its tasks decide the target. Every role is placed on every domain: a level, or a decision that the domain is not required. Each one is confirmed on purpose.'
        : 'Unknown stays unknown: it is never treated as Awareness and never counted as a gap of zero. Where the current level is unknown, a diagnostic is recommended before learning is assigned.'}</p>

      <section className="card arch-profiles" aria-labelledby="prof-h">
        <div className="row between">
          <div><h2 className="heading-sm" id="prof-h">Role profiles</h2><p className="body-sm muted">The shape of each role: the target as an outline, the current level as a fill. Choose up to three roles to compare.</p></div>
          <div className="row">
            <button className="btn btn-outline btn-sm" type="button" onClick={async () => setSaid(await savePng(chartId, `${slug(series.map(s => s.name).join('-'))}-capability-profile.png`) ? 'Picture saved.' : 'The picture could not be made in this browser.')}><Icon name="image" /> Save picture</button>
            <button className="btn btn-outline btn-sm" type="button" onClick={() => { download(`${slug(init.name)}-capability-architecture.csv`, '﻿' + architectureCsv(init, taxonomy, iv.solution), 'text/csv;charset=utf-8'); setSaid('Spreadsheet saved.'); }}><Icon name="download" /> Spreadsheet</button>
          </div>
        </div>
        <div className="role-chips" role="group" aria-label="Roles shown on the chart">
          {a.rows.map(r => {
            const on = picked.includes(r.role.id), full = !on && picked.length >= 3;
            return <button key={r.role.id} type="button" className={on ? 'pick on' : 'pick'} aria-pressed={on} disabled={full} title={full ? 'Three roles are shown. Remove one to add another.' : undefined} onClick={() => toggle(r.role.id)}>{on && <Icon name="check" />}{r.role.name || 'Unnamed role'}</button>;
          })}
        </div>
        <div className="profile-grid">
          <div className="penta-wrap" key={picked.join('|')}><Pentagon id={chartId} taxonomy={taxonomy} domains={a.domains} series={series} title="Capability profile" /></div>
          <div className="profile-list">
            {a.rows.filter(r => picked.includes(r.role.id)).map(r => (
              <div key={r.role.id}>
                <h3 className="label">{r.role.name || 'Unnamed role'}{type(r.role.id) && <span className="tag neutral">{type(r.role.id)!.name}</span>}</h3>
                <ul>
                  {r.cells.map(c => (
                    <li key={c.domain.id}>
                      <span>{c.domain.name}</span>
                      <b>{c.target ? levelName(taxonomy, c.target.level) : 'Not set'}</b>
                      <small className={c.gap.kind === 'gap' || c.gap.kind === 'unknown' ? 'open' : ''}>{gapWords(c.gap)}</small>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <ol className="level-key" aria-label="Levels">{taxonomy.levels.map((l, i) => <li key={l.id}><b>{i + 1}</b> {l.name}</li>)}</ol>
          </div>
        </div>
      </section>

      <Drawer open={!!cur} kicker={row ? row.role.name : undefined} title={cell ? domainName(taxonomy, cell.domainId) : ''} onClose={() => setCell(null)}
        nav={at >= 0 ? { index: at, total: walk.length, noun: 'cell', onPrev: at > 0 ? () => setCell(walk[at - 1]) : undefined, onNext: at < walk.length - 1 ? () => setCell(walk[at + 1]) : undefined } : undefined}
        status={<SaveNote on={!!cur} />}
        footer={<button className="btn btn-primary" type="button" onClick={() => setCell(null)}>Done</button>}>
        {cell && cur && row && <>
          {flag && <ReviewNote ctx={ctx} flag={flag} />}
          <p className="body-sm muted">{cur.domain.description}</p>
          {mode === 'target' ? <>
            <Select label="Target level" value={t?.level ?? ''} options={[['', 'Not set'], ...levels, ['excluded', 'Not required for this role']]} onChange={setLevel} />
            {t && t.level !== 'excluded' && <Looks taxonomy={taxonomy} domainId={cell.domainId} level={t.level} />}
            {t && <>
              <Select label="Task that makes this level necessary" hint={row.role.taskLinks.length ? undefined : 'This role has no linked task yet. Link tasks in “Affected roles”.'} value={t.taskId ?? ''}
                options={[['', 'Not chosen'], ...init.tasks.filter(x => row.role.taskLinks.length === 0 || row.role.taskLinks.some(l => l.taskId === x.id)).map(x => [x.id, x.name || 'Unnamed task'] as Opt)]} onChange={v => editT(x => { x.taskId = v || null; })} />
              <Text label="Reason" hint="Which decisions and risks in that task call for this level." multiline value={t.rationale} onChange={v => editT(x => { x.rationale = v; })} />
              {t.level !== 'excluded' && <Text label="What it looks like on this solution" hint="Optional. One concrete example from this role's work with the solution." multiline rows={2} value={t.example ?? ''} onChange={v => editT(x => { x.example = v; })} />}
              <Text label="Source" hint="Who or what this comes from." value={t.source} onChange={v => editT(x => { x.source = v; })} />
              <Check label="Confirmed" hint="Changing the level clears this, so the new level is confirmed on purpose." checked={t.confirmed} onChange={v => editT(x => { x.confirmed = v; })} />
            </>}
          </> : <>
            <Select label="Current level" hint="Choose Unknown when there is no evidence. Do not guess." value={e?.current ?? ''} options={[['', 'Nothing recorded'], ['unknown', 'Unknown'], ...levels]} onChange={setCurrent} />
            {e && <>
              <p><OriginTag origin={e.origin} /></p>
              <Text label="How it was established" hint="For example: diagnostic, manager assessment, observed work." value={e.method} onChange={v => editE(x => { x.method = v; })} error={e.current !== 'unknown' && !e.method.trim() ? 'A level needs the evidence behind it. Without evidence, choose Unknown.' : undefined} />
              <Text label="Evidence date" type="date" value={e.evidenceDate} onChange={v => editE(x => { x.evidenceDate = v; })} />
            </>}
            <div className="editor-section">
              <h3 className="label">What each level looks like in this domain</h3>
              <ol className="looks-all">
                {taxonomy.levels.map(l => (
                  <li key={l.id} className={[e?.current === l.id ? 'is-current' : '', t?.level === l.id ? 'is-target' : ''].join(' ')}>
                    <b>{l.name}{t?.level === l.id && <span className="tag">Target</span>}{e?.current === l.id && <span className="tag info">Current</span>}</b>
                    <ul>{behaviours(taxonomy, cell.domainId, l.id).map(b => <li key={b}>{b}</li>)}</ul>
                  </li>
                ))}
              </ol>
            </div>
          </>}
        </>}
      </Drawer>
    </div>
  );
}

// What the chosen level looks like at work, from the capability framework.
export function Looks({ taxonomy, domainId, level }: { taxonomy: Ctx['taxonomy']; domainId: string; level: LevelId }) {
  const list = behaviours(taxonomy, domainId, level);
  return (
    <div className="looks">
      <h3 className="label">At {levelName(taxonomy, level)}, a person</h3>
      <p className="body-sm muted">{taxonomy.levels.find(l => l.id === level)?.definition}</p>
      {list.length ? <ul>{list.map(b => <li key={b}><Icon name="check" /><span>{b}</span></li>)}</ul> : <p className="body-sm faint">No behaviours are written for this level yet. They are added in Settings.</p>}
      <RefButton kind="framework">See the whole capability framework</RefButton>
    </div>
  );
}
