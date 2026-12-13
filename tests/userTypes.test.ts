import { describe, expect, it } from 'vitest';
import { PERMIT_SOLUTION, permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';
import { alignSolution, fromStandard, solutionsUsing, standardOf, startingUserTypes, userTypesProblem } from '../shared/userTypes.ts';
import { progress } from '../shared/rules/gates.ts';

describe('ministry-wide user types', () => {
  const list = startingUserTypes().types;
  it('starts with the five usual types, each with a stable id', () => {
    expect(list.map(t => t.name)).toEqual(['Operator', 'Reviewer', 'Supervisor', 'Administrator', 'Decision-maker']);
    expect(new Set(list.map(t => t.id)).size).toBe(5);
    expect(userTypesProblem({ types: list })).toBeNull();
  });
  it('matches a solution type made before the list was shared by its name', () => {
    const sol = structuredClone(PERMIT_SOLUTION);
    expect(standardOf(sol.userTypes![0], list)?.name).toBe('Operator');
    expect(solutionsUsing(list[0].id, list, [sol]).length).toBe(1);
    expect(solutionsUsing(list.find(t => t.name === 'Reviewer')!.id, list, [sol]).length).toBe(0);
  });
  it('carries a renamed type to the solution and keeps the solution\'s own levels', () => {
    const sol = structuredClone(PERMIT_SOLUTION);
    const first = alignSolution(sol, list)!;
    const levels = first.userTypes![1].defaults;
    const renamed = list.map(t => t.name === 'Supervisor' ? { ...t, name: 'Team lead', description: 'Leads a team.' } : t);
    const next = alignSolution(first, renamed)!;
    expect(next.userTypes![1].name).toBe('Team lead');
    expect(next.userTypes![1].defaults).toEqual(levels);
    expect(alignSolution(next, renamed)).toBeNull();
    // A solution never aligned before is still reached by a rename, through the list as it was.
    const fresh = alignSolution(structuredClone(PERMIT_SOLUTION), renamed, list)!;
    expect(fresh.userTypes!.map(u => u.name)).toEqual(['Operator', 'Team lead']);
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
    const init = permitLicensingInitiative();
    expect(progress(init, PERMIT_SOLUTION).steps[1].state).toBe('complete');
    init.tasks[0].name = '  ';
    const s = progress(init, PERMIT_SOLUTION).steps[1];
    expect(s.state).not.toBe('complete');
    expect(s.missing).toContain('Every task needs a name.');
  });
});
