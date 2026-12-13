// Journey graph checks. A journey is a structured pathway: milestones hold modules, modules hold
// items, and edges add prerequisites and branches. A journey cannot be approved while it has a
// cycle, a link to a missing item, or a mandatory item that can never be reached.
import type { DapCoverage, Edge, Journey, JourneyNode, Milestone } from '../model.ts';
import { dapReadiness } from './dap.ts';

export interface GraphFinding {
  code: 'cycle' | 'danglingEdge' | 'unplaced' | 'unreachableMandatory' | 'dapBlockedNoFallback' | 'assessmentNoRubric' | 'mandatoryAfterOptional';
  severity: 'critical' | 'warning';
  nodeIds: string[];
  message: string;
}

export const journeyNodeOrder = (j: Journey): string[] => j.milestones.flatMap(m => m.modules.flatMap(mod => mod.nodeIds));

// A node waiting on a DAP overlay that is not delivery-ready.
export function dapBlocked(node: JourneyNode, dap: DapCoverage[]): ReturnType<typeof dapReadiness> | null {
  if (!node.dapCoverageId) return null;
  const r = dapReadiness(dap.find(d => d.id === node.dapCoverageId));
  return r.deliveryReady ? null : r;
}

export function validateJourney(j: Journey, dap: DapCoverage[]): GraphFinding[] {
  const out: GraphFinding[] = [];
  const byId = new Map(j.nodes.map(n => [n.id, n]));
  const title = (id: string) => byId.get(id)?.title ?? id;

  // Edges must join two items that exist.
  for (const e of j.edges) {
    if (!byId.has(e.from) || !byId.has(e.to)) out.push({ code: 'danglingEdge', severity: 'critical', nodeIds: [e.from, e.to].filter(id => byId.has(id)), message: 'A link points to an item that no longer exists.' });
  }
  const edges = j.edges.filter(e => byId.has(e.from) && byId.has(e.to));

  // Every item belongs to exactly one module.
  const placed = journeyNodeOrder(j);
  for (const n of j.nodes) if (!placed.includes(n.id)) out.push({ code: 'unplaced', severity: 'critical', nodeIds: [n.id], message: `"${n.title}" is not placed in any module.` });

  // No cycles: following prerequisites and branches must never lead back to the start.
  const next = new Map<string, string[]>();
  edges.forEach(e => next.set(e.from, [...(next.get(e.from) ?? []), e.to]));
  const state = new Map<string, 1 | 2>();
  const inCycle = new Set<string>();
  const walk = (id: string, path: string[]) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) { path.slice(path.indexOf(id)).forEach(x => inCycle.add(x)); return; }
    state.set(id, 1);
    for (const to of next.get(id) ?? []) walk(to, [...path, id]);
    state.set(id, 2);
  };
  j.nodes.forEach(n => walk(n.id, []));
  if (inCycle.size) out.push({ code: 'cycle', severity: 'critical', nodeIds: [...inCycle], message: `These items wait on each other in a loop: ${[...inCycle].map(title).join(', ')}.` });

  // A node cannot be completed if it is DAP-blocked with no fallback. A mandatory item behind such a
  // node (through prerequisites) can never be reached.
  const dead = new Set<string>();
  for (const n of j.nodes) {
    const b = dapBlocked(n, dap);
    if (b && !(n.fallbackNodeId && byId.has(n.fallbackNodeId))) {
      dead.add(n.id);
      out.push({ code: 'dapBlockedNoFallback', severity: 'critical', nodeIds: [n.id], message: `"${n.title}" is blocked (${b.reason}) and has no alternative.` });
    }
  }
  const prereqs = new Map<string, string[]>();
  edges.filter(e => e.kind === 'prerequisite').forEach(e => prereqs.set(e.to, [...(prereqs.get(e.to) ?? []), e.from]));
  const unreachable = (id: string, seen = new Set<string>()): boolean => {
    if (seen.has(id)) return true;                    // part of a cycle
    seen.add(id);
    return (prereqs.get(id) ?? []).some(p => dead.has(p) || unreachable(p, seen));
  };
  for (const n of j.nodes) {
    if (n.mandatory && !dead.has(n.id) && unreachable(n.id)) out.push({ code: 'unreachableMandatory', severity: 'critical', nodeIds: [n.id], message: `"${n.title}" is mandatory but can never be unlocked.` });
  }

  // A mandatory item must not wait on an optional one: the learner could not skip the optional item,
  // so it is not optional. A fast-track branch does not excuse it, because it opens the item only
  // for learners whose prior proficiency meets the target.
  for (const f of mandatoryAfterOptional(j)) {
    const names = f.optionalIds.map(id => `"${title(id)}"`);
    out.push({ code: 'mandatoryAfterOptional', severity: 'critical', nodeIds: [f.nodeId, ...f.optionalIds],
      message: `"${title(f.nodeId)}" is mandatory but opens only after the optional ${names.length === 1 ? `item ${names[0]}` : `items ${names.join(' and ')}`}, so a learner cannot skip ${names.length === 1 ? 'it' : 'them'}. Make ${names.length === 1 ? 'that item' : 'those items'} mandatory, or remove the link.` });
  }

  // JRN-02 / AT-09: an assessment needs a rubric and a pass threshold.
  for (const n of j.nodes) {
    if (n.kind === 'assessment' && !(n.assessment && n.assessment.rubric.trim() && n.assessment.passThreshold.trim())) {
      out.push({ code: 'assessmentNoRubric', severity: 'critical', nodeIds: [n.id], message: `"${n.title}" is an assessment without a rubric and pass threshold.` });
    }
  }
  return out;
}

