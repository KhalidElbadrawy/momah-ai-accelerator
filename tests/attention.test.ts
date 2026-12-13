import { describe, expect, it } from 'vitest';
import { ago, attentionCounts, attentionOf, matchesAttention, mostRecent } from '../shared/rules/attention.ts';
import { progress } from '../shared/rules/gates.ts';
import { demoInitiatives, demoSolutions } from '../shared/seed/demo.ts';
import type { Initiative } from '../shared/model.ts';

const find = (id: string) => demoInitiatives().find(i => i.id === id)!;
const att = (i: Initiative, taxonomyPending = false) =>
  attentionOf(i, progress(i, demoSolutions().find(s => s.id === i.solutionId)), taxonomyPending);

describe('what needs attention on the dashboard', () => {
  it('an approved, complete design is not in progress and not waiting for approval', () => {
    const a = att(find('demo-permit-licensing'));
    expect(a.inProgress).toBe(false);
    expect(a.awaitingApproval).toBe(false);
  });

  it('a design with every step before the review complete and no approval is waiting for approval', () => {
    const i = find('demo-permit-licensing');
    i.decisions = [];
    const a = att(i);
    expect(a.inProgress).toBe(true);
    expect(a.review).toBe(0);
    expect(a.awaitingApproval).toBe(true);
    // A return for changes leaves nothing approved, so it waits again.
    i.decisions = [{ id: 'd1', at: '2026-12-01T00:00:00Z', by: 'Reviewer', kind: 'returned', note: '', snapshotVersion: 1 }];
    expect(att(i).awaitingApproval).toBe(true);
  });

  it('is not waiting for approval while the taxonomy decision or a review item is open', () => {
    const i = find('demo-permit-licensing');
    i.decisions = [];
    expect(att(i, true).awaitingApproval).toBe(false);
    i.tasks[0].name += ' (changed)';
    const a = att(i);
    expect(a.review).toBeGreaterThan(0);
    expect(a.awaitingApproval).toBe(false);
    expect(matchesAttention(a, 'review')).toBe(true);
  });

  it('a design that is midway or just started is in progress and not waiting for approval', () => {
    for (const id of ['demo-citizen-enquiry', 'demo-inspection-triage']) {
      const a = att(find(id));
      expect(a.inProgress).toBe(true);
      expect(a.awaitingApproval).toBe(false);
    }
  });

  it('counts blockers and review items one by one, and initiatives per filter', () => {
    const base = { inProgress: true, blockers: 0, review: 0, awaitingApproval: false };
    const c = attentionCounts([{ ...base, blockers: 3, review: 4 }, { ...base, blockers: 1 }, { ...base, inProgress: false }, { ...base, awaitingApproval: true }]);
    expect(c.count).toEqual({ progress: 3, blockers: 4, review: 4, approval: 1 });
    expect(c.initiatives).toEqual({ progress: 3, blockers: 2, review: 1, approval: 1 });
    expect(attentionCounts([]).count).toEqual({ progress: 0, blockers: 0, review: 0, approval: 0 });
  });
});

describe('most recently changed', () => {
  it('picks the latest, and the earlier row on a tie', () => {
    const rows = [{ id: 'a', updatedAt: '2026-12-01T10:00:00.000Z' }, { id: 'b', updatedAt: '2026-12-05T10:00:00.000Z' }, { id: 'c', updatedAt: '2026-12-05T10:00:00.000Z' }];
    expect(mostRecent(rows)?.id).toBe('b');
    expect(mostRecent([])).toBeUndefined();
  });
});

describe('last changed, in words', () => {
  const now = new Date(2026, 11, 13, 9, 0);
  const back = (days: number, hour = 12) => new Date(2026, 11, 13 - days, hour, 0).toISOString();
  it('uses calendar days', () => {
    expect(ago(back(0, 1), now)).toBe('today');
    expect(ago(back(-1), now)).toBe('today');
    expect(ago(back(1, 23), now)).toBe('yesterday');
    expect(ago(back(3), now)).toBe('3 days ago');
    expect(ago(back(13), now)).toBe('13 days ago');
    expect(ago(back(14), now)).toBe('2 weeks ago');
    expect(ago(back(59), now)).toBe('8 weeks ago');
    expect(ago(back(60), now)).toBe('2 months ago');
    expect(ago(back(400), now)).toBe('over a year ago');
    expect(ago(back(800), now)).toBe('over 2 years ago');
    expect(ago('not a date', now)).toBe('unknown');
  });
});
