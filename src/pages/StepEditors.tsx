// The editors for the guided steps. Every step edits the same initiative record; an item that was
// confirmed against earlier decisions is marked "Needs review" when those decisions change, and its
// values are kept until a person confirms or edits it.
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Check, ConfirmDelete, Drawer, Multi, Num, Select, Text } from '../components/Form.tsx';
import { useApp, useTaxonomy } from '../state.tsx';
import { newId, type InitiativeView } from '../view.ts';
import {
  DAP_MODALITIES, MODALITIES, type Activity, type AdoptionCohort, type ChangeImpact, type Confidence, type EvidenceDesign,
  type Initiative, type Intervention, type LevelId, type Modality, type Objective, type Provenance, type Reinforcement,
  type Role, type Solution, type Task, type Taxonomy
} from '../../shared/model.ts';
import { MODALITY_NAMES, PRIORITY_NAMES, SEVERITY_NAMES, minutes } from '../../shared/names.ts';
import { SEGMENT_NAMES, domainName, levelName } from '../../shared/taxonomy.ts';
import { capabilityGap, needsLearning } from '../../shared/rules/gap.ts';
import { dapReadiness } from '../../shared/rules/dap.ts';
import { confirmBasis, entries, needsReview, type Kind, type ReviewFlag } from '../../shared/rules/review.ts';

interface Ctx {
  init: Initiative;
  view: InitiativeView;
  update: (change: (draft: Initiative) => void) => void;
  taxonomy: Taxonomy;
  flags: Map<string, ReviewFlag>;
  labels: Map<string, string>;
}
type Opt = readonly [string, string];
const NONE: Opt = ['', 'Not chosen'];
const short = (s: string, n = 70) => s.length > n ? `${s.slice(0, n - 1)}…` : s;
const or = (s: string, fallback: string) => s.trim() ? s : fallback;

const VALIDATION: Opt[] = [['provisional', 'Provisional: not yet validated'], ['validated', 'Validated']];
const CONFIDENCE: Opt[] = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']];
const modalityOpts: Opt[] = MODALITIES.map(m => [m, MODALITY_NAMES[m]]);

// Changes one item. If it was not waiting for review, it is re-confirmed against what exists now,
// so later upstream changes are noticed. An item waiting for review stays flagged until confirmed.
function editItem<T>(ctx: Ctx, kind: Kind, list: keyof Initiative, id: string, change: (item: T) => void) {
  ctx.update(d => {
    const item = (d[list] as unknown as (T & { id: string })[]).find(x => x.id === id);
    if (!item) return;
    const k = `${kind}:${id}`;
    const flagged = needsReview(d).some(f => f.key === k);
    change(item);
    if (!flagged) confirmBasis(d, new Set([k]));
  });
}

function ReviewNote({ ctx, flag }: { ctx: Ctx; flag: ReviewFlag }) {
  return (
    <div className="alert warn" role="status">
      <Icon name="warn" />
      <div>
        <b>Needs review</b>
        {flag.reason === 'changed' ? 'Something this was built on has changed since it was confirmed: ' : 'Something this depends on is itself waiting for review: '}
        {flag.because.map(k => ctx.labels.get(k) ?? 'an item that was removed').join('; ')}. The values below were kept.
        <div style={{ marginBlockStart: 8 }}>
          <button className="btn btn-outline btn-sm" type="button" onClick={() => ctx.update(d => confirmBasis(d, new Set([flag.key])))}><Icon name="check" /> Confirm it is still correct</button>
        </div>
      </div>
    </div>
  );
}

