import { describe, expect, it } from 'vitest';
import { newInitiative, type Initiative, type LevelId, type Solution } from '../shared/model.ts';
import { DEFAULT_TAXONOMY } from '../shared/taxonomy.ts';
import { capabilityAcrossSolutions, cellWords, roleGapWords, type PortfolioCell } from '../shared/rules/portfolio.ts';
import { TWO_ROLE_SOLUTION } from './fixtures/twoRoleDesign.ts';

const sol = (id: string, name: string): Solution => ({ ...structuredClone(TWO_ROLE_SOLUTION), id, name });
const D = { lit: 'ai-fundamentals', prompt: 'ai-workflow', data: 'output-verification', resp: 'responsible-ai', flow: 'workflow-redesign', decide: 'ai-decision-making', lead: 'ai-leadership' };

// A small design: roles by name, then [role, domain, target, current?] rows. No current means no evidence at all.
type Line = [role: string, domain: string, target: LevelId | 'excluded', current?: LevelId | 'unknown'];
function design(id: string, solutionId: string, roles: string[], lines: Line[]): Initiative {
  const i = newInitiative(id, `Design ${id}`, solutionId, DEFAULT_TAXONOMY.version, new Date('2026-12-13T08:00:00Z'));
  i.roles = roles.map(name => ({ id: `r-${name}`, name, function: '', cohort: '', taskLinks: [] }));
  for (const [role, domainId, level, current] of lines) {
    i.targets.push({ id: `tg-${role}-${domainId}`, roleId: `r-${role}`, domainId, level, rationale: '', source: '', confirmed: true });
    if (current) i.evidence.push({ id: `ev-${role}-${domainId}`, roleId: `r-${role}`, domainId, current, method: '', evidenceDate: '' });
  }
  return i;
}
const cellOf = (cells: PortfolioCell[], domainId: string) => cells.find(c => c.domain.id === domainId)!;

