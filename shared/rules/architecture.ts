// The capability architecture: every role placed on every capability domain, with the current level
// beside the target where there is evidence. The framework says what a level means; the
// architecture says which level each role needs on this solution, and why.
import { LEVEL_IDS, type CapabilityEvidence, type CapabilityTarget, type DomainDef, type Id, type Initiative, type Journey, type LevelId, type Role, type Solution, type Taxonomy, type UserType } from '../model.ts';
import { behaviours, domainName, levelName } from '../taxonomy.ts';
import { capabilityGap, type Gap } from './gap.ts';
import { confirmBasis } from './review.ts';

// 1 to 4. Levels are ordered categories; the number is a position on the chart, never a score.
export const rank = (l: LevelId): number => LEVEL_IDS.indexOf(l) + 1;

export type CellGap = Gap | { kind: 'unset' };
export interface ArchCell { domain: DomainDef; target: CapabilityTarget | undefined; evidence: CapabilityEvidence | undefined; gap: CellGap }
export interface ArchRow { role: Role; cells: ArchCell[]; gaps: number; unknown: number; unset: number }
export interface Architecture { domains: DomainDef[]; rows: ArchRow[] }

// Domains in use, plus any retired domain a target still names.
export const architectureDomains = (init: Initiative, taxonomy: Taxonomy): DomainDef[] =>
  taxonomy.domains.filter(d => !d.retired || init.targets.some(t => t.domainId === d.id));

export function architecture(init: Initiative, taxonomy: Taxonomy): Architecture {
  const domains = architectureDomains(init, taxonomy);
  const rows = init.roles.map(role => {
    const cells = domains.map(domain => {
      const target = init.targets.find(t => t.roleId === role.id && t.domainId === domain.id);
      const evidence = init.evidence.find(e => e.roleId === role.id && e.domainId === domain.id);
      return { domain, target, evidence, gap: target ? capabilityGap(target, evidence) : { kind: 'unset' as const } };
    });
    return {
      role, cells,
      gaps: cells.filter(c => c.gap.kind === 'gap').length,
      unknown: cells.filter(c => c.gap.kind === 'unknown').length,
      unset: cells.filter(c => c.gap.kind === 'unset').length
    };
  });
  return { domains, rows };
}

export const gapWords = (g: CellGap): string =>
  g.kind === 'unset' ? 'Not set' : g.kind === 'notRequired' ? 'Not required' : g.kind === 'unknown' ? 'Unknown: diagnostic recommended'
    : g.kind === 'met' ? 'Meets the target' : `Gap of ${g.levels} level${g.levels === 1 ? '' : 's'}`;

// The architecture as data, for the handoff package: one entry per role and domain, with the
// behaviours expected at the target level so a delivery team does not need the framework open.
export function architectureData(init: Initiative, taxonomy: Taxonomy, solution?: Solution) {
  const a = architecture(init, taxonomy);
  return a.rows.map(r => ({
    role: { id: r.role.id, name: r.role.name, userType: solution?.userTypes?.find(u => u.id === r.role.userTypeId)?.name ?? null },
    domains: r.cells.map(c => ({
      domainId: c.domain.id, domain: c.domain.name,
      target: c.target ? levelName(taxonomy, c.target.level) : 'Not set',
      confirmed: c.target?.confirmed ?? false,
      current: c.gap.kind === 'notRequired' || c.gap.kind === 'unset' ? null : levelName(taxonomy, c.evidence?.current ?? 'unknown'),
      gap: gapWords(c.gap),
      expectedBehaviours: c.target && c.target.level !== 'excluded' ? behaviours(taxonomy, c.domain.id, c.target.level) : [],
      onThisSolution: c.target?.example || null,
      justifyingTask: init.tasks.find(t => t.id === c.target?.taskId)?.name ?? null,
      rationale: c.target?.rationale || null,
      source: c.target?.source || null
    }))
  }));
}

