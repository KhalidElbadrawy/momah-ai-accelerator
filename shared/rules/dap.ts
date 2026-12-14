// DAP-01 to DAP-03: a guided walkthrough or in-workflow practice may be proposed at any time, but
// it is delivery-ready only when the overlay is implemented and validated for the exact task, and
// its launch address and access have been approved.
import { DAP_MODALITIES, type DapCoverage, type DapState, type Initiative } from '../model.ts';

// On-screen guidance stays out of sight until a design asks for it: a guided walkthrough or
// in-workflow practice chosen as a learning mode, added to the catalogue, or placed in a journey.
export const usesDap = (i: Initiative): boolean =>
  i.interventions.some(x => DAP_MODALITIES.includes(x.modality)) || i.activities.some(a => DAP_MODALITIES.includes(a.type)) || i.journeys.some(j => j.nodes.some(n => !!n.dapCoverageId));

export const DAP_STATE_NAMES: Record<DapState, string> = {
  notAssessed: 'Not assessed',
  unavailable: 'Unavailable',
  planned: 'Planned',
  unvalidated: 'Implemented, not validated',
  validated: 'Implemented and validated'
};

export interface DapReadiness {
  deliveryReady: boolean;
  // How the activity is shown while it is not ready.
  display: 'proposed' | 'blocked' | 'planned' | 'ready';
  reason: string;
}

export function dapReadiness(c: DapCoverage | undefined): DapReadiness {
  if (!c) return { deliveryReady: false, display: 'proposed', reason: 'No on-screen guidance record exists for this task.' };
  switch (c.state) {
    case 'notAssessed':
      return { deliveryReady: false, display: 'proposed', reason: 'On-screen guidance for this task has not been assessed.' };
    case 'unavailable':
      return { deliveryReady: false, display: 'blocked', reason: 'No on-screen guidance is available for this task.' };
    case 'planned':
      return { deliveryReady: false, display: 'planned', reason: `On-screen guidance is planned${c.plannedDate ? ` for ${c.plannedDate}` : ''}${c.owner ? `, owned by ${c.owner}` : ''}, but not implemented.` };
    case 'unvalidated':
      return { deliveryReady: false, display: 'blocked', reason: 'The on-screen guidance is implemented but has not been validated for this task.' };
    case 'validated': {
      const missing = [!c.launchUrl && 'a launch address', !c.accessApproved && 'approved access'].filter(Boolean);
      if (missing.length) return { deliveryReady: false, display: 'blocked', reason: `The on-screen guidance is validated, but ${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} still missing.` };
      return { deliveryReady: true, display: 'ready', reason: 'The on-screen guidance is validated for this task, with launch address and access approved.' };
    }
  }
}

// ---- The register screen ----

// One plain line per state: what it means for the learner.
export const DAP_STATE_HINTS: Record<DapState, string> = {
  notAssessed: 'Nobody has checked yet whether on-screen guidance can be built for this task.',
  unavailable: 'On-screen guidance cannot be provided for this task. Learners get the alternative.',
  planned: 'Someone has agreed to build it. It does not exist yet.',
  unvalidated: 'It has been built, but nobody has shown that it works on this exact task.',
  validated: 'It has been built and shown to work on this exact task.'
};

// What a record still needs before it is delivery-ready. All four met is the same test as
// dapReadiness(c).deliveryReady. Validation evidence is asked for but is not a fifth condition.
export interface DapCheck { key: 'implemented' | 'validated' | 'launch' | 'access'; label: string; met: boolean; note: string }
export function dapChecklist(c: DapCoverage): DapCheck[] {
  const implemented = c.state === 'unvalidated' || c.state === 'validated', validated = c.state === 'validated';
  const planned = c.state === 'planned' ? `Planned${c.plannedDate ? ` for ${c.plannedDate}` : ''}${c.owner ? `, owned by ${c.owner}` : ''}.` : '';
  return [
    { key: 'implemented', label: 'Implemented', met: implemented, note: implemented ? '' : planned || (c.state === 'unavailable' ? 'Recorded as unavailable for this task.' : 'Not assessed yet.') },
    { key: 'validated', label: 'Validated on this exact task', met: validated,
      note: validated ? (c.validationEvidence.trim() ? `Evidence: ${c.validationEvidence.trim()}${c.validationDate ? ` (${c.validationDate})` : ''}` : 'No validation evidence is recorded yet.') : implemented ? 'Set the state to "Implemented and validated" once it has been shown to work.' : '' },
    { key: 'launch', label: 'Launch address recorded', met: !!c.launchUrl, note: '' },
    { key: 'access', label: 'Access approved', met: c.accessApproved, note: '' }
  ];
}

