// Step gates. A draft can always be saved with missing data; a step counts as complete only when
// its gate passes. The gates also drive the dashboard: current stage, next action and blockers.
import { STEPS, type Initiative, type Solution, type StepDef } from '../model.ts';
import { capabilityGap, needsLearning } from './gap.ts';
import { dapBlocked, validateJourney } from './graph.ts';
import { needsReview } from './review.ts';
import { hasMix, mixProblem } from '../adoption.ts';

export type StepState = 'empty' | 'draft' | 'complete';
// One thing a step still needs. `missing` holds the same messages as plain text; a need also names
// the records behind the message, so a screen can list them and offer the fix beside each one.
export type NeedKind = 'task' | 'impact' | 'role' | 'cell' | 'target' | 'cohort' | 'gap' | 'objective' | 'intervention';
export interface NeedItem { kind: NeedKind; id: string; label: string; roleId?: string; domainId?: string }
export interface Need {
  code: string;
  message: string;
  items: NeedItem[];
  // "Add the first one" messages. A screen can leave them out when another need names its items.
  general: boolean;
}
export interface StepStatus { step: StepDef; state: StepState; missing: string[]; needs: Need[] }

const text = (s: string | undefined | null) => !!s && s.trim().length > 0;

const or = (s: string | undefined | null, fallback: string) => text(s) ? s!.trim() : fallback;

