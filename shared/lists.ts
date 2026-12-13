// Small rules behind the two list screens: the Solutions page and "Start an initiative".
// Kept here, away from the screens, so they can be tested without a browser.
import type { Initiative, Solution, SolutionStatus } from './model.ts';
import { isApproved } from './rules/architecture.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');

// "Today, 14:05", "13 Dec, 14:05", or "13 Dec 2025, 14:05" for another year. Local time.
export function shortDate(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  const time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  if (sameDay) return `Today, ${time}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`}, ${time}`;
}

// A date with no time of day, such as a rollout date typed as 2027-03-01: "1 Mar 2027".
export function shortDay(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m || +m[2] < 1 || +m[2] > 12) return value;
  return `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
}

export const STATUS_WORDS: Record<SolutionStatus, string> = { unknown: 'Status unknown', planned: 'Planned', pilot: 'In pilot', live: 'Live' };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const nameTaken = (name: string, existing: string[]): boolean => !!name.trim() && existing.some(n => same(n, name));

// The name offered for a new initiative. The plain name when the solution has no initiative yet;
// otherwise the first numbered name nothing else uses, so two initiatives never share a name.
export function suggestedName(solutionName: string, onSolution: string[], all: string[] = onSolution): string {
  const base = `${solutionName}: capability and adoption design`;
  if (onSolution.length === 0 && !nameTaken(base, all)) return base;
  for (let n = Math.max(2, onSolution.length + 1); ; n++) {
    const next = `${base} ${n}`;
    if (!nameTaken(next, all)) return next;
  }
}

// ---- Where a capability architecture can come from ----
export interface ArchitectureSource { id: string; name: string; approved: boolean; status: string; roles: number; targets: number; updatedAt: string }
interface InitRow { id: string; data: Initiative; updatedAt: string }

// Every design on the solution that has roles and target levels, approved designs first and the
// most recently changed first within each. The first one is the default source only when it is approved.
export function architectureSources(rows: InitRow[], solutionId: string): ArchitectureSource[] {
  return rows
    .filter(r => r.data.solutionId === solutionId && r.data.roles.length > 0 && r.data.targets.length > 0)
    .map(r => {
      const approved = isApproved(r.data);
      const last = r.data.decisions.filter(d => d.kind !== 'exception').at(-1);
      return { id: r.id, name: r.data.name, approved, status: approved ? 'Approved' : last?.kind === 'returned' ? 'Returned, not approved' : 'Not approved', roles: r.data.roles.length, targets: r.data.targets.length, updatedAt: r.updatedAt };
    })
    .sort((a, b) => Number(b.approved) - Number(a.approved) || b.updatedAt.localeCompare(a.updatedAt));
}

// ---- Solutions: key facts, search, grouping, sorting ----
// The three facts shown under a solution's name. A missing fact has no value, and names the form
// field that records it.
export interface Fact { label: string; value: string; field: string }
export function solutionFacts(s: Solution): Fact[] {
  return [
    { label: 'Owner', value: s.owner.trim(), field: 'Owner' },
    { label: 'Rollout', value: s.rolloutDate ? shortDay(s.rolloutDate) : '', field: 'Rollout date' },
    { label: 'Expected users', value: s.expectedUsers.join(', '), field: 'Expected primary users' }
  ];
}

export const solutionMatches = (s: Solution, needle: string): boolean => {
  const q = needle.trim().toLowerCase();
  return !q || [s.name, s.sector, s.owner].some(v => v.toLowerCase().includes(q));
};

// Solutions under their sector, sectors in alphabetical order, solutions with no sector last.
export function bySector<T extends { sector: string; name: string }>(list: T[]): { sector: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const s of list) { const k = s.sector.trim() || 'No sector'; groups.set(k, [...(groups.get(k) ?? []), s]); }
  return [...groups.entries()]
    .sort(([a], [b]) => Number(a === 'No sector') - Number(b === 'No sector') || a.localeCompare(b))
    .map(([sector, items]) => ({ sector, items: items.sort((a, b) => a.name.localeCompare(b.name)) }));
}

export type SolutionSort = 'changed' | 'name' | 'sector';
export interface SolutionGroup { name: string; sector: string; changedAt: string }
export function sortSolutions<T extends SolutionGroup>(groups: T[], sort: SolutionSort): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  return [...groups].sort(sort === 'name' ? byName : sort === 'sector' ? (a, b) => a.sector.localeCompare(b.sector) || byName(a, b) : (a, b) => b.changedAt.localeCompare(a.changedAt) || byName(a, b));
}
