// What a step still needs: the gate names the records behind each message, so the step page can
// list them and offer the fix. The plain messages stay as they were.
import { describe, expect, it } from 'vitest';
import { progress, stepStatuses } from '../shared/rules/gates.ts';
import { CITIZEN_ENQUIRY_SOLUTION, citizenEnquiryInitiative } from '../shared/seed/portfolio.ts';
import { TWO_ROLE_SOLUTION, twoRoleDesign } from './fixtures/twoRoleDesign.ts';

describe('step needs', () => {
  it('every need carries the same message as the plain list, in the same order', () => {
    for (const [i, s] of [[twoRoleDesign(), TWO_ROLE_SOLUTION], [citizenEnquiryInitiative(), CITIZEN_ENQUIRY_SOLUTION]] as const) {
      for (const st of stepStatuses(i, s)) expect(st.needs.map(n => n.message)).toEqual(st.missing);
    }
  });
  it('a complete step needs nothing', () => {
    for (const st of progress(twoRoleDesign(), TWO_ROLE_SOLUTION).steps) if (st.state === 'complete') expect(st.needs).toEqual([]);
  });
  it('names each high-priority barrier that is not addressed', () => {
    const i = citizenEnquiryInitiative();
    const high = i.impacts.filter(x => x.severity === 'high' && x.barrier.trim());
    expect(high.length).toBeGreaterThan(0);
    i.reinforcement = [];
    const need = stepStatuses(i, CITIZEN_ENQUIRY_SOLUTION)[11].needs.find(n => n.code === 'barriers')!;
    expect(need.items.map(x => x.id)).toEqual(high.map(x => x.id));
    expect(need.items.map(x => x.label)).toEqual(high.map(x => x.barrier.trim()));
    expect(need.message).toContain(`${high.length} high-priority barrier`);
    // An action or a recorded exception takes the barrier off the list.
    i.reinforcement.push({ id: 'rf1', impactId: high[0].id, cohortId: null, intervention: '', owner: '', timing: '', channel: '', indicator: '', exception: 'Accepted by the owner.' });
    const after = stepStatuses(i, CITIZEN_ENQUIRY_SOLUTION)[11].needs.find(n => n.code === 'barriers');
    expect(after?.items.map(x => x.id) ?? []).toEqual(high.slice(1).map(x => x.id));
  });
  it('names the cells with no current level, and Unknown answers them', () => {
    const i = twoRoleDesign();
    i.evidence = [];
    const need = stepStatuses(i, TWO_ROLE_SOLUTION)[5].needs.find(n => n.code === 'current')!;
    const required = i.targets.filter(t => t.level !== 'excluded');
    expect(need.items).toHaveLength(required.length);
    expect(need.items[0]).toMatchObject({ kind: 'cell', roleId: required[0].roleId, domainId: required[0].domainId });
    i.evidence = required.map((t, k) => ({ id: `e${k}`, roleId: t.roleId, domainId: t.domainId, current: 'unknown' as const, method: '', evidenceDate: '' }));
    expect(stepStatuses(i, TWO_ROLE_SOLUTION)[5].state).toBe('complete');
  });
  it('marks "add the first one" messages as general and gives them no items', () => {
    const i = { ...twoRoleDesign(), tasks: [] };
    const needs = stepStatuses(i, TWO_ROLE_SOLUTION)[1].needs;
    expect(needs).toHaveLength(1);
    expect(needs[0]).toMatchObject({ general: true, items: [] });
  });
  it('names roles without a linked task and objectives without an activity', () => {
    const i = twoRoleDesign();
    i.roles[0].taskLinks = [];
    expect(stepStatuses(i, TWO_ROLE_SOLUTION)[3].needs.find(n => n.code === 'roleTasks')!.items.map(x => x.id)).toEqual([i.roles[0].id]);
    i.activities = i.activities.slice(0, 1);
    const need = stepStatuses(i, TWO_ROLE_SOLUTION)[9].needs.find(n => n.code === 'activities');
    if (need) for (const it of need.items) expect(i.activities.some(a => a.objectiveIds.includes(it.id))).toBe(false);
  });
});
