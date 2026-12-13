// The rules behind the Design packages page.
import { describe, expect, it } from 'vitest';
import { packageDistance, packageGroups, packageStatus, withoutPackage } from '../shared/rules/packages.ts';
import { newInitiative, type Initiative, type PackageRecord } from '../shared/model.ts';
import { demoInitiatives, demoSolutions } from '../shared/seed/demo.ts';
import { DEMO_INITIATIVE_ID } from '../shared/seed/permitLicensing.ts';
import { DEFAULT_TAXONOMY } from '../shared/taxonomy.ts';
import { snapshotOf } from '../shared/rules/changes.ts';

const pkg = (id: string, at: string, snapshotVersion: number, draft = false): PackageRecord => ({ id, at, snapshotVersion, recipient: '', caveats: draft ? ['Draft: the design has not been approved in a design review.'] : [] });
const init = (id: string, packages: PackageRecord[] = []): Initiative => { const d = newInitiative(id, id, 's1', 1); d.packages = packages; return d; };
const row = (data: Initiative, version = 1) => ({ id: data.id, version, data });
const approve = (d: Initiative, at: string, snapshot = false) => d.decisions.push({ id: `d-${at}`, at, by: 'Reviewer', kind: 'approved', note: '', snapshotVersion: 1, ...(snapshot ? { snapshot: snapshotOf(d, DEFAULT_TAXONOMY) } : {}) });

describe('packages grouped by initiative', () => {
  const a = init('a', [pkg('a1', '2026-12-01T09:00:00.000Z', 1), pkg('a3', '2026-12-09T09:00:00.000Z', 5), pkg('a2', '2026-12-05T09:00:00.000Z', 3)]);
  const b = init('b', [pkg('b1', '2026-12-10T09:00:00.000Z', 2)]);
  const groups = packageGroups([row(a), row(init('none')), row(b)], [{ id: 's1', name: 'Permit Agent' }]);
  it('makes one group for each initiative that has a package', () => { expect(groups.map(g => g.id)).toEqual(['b', 'a']); });
  it('puts the latest version on top and the older ones after it, newest first', () => {
    expect(groups[1].latest.id).toBe('a3');
    expect(groups[1].older.map(p => p.id)).toEqual(['a2', 'a1']);
  });
  it('carries the solution name', () => { expect(groups[0].solutionName).toBe('Permit Agent'); expect(packageGroups([row(a)])[0].solutionName).toBe(''); });
  it('tells two packages generated at the same moment apart by version', () => {
    const c = init('c', [pkg('c1', '2026-12-01T09:00:00.000Z', 1), pkg('c2', '2026-12-01T09:00:00.000Z', 2)]);
    expect(packageGroups([row(c)])[0].latest.id).toBe('c2');
  });
  it('does not change the stored order', () => { expect(a.packages.map(p => p.id)).toEqual(['a1', 'a3', 'a2']); });
});

describe('whether a package is current', () => {
  it('is current when nothing was saved after it', () => {
    const d = init('a', [pkg('p', '2026-12-05T09:00:00.000Z', 4)]);
    approve(d, '2026-12-01T09:00:00.000Z');
    expect(packageStatus(d, 4, d.packages[0])).toMatchObject({ state: 'current', draft: false, label: 'Current' });
  });
  it('is out of date when the initiative was edited afterwards', () => {
    const d = init('a', [pkg('p', '2026-12-05T09:00:00.000Z', 4)]);
    approve(d, '2026-12-01T09:00:00.000Z');
    const s = packageStatus(d, 6, d.packages[0]);
    expect(s).toMatchObject({ state: 'outdated', label: 'Out of date' });
    expect(s.reason).toMatch(/edited after/);
  });
  it('counts the changes since approval when the approval kept a record', () => {
    const d = init('a');
    approve(d, '2026-12-01T09:00:00.000Z', true);
    d.packages = [pkg('p', '2026-12-05T09:00:00.000Z', 4)];
    d.roles.push({ id: 'r', name: 'Officer', function: '', cohort: '', taskLinks: [] });
    expect(packageStatus(d, 5, d.packages[0], DEFAULT_TAXONOMY).reason).toMatch(/1 change since approval/);
  });
  it('marks a draft as a draft, and as out of date once the design is approved', () => {
    const d = init('a', [pkg('p', '2026-12-05T09:00:00.000Z', 4, true)]);
    expect(packageStatus(d, 4, d.packages[0])).toMatchObject({ state: 'current', draft: true });
    approve(d, '2026-12-06T09:00:00.000Z');
    expect(packageStatus(d, 4, d.packages[0])).toMatchObject({ state: 'outdated', draft: true });
  });
  it('is out of date when the design was approved again or returned afterwards', () => {
    const d = init('a', [pkg('p', '2026-12-05T09:00:00.000Z', 4)]);
    approve(d, '2026-12-01T09:00:00.000Z');
    approve(d, '2026-12-07T09:00:00.000Z');
    expect(packageStatus(d, 4, d.packages[0]).reason).toMatch(/approved again/);
    d.decisions.push({ id: 'x', at: '2026-12-08T09:00:00.000Z', by: 'Reviewer', kind: 'returned', note: '', snapshotVersion: null });
    expect(packageStatus(d, 4, d.packages[0]).reason).toMatch(/returned for changes/);
  });
  it('says an older package was replaced, and by which version', () => {
    const d = init('a', [pkg('p1', '2026-12-01T09:00:00.000Z', 1), pkg('p2', '2026-12-05T09:00:00.000Z', 3)]);
    expect(packageStatus(d, 3, d.packages[0])).toMatchObject({ state: 'replaced', reason: 'Replaced by version 3.' });
    expect(packageStatus(d, 3, d.packages[1]).state).toBe('current');
  });
  it('shows the demonstration package as current on a fresh record', () => {
    const d = demoInitiatives().find(i => i.id === DEMO_INITIATIVE_ID)!;
    expect(d.packages).toHaveLength(1);
    expect(packageStatus(d, d.packages[0].snapshotVersion, d.packages[0], DEFAULT_TAXONOMY).state).toBe('current');
  });
});

describe('how far an initiative is from a package', () => {
  it('names the first incomplete step and links to it', () => {
    const out = packageDistance(row(init('a')));
    expect(out.ready).toBe(false);
    expect(out.line).toMatch(/^\d+ design steps are incomplete\. Next: step 1, /);
    expect(out.to).toBe('/i/a/steps/1');
  });
  it('is ready to generate once the design is approved', () => {
    const d = init('a');
    approve(d, '2026-12-01T09:00:00.000Z');
    expect(packageDistance(row(d))).toMatchObject({ ready: true, to: '/i/a/handoff', line: 'Ready to generate. The design is approved.' });
  });
  it('lists only initiatives with no package, the ready ones first', () => {
    const ready = init('z-ready'); approve(ready, '2026-12-01T09:00:00.000Z');
    const out = withoutPackage([row(init('b')), row(init('has', [pkg('p', '2026-12-01T09:00:00.000Z', 1)])), row(ready), row(init('a'))]);
    expect(out.map(o => o.id)).toEqual(['z-ready', 'a', 'b']);
  });
  it('covers the two demonstration initiatives that have no package, without internal terms', () => {
    const sols = demoSolutions();
    const out = withoutPackage(demoInitiatives().map(d => row(d)), sols);
    expect(out.map(o => o.id).sort()).toEqual(['demo-citizen-enquiry', 'demo-inspection-triage']);
    for (const o of out) { expect(o.ready).toBe(false); expect(o.solutionName).not.toBe(''); expect(o.line).not.toMatch(/DAP/); }
  });
});