// Which groups of fields fit a record. A group appears when the state reaches it, and stays while
// any of its fields holds something, so moving a state back never hides what was typed.
export type DapFieldGroup = 'plan' | 'launch' | 'validation';
export function dapFieldGroups(c: DapCoverage): DapFieldGroup[] {
  const reached = (...s: DapState[]) => s.includes(c.state);
  const out: DapFieldGroup[] = [];
  if (reached('planned', 'unvalidated', 'validated') || !!(c.product || c.environment || c.owner || c.plannedDate)) out.push('plan');
  if (reached('unvalidated', 'validated') || !!c.launchUrl || c.accessApproved) out.push('launch');
  if (reached('validated') || !!(c.validationEvidence || c.validationDate || c.revalidationDate)) out.push('validation');
  return out;
}

// Which tasks need a record. A task needs one when a journey holds a guided walkthrough or
// in-workflow practice for it, or a learning mode of that kind was chosen for it. Any other task
// may have a record, but nothing waits for it.
export interface DapTaskNeed { taskId: string; need: 'journey' | 'mode' | null; hasRecord: boolean }
export function dapTaskNeeds(i: Initiative): DapTaskNeed[] {
  const taskOfObjective = new Map(i.objectives.map(o => [o.id, o.taskId]));
  const activity = new Map(i.activities.map(a => [a.id, a]));
  const inJourney = new Set<string>(), inMode = new Set<string>();
  for (const j of i.journeys) for (const n of j.nodes) {
    const linked = n.dapCoverageId ? i.dap.find(d => d.id === n.dapCoverageId)?.taskId : undefined;
    if (linked) inJourney.add(linked);
    const a = n.activityId ? activity.get(n.activityId) : undefined;
    if (a && DAP_MODALITIES.includes(a.type)) for (const o of a.objectiveIds) { const t = taskOfObjective.get(o); if (t) inJourney.add(t); }
  }
  for (const x of i.interventions) if (DAP_MODALITIES.includes(x.modality)) { const t = taskOfObjective.get(x.objectiveId); if (t) inMode.add(t); }
  return i.tasks.map(t => ({ taskId: t.id, need: inJourney.has(t.id) ? 'journey' : inMode.has(t.id) ? 'mode' : null, hasRecord: i.dap.some(d => d.taskId === t.id) }));
}

// What points at a record: journey items and learning modes.
export interface DapDependents { nodes: { journeyId: string; nodeId: string }[]; modeIds: string[] }
export function dapDependents(i: Initiative, id: string): DapDependents {
  return {
    nodes: i.journeys.flatMap(j => j.nodes.filter(n => n.dapCoverageId === id).map(n => ({ journeyId: j.id, nodeId: n.id }))),
    modeIds: i.interventions.filter(x => x.dapCoverageId === id).map(x => x.id)
  };
}

// Removes a record only when nothing depends on it. A journey item that lost its record would no
// longer be held back, and would look deliverable with no overlay behind it, so that is refused:
// the dependency is taken off the item or the mode first. Returns whether the record was removed.
export function removeDapRecord(i: Initiative, id: string): boolean {
  const dep = dapDependents(i, id);
  if (dep.nodes.length + dep.modeIds.length > 0 || !i.dap.some(d => d.id === id)) return false;
  i.dap = i.dap.filter(d => d.id !== id);
  // Items that once pointed at it were confirmed against it. They no longer depend on it, so the
  // removal is not a change for them to review.
  for (const x of [...i.interventions, ...i.journeys.flatMap(j => j.nodes)]) if (x.basis) delete x.basis[`dap:${id}`];
  return true;
}

// Guided walkthroughs and in-workflow practice for a record's task that do not point at the record
// yet. Until they do, the journey does not hold them back.
export function dapUnlinked(i: Initiative, c: DapCoverage): DapDependents {
  const objectives = new Set(i.objectives.filter(o => o.taskId === c.taskId).map(o => o.id));
  const activities = new Set(i.activities.filter(a => DAP_MODALITIES.includes(a.type) && a.objectiveIds.some(o => objectives.has(o))).map(a => a.id));
  return {
    nodes: i.journeys.flatMap(j => j.nodes.filter(n => !n.dapCoverageId && !!n.activityId && activities.has(n.activityId)).map(n => ({ journeyId: j.id, nodeId: n.id }))),
    modeIds: i.interventions.filter(x => !x.dapCoverageId && DAP_MODALITIES.includes(x.modality) && objectives.has(x.objectiveId)).map(x => x.id)
  };
}
export function linkDapRecord(i: Initiative, id: string): void {
  const c = i.dap.find(d => d.id === id);
  if (!c) return;
  const open = dapUnlinked(i, c), nodes = new Set(open.nodes.map(n => n.nodeId));
  for (const j of i.journeys) for (const n of j.nodes) if (nodes.has(n.id)) n.dapCoverageId = id;
  for (const x of i.interventions) if (open.modeIds.includes(x.id)) x.dapCoverageId = id;
}
