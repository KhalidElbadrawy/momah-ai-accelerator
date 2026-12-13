// The rules behind the Design packages page: packages grouped under their initiative with the
// latest on top, whether the latest package still matches the design, and how far an initiative
// with no package is from having one. Kept away from the screen so they can be tested.
import type { Initiative, PackageRecord, Solution, Taxonomy } from '../model.ts';
import { stepPath } from '../model.ts';
import { isDraftPackage } from '../package.ts';
import { changesSince, standingApproval } from './changes.ts';
import { needsReview } from './review.ts';
import { stepStatuses } from './gates.ts';

export interface PackageRow { id: string; version: number; data: Initiative }
export interface PackageGroup { id: string; name: string; solutionName: string; latest: PackageRecord; older: PackageRecord[] }

const newestFirst = (a: PackageRecord, b: PackageRecord) => b.at.localeCompare(a.at) || b.snapshotVersion - a.snapshotVersion;
const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

// One group for each initiative that has a package. Inside a group the latest package is first;
// groups are ordered by their latest package, newest first.
export function packageGroups(rows: PackageRow[], solutions: Pick<Solution, 'id' | 'name'>[] = []): PackageGroup[] {
  return rows
    .filter(r => r.data.packages.length > 0)
    .map(r => {
      const [latest, ...older] = [...r.data.packages].sort(newestFirst);
      return { id: r.id, name: r.data.name, solutionName: solutions.find(s => s.id === r.data.solutionId)?.name ?? '', latest, older };
    })
    .sort((a, b) => newestFirst(a.latest, b.latest) || a.name.localeCompare(b.name));
}

// 'current': nothing has been saved on the initiative since the package was generated.
// 'outdated': the design, or its approval, moved on after the package was generated.
// 'replaced': a later package exists for the same initiative.
export type PackageState = 'current' | 'outdated' | 'replaced';
export interface PackageStatus { state: PackageState; draft: boolean; label: string; reason: string }
export const PACKAGE_STATE_NAMES: Record<PackageState, string> = { current: 'Current', outdated: 'Out of date', replaced: 'Replaced' };

// A package records the version of the initiative it was generated at. Every later save raises
// the initiative's version, so a higher version means the record has moved on. Where the design
// was approved, the changes since approval say what moved.
export function packageStatus(init: Initiative, rowVersion: number, record: PackageRecord, taxonomy?: Taxonomy): PackageStatus {
  const draft = isDraftPackage(record);
  const out = (state: PackageState, reason: string): PackageStatus => ({ state, draft, label: PACKAGE_STATE_NAMES[state], reason });
  const later = init.packages.filter(p => p.id !== record.id && newestFirst(p, record) < 0).sort(newestFirst)[0];
  if (later) return out('replaced', `Replaced by version ${later.snapshotVersion}.`);

  const standing = standingApproval(init);
  const last = init.decisions.filter(d => d.kind !== 'exception').at(-1);
  if (draft && standing) return out('outdated', 'The design has been approved since this draft was generated. Generate the approved package.');
  if (standing && standing.at > record.at) return out('outdated', 'The design was approved again after this package was generated.');
  if (!draft && last?.kind === 'returned' && last.at > record.at) return out('outdated', 'The design was returned for changes after this package was generated.');
  if (rowVersion > record.snapshotVersion) {
    const drift = standing?.snapshot && taxonomy ? changesSince(init, standing.snapshot, taxonomy).total : 0;
    return out('outdated', drift
      ? `The initiative was edited after this package was generated. The design now has ${n(drift, 'change')} since approval.`
      : 'The initiative was edited after this package was generated.');
  }
  return out('current', draft ? 'Nothing has changed since this draft was generated.' : 'Nothing has changed since this package was generated.');
}

// How far an initiative with no package is from having one. A package is generated in the Handoff
// tab after the design review, so "ready" means the design is approved.
export interface PackageDistance { id: string; name: string; solutionName: string; ready: boolean; line: string; to: string; linkLabel: string }
export function packageDistance(row: PackageRow, solution?: Pick<Solution, 'id' | 'name'> & Partial<Solution>): PackageDistance {
  const init = row.data, base = `/i/${row.id}`;
  const out = (ready: boolean, line: string, to: string, linkLabel: string): PackageDistance => ({ id: row.id, name: init.name, solutionName: solution?.name ?? '', ready, line, to, linkLabel });
  if (standingApproval(init)) return out(true, 'Ready to generate. The design is approved.', `${base}/handoff`, 'Open the handoff');
  const open = stepStatuses(init, solution as Solution | undefined).filter(s => s.step.n < 14 && s.state !== 'complete');
  if (open.length) {
    const next = open[0].step;
    return out(false, `${n(open.length, 'design step is', 'design steps are')} incomplete. Next: step ${next.n}, ${next.title}.`, stepPath(row.id, next.n), `Open step ${next.n}`);
  }
  const review = needsReview(init).length;
  if (review) return out(false, `${n(review, 'item needs', 'items need')} review after an earlier decision changed.`, `${base}/review`, 'Open the design review');
  const last = init.decisions.filter(d => d.kind !== 'exception').at(-1);
  return out(false, last?.kind === 'returned' ? 'The design was returned for changes and has not been approved since.' : 'Every design step is complete. The design review has not approved it yet.', `${base}/review`, 'Open the design review');
}

// Every initiative with no package, the ones ready to generate first, then by name.
export function withoutPackage(rows: PackageRow[], solutions: (Pick<Solution, 'id' | 'name'> & Partial<Solution>)[] = []): PackageDistance[] {
  return rows
    .filter(r => r.data.packages.length === 0)
    .map(r => packageDistance(r, solutions.find(s => s.id === r.data.solutionId)))
    .sort((a, b) => Number(b.ready) - Number(a.ready) || a.name.localeCompare(b.name));
}
