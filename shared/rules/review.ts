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
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}
export function fingerprint(item: object): string { return hash(stable(item)); }

export type Kind = 'task' | 'impact' | 'role' | 'target' | 'evidence' | 'cohort' | 'objective' | 'intervention'
  | 'activity' | 'dap' | 'node' | 'reinforcement' | 'evidenceDesign';
export const KIND_NAMES: Record<Kind, string> = {
  task: 'Task', impact: 'Change impact', role: 'Role', target: 'Capability target', evidence: 'Current capability',
  cohort: 'Adoption cohort', objective: 'Objective', intervention: 'Learning mode', activity: 'Activity',
  dap: 'On-screen guidance coverage', node: 'Journey item', reinforcement: 'Reinforcement', evidenceDesign: 'Readiness evidence'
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

// ---- What an upstream item looked like when it was confirmed ----
// Beside each fingerprint the basis keeps a short reading of the upstream item, field by field,
// under the same key with this prefix. It is what lets "Needs review" say what changed, from what
// to what. A basis recorded before this was kept has fingerprints only.
const SEEN = '~';
const CLIP = 70, CUT = '\u241f';
const OWN = new Set(['id', 'basis', 'origin', 'provenance']);
const FIELD_NAMES: Record<string, string> = {
  mix: 'Persona mix', segment: 'Main persona', taskLinks: 'Tasks', durationMin: 'Duration in minutes', aiTouchpoint: 'Where the AI comes in',
  currentState: 'Today', futureState: 'With the AI solution', humanCheckpoint: 'Human checkpoint', exception: 'Exceptions', supportNeed: 'Support needed',
  mixSource: 'Source of the mix', assessedOn: 'Assessed on', sourceVersion: 'Version of the source', evidenceDate: 'Date of the evidence'
};
// "supportNeed" reads "Support need"; "roleId" reads "Role".
export function fieldName(f: string): string {
  if (FIELD_NAMES[f]) return FIELD_NAMES[f];
  const w = f.replace(/Ids?$/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return w ? w[0].toUpperCase() + w.slice(1) : f;
}
function read(v: unknown, field: string, names: Map<string, string>): string {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'string') return /Ids?$/.test(field) ? names.get(v) ?? v : v;
  if (typeof v !== 'object') return String(v);
  if (Array.isArray(v)) return v.map(x => read(x, field, names)).filter(Boolean).join('; ');
  return Object.entries(v).filter(([k]) => !OWN.has(k)).map(([k, x]) => { const t = read(x, k, names); return t && (/Ids?$/.test(k) ? t : `${fieldName(k).toLowerCase()} ${t}`); }).filter(Boolean).join(', ');
}
// A long value is cut for reading and carries a mark of the whole, so a change past the cut still shows.
const clip = (s: string) => s.length <= CLIP ? s : `${s.slice(0, CLIP).trimEnd()}…${CUT}${hash(s)}`;
const shown = (s: string | undefined) => (s ?? '').split(CUT)[0];
function seen(e: Entry, all: Map<string, Entry>): Record<string, string> {
  const names = new Map([...all.values()].map(x => [x.item.id, x.label]));
  const out: Record<string, string> = { [SEEN]: clip(e.label) };
  for (const [k, v] of Object.entries(e.item)) if (!OWN.has(k)) { const t = read(v, k, names); if (t) out[k] = clip(t); }
  return out;
}

// Records the current state of every upstream item on each item: "confirmed against what exists now".
// Pass ids to confirm only those items.
export function confirmBasis(init: Initiative, only?: Set<string>): void {
  const all = entries(init);
  for (const [k, e] of all) {
    if (only && !only.has(k)) continue;
    const basis: Record<string, string> = {};
    for (const u of e.upstream) { const up = all.get(u); if (up) { basis[u] = fingerprint(up.item); basis[SEEN + u] = JSON.stringify(seen(up, all)); } }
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
    const changed = Object.entries(e.item.basis).filter(([u]) => !u.startsWith(SEEN)).filter(([u, fp]) => { const up = all.get(u); return !up || fingerprint(up.item) !== fp; }).map(([u]) => u);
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

// What changed in each item a flag names, from what to what. `fields` is empty when the item was
// removed, and `known` is false when the basis was recorded before earlier values were kept.
export interface FieldChange { field: string; name: string; was: string; now: string }
export interface ReviewCause { key: string; kind: Kind; id: string; label: string; removed: boolean; inherited: boolean; known: boolean; fields: FieldChange[] }
export function reviewCauses(init: Initiative, flag: ReviewFlag): ReviewCause[] {
  const all = entries(init);
  const basis = all.get(flag.key)?.item.basis ?? {};
  return flag.because.map(u => {
    const i = u.indexOf(':'), kind = u.slice(0, i) as Kind, id = u.slice(i + 1);
    const up = all.get(u);
    let was: Record<string, string> | null = null;
    try { was = basis[SEEN + u] ? JSON.parse(basis[SEEN + u]) : null; } catch { was = null; }
    const label = up?.label || shown(was?.[SEEN]) || 'A removed item';
    if (!up || flag.reason === 'inherited' || !was) return { key: u, kind, id, label, removed: !up, inherited: !!up && flag.reason === 'inherited', known: !!was || flag.reason === 'inherited', fields: [] };
    const now = seen(up, all);
    const fields = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter(f => f !== SEEN && was![f] !== now[f])
      .map(f => ({ field: f, name: fieldName(f), was: shown(was![f]), now: shown(now[f]) }));
    return { key: u, kind, id, label, removed: false, inherited: false, known: true, fields };
  });
}
// One sentence per cause, in plain words: "Persona mix: was …, now …".
export function causeWords(c: ReviewCause): string {
  if (c.removed) return `${KIND_NAMES[c.kind]} “${c.label}” was removed.`;
  if (c.inherited) return `${KIND_NAMES[c.kind]} “${c.label}” is itself waiting for review.`;
  if (!c.known) return `${KIND_NAMES[c.kind]} “${c.label}” was edited. Its earlier values were not kept, so open it to check.`;
  if (!c.fields.length) return `${KIND_NAMES[c.kind]} “${c.label}” changed in its source or validation only.`;
  return `${KIND_NAMES[c.kind]} “${c.label}” changed. ${c.fields.map(f => `${f.name}: was ${f.was ? `“${f.was}”` : 'empty'}, now ${f.now ? `“${f.now}”` : 'empty'}.`).join(' ')}`;
}
