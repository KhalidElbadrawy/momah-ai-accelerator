// Capability across solutions: for each solution and each capability domain, the largest gap any
// role has between its target and the evidence recorded in the designs. It reads the designs only.
// It shows gaps; it never says that anyone is ready. A current level that is not known stays
// unknown: it is counted on its own, never as zero and never as a gap size.
import type { DomainDef, Id, Initiative, LevelId, Solution, Taxonomy } from '../model.ts';
import { capabilityGap, type Gap } from './gap.ts';

// One role's place on one domain, in one initiative. Only roles with a target are listed.
export interface RoleGap {
  initiativeId: Id; initiativeName: string;
  roleId: Id; roleName: string;
  target: LevelId | 'excluded';
  // null: the domain is not required for the role, so no current level applies.
  current: LevelId | 'unknown' | null;
  gap: Gap;
}

// gap: at least one role has a gap. unknown: no gap is recorded and at least one role has no
// evidence. met: every role with a target has met it. notRequired: the domain is excluded for
// every role that has a target. unset: no role has a target on this domain.
export type PortfolioCellState = 'gap' | 'unknown' | 'met' | 'notRequired' | 'unset';
export interface PortfolioCell {
  domain: DomainDef;
  state: PortfolioCellState;
  largest: number | null;         // the largest gap in levels; null when no role has a gap
  gapRoles: number;
  largestRoles: number;           // roles whose gap is the largest one
  unknownRoles: number;
  metRoles: number;
  notRequiredRoles: number;
  roles: RoleGap[];               // largest gap first, then unknown, then met, then not required
}

export type PortfolioRowStatus = 'noInitiative' | 'noTargets' | 'designed';
export interface PortfolioRow {
  solution: Solution;
  initiatives: { id: Id; name: string }[];
  status: PortfolioRowStatus;
  cells: PortfolioCell[];         // one per domain, in framework order; empty unless designed
}
export interface Portfolio { domains: DomainDef[]; rows: PortfolioRow[] }

const ORDER: Record<Gap['kind'], number> = { gap: 0, unknown: 1, met: 2, notRequired: 3 };

function cellOf(domain: DomainDef, mine: Initiative[]): PortfolioCell {
  const roles: RoleGap[] = [];
  for (const init of mine) for (const role of init.roles) {
    const target = init.targets.find(t => t.roleId === role.id && t.domainId === domain.id);
    if (!target) continue;
    const evidence = init.evidence.find(e => e.roleId === role.id && e.domainId === domain.id);
    const gap = capabilityGap(target, evidence);
    roles.push({
      initiativeId: init.id, initiativeName: init.name, roleId: role.id, roleName: role.name, target: target.level,
      current: gap.kind === 'notRequired' ? null : gap.kind === 'unknown' ? 'unknown' : gap.current, gap
    });
  }
  // A stable sort: roles keep their design order within each group.
  roles.sort((a, b) => ORDER[a.gap.kind] - ORDER[b.gap.kind] || (a.gap.kind === 'gap' && b.gap.kind === 'gap' ? b.gap.levels - a.gap.levels : 0));
  const count = (k: Gap['kind']) => roles.filter(r => r.gap.kind === k).length;
  const sizes = roles.flatMap(r => r.gap.kind === 'gap' ? [r.gap.levels] : []);
  const largest = sizes.length ? Math.max(...sizes) : null;
  const gapRoles = sizes.length, unknownRoles = count('unknown'), metRoles = count('met'), notRequiredRoles = count('notRequired');
  return {
    domain, largest, gapRoles, largestRoles: sizes.filter(n => n === largest).length, unknownRoles, metRoles, notRequiredRoles, roles,
    state: gapRoles ? 'gap' : unknownRoles ? 'unknown' : metRoles ? 'met' : notRequiredRoles ? 'notRequired' : 'unset'
  };
}

// Every solution in list order, on the domains the framework uses today.
export function capabilityAcrossSolutions(solutions: Solution[], initiatives: Initiative[], taxonomy: Taxonomy): Portfolio {
  const domains = taxonomy.domains.filter(d => !d.retired);
  const rows = solutions.map((solution): PortfolioRow => {
    const mine = initiatives.filter(i => i.solutionId === solution.id);
    const list = mine.map(i => ({ id: i.id, name: i.name }));
    if (!mine.length) return { solution, initiatives: list, status: 'noInitiative', cells: [] };
    const cells = domains.map(d => cellOf(d, mine));
    if (cells.every(c => c.state === 'unset')) return { solution, initiatives: list, status: 'noTargets', cells: [] };
    return { solution, initiatives: list, status: 'designed', cells };
  });
  return { domains, rows };
}

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
export const levelsWords = (levels: number): string => n(levels, 'level');

// The words for a cell: the short text shown in it, the line under it, and the full sentence a
// screen reader hears. Unknown is always written out as unknown.
export function cellWords(cell: PortfolioCell): { main: string; unknown: string | null; detail: string; spoken: string } {
  const unknown = cell.unknownRoles ? `${cell.unknownRoles} unknown` : null;
  const spokenUnknown = cell.unknownRoles ? `${n(cell.unknownRoles, 'role')} unknown` : null;
  const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(', ');
  switch (cell.state) {
    case 'gap': {
      const size = levelsWords(cell.largest!);
      return {
        main: size, unknown, detail: `${n(cell.gapRoles, 'role')} with a gap`,
        spoken: join(`largest gap ${size}`, `${n(cell.gapRoles, 'role')} with a gap`, spokenUnknown)
      };
    }
    case 'unknown':
      return {
        main: 'Unknown', unknown: null,
        detail: cell.metRoles ? `${n(cell.unknownRoles, 'role')} unknown, ${cell.metRoles} with no gap` : `${n(cell.unknownRoles, 'role')}, no evidence`,
        spoken: join(`current level unknown for ${n(cell.unknownRoles, 'role')}, no evidence recorded`, cell.metRoles ? `no gap recorded for ${n(cell.metRoles, 'role')}` : null)
      };
    case 'met':
      return { main: 'No gap recorded', unknown: null, detail: n(cell.metRoles, 'role'), spoken: `no gap recorded for ${n(cell.metRoles, 'role')}` };
    case 'notRequired':
      return { main: 'Not required', unknown: null, detail: 'For any role', spoken: 'not required for any role' };
    default:
      return { main: 'No target set', unknown: null, detail: 'For any role', spoken: 'no target set for any role' };
  }
}

// The gap of one role, in words.
export const roleGapWords = (g: Gap): string =>
  g.kind === 'gap' ? `Gap of ${levelsWords(g.levels)}` : g.kind === 'unknown' ? 'Unknown: gap not known' : g.kind === 'met' ? 'No gap recorded' : 'Not required';
