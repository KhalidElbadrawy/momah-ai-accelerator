import { describe, expect, it } from 'vitest';
import { TWO_ROLE_SOLUTION, twoRoleDesign } from './fixtures/twoRoleDesign.ts';
import { alignSolution, fromStandard, solutionsUsing, standardOf, startingUserTypes, userTypesProblem } from '../shared/userTypes.ts';
import { progress } from '../shared/rules/gates.ts';
import { DEFAULT_TAXONOMY } from '../shared/taxonomy.ts';

describe('ministry-wide user types', () => {
  const list = startingUserTypes().types;
  it('starts with the five types, each with a stable id and its earlier name in the description', () => {
    expect(list.map(t => t.name)).toEqual(['Executive Leader', 'People Manager', 'Approver', 'Administrator', 'End User']);
    expect(list.find(t => t.name === 'End User')!.description).toBe('An operator who uses the solution to carry out the task, case by case.');
    expect(list.every(t => !('was' in t))).toBe(true);
    expect(new Set(list.map(t => t.id)).size).toBe(5);
    expect(userTypesProblem({ types: list })).toBeNull();
  });
  it('gives every type a level, or Excluded, on each of the seven domains', () => {
    const ids = DEFAULT_TAXONOMY.domains.map(d => d.id);
    expect(ids).toHaveLength(7);
    for (const t of list) expect(Object.keys(t.defaults).sort(), t.name).toEqual([...ids].sort());
  });
  it('recognises a type saved under its earlier name', () => {
    expect(standardOf({ name: 'Operator' }, list)?.name).toBe('End User');
    expect(standardOf({ name: 'decision-maker' }, list)?.name).toBe('Executive Leader');
    const old = { ...structuredClone(TWO_ROLE_SOLUTION), userTypes: TWO_ROLE_SOLUTION.userTypes!.map(u => ({ ...u, standardId: undefined, name: u.id === 'ut-operator' ? 'Operator' : 'Supervisor' })) };
    expect(alignSolution(old, list)!.userTypes!.map(u => u.name)).toEqual(['End User', 'People Manager']);
    const sol = structuredClone(TWO_ROLE_SOLUTION);
    expect(standardOf(sol.userTypes![0], list)?.name).toBe('End User');
    expect(solutionsUsing('ut-operator', list, [sol]).length).toBe(1);
    expect(solutionsUsing(list.find(t => t.name === 'Approver')!.id, list, [sol]).length).toBe(0);
  });
  it('carries a renamed type to the solution and keeps the solution\'s own levels', () => {
    const sol = structuredClone(TWO_ROLE_SOLUTION);
    const first = alignSolution(sol, list) ?? sol;
    const levels = first.userTypes![1].defaults;
    const renamed = list.map(t => t.name === 'People Manager' ? { ...t, name: 'Team lead', description: 'Leads a team.' } : t);
    const next = alignSolution(first, renamed)!;
    expect(next.userTypes![1].name).toBe('Team lead');
    expect(next.userTypes![1].defaults).toEqual(levels);
    expect(alignSolution(next, renamed)).toBeNull();
    // A solution never aligned before is still reached by a rename, through the list as it was.
    const fresh = alignSolution(structuredClone(TWO_ROLE_SOLUTION), renamed, list)!;
    expect(fresh.userTypes!.map(u => u.name)).toEqual(['End User', 'Team lead']);
  });
  it('a solution starts a type from the ministry levels', () => {
    const u = fromStandard(list[0], 'ut-x');
    expect(u.standardId).toBe(list[0].id);
    expect(u.defaults).toEqual(list[0].defaults);
  });
  it('refuses duplicate or unnamed types', () => {
    expect(userTypesProblem({ types: [...list, { ...list[0], id: 'other' }] })).toMatch(/Two user types/);
    expect(userTypesProblem({ types: [{ ...list[0], name: ' ' }] })).toMatch(/needs a name/);
    expect(userTypesProblem({})).toMatch(/missing/);
  });
});

describe('step 2 gate', () => {
  it('is not complete while a task has no name', () => {
    const init = twoRoleDesign();
    expect(progress(init, TWO_ROLE_SOLUTION).steps[1].state).toBe('complete');
    init.tasks[0].name = '  ';
    const s = progress(init, TWO_ROLE_SOLUTION).steps[1];
    expect(s.state).not.toBe('complete');
    expect(s.missing).toContain('Every task needs a name.');
  });
});
