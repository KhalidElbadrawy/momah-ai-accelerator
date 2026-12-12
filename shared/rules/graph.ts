// Journey graph checks. A journey is a structured pathway: milestones hold modules, modules hold
// items, and edges add prerequisites and branches. A journey cannot be approved while it has a
// cycle, a link to a missing item, or a mandatory item that can never be reached.
import type { DapCoverage, Journey, JourneyNode } from '../model.ts';
import { dapReadiness } from './dap.ts';

export interface GraphFinding {
  code: 'cycle' | 'danglingEdge' | 'unplaced' | 'unreachableMandatory' | 'dapBlockedNoFallback' | 'assessmentNoRubric';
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

  // JRN-02 / AT-09: an assessment needs a rubric and a pass threshold.
  for (const n of j.nodes) {
    if (n.kind === 'assessment' && !(n.assessment && n.assessment.rubric.trim() && n.assessment.passThreshold.trim())) {
      out.push({ code: 'assessmentNoRubric', severity: 'critical', nodeIds: [n.id], message: `"${n.title}" is an assessment without a rubric and pass threshold.` });
    }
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
