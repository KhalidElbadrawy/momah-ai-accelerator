// The learner preview. It walks a journey the way a learner would, from a simulated state: which
// items are done, which assessments were passed, and whether prior proficiency meets a target.
// Nothing here is a real record; the preview exists to test the design.
import type { DapCoverage, Initiative, Journey, JourneyNode, Scenario } from '../model.ts';
import { dapBlocked, journeyNodeOrder } from './graph.ts';

export interface SimState {
  done: string[];      // items completed (an assessment is done when passed)
  failed: string[];    // assessments attempted and not yet passed
  meets: string[];     // capability domains where simulated prior proficiency already meets the target
}
export const emptySim = (): SimState => ({ done: [], failed: [], meets: [] });

export type NodeStatus = 'done' | 'available' | 'locked' | 'blocked' | 'bypassed';
export interface NodeView {
  node: JourneyNode;
  status: NodeStatus;
  // Why it is locked or blocked, in words.
  reason: string;
  waitingOn: string[];
  // The same items by id, so the screen can link to them.
  waitingIds: string[];
  // For a blocked item: the item shown to the learner in its place.
  fallbackId: string | null;
  // Opened early by a branch (for example a fast track).
  viaBranch: boolean;
}
export interface Preview {
  order: string[];
  views: Map<string, NodeView>;
  mandatoryTotal: number;
  mandatoryDone: number;
  complete: boolean;
  next: string | null;
}

export function simulate(j: Journey, dap: DapCoverage[], s: SimState): Preview {
  const byId = new Map(j.nodes.map(n => [n.id, n]));
  const done = new Set(s.done.filter(id => byId.has(id)));
  const edges = j.edges.filter(e => byId.has(e.from) && byId.has(e.to));
  const blocked = new Map<string, string>();
  for (const n of j.nodes) { const b = dapBlocked(n, dap); if (b) blocked.set(n.id, b.reason); }

  // A blocked item counts as satisfied for what follows once its alternative is done.
  const satisfied = (id: string): boolean => {
    if (done.has(id)) return true;
    const n = byId.get(id);
    return !!n && blocked.has(id) && !!n.fallbackNodeId && done.has(n.fallbackNodeId);
  };

  const branches = edges.filter(e => e.kind === 'branch' && e.condition.type === 'proficiencyMeetsTarget' && s.meets.includes(e.condition.domainId) && satisfied(e.from));
  const opened = new Set(branches.map(e => e.to));

  // Items a branch steps over: after its start, before its end, and not mandatory.
  const next = new Map<string, string[]>();
  edges.filter(e => e.kind === 'prerequisite').forEach(e => next.set(e.from, [...(next.get(e.from) ?? []), e.to]));
  const reach = (from: string): Set<string> => {
    const seen = new Set<string>(); const stack = [...(next.get(from) ?? [])];
    while (stack.length) { const id = stack.pop()!; if (seen.has(id)) continue; seen.add(id); stack.push(...(next.get(id) ?? [])); }
    return seen;
  };
  const order = journeyNodeOrder(j).filter(id => byId.has(id));
  // An optional item counts as stepped over when it leads to the branch's end, or when it follows
  // the branch's start and sits before its end on the path.
  const at = new Map(order.map((id, n) => [id, n]));
  const bypassed = new Set<string>();
  for (const b of branches) for (const id of reach(b.from)) {
    if (id === b.to || byId.get(id)!.mandatory) continue;
    const between = at.has(id) && at.has(b.to) && at.get(id)! < at.get(b.to)!;
    if (reach(id).has(b.to) || between) bypassed.add(id);
  }

  const views = new Map<string, NodeView>();
  for (const id of order) {
    const node = byId.get(id)!;
    const base = { node, waitingOn: [] as string[], waitingIds: [] as string[], fallbackId: null as string | null, viaBranch: false };
    if (done.has(id)) { views.set(id, { ...base, status: 'done', reason: '' }); continue; }
    if (blocked.has(id)) {
      const fb = node.fallbackNodeId && byId.has(node.fallbackNodeId) ? node.fallbackNodeId : null;
      views.set(id, { ...base, status: 'blocked', reason: blocked.get(id)!, fallbackId: fb });
      continue;
    }
    const waiting = edges.filter(e => e.kind === 'prerequisite' && e.to === id && !satisfied(e.from));
    if (opened.has(id)) { views.set(id, { ...base, status: 'available', reason: '', viaBranch: waiting.length > 0 }); continue; }
    if (waiting.length) {
      const names = waiting.map(e => byId.get(e.from)!.title);
      views.set(id, { ...base, status: 'locked', waitingOn: names, waitingIds: waiting.map(e => e.from), reason: `Opens after: ${names.join(', ')}.` });
      continue;
    }
    views.set(id, { ...base, status: bypassed.has(id) ? 'bypassed' : 'available', reason: bypassed.has(id) ? 'Optional on the fast track: prior proficiency already meets the target.' : '' });
  }

  const mandatory = order.filter(id => byId.get(id)!.mandatory && !blocked.has(id));
  const mandatoryDone = mandatory.filter(id => done.has(id)).length;
  return {
    order, views, mandatoryTotal: mandatory.length, mandatoryDone,
    complete: mandatory.length > 0 && mandatoryDone === mandatory.length,
    next: order.find(id => views.get(id)!.status === 'available') ?? null
  };
}

// ---- Designer notes ----
// An open decision written into learner text, such as "pass mark [to be set with MoMAH]", is a note
// for the design team. The learner preview shows the text without it and the note beside it, marked.
const NOTE = /\s*\[\s*((?:to be |tbd|tbc|todo|to do|to confirm|to decide|to agree|placeholder|pending|awaiting|open decision|not (?:yet )?(?:set|agreed|decided|written|confirmed))[^\]]*)\]/gi;
export function splitDesignNotes(s: string | undefined | null): { text: string; notes: string[] } {
  const notes: string[] = [];
  const text = (s ?? '').replace(NOTE, (_m, note: string) => { notes.push(note.trim()); return ''; })
    .replace(/\s+([.,;:!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return { text, notes };
}

// ---- A sample of the activity ----
// A written practice scenario belongs to an objective. It is shown on the practice items that build
// that objective, so the item page shows something of the activity itself.
export function samplesFor(init: Pick<Initiative, 'activities' | 'scenarios'>, node: JourneyNode): Scenario[] {
  if (node.kind !== 'practice') return [];
  const a = init.activities.find(x => x.id === node.activityId);
  return a ? (init.scenarios ?? []).filter(sc => a.objectiveIds.includes(sc.objectiveId)) : [];
}