const csvCell = (v: string) => /[",\n\r]/.test(v) || /^[=+\-@]/.test(v) ? `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"` : v;
// A spreadsheet of the architecture: one row per role and domain. Values that a spreadsheet would
// read as a formula are written as text.
export function architectureCsv(init: Initiative, taxonomy: Taxonomy, solution?: Solution): string {
  const head = ['Role', 'User type', 'Capability domain', 'Target level', 'Confirmed', 'Current level', 'Gap', 'Expected behaviours', 'On this solution', 'Justifying task', 'Rationale', 'Source'];
  const rows = architectureData(init, taxonomy, solution).flatMap(r => r.domains.map(d =>
    [r.role.name, r.role.userType ?? '', d.domain, d.target, d.confirmed ? 'Yes' : 'No', d.current ?? '', d.gap, d.expectedBehaviours.join(' | '), d.onThisSolution ?? '', d.justifyingTask ?? '', d.rationale ?? '', d.source ?? '']));
  return [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// ---- User types ----
// The five user types every solution chooses from. Each description names the earlier type it replaces (an operator, a reviewer), and `was` lets a type saved under that earlier name still be recognised. Levels are
// proposals to confirm.
type Lv = LevelId | 'excluded';
// Literacy, Prompting, Data judgement, Responsible, Workflow redesign, Decision-making, Leadership.
const L = (f: Lv, w: Lv, v: Lv, r: Lv, x: Lv, d: Lv, l: Lv) =>
  ({ 'ai-fundamentals': f, 'ai-workflow': w, 'output-verification': v, 'responsible-ai': r, 'workflow-redesign': x, 'ai-decision-making': d, 'ai-leadership': l });
const OUTLINE = ['Understand the solution and the rules', 'Do the task with the solution', 'Check, decide and escalate'];
export const STARTER_USER_TYPES: (Omit<UserType, 'id'> & { id: string; was: string })[] = [
  { id: 'ut-decision-maker', was: 'Decision-maker', name: 'Executive Leader', description: 'A decision-maker who sponsors the solution and relies on its outputs to decide, without operating it.', defaults: L('awareness', 'excluded', 'application', 'application', 'application', 'application', 'application'), milestones: ['Understand the solution and the rules', 'Rely on its outputs responsibly'] },
  { id: 'ut-supervisor', was: 'Supervisor', name: 'People Manager', description: 'A supervisor who oversees a team that uses the solution and leads them through the change.', defaults: L('application', 'awareness', 'mastery', 'mastery', 'application', 'mastery', 'mastery'), milestones: ['Understand the solution and the rules', 'Oversee quality and risk', 'Lead the team through the change'] },
  { id: 'ut-reviewer', was: 'Reviewer', name: 'Approver', description: 'A reviewer who checks and approves work produced with the solution.', defaults: L('application', 'application', 'mastery', 'mastery', 'awareness', 'mastery', 'awareness'), milestones: ['Understand the solution and the rules', 'Review work produced with the solution', 'Handle errors and escalations'] },
  { id: 'ut-administrator', was: 'Administrator', name: 'Administrator', description: 'An administrator who configures and supports the solution for others.', defaults: L('mastery', 'mastery', 'application', 'application', 'mastery', 'awareness', 'awareness'), milestones: ['Understand the solution in depth', 'Configure and support it', 'Keep it safe and within policy'] },
  { id: 'ut-operator', was: 'Operator', name: 'End User', description: 'An operator who uses the solution to carry out the task, case by case.', defaults: L('application', 'application', 'application', 'application', 'awareness', 'application', 'excluded'), milestones: OUTLINE }
];

// Gives a role the default targets of its user type. A cell that is already set is left alone, and
// every default arrives unconfirmed: the role's tasks decide, and a person confirms. Returns how
// many targets were added.
export function applyUserType(init: Initiative, roleId: Id, type: UserType, taxonomy: Taxonomy, makeId: () => Id): number {
  const added: string[] = [];
  for (const d of taxonomy.domains) {
    if (d.retired) continue;
    const level = type.defaults[d.id];
    if (!level || init.targets.some(t => t.roleId === roleId && t.domainId === d.id)) continue;
    const id = makeId();
    init.targets.push({ id, roleId, domainId: d.id, level, rationale: '', source: `Default for the user type “${type.name}”`, confirmed: false, taskId: null, example: '' });
    added.push(`target:${id}`);
  }
  if (added.length) confirmBasis(init, new Set(added));
  return added.length;
}

// ---- Starting from an earlier design ----
export const isApproved = (i: Initiative): boolean => i.decisions.filter(d => d.kind !== 'exception').at(-1)?.kind === 'approved';
// Copies the roles and their targets from an approved design on the same solution. Everything
// arrives unconfirmed and says where it came from. Tasks, evidence and adoption data are not
// copied: they belong to the design they were gathered for.
export function startFromArchitecture(into: Initiative, from: Initiative, makeId: (prefix: string) => Id): void {
  const map = new Map<Id, Id>();
  for (const r of from.roles) {
    const id = makeId('r'); map.set(r.id, id);
    into.roles.push({ id, name: r.name, function: r.function, cohort: r.cohort, taskLinks: [], userTypeId: r.userTypeId ?? null });
  }
  for (const t of from.targets) {
    const roleId = map.get(t.roleId); if (!roleId) continue;
    into.targets.push({ id: makeId('tg'), roleId, domainId: t.domainId, level: t.level, rationale: t.rationale, source: `Approved architecture of “${from.name}”`, confirmed: false, taskId: null, example: t.example ?? '' });
  }
  confirmBasis(into);
}

// ---- Journey coverage ----
// For each domain, the highest level of any activity placed in the journey that serves an
// objective of the journey's role in that domain. It shows what the journey reaches, as designed.
export function journeyCoverage(init: Initiative, journey: Journey): Map<Id, LevelId> {
  const out = new Map<Id, LevelId>();
  for (const n of journey.nodes) {
    const a = init.activities.find(x => x.id === n.activityId); if (!a) continue;
    for (const oid of a.objectiveIds) {
      const o = init.objectives.find(x => x.id === oid);
      if (!o || o.roleId !== journey.roleId) continue;
      const have = out.get(o.domainId);
      if (!have || rank(a.level) > rank(have)) out.set(o.domainId, a.level);
    }
  }
  return out;
}

// What a chart needs for one role: a position per domain for target and current, in domain order.
export interface RoleSeries {
  roleId: Id; name: string;
  target: (number | null)[];      // null: not set. 0: not required.
  current: (number | null)[];     // null: unknown or not applicable. Never drawn as zero.
  unknown: boolean[];
}
export function roleSeries(row: ArchRow): RoleSeries {
  return {
    roleId: row.role.id, name: row.role.name,
    target: row.cells.map(c => !c.target ? null : c.target.level === 'excluded' ? 0 : rank(c.target.level)),
    current: row.cells.map(c => c.evidence && c.evidence.current !== 'unknown' && c.target && c.target.level !== 'excluded' ? rank(c.evidence.current) : null),
    unknown: row.cells.map(c => c.gap.kind === 'unknown')
  };
}
export { domainName };

// A first wording for an objective, taken from the framework behaviours at the target level. It is
// a draft for a person to edit: the framework is general, the objective is about one task.
const bare = (verb: string) => /ies$/.test(verb) ? verb.replace(/ies$/, 'y') : /(ch|sh|ss|x)es$/.test(verb) ? verb.replace(/es$/, '') : verb.replace(/s$/, '');
export function draftObjective(taxonomy: Taxonomy, domainId: Id, level: LevelId, taskName: string): { action: string; criterion: string } {
  const first = behaviours(taxonomy, domainId, level)[0];
  if (!first) return { action: '', criterion: '' };
  const [verb, ...rest] = first.replace(/\.$/, '').split(' ');
  return {
    action: [bare(verb).toLowerCase(), ...rest].join(' '),
    criterion: `Shown on ${taskName ? `the task “${taskName}”` : 'the task'}, to the standard described for ${levelName(taxonomy, level)} in ${domainName(taxonomy, domainId)}.`
  };
}