// Mandatory items that wait on optional ones. Each is reported once, where the fault starts: a
// mandatory item with an optional item directly before it, and the optional items that one waits on
// in turn. Mandatory items further down the path are not repeated.
export function mandatoryAfterOptional(j: Journey): { nodeId: string; optionalIds: string[] }[] {
  const byId = new Map(j.nodes.map(n => [n.id, n]));
  const prereqs = new Map<string, string[]>();
  for (const e of j.edges) if (e.kind === 'prerequisite' && byId.has(e.from) && byId.has(e.to)) prereqs.set(e.to, [...(prereqs.get(e.to) ?? []), e.from]);
  const placed = journeyNodeOrder(j);
  const out: { nodeId: string; optionalIds: string[] }[] = [];
  for (const n of j.nodes) {
    if (!n.mandatory) continue;
    const found = new Set<string>(); const stack = [...(prereqs.get(n.id) ?? [])];
    while (stack.length) {
      const id = stack.pop()!;
      if (found.has(id) || byId.get(id)!.mandatory) continue;
      found.add(id); stack.push(...(prereqs.get(id) ?? []));
    }
    if (found.size) out.push({ nodeId: n.id, optionalIds: [...found].sort((a, b) => placed.indexOf(a) - placed.indexOf(b)) });
  }
  return out;
}

// Mandatory time and optional time are reported separately.
export function journeyDuration(j: Journey): { mandatoryMin: number; optionalMin: number } {
  const placed = new Set(journeyNodeOrder(j));
  let mandatoryMin = 0, optionalMin = 0;
  for (const n of j.nodes) { if (!placed.has(n.id)) continue; if (n.mandatory) mandatoryMin += n.durationMin; else optionalMin += n.durationMin; }
  return { mandatoryMin, optionalMin };
}

// The links of one item: what it waits for, and what waits for it. Links to removed items are left out.
export function itemLinks(j: Journey, id: string): { opensAfter: Edge[]; unlocks: Edge[] } {
  const has = new Set(j.nodes.map(n => n.id));
  const live = j.edges.filter(e => has.has(e.from) && has.has(e.to) && e.from !== e.to);
  return { opensAfter: live.filter(e => e.to === id), unlocks: live.filter(e => e.from === id) };
}

// Time in one milestone, mandatory and optional apart, with the number of items placed in it.
export function milestoneDuration(j: Journey, ms: Milestone): { mandatoryMin: number; optionalMin: number; items: number } {
  const byId = new Map(j.nodes.map(n => [n.id, n]));
  let mandatoryMin = 0, optionalMin = 0, items = 0;
  for (const id of ms.modules.flatMap(m => m.nodeIds)) {
    const n = byId.get(id); if (!n) continue;
    items++;
    if (n.mandatory) mandatoryMin += n.durationMin; else optionalMin += n.durationMin;
  }
  return { mandatoryMin, optionalMin, items };
}

// Puts an item at a position in a module, taking it out of wherever it was. The position counts
// the module's other items only. Returns false, changing nothing, when the item is already there
// or the item or module does not exist.
export function placeNode(j: Journey, nodeId: string, moduleId: string, index: number): boolean {
  const mods = j.milestones.flatMap(m => m.modules);
  const dest = mods.find(m => m.id === moduleId), src = mods.find(m => m.nodeIds.includes(nodeId));
  if (!dest || !src) return false;
  const rest = dest.nodeIds.filter(x => x !== nodeId);
  const at = Math.max(0, Math.min(rest.length, Math.round(index)));
  if (src === dest && dest.nodeIds.indexOf(nodeId) === at) return false;
  for (const m of mods) if (m !== dest) m.nodeIds = m.nodeIds.filter(x => x !== nodeId);
  rest.splice(at, 0, nodeId);
  dest.nodeIds = rest;
  return true;
}
