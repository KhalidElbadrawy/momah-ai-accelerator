// R5: "Needs review" says what changed, from what to what. H1: a package made before approval is a draft.
import { describe, expect, it } from 'vitest';
import { twoRoleDesign, TWO_ROLE_SOLUTION } from './fixtures/twoRoleDesign.ts';
import { causeWords, confirmBasis, fieldName, needsReview, reviewCauses } from '../shared/rules/review.ts';
import { handoffPackage, isDraftPackage, packageCaveats, packageFileName } from '../shared/package.ts';
import { FIVE_DOMAIN_TAXONOMY as DEFAULT_TAXONOMY } from '../shared/taxonomy.ts';

describe('needs review: what changed, from what to what (R5)', () => {
  it('names the field that changed with its earlier and present value', () => {
    const i = twoRoleDesign();
    const c = i.cohorts.find(x => x.id === 'c-officer-pilot')!;
    const before = c.supportNeed;
    c.supportNeed = 'Daily coaching for the first month.';
    const flag = needsReview(i).find(f => f.kind === 'reinforcement')!;
    const cause = reviewCauses(i, flag).find(x => x.key === 'cohort:c-officer-pilot')!;
    expect(cause.known).toBe(true);
    expect(cause.fields).toEqual([{ field: 'supportNeed', name: 'Support needed', was: before.length > 70 ? expect.any(String) : before, now: 'Daily coaching for the first month.' }]);
    expect(causeWords(cause)).toContain('Support needed: was');
    expect(causeWords(cause)).toContain('now “Daily coaching for the first month.”');
  });
  it('sees a change beyond the part of a long value that is kept for reading', () => {
    const i = twoRoleDesign();
    const t = i.tasks[0];
    t.currentState = 'x'.repeat(200); confirmBasis(i);
    t.currentState = 'x'.repeat(199) + 'y';
    const flag = needsReview(i).find(f => f.because.includes(`task:${t.id}`))!;
    const cause = reviewCauses(i, flag).find(x => x.key === `task:${t.id}`)!;
    expect(cause.fields.map(f => f.field)).toEqual(['currentState']);
    expect(cause.fields[0].was.length).toBeLessThan(80);
  });
  it('says so when an upstream item was removed, and when an item only inherits the flag', () => {
    const i = twoRoleDesign();
    const t = i.tasks[0];
    i.tasks = i.tasks.filter(x => x.id !== t.id);
    const flags = needsReview(i);
    const direct = flags.find(f => f.reason === 'changed' && f.because.includes(`task:${t.id}`))!;
    const gone = reviewCauses(i, direct).find(x => x.key === `task:${t.id}`)!;
    expect(gone.removed).toBe(true);
    expect(gone.label).toBe(t.name);
    expect(causeWords(gone)).toContain('was removed');
    const inherited = flags.find(f => f.reason === 'inherited');
    if (inherited) expect(causeWords(reviewCauses(i, inherited)[0])).toContain('waiting for review');
  });
  it('falls back honestly for a basis recorded before earlier values were kept', () => {
    const i = twoRoleDesign();
    for (const r of i.reinforcement) for (const k of Object.keys(r.basis ?? {})) if (k.startsWith('~')) delete r.basis![k];
    expect(needsReview(i)).toEqual([]);
    i.cohorts.find(x => x.id === 'c-officer-pilot')!.segment = 'skeptics';
    const flag = needsReview(i).find(f => f.kind === 'reinforcement')!;
    const cause = reviewCauses(i, flag)[0];
    expect(cause.known).toBe(false);
    expect(causeWords(cause)).toContain('earlier values were not kept');
  });
  it('keeping the earlier reading does not flag anything or change a confirmed design', () => {
    const i = twoRoleDesign();
    expect(needsReview(i)).toEqual([]);
    confirmBasis(i);
    expect(needsReview(i)).toEqual([]);
  });
  it('reads field names in plain words', () => {
    expect(fieldName('roleId')).toBe('Role');
    expect(fieldName('supportNeed')).toBe('Support needed');
    expect(fieldName('objectiveIds')).toBe('Objective');
    expect(fieldName('mix')).toBe('Persona mix');
  });
});

describe('a package generated before approval is a draft (H1)', () => {
  const rec = (caveats: string[]) => ({ id: 'p1', at: '2026-01-01T00:00:00Z', snapshotVersion: 4, recipient: '', caveats });
  it('is stamped in the file name and inside the file', () => {
    const init = twoRoleDesign();
    const r = rec(packageCaveats(init, TWO_ROLE_SOLUTION));
    expect(isDraftPackage(r)).toBe(true);
    expect(packageFileName('design', r)).toBe('design-package-v4-draft.json');
    expect(handoffPackage(init, DEFAULT_TAXONOMY, r, { solution: TWO_ROLE_SOLUTION }).status).toBe('draft');
  });
  it('carries no draft stamp once the design is approved', () => {
    const init = twoRoleDesign();
    init.decisions.push({ id: 'd1', at: '2026-01-01T00:00:00Z', by: 'Reviewer', kind: 'approved', note: '', snapshotVersion: 3 });
    const r = rec(packageCaveats(init, TWO_ROLE_SOLUTION));
    expect(isDraftPackage(r)).toBe(false);
    expect(packageFileName('design', r)).toBe('design-package-v4.json');
    expect(handoffPackage(init, DEFAULT_TAXONOMY, r, { solution: TWO_ROLE_SOLUTION }).status).toBe('approved');
  });
});
