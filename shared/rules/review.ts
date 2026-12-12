// REV-01: when an upstream item changes, the items built on it are marked "Needs review". Their
// values are kept and nothing is regenerated. Each item stores a fingerprint of every upstream item
// at the moment it was confirmed (its "basis"); a mismatch means the upstream item has changed since.
import type { Initiative, Reviewable } from '../model.ts';

type Item = Reviewable & { id: string };

function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter(k => k !== 'basis' && k !== 'origin').map(k => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v) ?? 'null';
}
// FNV-1a over the item's content, ignoring its own basis and where it was imported from.
export function fingerprint(item: object): string {
  const s = stable(item);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

export type Kind = 'task' | 'impact' | 'role' | 'target' | 'evidence' | 'cohort' | 'objective' | 'intervention'
  | 'activity' | 'dap' | 'node' | 'reinforcement' | 'evidenceDesign';
export const KIND_NAMES: Record<Kind, string> = {
  task: 'Task', impact: 'Change impact', role: 'Role', target: 'Capability target', evidence: 'Current capability',
  cohort: 'Adoption cohort', objective: 'Objective', intervention: 'Learning mode', activity: 'Activity',
  dap: 'DAP coverage', node: 'Journey item', reinforcement: 'Reinforcement', evidenceDesign: 'Readiness evidence'
};

interface Entry { kind: Kind; item: Item; label: string; upstream: string[] }
const key = (kind: Kind, id: string) => `${kind}:${id}`;

// Every reviewable item in an initiative, with the keys of the items it depends on.
// The chain: solution -> task -> impact -> role -> target/evidence -> objective -> mode -> activity -> journey.
// Adoption cohorts feed reinforcement only; they never sit upstream of a target or objective.
export function entries(init: Initiative): Map<string, Entry> {
  const m = new Map<string, Entry>();
  const add = (kind: Kind, item: Item, label: string, upstream: (string | null | undefined)[]) =>
    m.set(key(kind, item.id), { kind, item, label, upstream: upstream.filter((u): u is string => !!u) });
  const targetOf = (roleId: string, domainId: string) => init.targets.find(t => t.roleId === roleId && t.domainId === domainId);

  init.tasks.forEach(t => add('task', t, t.name, []));
  init.roles.forEach(r => add('role', r, r.name, r.taskLinks.map(l => key('task', l.taskId))));
  init.impacts.forEach(i => add('impact', i, i.description, [key('task', i.taskId), i.roleId && key('role', i.roleId)]));
  init.targets.forEach(t => add('target', t, `${t.roleId} / ${t.domainId}`, [key('role', t.roleId)]));
  init.evidence.forEach(e => { const t = targetOf(e.roleId, e.domainId); add('evidence', e, `${e.roleId} / ${e.domainId}`, [t && key('target', t.id)]); });
  init.cohorts.forEach(c => add('cohort', c, c.name, [key('role', c.roleId)]));
  init.objectives.forEach(o => { const t = targetOf(o.roleId, o.domainId); add('objective', o, o.action, [key('role', o.roleId), key('task', o.taskId), t && key('target', t.id)]); });
  init.dap.forEach(d => add('dap', d, d.product || d.taskId, [key('task', d.taskId)]));
  init.interventions.forEach(i => add('intervention', i, i.modality, [key('objective', i.objectiveId), i.dapCoverageId && key('dap', i.dapCoverageId)]));
  init.activities.forEach(a => add('activity', a, a.title, a.objectiveIds.map(o => key('objective', o))));
  init.journeys.forEach(j => j.nodes.forEach(n => add('node', n, n.title, [n.activityId && key('activity', n.activityId), n.dapCoverageId && key('dap', n.dapCoverageId)])));
  init.reinforcement.forEach(r => add('reinforcement', r, r.intervention || r.exception, [key('impact', r.impactId), r.cohortId && key('cohort', r.cohortId)]));
  init.evidenceDesign.forEach(e => add('evidenceDesign', e, e.assessment, [key('objective', e.objectiveId)]));
  return m;
}

// Records the current state of every upstream item on each item: "confirmed against what exists now".
// Pass ids to confirm only those items.
export function confirmBasis(init: Initiative, only?: Set<string>): void {
  const all = entries(init);
  for (const [k, e] of all) {
    if (only && !only.has(k)) continue;
    const basis: Record<string, string> = {};
    for (const u of e.upstream) { const up = all.get(u); if (up) basis[u] = fingerprint(up.item); }
    e.item.basis = basis;
  }
}

export interface ReviewFlag {
  key: string; kind: Kind; id: string; label: string;
  // 'changed': an item this one was confirmed against has changed or been removed.
  // 'inherited': an item this one depends on is itself waiting for review.
  reason: 'changed' | 'inherited';
  because: string[];
}

export function needsReview(init: Initiative): ReviewFlag[] {
  const all = entries(init);
  const direct = new Map<string, string[]>();
  for (const [k, e] of all) {
    if (!e.item.basis) continue;                      // never confirmed: a draft, not a stale item
    const changed = Object.entries(e.item.basis).filter(([u, fp]) => { const up = all.get(u); return !up || fingerprint(up.item) !== fp; }).map(([u]) => u);
    if (changed.length) direct.set(k, changed);
  }
  const flags = new Map<string, ReviewFlag>();
  const visit = (k: string, seen: Set<string>): boolean => {
    if (flags.has(k)) return true;
    if (seen.has(k)) return false;
    seen.add(k);
    const e = all.get(k);
    if (!e) return false;
    const d = direct.get(k);
    if (d) { flags.set(k, { key: k, kind: e.kind, id: e.item.id, label: e.label, reason: 'changed', because: d }); return true; }
    const stale = e.upstream.filter(u => visit(u, seen));
    if (stale.length && e.item.basis) { flags.set(k, { key: k, kind: e.kind, id: e.item.id, label: e.label, reason: 'inherited', because: stale }); return true; }
    return false;
  };
  for (const k of all.keys()) visit(k, new Set());
  return [...flags.values()];
}