describe('capability across solutions', () => {
  const a = sol('sol-a', 'Solution A');
  const one = design('one', 'sol-a', ['Officer', 'Manager', 'Clerk'], [
    ['Officer', D.lit, 'application', 'awareness'],     // gap 1
    ['Manager', D.lit, 'advocacy', 'awareness'],        // gap 3
    ['Clerk', D.lit, 'mastery', 'application'],         // gap 1
    ['Officer', D.prompt, 'mastery', 'application'],    // gap 1
    ['Manager', D.prompt, 'application'],               // no evidence: unknown
    ['Clerk', D.prompt, 'application', 'unknown'],      // explicit unknown
    ['Officer', D.data, 'application', 'application'],  // met
    ['Manager', D.data, 'application', 'mastery'],      // met (above target)
    ['Officer', D.resp, 'excluded'], ['Manager', D.resp, 'excluded'],
    ['Officer', D.flow, 'application'],                 // unknown only
    ['Officer', D.decide, 'application', 'application'], // met
    ['Manager', D.decide, 'application']                // unknown
  ]);
  const p = capabilityAcrossSolutions([a], [one], DEFAULT_TAXONOMY);
  const cells = p.rows[0].cells;

  it('has one column per domain of the framework and one row per solution', () => {
    expect(p.domains.map(d => d.id)).toEqual(DEFAULT_TAXONOMY.domains.map(d => d.id));
    expect(p.domains).toHaveLength(7);
    expect(p.rows).toHaveLength(1);
    expect(p.rows[0].status).toBe('designed');
    expect(cells).toHaveLength(7);
  });

  it('shows the largest gap any role has, with the roles behind it', () => {
    const c = cellOf(cells, D.lit);
    expect(c).toMatchObject({ state: 'gap', largest: 3, gapRoles: 3, largestRoles: 1, unknownRoles: 0 });
    expect(c.roles.map(r => r.roleName)).toEqual(['Manager', 'Officer', 'Clerk']);
    expect(cellWords(c)).toMatchObject({ main: '3 levels', unknown: null, detail: '3 roles with a gap' });
    expect(cellWords(c).spoken).toBe('largest gap 3 levels, 3 roles with a gap');
  });

  it('keeps unknown apart from the gap: never zero and never a gap size', () => {
    const c = cellOf(cells, D.prompt);
    expect(c).toMatchObject({ state: 'gap', largest: 1, gapRoles: 1, unknownRoles: 2, metRoles: 0 });
    expect(cellWords(c)).toMatchObject({ main: '1 level', unknown: '2 unknown', detail: '1 role with a gap' });
    expect(cellWords(c).spoken).toBe('largest gap 1 level, 1 role with a gap, 2 roles unknown');
    const unknown = c.roles.filter(r => r.gap.kind === 'unknown');
    expect(unknown.map(r => r.current)).toEqual(['unknown', 'unknown']);
    expect(unknown.every(r => !('levels' in r.gap))).toBe(true);
    expect(roleGapWords(unknown[0].gap)).toBe('Unknown: gap not known');
  });

  it('says Unknown when nothing is known, and never calls it no gap', () => {
    const c = cellOf(cells, D.flow);
    expect(c).toMatchObject({ state: 'unknown', largest: null, gapRoles: 0, unknownRoles: 1 });
    expect(cellWords(c).main).toBe('Unknown');
    // One role has met the target and one is unknown: the cell is still Unknown.
    const mixed = cellOf(cells, D.decide);
    expect(mixed).toMatchObject({ state: 'unknown', largest: null, metRoles: 1, unknownRoles: 1 });
    expect(cellWords(mixed)).toMatchObject({ main: 'Unknown', detail: '1 role unknown, 1 with no gap' });
  });

  it('shows no gap recorded only when every role with a target has met it', () => {
    const c = cellOf(cells, D.data);
    expect(c).toMatchObject({ state: 'met', largest: null, metRoles: 2, unknownRoles: 0 });
    expect(cellWords(c).main).toBe('No gap recorded');
  });

  it('shows not required when the domain is excluded for every role, and no target when none is set', () => {
    const c = cellOf(cells, D.resp);
    expect(c).toMatchObject({ state: 'notRequired', largest: null, notRequiredRoles: 2 });
    expect(c.roles.every(r => r.current === null)).toBe(true);
    expect(cellWords(c).main).toBe('Not required');
    expect(cellOf(cells, D.lead)).toMatchObject({ state: 'unset', roles: [] });
    expect(cellWords(cellOf(cells, D.lead)).main).toBe('No target set');
  });

  it('never uses the word ready', () => {
    const text = cells.flatMap(c => [...Object.values(cellWords(c)), ...c.roles.map(r => roleGapWords(r.gap))]).join(' ');
    expect(text).not.toMatch(/ready|readiness/i);
  });

  it('lists a solution with no initiative, and one whose initiative has no roles or targets', () => {
    const b = sol('sol-b', 'Solution B'), c = sol('sol-c', 'Solution C'), d = sol('sol-d', 'Solution D');
    const bare = design('bare', 'sol-c', [], []);
    const rolesOnly = design('roles-only', 'sol-d', ['Officer'], []);
    const q = capabilityAcrossSolutions([b, a, c, d], [one, bare, rolesOnly], DEFAULT_TAXONOMY);
    expect(q.rows.map(r => r.solution.id)).toEqual(['sol-b', 'sol-a', 'sol-c', 'sol-d']);
    expect(q.rows.map(r => r.status)).toEqual(['noInitiative', 'designed', 'noTargets', 'noTargets']);
    expect(q.rows[0]).toMatchObject({ initiatives: [], cells: [] });
    expect(q.rows[2]).toMatchObject({ initiatives: [{ id: 'bare', name: 'Design bare' }], cells: [] });
  });

  it('takes the largest gap across two initiatives on one solution', () => {
    const two = design('two', 'sol-a', ['Officer', 'Reviewer'], [
      ['Officer', D.data, 'mastery', 'awareness'],      // gap 2 where the first design has none
      ['Reviewer', D.lit, 'application', 'awareness'],  // gap 1, smaller than the first design's 3
      ['Reviewer', D.lead, 'application']               // unknown
    ]);
    const empty = design('empty', 'sol-a', [], []);
    const row = capabilityAcrossSolutions([a], [one, two, empty], DEFAULT_TAXONOMY).rows[0];
    expect(row.status).toBe('designed');
    expect(row.initiatives.map(i => i.id)).toEqual(['one', 'two', 'empty']);
    const data = cellOf(row.cells, D.data);
    expect(data).toMatchObject({ state: 'gap', largest: 2, gapRoles: 1, metRoles: 2 });
    expect(data.roles[0]).toMatchObject({ initiativeId: 'two', roleName: 'Officer', target: 'mastery', current: 'awareness' });
    expect(cellOf(row.cells, D.lit)).toMatchObject({ largest: 3, gapRoles: 4, largestRoles: 1 });
    expect(cellOf(row.cells, D.lead)).toMatchObject({ state: 'unknown', unknownRoles: 1 });
  });

  it('leaves out a domain the framework has retired', () => {
    const t = { ...DEFAULT_TAXONOMY, domains: DEFAULT_TAXONOMY.domains.map(d => d.id === D.lead ? { ...d, retired: true } : d) };
    expect(capabilityAcrossSolutions([a], [one], t).domains.map(d => d.id)).not.toContain(D.lead);
  });
});
