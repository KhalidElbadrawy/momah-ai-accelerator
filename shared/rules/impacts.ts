// How the change assessment bears on a journey. A change rated high severity on a task should be
// practised, not only explained: the journey of the affected role needs a practice or assessment
// item that works on that task. This is a warning for the designer, decided by these rules alone.
// It never blocks approval, and a person can record that reinforcement is enough.
import type { Activity, ChangeImpact, Id, Initiative, Journey, JourneyNode, Reinforcement, Task } from '../model.ts';

export interface ImpactCover {
  impact: ChangeImpact; task: Task | undefined;
  // Practice or assessment items in the journey that work on the task.
  practised: JourneyNode[];
  // Items that work on the task but only explain it.
  explained: JourneyNode[];
  // Catalogue activities on the task, for this role, that are not in the journey yet. Hands-on ones first.
  candidates: Activity[];
  // The objectives on the task for this role: where a practice scenario can be drafted.
  objectiveIds: Id[];
  reinforcement: Reinforcement[];
  // The reason a person gave for leaving it to reinforcement.
  waiver: string;
  state: 'practised' | 'waived' | 'open';
}
const HANDS_ON = new Set(['lab', 'simulation', 'scenarioAssessment', 'inWorkflowPractice', 'workshop', 'guidedWalkthrough']);
const tasksOf = (init: Initiative, activityId: Id | null | undefined): Set<Id> =>
  new Set((init.activities.find(a => a.id === activityId)?.objectiveIds ?? []).map(id => init.objectives.find(o => o.id === id)?.taskId).filter(Boolean) as Id[]);

// The high-severity changes that concern this journey's role, and how the journey answers each.
export function impactCoverage(init: Initiative, journey: Journey): ImpactCover[] {
  const inJourney = new Set(journey.nodes.map(n => n.activityId));
  return init.impacts.filter(x => x.severity === 'high' && (!x.roleId || x.roleId === journey.roleId)).map(impact => {
    const on = journey.nodes.filter(n => tasksOf(init, n.activityId).has(impact.taskId));
    const practised = on.filter(n => n.kind === 'practice' || n.kind === 'assessment');
    const waiver = (journey.changeWaivers?.[impact.id] ?? '').trim();
    const objectiveIds = init.objectives.filter(o => o.taskId === impact.taskId && o.roleId === journey.roleId).map(o => o.id);
    const candidates = init.activities
      .filter(a => !inJourney.has(a.id) && (a.roleIds.length === 0 || a.roleIds.includes(journey.roleId)) && tasksOf(init, a.id).has(impact.taskId))
      .sort((a, b) => Number(HANDS_ON.has(b.type)) - Number(HANDS_ON.has(a.type)));
    return {
      impact, task: init.tasks.find(t => t.id === impact.taskId), practised, explained: on.filter(n => !practised.includes(n)), candidates, objectiveIds,
      reinforcement: init.reinforcement.filter(r => r.impactId === impact.id && (r.intervention.trim() || r.exception.trim())), waiver,
      state: practised.length ? 'practised' : waiver ? 'waived' : 'open'
    };
  });
}
export const openImpacts = (init: Initiative, journey: Journey): ImpactCover[] => impactCoverage(init, journey).filter(c => c.state === 'open');
// The high-severity changes a journey item answers, for the tag on the item.
export function changesAnswered(init: Initiative, journey: Journey, node: JourneyNode): ChangeImpact[] {
  if (node.kind !== 'practice' && node.kind !== 'assessment') return [];
  const tasks = tasksOf(init, node.activityId);
  return init.impacts.filter(x => x.severity === 'high' && (!x.roleId || x.roleId === journey.roleId) && tasks.has(x.taskId));
}
// Whether an activity is hands-on, and so fits as a practice item.
export const handsOn = (a: Activity): boolean => HANDS_ON.has(a.type);