function gate(n: number, i: Initiative, solution: Solution | undefined, domainIds?: string[]): { started: boolean; missing: string[]; needs: Need[] } {
  const miss: string[] = [];
  const needs: Need[] = [];
  // code: a stable name for the message. items: the records it is about, when it is about some.
  const need = (ok: boolean, message: string, code = 'start', items: NeedItem[] = []) => { if (!ok) { miss.push(message); needs.push({ code, message, items, general: code === 'start' }); } };
  const roleName = (id: string) => or(i.roles.find(r => r.id === id)?.name, 'Unnamed role');
  const taskItem = (t: Initiative['tasks'][number]): NeedItem => ({ kind: 'task', id: t.id, label: or(t.name, 'Unnamed task') });
  const objItem = (o: Initiative['objectives'][number]): NeedItem => ({ kind: 'objective', id: o.id, label: or(o.action, 'Unwritten objective'), roleId: o.roleId, domainId: o.domainId });
  switch (n) {
    case 1:
      need(!!solution, 'Choose an AI solution.');
      if (solution) need(text(solution.name) && text(solution.sector) && text(solution.purpose), 'The solution needs a name, sector and purpose.', 'profile');
      return { started: !!solution, missing: miss, needs };
    case 2:
      need(i.tasks.length > 0, 'Add at least one task the AI solution changes.');
      need(i.tasks.every(t => text(t.name)), 'Every task needs a name.', 'taskName', i.tasks.filter(t => !text(t.name)).map(taskItem));
      need(i.tasks.every(t => text(t.provenance.source) || t.provenance.validation === 'provisional'), 'Every task needs a source, or to be marked provisional.', 'taskSource', i.tasks.filter(t => !text(t.provenance.source) && t.provenance.validation !== 'provisional').map(taskItem));
      return { started: i.tasks.length > 0, missing: miss, needs };
    case 3:
      need(i.impacts.length > 0, 'Record at least one change impact.');
      need(i.impacts.every(x => text(x.provenance.source)), 'Every change impact needs a source and a validation status.', 'impactSource', i.impacts.filter(x => !text(x.provenance.source)).map(x => ({ kind: 'impact', id: x.id, label: or(x.description, 'Undescribed impact') })));
      return { started: i.impacts.length > 0, missing: miss, needs };
    case 4:
      need(i.roles.length > 0, 'Add at least one affected role.');
      need(i.roles.every(r => r.taskLinks.length > 0), 'Every role needs at least one linked task.', 'roleTasks', i.roles.filter(r => r.taskLinks.length === 0).map(r => ({ kind: 'role', id: r.id, label: or(r.name, 'Unnamed role') })));
      return { started: i.roles.length > 0, missing: miss, needs };
    case 5: {
      need(i.targets.length > 0, 'Set target capabilities for each role.');
      // Every role is placed on every domain in use: a level, or a decision that it is not required.
      const holes = domainIds ? i.roles.reduce((n, r) => n + domainIds.filter(d => !i.targets.some(t => t.roleId === r.id && t.domainId === d)).length, 0) : 0;
      need(i.roles.every(r => i.targets.some(t => t.roleId === r.id)), 'Every role needs its targets set.', 'roleTargets', i.roles.filter(r => !i.targets.some(t => t.roleId === r.id)).map(r => ({ kind: 'role', id: r.id, label: or(r.name, 'Unnamed role'), roleId: r.id })));
      if (i.targets.length > 0 && holes > 0) need(false, `${holes} cell${holes === 1 ? ' is' : 's are'} not set. Give every role a level on every domain, or mark it Not required.`, 'cells',
        i.roles.flatMap(r => (domainIds ?? []).filter(d => !i.targets.some(t => t.roleId === r.id && t.domainId === d)).map(d => ({ kind: 'cell' as const, id: `${r.id}:${d}`, label: or(r.name, 'Unnamed role'), roleId: r.id, domainId: d }))));
      need(i.targets.every(t => t.confirmed), 'Confirm each target, or mark the domain as not required.', 'confirm', i.targets.filter(t => !t.confirmed).map(t => ({ kind: 'target', id: t.id, label: roleName(t.roleId), roleId: t.roleId, domainId: t.domainId })));
      return { started: i.targets.length > 0, missing: miss, needs };
    }
    case 6: {
      const required = i.targets.filter(t => t.level !== 'excluded');
      need(required.length > 0 && required.every(t => i.evidence.some(e => e.roleId === t.roleId && e.domainId === t.domainId)), 'Record the current level for every target, or record it as Unknown.', 'current',
        required.filter(t => !i.evidence.some(e => e.roleId === t.roleId && e.domainId === t.domainId)).map(t => ({ kind: 'cell', id: `${t.roleId}:${t.domainId}`, label: roleName(t.roleId), roleId: t.roleId, domainId: t.domainId })));
      return { started: i.evidence.length > 0, missing: miss, needs };
    }
    case 7:
      need(i.roles.length > 0 && i.roles.every(r => i.cohorts.some(c => c.roleId === r.id)), 'Record an adoption cohort for each role. Unassessed is a valid answer.', 'roleCohort', i.roles.filter(r => !i.cohorts.some(c => c.roleId === r.id)).map(r => ({ kind: 'role', id: r.id, label: or(r.name, 'Unnamed role'), roleId: r.id })));
      need(i.cohorts.every(c => (c.segment === 'unassessed' && !hasMix(c)) || text(c.evidence)), 'A cohort with a persona mix needs the evidence behind it.', 'cohortEvidence', i.cohorts.filter(c => !((c.segment === 'unassessed' && !hasMix(c)) || text(c.evidence))).map(c => ({ kind: 'cohort', id: c.id, label: or(c.name, 'Unnamed cohort') })));
      need(i.cohorts.every(c => !mixProblem(c.mix)), 'A persona mix must add up to 100%.', 'cohortMix', i.cohorts.filter(c => !!mixProblem(c.mix)).map(c => ({ kind: 'cohort', id: c.id, label: or(c.name, 'Unnamed cohort') })));
      return { started: i.cohorts.length > 0, missing: miss, needs };
    case 8: {
      const uncovered = i.targets.filter(t => {
        const g = capabilityGap(t, i.evidence.find(e => e.roleId === t.roleId && e.domainId === t.domainId));
        return needsLearning(g) && !i.objectives.some(o => o.roleId === t.roleId && o.domainId === t.domainId && text(o.action) && text(o.criterion));
      });
      need(i.objectives.length > 0, 'Write objectives for the capability gaps.');
      need(uncovered.length === 0, `${uncovered.length} capability gap${uncovered.length === 1 ? ' has' : 's have'} no measurable objective.`, 'gaps', uncovered.map(t => ({ kind: 'gap', id: t.id, label: roleName(t.roleId), roleId: t.roleId, domainId: t.domainId })));
      return { started: i.objectives.length > 0, missing: miss, needs };
    }
    case 9: {
      const priority = i.objectives.filter(o => o.priority !== 'standard');
      need(i.interventions.length > 0, 'Choose learning and assessment modes for the objectives.');
      need(priority.every(o => i.interventions.some(x => x.objectiveId === o.id && text(x.assessment))), 'Every priority objective needs a learning mode and an assessment.', 'modes', priority.filter(o => !i.interventions.some(x => x.objectiveId === o.id && text(x.assessment))).map(objItem));
      need(i.interventions.every(x => !x.dapCoverageId || x.fallbackModality), 'A mode that depends on on-screen guidance needs an alternative.', 'alternative', i.interventions.filter(x => x.dapCoverageId && !x.fallbackModality).map(x => ({ kind: 'intervention', id: x.id, label: or(i.objectives.find(o => o.id === x.objectiveId)?.action, 'Unwritten objective') })));
      return { started: i.interventions.length > 0, missing: miss, needs };
    }
    case 10: {
      const planned = new Set(i.interventions.map(x => x.objectiveId));
      const uncovered = [...planned].filter(o => !i.activities.some(a => a.objectiveIds.includes(o)));
      need(i.activities.length > 0, 'Add activities to the catalogue.');
      need(uncovered.length === 0, `${uncovered.length} objective${uncovered.length === 1 ? ' has' : 's have'} no activity.`, 'activities', uncovered.map(id => { const o = i.objectives.find(x => x.id === id); return o ? objItem(o) : { kind: 'objective' as const, id, label: 'An objective that was removed' }; }));
      return { started: i.activities.length > 0, missing: miss, needs };
    }
    case 11: {
      need(i.journeys.length > 0, 'Build a journey.');
      const critical = i.journeys.flatMap(j => validateJourney(j, i.dap).filter(f => f.severity === 'critical'));
      need(critical.length === 0, `${critical.length} journey problem${critical.length === 1 ? '' : 's'} to fix.`, 'journey');
      return { started: i.journeys.length > 0, missing: miss, needs };
    }
    case 12: {
      const high = i.impacts.filter(x => x.severity === 'high' && text(x.barrier));
      need(i.impacts.length > 0, 'Reinforcement is planned against the change impacts. Record them in step 3 first.');
      const open = high.filter(x => !i.reinforcement.some(r => r.impactId === x.id && (text(r.intervention) || text(r.exception))));
      need(open.length === 0, `${open.length} high-priority barrier${open.length === 1 ? ' is' : 's are'} not addressed and ha${open.length === 1 ? 's' : 've'} no recorded exception.`, 'barriers', open.map(x => ({ kind: 'impact', id: x.id, label: x.barrier.trim() })));
      need(i.reinforcement.length > 0 || high.length === 0, 'Plan reinforcement for the barriers.');
      return { started: i.reinforcement.length > 0, missing: miss, needs };
    }
    case 13: {
      const critical = i.objectives.filter(o => o.priority === 'critical');
      const open = critical.filter(o => !i.evidenceDesign.some(e => e.objectiveId === o.id && text(e.rubric) && text(e.collector)));
      need(i.evidenceDesign.length > 0, 'Define the evidence that would demonstrate readiness.');
      need(open.length === 0, `${open.length} critical objective${open.length === 1 ? ' has' : 's have'} no evidence design with an owner.`, 'evidence', open.map(objItem));
      return { started: i.evidenceDesign.length > 0, missing: miss, needs };
    }
    case 14: {
      const last = i.decisions.filter(d => d.kind !== 'exception').at(-1);
      need(last?.kind === 'approved', last?.kind === 'returned' ? 'The design was returned. Resolve the findings and ask for review again.' : 'The design has not been reviewed and approved.', 'review');
      return { started: i.decisions.length > 0, missing: miss, needs };
    }
    default:
      need(i.packages.length > 0, 'Generate the handoff package.');
      return { started: i.packages.length > 0, missing: miss, needs };
  }
}

