// The rules behind the Solutions page and "Start an initiative".
import { describe, expect, it } from 'vitest';
import { architectureSources, bySector, nameTaken, shortDate, shortDay, solutionFacts, solutionMatches, sortSolutions, suggestedName } from '../shared/lists.ts';
import { newInitiative, type Initiative, type Solution } from '../shared/model.ts';
import { demoInitiatives, demoSolutions } from '../shared/seed/demo.ts';
import { DEMO_INITIATIVE_ID, PERMIT_SOLUTION } from '../shared/seed/permitLicensing.ts';

describe('short dates', () => {
  const now = new Date(2026, 11, 13, 16, 0);
  it('says Today with the time for the same day', () => { expect(shortDate(new Date(2026, 11, 13, 14, 5).toISOString(), now)).toBe('Today, 14:05'); });
  it('shows day, month and time within the year', () => { expect(shortDate(new Date(2026, 10, 3, 9, 7).toISOString(), now)).toBe('3 Nov, 09:07'); });
  it('adds the year when it differs', () => { expect(shortDate(new Date(2025, 11, 13, 14, 5).toISOString(), now)).toBe('13 Dec 2025, 14:05'); });
  it('tells two changes on the same day apart', () => { expect(shortDate(new Date(2026, 11, 13, 9, 0).toISOString(), now)).not.toBe(shortDate(new Date(2026, 11, 13, 9, 1).toISOString(), now)); });
  it('does not invent a date', () => { expect(shortDate('', now)).toBe('Not recorded'); });
  it('shortens a date with no time', () => { expect(shortDay('2027-03-01')).toBe('1 Mar 2027'); expect(shortDay('Q2 next year')).toBe('Q2 next year'); });
});

describe('the suggested initiative name', () => {
  const base = 'Permit Agent: capability and adoption design';
  it('is the plain name for the first initiative on a solution', () => { expect(suggestedName('Permit Agent', [])).toBe(base); });
  it('gets a number only when the solution already has an initiative', () => { expect(suggestedName('Permit Agent', [base])).toBe(`${base} 2`); });
  it('skips a number that is already used', () => { expect(suggestedName('Permit Agent', [base, `${base} 2`])).toBe(`${base} 3`); expect(suggestedName('Permit Agent', ['Something else'], ['Something else', `${base} 2`])).toBe(`${base} 3`); });
  it('never equals an existing name', () => { const all = [base, `${base} 3`]; expect(nameTaken(suggestedName('Permit Agent', all), all)).toBe(false); });
  it('compares names without case or outer spaces', () => { expect(nameTaken('  permit agent: CAPABILITY and adoption design ', [base])).toBe(true); expect(nameTaken('', [''])).toBe(false); });
});

describe('where an architecture can come from', () => {
  const row = (data: Initiative, updatedAt: string) => ({ id: data.id, data, updatedAt });
  const withArch = (id: string, approved: boolean | 'returned') => {
    const d = newInitiative(id, id, 's1', 1);
    d.roles.push({ id: 'r', name: 'Officer', function: '', cohort: '', taskLinks: [] });
    d.targets.push({ id: 't', roleId: 'r', domainId: 'd', level: 'application', rationale: '', source: '', confirmed: true });
    if (approved) d.decisions.push({ id: 'x', at: '', by: 'Reviewer', kind: approved === true ? 'approved' : 'returned', note: '', snapshotVersion: 1 });
    return d;
  };
  it('lists approved designs first and says which are not approved', () => {
    const out = architectureSources([row(withArch('draft', false), '2026-12-03'), row(withArch('ok', true), '2026-12-01'), row(withArch('back', 'returned'), '2026-12-02'), row(newInitiative('empty', 'empty', 's1', 1), '2026-12-04'), row({ ...withArch('other', true), solutionId: 's2' }, '2026-12-05')], 's1');
    expect(out.map(s => [s.id, s.status])).toEqual([['ok', 'Approved'], ['draft', 'Not approved'], ['back', 'Returned, not approved']]);
    expect(out[0]).toMatchObject({ roles: 1, targets: 1, approved: true });
  });
  it('offers the demonstration design, with its real status, on its own solution only', () => {
    const rows = demoInitiatives().map(d => row(d, '2026-12-01'));
    const out = architectureSources(rows, PERMIT_SOLUTION.id);
    expect(out.map(s => s.id)).toContain(DEMO_INITIATIVE_ID);
    expect(out.every(s => rows.find(r => r.id === s.id)!.data.solutionId === PERMIT_SOLUTION.id)).toBe(true);
  });
});

describe('the list of solutions', () => {
  const sol = (over: Partial<Solution>): Solution => ({ id: 'a', name: 'A', sector: '', owner: '', purpose: '', purposeConfirmed: false, status: 'unknown', rolloutDate: '', expectedUsers: [], planningNote: '', synthetic: true, ...over });
  it('gives each fact a value or the field that records it', () => {
    expect(solutionFacts(sol({ owner: 'Licensing directorate', rolloutDate: '2027-03-01', expectedUsers: ['Officers', 'Supervisors'] })).map(f => f.value)).toEqual(['Licensing directorate', '1 Mar 2027', 'Officers, Supervisors']);
    expect(solutionFacts(sol({})).map(f => [f.value, f.field])).toEqual([['', 'Owner'], ['', 'Rollout date'], ['', 'Expected primary users']]);
  });
  it('searches the name, sector and owner', () => {
    const s = sol({ name: 'Permit Agent', sector: 'Licensing', owner: 'Municipal services' });
    expect(['permit', 'LICENS', 'municipal', '  '].every(q => solutionMatches(s, q))).toBe(true);
    expect(solutionMatches(s, 'housing')).toBe(false);
  });
  it('groups by sector with unnamed sectors last', () => {
    const g = bySector([sol({ name: 'Z', sector: 'Housing' }), sol({ name: 'B' }), sol({ name: 'A', sector: 'Housing' }), sol({ name: 'C', sector: 'Assets' })]);
    expect(g.map(x => [x.sector, x.items.map(i => i.name).join('')])).toEqual([['Assets', 'C'], ['Housing', 'AZ'], ['No sector', 'B']]);
  });
  it('groups the five demonstration solutions without losing one', () => { expect(bySector(demoSolutions()).reduce((n, g) => n + g.items.length, 0)).toBe(demoSolutions().length); });
  it('sorts by last change, name or sector', () => {
    const g = [{ name: 'B', sector: 'Y', changedAt: '2026-12-01' }, { name: 'A', sector: 'Z', changedAt: '2026-12-03' }, { name: 'C', sector: 'X', changedAt: '2026-12-02' }];
    expect(sortSolutions(g, 'changed').map(x => x.name).join('')).toBe('ACB');
    expect(sortSolutions(g, 'name').map(x => x.name).join('')).toBe('ABC');
    expect(sortSolutions(g, 'sector').map(x => x.name).join('')).toBe('CBA');
  });
});
