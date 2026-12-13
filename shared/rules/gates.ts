// Step gates. A draft can always be saved with missing data; a step counts as complete only when
// its gate passes. The gates also drive the dashboard: current stage, next action and blockers.
import { STEPS, type Initiative, type Solution, type StepDef } from '../model.ts';
import { capabilityGap, needsLearning } from './gap.ts';
import { dapBlocked, validateJourney } from './graph.ts';
import { needsReview } from './review.ts';
import { hasMix, mixProblem } from '../adoption.ts';

export type StepState = 'empty' | 'draft' | 'complete';
export interface StepStatus { step: StepDef; state: StepState; missing: string[] }

const text = (s: string | undefined | null) => !!s && s.trim().length > 0;

function gate(n: number, i: Initiative, solution: Solution | undefined, domainIds?: string[]): { started: boolean; missing: string[] } {
  const miss: string[] = [];
  const need = (ok: boolean, message: string) => { if (!ok) miss.push(message); };
  switch (n) {
    case 1:
      need(!!solution, 'Choose an AI solution.');
      if (solution) need(text(solution.name) && text(solution.sector) && text(solution.purpose), 'The solution needs a name, sector and purpose.');
      return { started: !!solution, missing: miss };
    case 2:
      need(i.tasks.length > 0, 'Add at least one task the AI solution changes.');
      need(i.tasks.every(t => text(t.name)), 'Every task needs a name.');
      need(i.tasks.every(t => text(t.provenance.source) || t.provenance.validation === 'provisional'), 'Every task needs a source, or to be marked provisional.');
      return { started: i.tasks.length > 0, missing: miss };
    case 3:
      need(i.impacts.length > 0, 'Record at least one change impact.');
      need(i.impacts.every(x => text(x.provenance.source)), 'Every change impact needs a source and a validation status.');
      return { started: i.impacts.length > 0, missing: miss };
    case 4:
      need(i.roles.length > 0, 'Add at least one affected role.');
      need(i.roles.every(r => r.taskLinks.length > 0), 'Every role needs at least one linked task.');
      return { started: i.roles.length > 0, missing: miss };
    case 5: {
      need(i.targets.length > 0, 'Set target capabilities for each role.');
      // Every role is placed on every domain in use: a level, or a decision that it is not required.
      const holes = domainIds ? i.roles.reduce((n, r) => n + domainIds.filter(d => !i.targets.some(t => t.roleId === r.id && t.domainId === d)).length, 0) : 0;
      need(i.roles.every(r => i.targets.some(t => t.roleId === r.id)), 'Every role needs its targets set.');
      if (i.targets.length > 0 && holes > 0) miss.push(`${holes} cell${holes === 1 ? ' is' : 's are'} not set. Give every role a level on every domain, or mark it Not required.`);
      need(i.targets.every(t => t.confirmed), 'Confirm each target, or mark the domain as not required.');
      return { started: i.targets.length > 0, missing: miss };
    }
    case 6: {
      const required = i.targets.filter(t => t.level !== 'excluded');
      need(required.length > 0 && required.every(t => i.evidence.some(e => e.roleId === t.roleId && e.domainId === t.domainId)), 'Record the current level for every target, or record it as Unknown.');
      return { started: i.evidence.length > 0, missing: miss };
    }
    case 7:
      need(i.roles.length > 0 && i.roles.every(r => i.cohorts.some(c => c.roleId === r.id)), 'Record an adoption cohort for each role. Unassessed is a valid answer.');
      need(i.cohorts.every(c => (c.segment === 'unassessed' && !hasMix(c)) || text(c.evidence)), 'A cohort with a persona mix needs the evidence behind it.');
      need(i.cohorts.every(c => !mixProblem(c.mix)), 'A persona mix must add up to 100%.');
      return { started: i.cohorts.length > 0, missing: miss };
    case 8: {
      const uncovered = i.targets.filter(t => {
        const g = capabilityGap(t, i.evidence.find(e => e.roleId === t.roleId && e.domainId === t.domainId));
        return needsLearning(g) && !i.objectives.some(o => o.roleId === t.roleId && o.domainId === t.domainId && text(o.action) && text(o.criterion));
      });
      need(i.objectives.length > 0, 'Write objectives for the capability gaps.');
      need(uncovered.length === 0, `${uncovered.length} capability gap${uncovered.length === 1 ? ' has' : 's have'} no measurable objective.`);
      return { started: i.objectives.length > 0, missing: miss };
    }
    case 9: {
      const priority = i.objectives.filter(o => o.priority !== 'standard');
      need(i.interventions.length > 0, 'Choose learning and assessment modes for the objectives.');
      need(priority.every(o => i.interventions.some(x => x.objectiveId === o.id && text(x.assessment))), 'Every priority objective needs a learning mode and an assessment.');
      need(i.interventions.every(x => !x.dapCoverageId || x.fallbackModality), 'A mode that depends on a DAP overlay needs an alternative.');
      return { started: i.interventions.length > 0, missing: miss };
    }
    case 10: {
      const planned = new Set(i.interventions.map(x => x.objectiveId));
      const uncovered = [...planned].filter(o => !i.activities.some(a => a.objectiveIds.includes(o)));
      need(i.activities.length > 0, 'Add activities to the catalogue.');
      need(uncovered.length === 0, `${uncovered.length} objective${uncovered.length === 1 ? ' has' : 's have'} no activity.`);
      return { started: i.activities.length > 0, missing: miss };
    }
    case 11: {
      need(i.journeys.length > 0, 'Build a journey.');
      const critical = i.journeys.flatMap(j => validateJourney(j, i.dap).filter(f => f.severity === 'critical'));
      need(critical.length === 0, `${critical.length} journey problem${critical.length === 1 ? '' : 's'} to fix.`);
      return { started: i.journeys.length > 0, missing: miss };
    }
    case 12: {
      const high = i.impacts.filter(x => x.severity === 'high' && text(x.barrier));
      const open = high.filter(x => !i.reinforcement.some(r => r.impactId === x.id && (text(r.intervention) || text(r.exception))));
      need(open.length === 0, `${open.length} high-priority barrier${open.length === 1 ? ' is' : 's are'} not addressed and ha${open.length === 1 ? 's' : 've'} no recorded exception.`);
      need(i.reinforcement.length > 0 || high.length === 0, 'Plan reinforcement for the barriers.');
      return { started: i.reinforcement.length > 0, missing: miss };
    }
    case 13: {
      const critical = i.objectives.filter(o => o.priority === 'critical');
      const open = critical.filter(o => !i.evidenceDesign.some(e => e.objectiveId === o.id && text(e.rubric) && text(e.collector)));
      need(i.evidenceDesign.length > 0, 'Define the evidence that would demonstrate readiness.');
      need(open.length === 0, `${open.length} critical objective${open.length === 1 ? ' has' : 's have'} no evidence design with an owner.`);
      return { started: i.evidenceDesign.length > 0, missing: miss };
    }
    case 14: {
      const last = i.decisions.filter(d => d.kind !== 'exception').at(-1);
      need(last?.kind === 'approved', last?.kind === 'returned' ? 'The design was returned. Resolve the findings and ask for review again.' : 'The design has not been reviewed and approved.');
      return { started: i.decisions.length > 0, missing: miss };
    }
    default:
      need(i.packages.length > 0, 'Generate the handoff package.');
      return { started: i.packages.length > 0, missing: miss };
  }
}

// domainIds: the domains in use in the initiative's taxonomy. Without them the architecture is only
// checked for having a target per role.
export function stepStatuses(i: Initiative, solution: Solution | undefined, domainIds?: string[]): StepStatus[] {
  return STEPS.map(step => {
    const g = gate(step.n, i, solution, domainIds);
    return { step, state: g.missing.length === 0 ? 'complete' : g.started ? 'draft' : 'empty', missing: g.missing };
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
    if (blocked.length) blockers.push({ kind: 'dap', step: 11, message: `${j.title}: ${blocked.length} activit${blocked.length === 1 ? 'y is' : 'ies are'} blocked by a DAP dependency (${withFallback} with an alternative in place).` });
    const critical = validateJourney(j, i.dap).filter(f => f.severity === 'critical' && f.code !== 'dapBlockedNoFallback');
    if (critical.length) blockers.push({ kind: 'journey', step: 11, message: `${j.title}: ${critical[0].message}` });
  }

  return {
    steps, current, blockers,
    completeCount: steps.filter(s => s.state === 'complete').length,
    nextAction: current ? current.missing[0] : 'All fifteen steps are complete.'
  };
}