// domainIds: the domains in use in the initiative's taxonomy. Without them the architecture is only
// checked for having a target per role.
export function stepStatuses(i: Initiative, solution: Solution | undefined, domainIds?: string[]): StepStatus[] {
  return STEPS.map(step => {
    const g = gate(step.n, i, solution, domainIds);
    return { step, state: g.missing.length === 0 ? 'complete' : g.started ? 'draft' : 'empty', missing: g.missing, needs: g.needs };
  });
}

export interface Blocker { kind: 'needsReview' | 'dap' | 'journey'; message: string; step: number }
export interface Progress {
  steps: StepStatus[];
  completeCount: number;
  // The first step whose gate does not pass, or null when everything is complete.
  current: StepStatus | null;
  nextAction: string;
  blockers: Blocker[];
}

export function progress(i: Initiative, solution: Solution | undefined, domainIds?: string[]): Progress {
  const steps = stepStatuses(i, solution, domainIds);
  const current = steps.find(s => s.state !== 'complete') ?? null;
  const blockers: Blocker[] = [];

  const review = needsReview(i);
  if (review.length) blockers.push({ kind: 'needsReview', step: 14, message: `${review.length} item${review.length === 1 ? ' needs' : 's need'} review after an earlier decision changed.` });

  for (const j of i.journeys) {
    const blocked = j.nodes.filter(n => dapBlocked(n, i.dap));
    const withFallback = blocked.filter(n => n.fallbackNodeId).length;
    if (blocked.length) blockers.push({ kind: 'dap', step: 11, message: `${j.title}: ${blocked.length} activit${blocked.length === 1 ? 'y is' : 'ies are'} blocked by on-screen guidance that is not validated (${withFallback} with an alternative in place).` });
    const critical = validateJourney(j, i.dap).filter(f => f.severity === 'critical' && f.code !== 'dapBlockedNoFallback');
    if (critical.length) blockers.push({ kind: 'journey', step: 11, message: `${j.title}: ${critical[0].message}` });
  }

  return {
    steps, current, blockers,
    completeCount: steps.filter(s => s.state === 'complete').length,
    nextAction: current ? current.missing[0] : 'All fifteen steps are complete.'
  };
}