interface Card { title: string; sub?: string; tags?: ReactNode }
function Records<T extends { id: string }>({ ctx, kind, list, noun, icon, intro, empty, make, blocked, card, form, extra }: {
  ctx: Ctx; kind: Kind; list: keyof Initiative; noun: string; icon: IconName; intro?: ReactNode; empty: string;
  make: () => T; blocked?: string; card: (item: T) => Card;
  form: (item: T, set: (change: (item: T) => void) => void) => ReactNode;
  extra?: (open: (item: T) => void) => ReactNode;
}) {
  const items = ctx.init[list] as unknown as T[];
  const [sel, setSel] = useState<string | null>(null);
  const cur = items.find(x => x.id === sel) ?? null;
  const add = (item: T) => {
    ctx.update(d => { (d[list] as unknown as T[]).push(item); confirmBasis(d, new Set([`${kind}:${item.id}`])); });
    setSel(item.id);
  };
  const flag = cur ? ctx.flags.get(`${kind}:${cur.id}`) : undefined;
  return (
    <section className="stack-sm" aria-label={`${noun} list`}>
      {intro}
      {extra?.(add)}
      {items.length === 0 ? (
        <div className="state"><Icon name={icon} /><h2 className="heading-sm">Nothing recorded yet</h2><p>{empty}</p></div>
      ) : (
        <ul className="rec-list">
          {items.map(item => {
            const c = card(item), f = ctx.flags.get(`${kind}:${item.id}`);
            return (
              <li key={item.id}>
                <button type="button" className={`rec${f ? ' flagged' : ''}`} onClick={() => setSel(item.id)} aria-label={`Edit ${noun}: ${c.title}`}>
                  <span className="rec-icon"><Icon name={icon} /></span>
                  <span className="rec-text">
                    <b>{c.title}</b>
                    {c.sub && <small>{c.sub}</small>}
                    <span className="node-tags">{f && <span className="tag warn"><Icon name="warn" /> Needs review</span>}{c.tags}</span>
                  </span>
                  <Icon name="edit" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div>
        <button className="btn btn-primary" type="button" disabled={!!blocked} onClick={() => add(make())}><Icon name="plus" /> Add {noun}</button>
        {blocked && <p className="body-sm faint" style={{ marginBlockStart: 8 }}>{blocked}</p>}
      </div>
      <Drawer open={!!cur} kicker={noun.charAt(0).toUpperCase() + noun.slice(1)} title={cur ? card(cur).title : ''} onClose={() => setSel(null)}
        footer={<button className="btn btn-primary" type="button" onClick={() => setSel(null)}>Done</button>}>
        {cur && <>
          {flag && <ReviewNote ctx={ctx} flag={flag} />}
          {form(cur, change => editItem<T>(ctx, kind, list, cur.id, change))}
          <div className="editor-section">
            <ConfirmDelete label={`Delete this ${noun}`} what={`Items built on this ${noun} will be marked Needs review.`}
              onConfirm={() => { const id = cur.id; setSel(null); ctx.update(d => { const arr = d[list] as unknown as T[]; arr.splice(arr.findIndex(x => x.id === id), 1); }); }} />
          </div>
        </>}
      </Drawer>
    </section>
  );
}

function ProvenanceFields({ value, set }: { value: Provenance; set: (change: (p: Provenance) => void) => void }) {
  return (
    <div className="editor-section">
      <h3 className="label">Where this comes from</h3>
      <Text label="Source" hint="A document, workshop or person. Leave empty only while provisional." value={value.source} onChange={v => set(p => { p.source = v; })} />
      <div className="grid-2">
        <Select label="Validation" value={value.validation} options={VALIDATION} onChange={v => set(p => { p.validation = v as Provenance['validation']; })} />
        <Select label="Confidence" value={value.confidence ?? ''} options={[['', 'Not stated'], ...CONFIDENCE]} onChange={v => set(p => { p.confidence = (v || undefined) as Confidence | undefined; })} />
      </div>
    </div>
  );
}
const provTag = (p: Provenance) => p.validation === 'validated'
  ? <span className="tag"><Icon name="check" /> Validated</span>
  : <span className="tag neutral"><Icon name="progress" /> Provisional</span>;

// ---- Step 1 ----
const SOL_STATUS: Opt[] = [['unknown', 'Status unknown'], ['planned', 'Planned'], ['pilot', 'In pilot'], ['live', 'Live']];
export function SolutionForm({ start, version, onSaved }: { start: Solution; version: number | null; onSaved?: (s: Solution) => void }) {
  const { saveSolution } = useApp();
  const [s, setS] = useState(start);
  const [users, setUsers] = useState(start.expectedUsers.join(', '));
  const dirty = JSON.stringify(s) !== JSON.stringify(start) || users !== start.expectedUsers.join(', ');
  const valid = !!(s.name.trim() && s.sector.trim() && s.purpose.trim());
  const set = <K extends keyof Solution>(k: K, v: Solution[K]) => setS(x => ({ ...x, [k]: v }));
  const save = async () => {
    const data = { ...s, expectedUsers: users.split(',').map(x => x.trim()).filter(Boolean) };
    if (await saveSolution(data, version)) onSaved?.(data);
  };
  return (
    <form className="stack-sm" onSubmit={e => { e.preventDefault(); if (valid) save(); }}>
      <Text label="Solution name" required value={s.name} onChange={v => set('name', v)} />
      <div className="grid-2">
        <Text label="Sector" required value={s.sector} onChange={v => set('sector', v)} />
        <Text label="Owner" value={s.owner} onChange={v => set('owner', v)} />
      </div>
      <Text label="Purpose" required multiline value={s.purpose} onChange={v => set('purpose', v)} />
      <Check label="The purpose wording is confirmed" hint="Until it is, the wording is shown as to be confirmed." checked={s.purposeConfirmed} onChange={v => set('purposeConfirmed', v)} />
      <div className="grid-2">
        <Select label="Status" value={s.status} options={SOL_STATUS} onChange={v => set('status', v as Solution['status'])} />
        <Text label="Rollout date" type="date" value={s.rolloutDate} onChange={v => set('rolloutDate', v)} />
      </div>
      <Text label="Expected primary users" hint="Separate with commas. These are proposals for “Affected roles”, not confirmed roles." value={users} onChange={setUsers} />
      <Text label="Planning note" hint="A planning assumption only. It never fills in adoption data." multiline value={s.planningNote} onChange={v => set('planningNote', v)} />
      <div className="row">
        <button className="btn btn-primary" type="submit" disabled={!dirty || !valid}><Icon name="check" /> Save solution profile</button>
        {!valid && <span className="body-sm faint">A name, sector and purpose are needed.</span>}
        {valid && !dirty && version !== null && <span className="body-sm faint">No unsaved changes.</span>}
      </div>
    </form>
  );
}
function SolutionStep({ ctx }: { ctx: Ctx }) {
  const { solutions } = useApp();
  const row = solutions.find(s => s.id === ctx.init.solutionId);
  const others = solutions.filter(s => s.id !== ctx.init.solutionId).length;
  return (
    <div className="stack">
      <section className="card stack-sm">
        <Select label="AI solution for this initiative" hint={others ? 'Changing the solution keeps everything already recorded.' : 'More solutions can be added in the Solutions library.'}
          value={ctx.init.solutionId} options={[...(row ? [] : [NONE]), ...solutions.map(s => [s.id, s.data.name] as Opt)]}
          onChange={v => ctx.update(d => { d.solutionId = v; })} />
        <Text label="Initiative owner" value={ctx.init.owner} onChange={v => ctx.update(d => { d.owner = v; })} />
      </section>
      {row && (
        <section className="card stack-sm" aria-labelledby="sol-h">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 className="heading-sm" id="sol-h">Solution profile</h2>
            <span className="tag neutral">Version {row.version}</span>
          </div>
          <p className="body-sm muted">The profile is shared by every initiative that uses this solution.</p>
          <SolutionForm key={`${row.id}-${row.version}`} start={row.data} version={row.version} />
        </section>
      )}
    </div>
  );
}

// ---- Steps 5 and 6: the capability matrix ----
function Matrix({ ctx, mode }: { ctx: Ctx; mode: 'target' | 'current' }) {
  const { init, taxonomy } = ctx;
  const domains = taxonomy.domains.filter(d => !d.retired || init.targets.some(t => t.domainId === d.id));
  const [cell, setCell] = useState<{ roleId: string; domainId: string } | null>(null);
  const target = (r: string, d: string) => init.targets.find(t => t.roleId === r && t.domainId === d);
  const evid = (r: string, d: string) => init.evidence.find(e => e.roleId === r && e.domainId === d);
  const levels: Opt[] = taxonomy.levels.map(l => [l.id, l.name]);
  if (init.roles.length === 0) {
    return <div className="state"><Icon name="people" /><h2 className="heading-sm">No roles yet</h2><p>The matrix has one row for each affected role. Add roles in “Affected roles” first.</p><Link className="btn btn-primary" to={`/i/${init.id}/steps/4`}>Go to “Affected roles”</Link></div>;
  }
  const t = cell && target(cell.roleId, cell.domainId), e = cell && evid(cell.roleId, cell.domainId);
  const role = cell && init.roles.find(r => r.id === cell.roleId);
  const flag = cell && (mode === 'target' ? t && ctx.flags.get(`target:${t.id}`) : e && ctx.flags.get(`evidence:${e.id}`));
  const setLevel = (v: string) => {
    if (!cell) return;
    ctx.update(d => {
      const i = d.targets.findIndex(x => x.roleId === cell.roleId && x.domainId === cell.domainId);
      if (!v) { if (i >= 0) d.targets.splice(i, 1); return; }
      if (i >= 0) { d.targets[i].level = v as LevelId | 'excluded'; d.targets[i].confirmed = false; }
      else { const id = newId('tg'); d.targets.push({ id, roleId: cell.roleId, domainId: cell.domainId, level: v as LevelId | 'excluded', rationale: '', source: '', confirmed: false }); confirmBasis(d, new Set([`target:${id}`])); }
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
  return (
    <div className="stack-sm">
      <div className="table-scroll">
        <table className="list matrix">
          <caption className="sr-only">{mode === 'target' ? 'Target proficiency by role and capability domain' : 'Current proficiency and gap by role and capability domain'}</caption>
          <thead><tr><th scope="col">Role</th>{domains.map(d => <th scope="col" key={d.id} title={d.description}>{d.name}</th>)}</tr></thead>
          <tbody>
            {init.roles.map(r => (
              <tr key={r.id}>
                <th scope="row">{r.name}<small>{r.cohort}</small></th>
                {domains.map(d => {
                  const tg = target(r.id, d.id), ev = evid(r.id, d.id);
                  const fl = mode === 'target' ? tg && ctx.flags.get(`target:${tg.id}`) : ev && ctx.flags.get(`evidence:${ev.id}`);
                  let body: ReactNode, cls = 'cell';
                  if (mode === 'target') {
                    if (!tg) { body = <span className="faint">Not set</span>; cls += ' unset'; }
                    else if (tg.level === 'excluded') { body = <><b>Not required</b><small>{tg.confirmed ? 'Confirmed' : 'To confirm'}</small></>; cls += ' excluded'; }
                    else { body = <><b>{levelName(taxonomy, tg.level)}</b><small>{tg.confirmed ? <><Icon name="check" /> Confirmed</> : <><Icon name="progress" /> To confirm</>}</small></>; cls += tg.confirmed ? ' ok' : ' pending'; }
                  } else {
                    if (!tg) return <td key={d.id}><span className="faint">No target</span></td>;
                    if (tg.level === 'excluded') return <td key={d.id}><span className="faint">Not required</span></td>;
                    const g = capabilityGap(tg, ev);
                    if (g.kind === 'unknown') { body = <><b>Unknown</b><small><Icon name="search" /> Target {levelName(taxonomy, g.target)} · diagnostic recommended</small></>; cls += ' pending'; }
                    else if (g.kind === 'gap') { body = <><b>{levelName(taxonomy, g.current)} → {levelName(taxonomy, g.target)}</b><small><Icon name="target" /> Gap of {g.levels} level{g.levels === 1 ? '' : 's'}</small></>; cls += ' gap'; }
                    else if (g.kind === 'met') { body = <><b>{levelName(taxonomy, g.current)}</b><small><Icon name="check" /> Meets the target</small></>; cls += ' ok'; }
                    if (!ev) cls += ' unset';
                  }
                  return (
                    <td key={d.id}>
                      <button type="button" className={cls} onClick={() => setCell({ roleId: r.id, domainId: d.id })} aria-label={`${r.name}, ${d.name}: edit`}>
                        {body}{fl && <span className="tag warn"><Icon name="warn" /> Needs review</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="body-sm faint">{mode === 'target'
        ? 'The role and its tasks decide the target. A domain can be marked Not required; that is a decision, and it needs confirming too.'
        : 'Unknown stays unknown: it is never treated as Awareness. Where the current level is unknown, a diagnostic is recommended before learning is assigned.'}</p>
      <Drawer open={!!cell} kicker={role?.name} title={cell ? domainName(taxonomy, cell.domainId) : ''} onClose={() => setCell(null)}
        footer={<button className="btn btn-primary" type="button" onClick={() => setCell(null)}>Done</button>}>
        {cell && <>
          {flag && <ReviewNote ctx={ctx} flag={flag} />}
          <p className="body-sm muted">{taxonomy.domains.find(d => d.id === cell.domainId)?.description}</p>
          {mode === 'target' ? <>
            <Select label="Target level" value={t?.level ?? ''} options={[['', 'Not set'], ...levels, ['excluded', 'Not required for this role']]} onChange={setLevel} />
            {t && t.level !== 'excluded' && <p className="body-sm muted">{taxonomy.levels.find(l => l.id === t.level)?.definition}</p>}
            {t && <>
              <Text label="Rationale" hint="Which tasks and decisions make this level necessary." multiline value={t.rationale} onChange={v => editItem<typeof t>(ctx, 'target', 'targets', t.id, x => { x.rationale = v; })} />
              <Text label="Source" value={t.source} onChange={v => editItem<typeof t>(ctx, 'target', 'targets', t.id, x => { x.source = v; })} />
              <Check label="Confirmed" hint="Changing the level clears this, so the new level is confirmed on purpose." checked={t.confirmed} onChange={v => editItem<typeof t>(ctx, 'target', 'targets', t.id, x => { x.confirmed = v; })} />
            </>}
          </> : <>
            <Select label="Current level" hint="Choose Unknown when there is no evidence. Do not guess." value={e?.current ?? ''} options={[['', 'Nothing recorded'], ['unknown', 'Unknown'], ...levels]} onChange={setCurrent} />
            {e && <>
              <Text label="How it was established" hint="For example: diagnostic, manager assessment, observed work." value={e.method} onChange={v => editItem<typeof e>(ctx, 'evidence', 'evidence', e.id, x => { x.method = v; })} />
              <Text label="Evidence date" type="date" value={e.evidenceDate} onChange={v => editItem<typeof e>(ctx, 'evidence', 'evidence', e.id, x => { x.evidenceDate = v; })} />
            </>}
          </>}
        </>}
      </Drawer>
    </div>
  );
}

// ---- The step switch ----
export function StepEditor({ n, init, view, update }: { n: number; init: Initiative; view: InitiativeView; update: (change: (draft: Initiative) => void) => void }) {
  const taxonomy = useTaxonomy(init);
  const ctx = useMemo<Ctx>(() => ({
    init, view, update, taxonomy,
    flags: new Map(needsReview(init).map(f => [f.key, f])),
    labels: new Map([...entries(init)].map(([k, e]) => [k, short(e.label, 60)]))
  }), [init, view, update, taxonomy]);

  const taskOpts: Opt[] = init.tasks.map(t => [t.id, or(t.name, 'Unnamed task')]);
  const roleOpts: Opt[] = init.roles.map(r => [r.id, or(r.name, 'Unnamed role')]);
  const domainOpts: Opt[] = taxonomy.domains.filter(d => !d.retired).map(d => [d.id, d.name]);
  const levelOpts: Opt[] = taxonomy.levels.map(l => [l.id, l.name]);
  const objOpts: Opt[] = init.objectives.map(o => [o.id, short(or(o.action, 'Unwritten objective'), 80)]);
  const name = (opts: Opt[], id: string | null) => opts.find(o => o[0] === id)?.[1] ?? 'Not chosen';
  const need = (cond: boolean, why: string) => cond ? undefined : why;

  switch (n) {
    case 1: return <SolutionStep ctx={ctx} />;

    case 2: return (
      <Records<Task> ctx={ctx} kind="task" list="tasks" noun="task" icon="route"
        empty="Add each task the AI solution changes: how it is done today, how it will be done, where the AI acts and where a person must check."
        make={() => ({ id: newId('t'), process: '', name: '', currentState: '', futureState: '', aiTouchpoint: '', humanCheckpoint: '', exception: '', expectedOutcome: '', provenance: { source: '', validation: 'provisional' } })}
        card={t => ({ title: or(t.name, 'Unnamed task'), sub: [t.process, t.aiTouchpoint && `AI: ${short(t.aiTouchpoint, 60)}`].filter(Boolean).join(' · '), tags: provTag(t.provenance) })}
        form={(t, set) => <>
          <Text label="Task name" required value={t.name} onChange={v => set(x => { x.name = v; })} />
          <Text label="Business process" value={t.process} onChange={v => set(x => { x.process = v; })} />
          <Text label="How it is done today" multiline value={t.currentState} onChange={v => set(x => { x.currentState = v; })} />
          <Text label="How it will be done" multiline value={t.futureState} onChange={v => set(x => { x.futureState = v; })} />
          <Text label="Where the AI acts" multiline rows={2} value={t.aiTouchpoint} onChange={v => set(x => { x.aiTouchpoint = v; })} />
          <Text label="Human checkpoint" hint="What a person must check or decide." multiline rows={2} value={t.humanCheckpoint} onChange={v => set(x => { x.humanCheckpoint = v; })} />
          <Text label="Exceptions" hint="When the AI output must not be relied on." multiline rows={2} value={t.exception} onChange={v => set(x => { x.exception = v; })} />
          <Text label="Expected outcome" multiline rows={2} value={t.expectedOutcome} onChange={v => set(x => { x.expectedOutcome = v; })} />
          <ProvenanceFields value={t.provenance} set={ch => set(x => ch(x.provenance))} />
        </>} />
    );

    case 3: return (
      <Records<ChangeImpact> ctx={ctx} kind="impact" list="impacts" noun="change impact" icon="warn"
        blocked={need(init.tasks.length > 0, 'Add a task in “Business process and value” first: every change impact belongs to a task.')}
        empty="Record what changes for people on each task, how severe it is, and what might get in the way."
        make={() => ({ id: newId('ci'), taskId: init.tasks[0].id, roleId: null, description: '', severity: 'medium', barrier: '', provenance: { source: '', validation: 'provisional' } })}
        card={x => ({ title: or(short(x.description), 'Undescribed impact'), sub: `${name(taskOpts, x.taskId)}${x.roleId ? ` · ${name(roleOpts, x.roleId)}` : ''}`, tags: <><span className={`tag ${x.severity === 'high' ? 'warn' : 'neutral'}`}>{SEVERITY_NAMES[x.severity]} severity</span>{provTag(x.provenance)}</> })}
        form={(x, set) => <>
          <Text label="What changes" required multiline value={x.description} onChange={v => set(i => { i.description = v; })} />
          <Select label="Task" value={x.taskId} options={taskOpts} onChange={v => set(i => { i.taskId = v; })} />
          <Select label="Role affected" hint="Optional. Roles are confirmed in “Affected roles”." value={x.roleId ?? ''} options={[['', 'Not specific to one role'], ...roleOpts]} onChange={v => set(i => { i.roleId = v || null; })} />
          <Select label="Severity" value={x.severity} options={Object.entries(SEVERITY_NAMES) as Opt[]} onChange={v => set(i => { i.severity = v as ChangeImpact['severity']; })} />
          <Text label="Barrier" hint="What could stop people adopting the new way. High-severity barriers must be addressed in “Adoption reinforcement”." multiline rows={2} value={x.barrier} onChange={v => set(i => { i.barrier = v; })} />
          <ProvenanceFields value={x.provenance} set={ch => set(i => ch(i.provenance))} />
        </>} />
    );

    case 4: {
      const proposals = (view.solution?.expectedUsers ?? []).filter(u => !init.roles.some(r => r.name.toLowerCase() === u.toLowerCase()));
      return (
        <Records<Role> ctx={ctx} kind="role" list="roles" noun="role" icon="people"
          empty="Add each role whose work changes, and link it to the tasks it performs."
          make={() => ({ id: newId('r'), name: '', function: '', cohort: '', taskLinks: [] })}
          extra={add => proposals.length > 0 && (
            <div className="alert info" role="note"><Icon name="info" /><div><b>Expected users recorded on the solution</b>These are proposals, not validated roles.
              <div className="row" style={{ marginBlockStart: 8 }}>{proposals.map(u => <button key={u} className="btn btn-outline btn-sm" type="button" onClick={() => add({ id: newId('r'), name: u, function: '', cohort: '', taskLinks: [] })}><Icon name="plus" /> Add “{u}” as a role</button>)}</div>
            </div></div>
          )}
          card={r => ({ title: or(r.name, 'Unnamed role'), sub: [r.function, r.cohort].filter(Boolean).join(' · '), tags: r.taskLinks.length ? <span className="tag neutral">{r.taskLinks.length} task{r.taskLinks.length === 1 ? '' : 's'}</span> : <span className="tag warn"><Icon name="warn" /> No task linked</span> })}
          form={(r, set) => <>
            <Text label="Role name" required value={r.name} onChange={v => set(x => { x.name = v; })} />
            <div className="grid-2">
              <Text label="Function" value={r.function} onChange={v => set(x => { x.function = v; })} />
              <Text label="Cohort" hint="For example: all officers in pilot municipalities." value={r.cohort} onChange={v => set(x => { x.cohort = v; })} />
            </div>
            <Multi label="Tasks this role performs" hint={init.tasks.length ? undefined : 'No tasks exist yet. Add them in “Business process and value”.'} options={taskOpts} values={r.taskLinks.map(l => l.taskId)}
              onChange={ids => set(x => { x.taskLinks = ids.map(id => x.taskLinks.find(l => l.taskId === id) ?? { taskId: id, frequency: '', decisionRights: '' }); })} />
            {r.taskLinks.map(l => (
              <div className="editor-section" key={l.taskId}>
                <h3 className="label">{name(taskOpts, l.taskId)}</h3>
                <div className="grid-2">
                  <Text label="How often" value={l.frequency} onChange={v => set(x => { x.taskLinks.find(k => k.taskId === l.taskId)!.frequency = v; })} />
                  <Text label="Decision rights" value={l.decisionRights} onChange={v => set(x => { x.taskLinks.find(k => k.taskId === l.taskId)!.decisionRights = v; })} />
                </div>
              </div>
            ))}
          </>} />
      );
    }

    case 5: return <Matrix ctx={ctx} mode="target" />;
    case 6: return <Matrix ctx={ctx} mode="current" />;

    case 7: return (
      <Records<AdoptionCohort> ctx={ctx} kind="cohort" list="cohorts" noun="adoption cohort" icon="people"
        blocked={need(init.roles.length > 0, 'Add a role in “Affected roles” first.')}
        intro={<div className="alert info" role="note"><Icon name="info" /><div><b>Adoption needs are kept apart from capability</b>A segment describes the support a cohort needs. It comes from evidence about that cohort, never from a job title, and it never changes a capability target. Unassessed is a valid answer.</div></div>}
        empty="Record one adoption cohort for each role. If there is no evidence yet, leave the segment as Unassessed."
        make={() => ({ id: newId('co'), roleId: init.roles[0].id, name: '', segment: 'unassessed', evidence: '', confidence: null, supportNeed: '' })}
        card={c => ({ title: or(c.name, 'Unnamed cohort'), sub: name(roleOpts, c.roleId), tags: <><span className={`tag ${c.segment === 'unassessed' ? 'neutral' : 'info'}`}>{SEGMENT_NAMES[c.segment]}</span>{c.segment !== 'unassessed' && !c.evidence.trim() && <span className="tag warn"><Icon name="warn" /> Evidence missing</span>}</> })}
        form={(c, set) => <>
          <Text label="Cohort name" required value={c.name} onChange={v => set(x => { x.name = v; })} />
          <Select label="Role" value={c.roleId} options={roleOpts} onChange={v => set(x => { x.roleId = v; })} />
          <Select label="Adoption segment" hint="Choose a segment only when there is evidence about this cohort." value={c.segment} options={Object.entries(SEGMENT_NAMES).reverse() as Opt[]} onChange={v => set(x => { x.segment = v as AdoptionCohort['segment']; })} />
          <Text label="Evidence" hint="Survey, interviews or observed behaviour for this cohort. Required once a segment is chosen." multiline value={c.evidence} onChange={v => set(x => { x.evidence = v; })} error={c.segment !== 'unassessed' && !c.evidence.trim() ? 'A segment needs the evidence behind it.' : undefined} />
          <Select label="Confidence" value={c.confidence ?? ''} options={[['', 'Not stated'], ...CONFIDENCE]} onChange={v => set(x => { x.confidence = (v || null) as Confidence | null; })} />
          <Text label="Support needed" hint="Feeds coaching and reinforcement in “Adoption reinforcement”." multiline rows={2} value={c.supportNeed} onChange={v => set(x => { x.supportNeed = v; })} />
        </>} />
    );

    case 8: {
      const open = init.targets.filter(t => needsLearning(capabilityGap(t, init.evidence.find(e => e.roleId === t.roleId && e.domainId === t.domainId)))
        && !init.objectives.some(o => o.roleId === t.roleId && o.domainId === t.domainId && o.action.trim() && o.criterion.trim()));
      return (
        <Records<Objective> ctx={ctx} kind="objective" list="objectives" noun="objective" icon="target"
          blocked={need(init.roles.length > 0 && init.tasks.length > 0, 'Objectives need a role and a task. Complete steps 2 and 4 first.')}
          empty="Write a measurable objective for each capability gap: what the person will do, and how you will know."
          make={() => ({ id: newId('o'), roleId: init.roles[0].id, taskId: init.roles[0].taskLinks[0]?.taskId ?? init.tasks[0].id, domainId: domainOpts[0][0], action: '', criterion: '', priority: 'standard', mandatory: true })}
          extra={add => open.length > 0 && (
            <div className="alert warn" role="status"><Icon name="warn" /><div><b>{open.length} capability gap{open.length === 1 ? ' has' : 's have'} no measurable objective</b>
              <ul className="gap-list">{open.map(t => {
                const r = init.roles.find(x => x.id === t.roleId);
                return <li key={t.id}><span>{r?.name}: {domainName(taxonomy, t.domainId)}, target {levelName(taxonomy, t.level)}</span>
                  <button className="btn btn-outline btn-sm" type="button" onClick={() => add({ id: newId('o'), roleId: t.roleId, taskId: r?.taskLinks[0]?.taskId ?? init.tasks[0]?.id ?? '', domainId: t.domainId, action: '', criterion: '', priority: 'standard', mandatory: true })}><Icon name="plus" /> Write an objective</button></li>;
              })}</ul>
            </div></div>
          )}
          card={o => ({ title: or(short(o.action), 'Unwritten objective'), sub: `${name(roleOpts, o.roleId)} · ${domainName(taxonomy, o.domainId)}`, tags: <><span className={`tag ${o.priority === 'critical' ? 'warn' : 'neutral'}`}>{PRIORITY_NAMES[o.priority]}</span>{o.mandatory && <span className="tag">Mandatory</span>}{!o.criterion.trim() && <span className="tag warn"><Icon name="warn" /> No criterion</span>}</> })}
          form={(o, set) => <>
            <Text label="The person will be able to" required hint="An observable action on the task." multiline value={o.action} onChange={v => set(x => { x.action = v; })} />
            <Text label="Measured by" required hint="The criterion that shows it has been achieved." multiline rows={2} value={o.criterion} onChange={v => set(x => { x.criterion = v; })} />
            <div className="grid-2">
              <Select label="Role" value={o.roleId} options={roleOpts} onChange={v => set(x => { x.roleId = v; })} />
              <Select label="Capability domain" value={o.domainId} options={domainOpts.some(d => d[0] === o.domainId) ? domainOpts : [[o.domainId, domainName(taxonomy, o.domainId)], ...domainOpts]} onChange={v => set(x => { x.domainId = v; })} />
            </div>
            <Select label="Task" value={o.taskId} options={taskOpts} onChange={v => set(x => { x.taskId = v; })} />
            <Select label="Priority" hint="Critical objectives need readiness evidence designed in “Readiness evidence”." value={o.priority} options={Object.entries(PRIORITY_NAMES) as Opt[]} onChange={v => set(x => { x.priority = v as Objective['priority']; })} />
            <Check label="Mandatory" checked={o.mandatory} onChange={v => set(x => { x.mandatory = v; })} />
          </>} />
      );
    }

    case 9: return (
      <Records<Intervention> ctx={ctx} kind="intervention" list="interventions" noun="learning mode" icon="layers"
        blocked={need(init.objectives.length > 0, 'Write objectives in “Objectives” first.')}
        empty="For each objective, choose how it will be learned and how it will be assessed."
        make={() => ({ id: newId('iv'), objectiveId: (init.objectives.find(o => !init.interventions.some(x => x.objectiveId === o.id)) ?? init.objectives[0]).id, modality: 'elearning', assessment: '', rationale: '', dapCoverageId: null, fallbackModality: null })}
        card={x => {
          const dapMode = DAP_MODALITIES.includes(x.modality), r = dapMode ? dapReadiness(init.dap.find(d => d.id === x.dapCoverageId)) : null;
          return { title: `${MODALITY_NAMES[x.modality]}${x.fallbackModality ? `, with ${MODALITY_NAMES[x.fallbackModality]} as the alternative` : ''}`, sub: name(objOpts, x.objectiveId),
            tags: <>{r && (r.deliveryReady ? <span className="tag"><Icon name="check" /> DAP delivery-ready</span> : <span className="tag warn"><Icon name="lock" /> DAP not ready</span>)}{dapMode && !x.fallbackModality && <span className="tag warn"><Icon name="warn" /> No alternative</span>}{!x.assessment.trim() && <span className="tag neutral">No assessment</span>}</> };
        }}
        form={(x, set) => {
          const obj = init.objectives.find(o => o.id === x.objectiveId);
          const dapMode = DAP_MODALITIES.includes(x.modality);
          const records = init.dap.filter(d => d.taskId === obj?.taskId);
          const r = dapReadiness(init.dap.find(d => d.id === x.dapCoverageId));
          return <>
            <Select label="Objective" value={x.objectiveId} options={objOpts} onChange={v => set(i => { i.objectiveId = v; i.dapCoverageId = null; })} />
            <Select label="Learning mode" value={x.modality} options={modalityOpts} onChange={v => set(i => {
              i.modality = v as Modality;
              if (!DAP_MODALITIES.includes(i.modality)) { i.dapCoverageId = null; i.fallbackModality = null; }
              else if (!i.dapCoverageId) i.dapCoverageId = init.dap.find(d => d.taskId === obj?.taskId)?.id ?? null;
            })} />
            {dapMode && (
              <div className="editor-section">
                <h3 className="label">DAP dependency</h3>
                <p className="body-sm muted">This mode runs inside the live workflow, so it needs a Digital Adoption Platform overlay validated for the exact task: {name(taskOpts, obj?.taskId ?? null)}.</p>
                {records.length === 0
                  ? <div className="alert warn" role="status"><Icon name="warn" /><div><b>No DAP coverage record for this task</b>Add one in the <Link to={`/i/${init.id}/dap`}>DAP register</Link>. Until then this mode is a proposal only.</div></div>
                  : <Select label="DAP coverage record" value={x.dapCoverageId ?? ''} options={[NONE, ...records.map(d => [d.id, `${name(taskOpts, d.taskId)}${d.product ? ` · ${d.product}` : ''}`] as Opt)]} onChange={v => set(i => { i.dapCoverageId = v || null; })} />}
                {x.dapCoverageId && <div className={`alert ${r.deliveryReady ? 'ok' : 'warn'}`} role="status"><Icon name={r.deliveryReady ? 'check' : 'lock'} /><div><b>{r.deliveryReady ? 'Delivery-ready' : 'Not delivery-ready'}</b>{r.reason}</div></div>}
                <Select label="Alternative while it is not ready" hint="Required. Learners get this instead until the overlay is validated." value={x.fallbackModality ?? ''} options={[NONE, ...modalityOpts.filter(m => !DAP_MODALITIES.includes(m[0] as Modality))]} onChange={v => set(i => { i.fallbackModality = (v || null) as Modality | null; })} error={x.fallbackModality ? undefined : 'Choose an alternative.'} />
              </div>
            )}
            <Text label="Assessment" hint="How achievement of the objective will be checked." multiline rows={2} value={x.assessment} onChange={v => set(i => { i.assessment = v; })} />
            <Text label="Why this mode" multiline rows={2} value={x.rationale} onChange={v => set(i => { i.rationale = v; })} />
          </>;
        }} />
    );

    case 10: return (
      <Records<Activity> ctx={ctx} kind="activity" list="activities" noun="activity" icon="book"
        empty="Add the learning activities that deliver the chosen modes. Each activity names the objectives it serves."
        make={() => ({ id: newId('a'), title: '', type: 'elearning', level: 'awareness', roleIds: [], objectiveIds: [], durationMin: 15, assetUrl: '', language: 'English', owner: '', status: 'draft' })}
        card={a => ({ title: or(a.title, 'Untitled activity'), sub: `${MODALITY_NAMES[a.type]} · ${levelName(taxonomy, a.level)} · ${minutes(a.durationMin)}`, tags: <><span className={`tag ${a.status === 'ready' ? '' : 'neutral'}`}>{a.status === 'ready' ? 'Ready' : 'Draft'}</span>{a.objectiveIds.length === 0 ? <span className="tag warn"><Icon name="warn" /> No objective</span> : <span className="tag neutral">{a.objectiveIds.length} objective{a.objectiveIds.length === 1 ? '' : 's'}</span>}</> })}
        form={(a, set) => <>
          <Text label="Title" required value={a.title} onChange={v => set(x => { x.title = v; })} />
          <div className="grid-2">
            <Select label="Type" value={a.type} options={modalityOpts} onChange={v => set(x => { x.type = v as Modality; })} />
            <Select label="Level" value={a.level} options={levelOpts} onChange={v => set(x => { x.level = v as LevelId; })} />
          </div>
          <Num label="Duration" suffix="minutes" value={a.durationMin} onChange={v => set(x => { x.durationMin = v; })} />
          <Multi label="Objectives it serves" options={objOpts} values={a.objectiveIds} onChange={v => set(x => { x.objectiveIds = v; })} />
          <Multi label="Roles" options={roleOpts} values={a.roleIds} onChange={v => set(x => { x.roleIds = v; })} />
          <div className="grid-2">
            <Text label="Language" value={a.language} onChange={v => set(x => { x.language = v; })} />
            <Text label="Owner" value={a.owner} onChange={v => set(x => { x.owner = v; })} />
          </div>
          <Text label="Asset address" hint="Recorded for the delivery team. This tool does not open or publish it." value={a.assetUrl} onChange={v => set(x => { x.assetUrl = v; })} />
          <Select label="Status" value={a.status} options={[['draft', 'Draft'], ['ready', 'Ready']]} onChange={v => set(x => { x.status = v as Activity['status']; })} />
        </>} />
    );

    case 12: {
      const high = init.impacts.filter(x => x.severity === 'high' && x.barrier.trim());
      const open = high.filter(x => !init.reinforcement.some(r => r.impactId === x.id && (r.intervention.trim() || r.exception.trim())));
      const cohortOpts: Opt[] = init.cohorts.map(c => [c.id, `${or(c.name, 'Unnamed cohort')} (${SEGMENT_NAMES[c.segment]})`]);
      const impactOpts: Opt[] = init.impacts.map(x => [x.id, short(or(x.barrier, x.description), 80)]);
      return (
        <Records<Reinforcement> ctx={ctx} kind="reinforcement" list="reinforcement" noun="reinforcement action" icon="life"
          blocked={need(init.impacts.length > 0, 'Record change impacts in “Change assessment” first: reinforcement answers a barrier.')}
          empty="Plan what keeps the new way of working going after the learning: coaching, clinics, prompts and who owns them."
          make={() => ({ id: newId('rf'), impactId: (open[0] ?? init.impacts[0]).id, cohortId: null, intervention: '', owner: '', timing: '', channel: '', indicator: '', exception: '' })}
          extra={add => open.length > 0 && (
            <div className="alert warn" role="status"><Icon name="warn" /><div><b>{open.length} high-priority barrier{open.length === 1 ? ' is' : 's are'} not addressed</b>
              <ul className="gap-list">{open.map(x => <li key={x.id}><span>{x.barrier}</span>
                <button className="btn btn-outline btn-sm" type="button" onClick={() => add({ id: newId('rf'), impactId: x.id, cohortId: null, intervention: '', owner: '', timing: '', channel: '', indicator: '', exception: '' })}><Icon name="plus" /> Plan reinforcement</button></li>)}</ul>
            </div></div>
          )}
          card={r => ({ title: or(short(r.intervention || (r.exception && `Exception: ${r.exception}`)), 'Unplanned action'), sub: `Barrier: ${name(impactOpts, r.impactId)}`, tags: <>{r.owner && <span className="tag neutral">{r.owner}</span>}{r.exception.trim() && !r.intervention.trim() && <span className="tag warn">Recorded exception</span>}</> })}
          form={(r, set) => <>
            <Select label="Barrier it answers" value={r.impactId} options={impactOpts} onChange={v => set(x => { x.impactId = v; })} />
            <Select label="Adoption cohort" hint="Optional. Cohort evidence shapes support only; it never changes a capability target." value={r.cohortId ?? ''} options={[['', 'All cohorts'], ...cohortOpts]} onChange={v => set(x => { x.cohortId = v || null; })} />
            <Text label="Reinforcement action" multiline value={r.intervention} onChange={v => set(x => { x.intervention = v; })} />
            <div className="grid-2">
              <Text label="Owner" value={r.owner} onChange={v => set(x => { x.owner = v; })} />
              <Text label="Timing" value={r.timing} onChange={v => set(x => { x.timing = v; })} />
            </div>
            <div className="grid-2">
              <Text label="Channel" value={r.channel} onChange={v => set(x => { x.channel = v; })} />
              <Text label="Indicator" hint="What would show it is working." value={r.indicator} onChange={v => set(x => { x.indicator = v; })} />
            </div>
            <Text label="Exception" hint="Fill this in only when the barrier is knowingly left unaddressed, and say why." multiline rows={2} value={r.exception} onChange={v => set(x => { x.exception = v; })} />
          </>} />
      );
    }

    case 13: {
      const open = init.objectives.filter(o => o.priority === 'critical' && !init.evidenceDesign.some(e => e.objectiveId === o.id && e.rubric.trim() && e.collector.trim()));
      const blank = (objectiveId: string): EvidenceDesign => ({ id: newId('ed'), objectiveId, assessment: '', rubric: '', threshold: '', artifact: '', timing: '', collector: '' });
      return (
        <Records<EvidenceDesign> ctx={ctx} kind="evidenceDesign" list="evidenceDesign" noun="evidence design" icon="shield"
          blocked={need(init.objectives.length > 0, 'Write objectives in “Objectives” first.')}
          intro={<div className="alert info" role="note"><Icon name="info" /><div><b>This defines how readiness will be assessed</b>It records the assessment, rubric, threshold and who collects the evidence. It does not hold results and never reports that readiness has been achieved.</div></div>}
          empty="For each critical objective, define the evidence that would demonstrate readiness."
          make={() => blank((open[0] ?? init.objectives[0]).id)}
          extra={add => open.length > 0 && (
            <div className="alert warn" role="status"><Icon name="warn" /><div><b>{open.length} critical objective{open.length === 1 ? ' has' : 's have'} no evidence design with a rubric and an owner</b>
              <ul className="gap-list">{open.map(o => {
                const existing = init.evidenceDesign.some(e => e.objectiveId === o.id);
                return <li key={o.id}><span>{short(o.action, 90)}</span>{existing ? <span className="body-sm faint">Started: add the rubric and who collects it.</span>
                  : <button className="btn btn-outline btn-sm" type="button" onClick={() => add(blank(o.id))}><Icon name="plus" /> Design the evidence</button>}</li>;
              })}</ul>
            </div></div>
          )}
          card={e => ({ title: or(short(e.assessment), 'Undefined assessment'), sub: name(objOpts, e.objectiveId), tags: <>{e.collector && <span className="tag neutral">{e.collector}</span>}{(!e.rubric.trim() || !e.collector.trim()) && <span className="tag warn"><Icon name="warn" /> Rubric or owner missing</span>}</> })}
          form={(e, set) => <>
            <Select label="Objective" value={e.objectiveId} options={objOpts} onChange={v => set(x => { x.objectiveId = v; })} />
            <Text label="Assessment" hint="What the person does to show the objective is met." multiline rows={2} value={e.assessment} onChange={v => set(x => { x.assessment = v; })} />
            <Text label="Rubric" required multiline value={e.rubric} onChange={v => set(x => { x.rubric = v; })} />
            <Text label="Threshold" hint="The standard that counts as ready. Agree it with MoMAH." value={e.threshold} onChange={v => set(x => { x.threshold = v; })} />
            <Text label="Evidence artefact" hint="What is kept as proof." value={e.artifact} onChange={v => set(x => { x.artifact = v; })} />
            <div className="grid-2">
              <Text label="When" value={e.timing} onChange={v => set(x => { x.timing = v; })} />
              <Text label="Collected by" required value={e.collector} onChange={v => set(x => { x.collector = v; })} />
            </div>
          </>} />
      );
    }
    default: return null;
  }
}
