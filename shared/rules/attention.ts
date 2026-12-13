// The dashboard's "needs attention" picture: per initiative, what is open, and four counts across
// all of them. Each count is also a filter on the list of initiatives.
import type { Initiative } from '../model.ts';
import type { Progress } from './gates.ts';
import { needsReview } from './review.ts';
import { standingApproval } from './changes.ts';

export type AttentionFilter = 'progress' | 'blockers' | 'review' | 'approval';
export const ATTENTION_FILTERS: AttentionFilter[] = ['progress', 'blockers', 'review', 'approval'];

export interface Attention {
  // Some of the fifteen steps are still open.
  inProgress: boolean;
  blockers: number;
  // Items marked "Needs review" because something they were built on changed.
  review: number;
  // Everything before the design review is complete and nothing stops a decision, but no approval stands.
  awaitingApproval: boolean;
}

// taxonomyPending: the capability taxonomy changed and nobody has decided whether to move this
// initiative. The Review page will not call the design ready for a decision while that is open.
export function attentionOf(init: Initiative, p: Progress, taxonomyPending = false): Attention {
  const review = needsReview(init).length;
  const designed = p.steps.filter(s => s.step.n < 14).every(s => s.state === 'complete');
  const criticalJourney = p.blockers.some(b => b.kind === 'journey');
  return {
    inProgress: p.current !== null,
    blockers: p.blockers.length,
    review,
    awaitingApproval: designed && review === 0 && !criticalJourney && !taxonomyPending && !standingApproval(init)
  };
}

export const matchesAttention = (a: Attention, f: AttentionFilter): boolean =>
  f === 'progress' ? a.inProgress : f === 'blockers' ? a.blockers > 0 : f === 'review' ? a.review > 0 : a.awaitingApproval;

export interface AttentionCounts { count: Record<AttentionFilter, number>; initiatives: Record<AttentionFilter, number> }
// count: the number shown (blockers and review items are counted one by one, the other two per
// initiative). initiatives: how many initiatives the filter leaves in the list.
export function attentionCounts(all: Attention[]): AttentionCounts {
  const n = (f: AttentionFilter) => all.filter(a => matchesAttention(a, f)).length;
  const initiatives = { progress: n('progress'), blockers: n('blockers'), review: n('review'), approval: n('approval') };
  return {
    initiatives,
    count: { ...initiatives, blockers: all.reduce((s, a) => s + a.blockers, 0), review: all.reduce((s, a) => s + a.review, 0) }
  };
}

// The row changed most recently. On a tie the earlier row in the list wins, so the order the
// server gives (newest first) is kept.
export function mostRecent<T extends { updatedAt: string }>(rows: T[]): T | undefined {
  return rows.reduce<T | undefined>((best, r) => !best || r.updatedAt > best.updatedAt ? r : best, undefined);
}

// "today", "yesterday", "3 days ago", "2 weeks ago", "5 months ago", "over a year ago". Whole
// calendar days in the reader's time zone, so something changed late last night reads "yesterday".
export function ago(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return 'unknown';
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((day(now) - day(then)) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  return days < 730 ? 'over a year ago' : `over ${Math.floor(days / 365)} years ago`;
}
