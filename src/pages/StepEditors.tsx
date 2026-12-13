// The editors for the guided steps. Every step edits the same initiative record; an item that was
// confirmed against earlier decisions is marked "Needs review" when those decisions change, and its
// values are kept until a person confirms or edits it.
import { RefButton } from '../components/Reference.tsx';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdoptionStep } from './AdoptionStep.tsx';
import { ArchitectureStep, Looks } from './ArchitectureStep.tsx';
import { ArchStrip } from '../components/Architecture.tsx';
import { applyUserType, draftObjective } from '../../shared/rules/architecture.ts';
import { fromStandard, standardOf } from '../../shared/userTypes.ts';
import { ScenarioTool } from '../components/Assist.tsx';
import { ChangeStudio, ExportButton, ImportButton, OriginTag, SolutionImport } from '../components/Import.tsx';
import { originLabel } from '../../shared/import.ts';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Check, ConfirmDelete, Drawer, More, Multi, Num, Select, Text } from '../components/Form.tsx';
import { useApp, useTaxonomy } from '../state.tsx';
import { newId, type InitiativeView } from '../view.ts';
import {
  DAP_MODALITIES, MODALITIES, type Activity, type ChangeImpact, type Confidence, type EvidenceDesign,
  type Initiative, type Intervention, type LevelId, type Modality, type Objective, type Origin, type Provenance, type Reinforcement,
  type Role, type Solution, type SolutionRole, type Task, type Taxonomy, type UserType
} from '../../shared/model.ts';
import { MODALITY_NAMES, PRIORITY_NAMES, SEVERITY_NAMES, minutes } from '../../shared/names.ts';
import { SEGMENT_NAMES, behaviours, domainName, levelName } from '../../shared/taxonomy.ts';
import { capabilityGap, needsLearning } from '../../shared/rules/gap.ts';
import { dapReadiness } from '../../shared/rules/dap.ts';
import { confirmBasis, entries, needsReview, type Kind, type ReviewFlag } from '../../shared/rules/review.ts';

export interface Ctx {
  init: Initiative;
  view: InitiativeView;
  update: (change: (draft: Initiative) => void) => void;
  taxonomy: Taxonomy;
  flags: Map<string, ReviewFlag>;
  labels: Map<string, string>;
}
export type Opt = readonly [string, string];
const NONE: Opt = ['', 'Not chosen'];
const short = (s: string, n = 70) => s.length > n ? `${s.slice(0, n - 1)}…` : s;
const or = (s: string, fallback: string) => s.trim() ? s : fallback;

const VALIDATION: Opt[] = [['provisional', 'Provisional: not yet validated'], ['validated', 'Validated']];
export const CONFIDENCE: Opt[] = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']];
const modalityOpts: Opt[] = MODALITIES.map(m => [m, MODALITY_NAMES[m]]);

// Changes one item. If it was not waiting for review, it is re-confirmed against what exists now,
// so later upstream changes are noticed. An item waiting for review stays flagged until confirmed.
export function editItem<T>(ctx: Ctx, kind: Kind, list: keyof Initiative, id: string, change: (item: T) => void) {
  ctx.update(d => {
    const item = (d[list] as unknown as (T & { id: string })[]).find(x => x.id === id);
    if (!item) return;
    const k = `${kind}:${id}`;
    const flagged = needsReview(d).some(f => f.key === k);
    change(item);
    if (!flagged) confirmBasis(d, new Set([k]));
  });
}

export function ReviewNote({ ctx, flag }: { ctx: Ctx; flag: ReviewFlag }) {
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
export function Records<T extends { id: string }>({ ctx, kind, list, noun, icon, intro, empty, make, blocked, card, form, extra, filter, filterNote, tools, above }: {
  ctx: Ctx; kind: Kind; list: keyof Initiative; noun: string; icon: IconName; intro?: ReactNode; empty: string;
  make: () => T; blocked?: string; card: (item: T) => Card;
  form: (item: T, set: (change: (item: T) => void) => void) => ReactNode;
  extra?: (open: (item: T) => void) => ReactNode;
  // Shows only some of the items, with a line that says so and how to see them all.
  filter?: (item: T) => boolean; filterNote?: ReactNode;
  // Other ways to add items, shown beside the Add button. A list that has them shows where each item came from.
  tools?: ReactNode; above?: ReactNode;
}) {
  const every = ctx.init[list] as unknown as T[];
  const items = filter ? every.filter(filter) : every;
  const [sel, setSel] = useState<string | null>(null);
  const cur = every.find(x => x.id === sel) ?? null;
  const add = (item: T) => {
    ctx.update(d => { (d[list] as unknown as T[]).push(item); confirmBasis(d, new Set([`${kind}:${item.id}`])); });
    setSel(item.id);
  };
  const flag = cur ? ctx.flags.get(`${kind}:${cur.id}`) : undefined;
  return (
    <section className="stack-sm" aria-label={`${noun} list`}>
      {intro}
      {above}
      {extra?.(add)}
      {filter && filterNote}
      {items.length === 0 ? (
        <div className="state"><Icon name={icon} /><h2 className="heading-sm">{filter && every.length ? 'Nothing here yet' : 'Nothing recorded yet'}</h2><p>{filter && every.length ? `No ${noun} matches what is selected above.` : empty}</p></div>
      ) : (
        <ul className="rec-list">
          {items.map(item => {
            const c = card(item), f = ctx.flags.get(`${kind}:${item.id}`);
            return (
              <li key={item.id}>
                <button type="button" className={`rec${f ? ' flagged' : ''}`} onClick={() => setSel(item.id)}>
                  <span className="rec-icon"><Icon name={icon} /></span>
                  <span className="rec-text">
                    <b><span className="sr-only">Edit {noun}: </span>{c.title}</b>
                    {c.sub && <small>{c.sub}</small>}
                    <span className="node-tags">{f && <span className="tag warn"><Icon name="warn" /> Needs review</span>}{c.tags}{tools && <OriginTag origin={(item as { origin?: Origin }).origin} />}</span>
                  </span>
                  <Icon name="edit" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div>
        <div className="rec-tools">
          <button className="btn btn-primary" type="button" disabled={!!blocked} onClick={() => add(make())}><Icon name="plus" /> Add {noun}</button>
          {tools}
        </div>
        {blocked && <p className="body-sm faint" style={{ marginBlockStart: 8 }}>{blocked}</p>}
      </div>
      <Drawer open={!!cur} kicker={noun.charAt(0).toUpperCase() + noun.slice(1)} title={cur ? card(cur).title : ''} onClose={() => setSel(null)}
        footer={<button className="btn btn-primary" type="button" onClick={() => setSel(null)}>Done</button>}>
        {cur && <>
          {flag && <ReviewNote ctx={ctx} flag={flag} />}
          {tools && (cur as { origin?: Origin }).origin && <p className="body-sm muted imp-origin"><Icon name="file" /> {originLabel((cur as { origin?: Origin }).origin!)}. Editing it here does not change the file it came from.</p>}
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
  const { saveSolution, taxonomy, userTypes: standard } = useApp();
  const [s, setS] = useState(start);
  const types = s.userTypes ?? [], roles = s.roles ?? [];
  const domains = taxonomy.domains.filter(d => !d.retired);
  const levelOpts: Opt[] = [['', 'No default'], ...taxonomy.levels.map(l => [l.id, l.name] as Opt), ['excluded', 'Not required']];
  const setType = (id: string, change: (u: UserType) => void) => setS(x => ({ ...x, userTypes: (x.userTypes ?? []).map(u => { if (u.id !== id) return u; const c = structuredClone(u); change(c); return c; }) }));
  const setRole = (id: string, patch: Partial<SolutionRole>) => setS(x => ({ ...x, roles: (x.roles ?? []).map(r => r.id === id ? { ...r, ...patch } : r) }));
  const [users, setUsers] = useState(start.expectedUsers.join(', '));
  const dirty = JSON.stringify(s) !== JSON.stringify(start) || users !== start.expectedUsers.join(', ');
  const valid = !!(s.name.trim() && s.sector.trim() && s.purpose.trim());
  const set = <K extends keyof Solution>(k: K, v: Solution[K]) => setS(x => ({ ...x, [k]: v }));
  const save = async () => {
    const data = { ...s, expectedUsers: users.split(',').map(x => x.trim()).filter(Boolean),
      userTypes: types.filter(u => u.name.trim()).map(u => { const st = standardOf(u, standard); return { ...u, ...(st ? { standardId: st.id, name: st.name, description: st.description } : { name: u.name.trim() }), milestones: u.milestones.map(m => m.trim()).filter(Boolean) }; }),
      roles: roles.filter(r => r.name.trim()).map(r => ({ ...r, name: r.name.trim() })) };
    if (await saveSolution(data, version)) onSaved?.(data);
  };
  return (
    <form className="stack-sm" onSubmit={e => { e.preventDefault(); if (valid) save(); }}>
      <SolutionImport current={s} onFill={patch => { setS(x => ({ ...x, ...patch })); if (patch.expectedUsers) setUsers(patch.expectedUsers.join(', ')); }} />
      <Text label="Solution name" required value={s.name} onChange={v => set('name', v)} />
      <Text label="Sector" required value={s.sector} onChange={v => set('sector', v)} />
      <Text label="Purpose" required multiline value={s.purpose} onChange={v => set('purpose', v)} />
      <Check label="The purpose wording is confirmed" hint="Until it is, the wording is shown as to be confirmed." checked={s.purposeConfirmed} onChange={v => set('purposeConfirmed', v)} />
      <More note="owner, status, rollout date, expected users, planning note" open={!!(start.owner || start.rolloutDate || start.planningNote || start.expectedUsers.length || start.status !== 'unknown')}>
        <Text label="Owner" value={s.owner} onChange={v => set('owner', v)} />
        <div className="grid-2">
          <Select label="Status" value={s.status} options={SOL_STATUS} onChange={v => set('status', v as Solution['status'])} />
          <Text label="Rollout date" type="date" value={s.rolloutDate} onChange={v => set('rolloutDate', v)} />
        </div>
        <Text label="Expected primary users" hint="Separate with commas. These are proposals for “Affected roles”, not confirmed roles." value={users} onChange={setUsers} />
        <Text label="Planning note" hint="A planning assumption only. It never fills in adoption data." multiline value={s.planningNote} onChange={v => set('planningNote', v)} />
      </More>
      <fieldset className="editor-section sol-part">
        <legend className="label">User types</legend>
        <p className="body-sm muted">The ways people use this solution. The list is the same for every solution and is kept in <Link to="/settings#user-types">Settings</Link>. Tick the types that apply here, then set the level each one needs on this solution. A role is given a type in “Affected roles” and starts from these levels; its own tasks still decide.</p>
        {standard.map(st => {
          const u = types.find(t => standardOf(t, standard)?.id === st.id);
          const n = u ? roles.filter(r => r.userTypeId === u.id).length : 0;
          return (
            <div className={u ? 'ut-pick on' : 'ut-pick'} key={st.id}>
              <Check label={st.name} hint={st.description} checked={!!u}
                onChange={v => setS(x => v
                  ? { ...x, userTypes: [...(x.userTypes ?? []), fromStandard(st, newId('ut'))] }
                  : { ...x, userTypes: (x.userTypes ?? []).filter(t => t.id !== u?.id), roles: (x.roles ?? []).map(r => r.userTypeId === u?.id ? { ...r, userTypeId: null } : r) })} />
              {u && (
                <details className="ut">
                  <summary><b>Levels and journey outline for {st.name}</b><small>{domains.filter(d => u.defaults[d.id]).length} of {domains.length} levels set · {n} role{n === 1 ? '' : 's'}</small></summary>
                  <div className="stack-sm">
                    <div className="ut-levels">
                      {domains.map(d => <Select key={d.id} label={d.name} value={u.defaults[d.id] ?? ''} options={levelOpts} onChange={v => setType(u.id, x => { if (v) x.defaults[d.id] = v as UserType['defaults'][string]; else delete x.defaults[d.id]; })} />)}
                    </div>
                    <Text label="Journey outline" hint="One milestone on each line. A new journey for a role of this type starts with these." multiline rows={3} value={u.milestones.join('\n')} onChange={v => setType(u.id, x => { x.milestones = v.split('\n').map(m => m.trimStart()).slice(0, 12); })} />
                  </div>
                </details>
              )}
            </div>
          );
        })}
        {types.filter(u => !standardOf(u, standard)).map(u => (
          <div className="ut-pick on" key={u.id}>
            <p className="body-sm"><b>{u.name || 'Unnamed type'}</b> <span className="tag warn"><Icon name="warn" /> Not in the ministry list</span></p>
            <p className="body-sm muted">This type exists only on this solution. Add it to the list in Settings to keep it, or remove it here; its roles would then have no user type.</p>
            <div><button className="btn btn-outline btn-sm" type="button" onClick={() => setS(x => ({ ...x, userTypes: (x.userTypes ?? []).filter(t => t.id !== u.id), roles: (x.roles ?? []).map(r => r.userTypeId === u.id ? { ...r, userTypeId: null } : r) }))}><Icon name="trash" /> Remove {u.name || 'this type'}</button></div>
          </div>
        ))}
      </fieldset>
      <fieldset className="editor-section sol-part">
        <legend className="label">Roles that use this solution</legend>
        <p className="body-sm muted">Defined once here, then brought into each initiative in “Affected roles”, where their tasks are linked.</p>
        {roles.map((r, i) => (
          <div className="sol-role" key={r.id}>
            <Text label={`Role ${i + 1} name`} value={r.name} onChange={v => setRole(r.id, { name: v })} />
            <Text label="Function" value={r.function} onChange={v => setRole(r.id, { function: v })} />
            <Select label="User type" value={r.userTypeId ?? ''} options={[['', 'No user type'], ...types.map(u => [u.id, u.name || 'Unnamed type'] as Opt)]} onChange={v => setRole(r.id, { userTypeId: v || null })} />
            <button className="btn btn-ghost btn-sm icon-btn" type="button" aria-label={`Remove role ${r.name || i + 1}`} onClick={() => setS(x => ({ ...x, roles: (x.roles ?? []).filter(k => k.id !== r.id) }))}><Icon name="trash" /></button>
          </div>
        ))}
        <div><button className="btn btn-outline btn-sm" type="button" onClick={() => setS(x => ({ ...x, roles: [...(x.roles ?? []), { id: newId('sr'), name: '', function: '', userTypeId: null }] }))}><Icon name="plus" /> Add a role</button></div>
      </fieldset>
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
        <Select label="AI solution for this initiative" hint={others ? 'Changing the solution keeps everything already recorded.' : 'More solutions can be added on the Solutions page.'}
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

// ---- The step switch ----
export function StepEditor({ n, init, view, update }: { n: number; init: Initiative; view: InitiativeView; update: (change: (draft: Initiative) => void) => void }) {
  const taxonomy = useTaxonomy(init);
  const ctx = useMemo<Ctx>(() => ({
    init, view, update, taxonomy,
    flags: new Map(needsReview(init).map(f => [f.key, f])),
    labels: new Map([...entries(init)].map(([k, e]) => [k, short(e.label, 60)]))
  }), [init, view, update, taxonomy]);

  const [params, setParams] = useSearchParams();
  const [said, setSaid] = useState('');
  const picked = params.get('role') && params.get('domain') ? { roleId: params.get('role')!, domainId: params.get('domain')! } : null;
  const types = view.solution?.userTypes ?? [];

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
      <Records<Task> ctx={ctx} kind="task" list="tasks" noun="task" icon="route" tools={<><ImportButton ctx={ctx} kind="tasks" /><ExportButton ctx={ctx} kind="tasks" /></>}
        empty="Add each task the AI solution changes: how it is done today, how it will be done, where the AI acts and where a person must check."
        make={() => ({ id: newId('t'), process: '', name: '', currentState: '', futureState: '', aiTouchpoint: '', humanCheckpoint: '', exception: '', expectedOutcome: '', provenance: { source: '', validation: 'provisional' } })}
        card={t => ({ title: or(t.name, 'Unnamed task'), sub: [t.process, t.aiTouchpoint && `AI: ${short(t.aiTouchpoint, 60)}`].filter(Boolean).join(' · '), tags: provTag(t.provenance) })}
        form={(t, set) => <>
          <Text label="Task name" required value={t.name} onChange={v => set(x => { x.name = v; })} />
          <Text label="How it is done today" multiline value={t.currentState} onChange={v => set(x => { x.currentState = v; })} />
          <Text label="How it will be done" multiline value={t.futureState} onChange={v => set(x => { x.futureState = v; })} />
          <Text label="Where the AI acts" multiline rows={2} value={t.aiTouchpoint} onChange={v => set(x => { x.aiTouchpoint = v; })} />
          <Text label="Human checkpoint" hint="What a person must check or decide." multiline rows={2} value={t.humanCheckpoint} onChange={v => set(x => { x.humanCheckpoint = v; })} />
          <More key={t.id} note="process, exceptions, outcome and source" open={!!(t.process || t.exception || t.expectedOutcome || t.provenance.source)}>
            <Text label="Business process" value={t.process} onChange={v => set(x => { x.process = v; })} />
            <Text label="Exceptions" hint="When the AI output must not be relied on." multiline rows={2} value={t.exception} onChange={v => set(x => { x.exception = v; })} />
            <Text label="Expected outcome" multiline rows={2} value={t.expectedOutcome} onChange={v => set(x => { x.expectedOutcome = v; })} />
            <ProvenanceFields value={t.provenance} set={ch => set(x => ch(x.provenance))} />
          </More>
        </>} />
    );

    case 3: return (
      <Records<ChangeImpact> ctx={ctx} kind="impact" list="impacts" noun="change impact" icon="warn" above={<ChangeStudio ctx={ctx} />} tools={init.tasks.length > 0 && <><ImportButton ctx={ctx} kind="impacts" /><ExportButton ctx={ctx} kind="impacts" /></>}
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
      const has = (n: string) => init.roles.some(r => r.name.trim().toLowerCase() === n.trim().toLowerCase());
      const fromSolution = (view.solution?.roles ?? []).filter(r => !has(r.name));
      const proposals = (view.solution?.expectedUsers ?? []).filter(u => !has(u) && !(view.solution?.roles ?? []).some(r => r.name.toLowerCase() === u.toLowerCase()));
      const typeOf = (id?: string | null) => types.find(u => u.id === id);
      const bring = (sr: SolutionRole) => {
        const id = newId('r'), ut = typeOf(sr.userTypeId);
        ctx.update(d => {
          d.roles.push({ id, name: sr.name, function: sr.function, cohort: '', taskLinks: [], userTypeId: sr.userTypeId });
          confirmBasis(d, new Set([`role:${id}`]));
          if (ut) applyUserType(d, id, ut, taxonomy, () => newId('tg'));
        });
        setSaid(ut ? `${sr.name} added as ${ut.name}. Its default levels are in the capability architecture, to confirm.` : `${sr.name} added.`);
      };
      return (
        <Records<Role> ctx={ctx} kind="role" list="roles" noun="role" icon="people" tools={<><ImportButton ctx={ctx} kind="roles" /><ExportButton ctx={ctx} kind="roles" /></>}
          empty="Add each role whose work changes, and link it to the tasks it performs."
          make={() => ({ id: newId('r'), name: '', function: '', cohort: '', taskLinks: [], userTypeId: null })}
          extra={add => <>
            <p className="sr-only" role="status">{said}</p>
            {types.length > 0 && (
              <section className="ut-strip" aria-label="User types of this solution">
                <span className="kicker">User types on {view.solution?.name}</span> <RefButton kind="userTypes" solution={view.solution}>What each type means and its levels</RefButton>
                <ul>{types.map(u => { const n = init.roles.filter(r => r.userTypeId === u.id).length; return <li key={u.id}><b>{u.name}</b><span className="body-sm muted">{u.description}</span><small>{n} role{n === 1 ? '' : 's'} here</small></li>; })}</ul>
              </section>
            )}
            {fromSolution.length > 0 && (
              <div className="alert info" role="note"><Icon name="info" /><div><b>Roles defined on the solution</b>Bring a role in, then link its tasks. A role with a user type starts from that type's default levels, to confirm.
                <div className="row" style={{ marginBlockStart: 8 }}>{fromSolution.map(r => <button key={r.id} className="btn btn-outline btn-sm" type="button" onClick={() => bring(r)}><Icon name="plus" /> {r.name}{typeOf(r.userTypeId) ? ` · ${typeOf(r.userTypeId)!.name}` : ''}</button>)}</div>
              </div></div>
            )}
            {proposals.length > 0 && (
              <div className="alert info" role="note"><Icon name="info" /><div><b>Expected users recorded on the solution</b>These are proposals, not validated roles.
                <div className="row" style={{ marginBlockStart: 8 }}>{proposals.map(u => <button key={u} className="btn btn-outline btn-sm" type="button" onClick={() => add({ id: newId('r'), name: u, function: '', cohort: '', taskLinks: [], userTypeId: null })}><Icon name="plus" /> Add “{u}” as a role</button>)}</div>
              </div></div>
            )}
          </>}
          card={r => ({ title: or(r.name, 'Unnamed role'), sub: [typeOf(r.userTypeId)?.name, r.function, r.cohort].filter(Boolean).join(' · '), tags: r.taskLinks.length ? <span className="tag neutral">{r.taskLinks.length} task{r.taskLinks.length === 1 ? '' : 's'}</span> : <span className="tag warn"><Icon name="warn" /> No task linked</span> })}
          form={(r, set) => <>
            <Text label="Role name" required value={r.name} onChange={v => set(x => { x.name = v; })} />
            {types.length > 0
              ? <Select label="User type" hint="Fills the empty cells of this role's capability architecture with the type's default levels, to confirm. Cells already set are never changed, and the role's tasks still decide."
                  value={r.userTypeId ?? ''} options={[['', 'No user type'], ...types.map(u => [u.id, u.name] as Opt)]}
                  onChange={v => { set(x => { x.userTypeId = v || null; }); const ut = typeOf(v); if (ut) ctx.update(d => { const n = applyUserType(d, r.id, ut, taxonomy, () => newId('tg')); setSaid(n ? `${n} default level${n === 1 ? '' : 's'} added from ${ut.name}, to confirm.` : `${ut.name} chosen. No cell was empty, so nothing was changed.`); }); }} />
              : <p className="body-sm faint">This solution has no user types. They are optional, and are defined on the solution in “AI solution”.</p>}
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

    case 5: return <ArchitectureStep ctx={ctx} mode="target" />;
    case 6: return <ArchitectureStep ctx={ctx} mode="current" />;

    case 7: return <AdoptionStep ctx={ctx} />;

    case 8: {
      const open = init.targets.filter(t => needsLearning(capabilityGap(t, init.evidence.find(e => e.roleId === t.roleId && e.domainId === t.domainId)))
        && !init.objectives.some(o => o.roleId === t.roleId && o.domainId === t.domainId && o.action.trim() && o.criterion.trim()));
      const pickedName = picked ? `${name(roleOpts, picked.roleId)}: ${domainName(taxonomy, picked.domainId)}` : '';
      return (
        <Records<Objective> ctx={ctx} kind="objective" list="objectives" noun="objective" icon="target"
          intro={<ArchStrip init={init} taxonomy={taxonomy} picked={picked} onPick={g => setParams(g ? { role: g.roleId, domain: g.domainId } : {}, { replace: true })} />}
          filter={picked ? o => o.roleId === picked.roleId && o.domainId === picked.domainId : undefined}
          filterNote={<div className="filter-note" role="status"><Icon name="target" /><span>Showing objectives for <b>{pickedName}</b></span><button className="btn btn-ghost btn-sm" type="button" onClick={() => setParams({}, { replace: true })}><Icon name="x" /> Show all</button></div>}
          blocked={need(init.roles.length > 0 && init.tasks.length > 0, 'Objectives need a role and a task. Complete steps 2 and 4 first.')}
          empty="Write a measurable objective for each capability gap: what the person will do, and how you will know."
          make={() => ({ id: newId('o'), roleId: init.roles[0].id, taskId: init.roles[0].taskLinks[0]?.taskId ?? init.tasks[0].id, domainId: domainOpts[0][0], action: '', criterion: '', priority: 'standard', mandatory: true })}
          extra={add => open.length > 0 && (
            <div className="alert warn" role="status"><Icon name="warn" /><div><b>{open.length} capability gap{open.length === 1 ? ' has' : 's have'} no measurable objective</b>
              <ul className="gap-list">{open.map(t => {
                const r = init.roles.find(x => x.id === t.roleId);
                const taskId = t.taskId ?? r?.taskLinks[0]?.taskId ?? init.tasks[0]?.id ?? '';
                const blank = { id: newId('o'), roleId: t.roleId, taskId, domainId: t.domainId, action: '', criterion: '', priority: 'standard' as const, mandatory: true };
                return <li key={t.id}><span>{r?.name}: {domainName(taxonomy, t.domainId)}, target {levelName(taxonomy, t.level)}</span>
                  <span className="row">
                    {t.level !== 'excluded' && behaviours(taxonomy, t.domainId, t.level).length > 0 && <button className="btn btn-outline btn-sm" type="button" title="Starts from the behaviours the capability framework gives for the target level. Edit the wording to fit the task." onClick={() => add({ ...blank, ...draftObjective(taxonomy, t.domainId, t.level as LevelId, init.tasks.find(x => x.id === taskId)?.name ?? '') })}><Icon name="sparkle" /> Draft from the framework</button>}
                    <button className="btn btn-outline btn-sm" type="button" onClick={() => add(blank)}><Icon name="plus" /> Write an objective</button>
                  </span></li>;
              })}</ul>
            </div></div>
          )}
          card={o => ({ title: or(short(o.action), 'Unwritten objective'), sub: `${name(roleOpts, o.roleId)} · ${domainName(taxonomy, o.domainId)}`, tags: <><span className={`tag ${o.priority === 'critical' ? 'warn' : 'neutral'}`}>{PRIORITY_NAMES[o.priority]}</span>{o.mandatory && <span className="tag">Mandatory</span>}{!o.criterion.trim() && <span className="tag warn"><Icon name="warn" /> No criterion</span>}{(init.scenarios ?? []).some(s => s.objectiveId === o.id) && <span className="tag neutral"><Icon name="file" /> {(init.scenarios ?? []).filter(s => s.objectiveId === o.id).length} scenario{(init.scenarios ?? []).filter(s => s.objectiveId === o.id).length === 1 ? '' : 's'}</span>}</> })}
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
            <ScenarioTool init={init} update={update} objectiveId={o.id} />
          </>} />
      );
    }

    case 9: return (
      <Records<Intervention> ctx={ctx} kind="intervention" list="interventions" noun="learning mode" icon="layers" intro={<ArchStrip init={init} taxonomy={taxonomy} />}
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
      <Records<Activity> ctx={ctx} kind="activity" list="activities" noun="activity" icon="book" tools={<><ImportButton ctx={ctx} kind="activities" /><ExportButton ctx={ctx} kind="activities" /></>} intro={<ArchStrip init={init} taxonomy={taxonomy} />}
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
            {(() => {
              const o = init.objectives.find(x => x.id === e.objectiveId), tg = o && init.targets.find(t => t.roleId === o.roleId && t.domainId === o.domainId);
              if (!o || !tg || tg.level === 'excluded') return null;
              const list = behaviours(taxonomy, o.domainId, tg.level);
              return <>
                <Looks taxonomy={taxonomy} domainId={o.domainId} level={tg.level} />
                {list.length > 0 && <div><button className="btn btn-outline btn-sm" type="button" disabled={!!e.rubric.trim()} title={e.rubric.trim() ? 'The rubric already has wording. Clear it to start from the behaviours.' : undefined} onClick={() => set(x => { x.rubric = list.map(b => `Observed: ${b}`).join('\n'); })}><Icon name="copy" /> Start the rubric from these behaviours</button></div>}
              </>;
            })()}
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
