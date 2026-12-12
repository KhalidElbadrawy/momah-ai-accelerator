// Five things Rafeeq can draft beyond journeys and narration. Each has a version built by plain
// rules here, so the studio works with AI off, and a brief: the facts from the design that the
// model is given. Nothing in this file calls a model. Every draft is a proposal a person accepts,
// edits or dismisses.
//   1. A practice scenario and questions for an objective.
//   2. A second reading of the design: weak spots, each with its reason. It never blocks approval.
//   3. Arabic for the text a learner reads, confirmed by a person line by line.
//   4. The wording of a support message for a persona the change team has recorded.
//   5. A one-page summary for leadership, built only from what the design holds.
import type { Id, Initiative, Journey, SegmentId, Solution, Taxonomy, TrackSupport } from './model.ts';
import type { Suggestion } from './rafeeq.ts';
import { roleMix, timingName, type AdoptionModel } from './adoption.ts';
import { domainName, levelName } from './taxonomy.ts';
import { capabilityGap } from './rules/gap.ts';
import { journeyDuration } from './rules/graph.ts';
import { progress } from './rules/gates.ts';
import { standingApproval } from './rules/changes.ts';

const text = (s: string | undefined | null) => (s ?? '').trim();
const str = { type: 'string' } as const;
const list = { type: 'array', items: str } as const;
const obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const sentence = (s: string) => { const t = text(s); return !t ? '' : /[.!?]$/.test(t) ? t : `${t}.`; };

// ---------- 1. Practice scenarios ----------
export interface ScenarioDraft { title: string; situation: string; questions: { prompt: string; lookFor: string }[] }
export const SCENARIO_SCHEMA = obj({ title: str, situation: str, questions: { type: 'array', items: obj({ prompt: str, lookFor: str }) }, rationale: str, assumptions: list });

export function scenarioBrief(init: Initiative, objectiveId: Id, taxonomy: Taxonomy) {
  const o = init.objectives.find(x => x.id === objectiveId);
  const task = o && init.tasks.find(t => t.id === o.taskId), role = o && init.roles.find(r => r.id === o.roleId);
  if (!o || !task || !role) return null;
  const target = init.targets.find(t => t.roleId === o.roleId && t.domainId === o.domainId);
  return {
    role: { name: role.name, function: role.function },
    objective: { theLearnerWillBeAbleTo: o.action, measuredBy: o.criterion, priority: o.priority, mandatory: o.mandatory, capabilityDomain: domainName(taxonomy, o.domainId), targetLevel: target ? levelName(taxonomy, target.level) : null },
    task: { process: task.process, name: task.name, howItIsDoneWithTheSolution: task.futureState, aiTouchpoint: task.aiTouchpoint, humanCheckpoint: task.humanCheckpoint, exception: task.exception, expectedOutcome: task.expectedOutcome }
  };
}

export function ruleScenario(init: Initiative, objectiveId: Id): Suggestion<ScenarioDraft> | null {
  const o = init.objectives.find(x => x.id === objectiveId);
  const task = o && init.tasks.find(t => t.id === o.taskId), role = o && init.roles.find(r => r.id === o.roleId);
  if (!o || !task || !role) return null;
  const ai = text(task.aiTouchpoint), check = text(task.humanCheckpoint), exc = text(task.exception);
  const situation = [
    `You are a ${role.name} working on “${task.name}”.`,
    sentence(task.futureState),
    ai ? `At this step the AI solution does this: ${sentence(ai)}` : '',
    exc ? `In this case something is different: ${sentence(exc)}` : 'In this case the output looks plausible, and you have to decide whether to rely on it.'
  ].filter(Boolean).join(' ');
  const questions = [
    ai ? { prompt: 'What does the AI solution do at this step, and what stays with you?', lookFor: `Separates the AI's part (${ai}) from the person's part${check ? ` (${check})` : ''}.` } : null,
    check ? { prompt: 'Before you rely on the output, what do you check, and how?', lookFor: sentence(check) } : null,
    exc ? { prompt: 'What tells you this case is an exception, and what do you do next?', lookFor: `Recognises the exception (${exc}) and follows the agreed route instead of accepting the output.` } : null,
    { prompt: `Show how you would ${text(o.action).replace(/^to\s+/i, '').replace(/[.]$/, '') || 'carry out the task'}.`, lookFor: sentence(o.criterion) || 'No criterion is recorded for this objective yet. Add one so the answer can be judged.' }
  ].filter(Boolean) as ScenarioDraft['questions'];
  const missing = [!ai && 'the AI touchpoint', !check && 'the human checkpoint', !exc && 'the exception', !text(o.criterion) && 'the objective’s criterion'].filter(Boolean) as string[];
  return {
    source: 'rules',
    value: { title: `Practice: ${task.name}`, situation, questions },
    rationale: 'A standard scenario built from what the task records: where the AI acts, where a person checks, and the exception. It sets no pass mark.',
    assumptions: missing.length ? [`The task does not record ${missing.join(', ')}, so no question was written for ${missing.length === 1 ? 'it' : 'them'}.`] : [],
    basedOn: ['The task’s AI touchpoint, human checkpoint and exception', 'The objective and its criterion']
  };
}
export function tidyScenario(v: ScenarioDraft): ScenarioDraft {
  return {
    title: text(v.title).slice(0, 160), situation: text(v.situation).slice(0, 1500),
    questions: (v.questions ?? []).map(q => ({ prompt: text(q.prompt).slice(0, 400), lookFor: text(q.lookFor).slice(0, 600) })).filter(q => q.prompt).slice(0, 6)
  };
}

// ---------- 2. A second reading of the design ----------
export interface CritiqueNote { step: number; title: string; why: string; suggestion: string }
export interface Critique { source: 'ai' | 'rules'; model?: string; notes: CritiqueNote[]; note?: string }
export const CRITIQUE_SCHEMA = obj({ notes: { type: 'array', items: obj({ step: { type: 'integer' }, title: str, why: str, suggestion: str }) } });

const short = (s: string, max = 90) => { const t = text(s); return t.length > max ? `${t.slice(0, max - 1)}…` : t; };
const names = (items: string[], max = 3) => items.length <= max ? items.map(x => `“${short(x, 60)}”`).join(', ') : `${items.slice(0, max).map(x => `“${short(x, 60)}”`).join(', ')} and ${items.length - max} more`;

// Checks that go beyond "is the step complete": places where a complete design is still thin.
export function ruleCritique(init: Initiative): CritiqueNote[] {
  const out: CritiqueNote[] = [];
  const noCheck = init.tasks.filter(t => text(t.aiTouchpoint) && !text(t.humanCheckpoint));
  if (noCheck.length) out.push({ step: 2, title: `${n(noCheck.length, 'task has', 'tasks have')} AI output and no human checkpoint`, why: `${names(noCheck.map(t => t.name))}: the AI acts, and nothing records where a person checks the result. Learners cannot be taught a check that is not defined.`, suggestion: 'Record the human checkpoint for each, or state that none is needed and why.' });
  const noExc = init.tasks.filter(t => text(t.aiTouchpoint) && !text(t.exception));
  if (noExc.length) out.push({ step: 2, title: `${n(noExc.length, 'task records', 'tasks record')} no exception`, why: `${names(noExc.map(t => t.name))}: there is no case recorded where the AI output should not be used. Practice then covers only the easy path.`, suggestion: 'Record the most likely exception for each task.' });

  // A high-severity change with nothing in the affected role's journey that works on its task.
  const taskOfActivity = (activityId: Id | null | undefined) => new Set((init.activities.find(a => a.id === activityId)?.objectiveIds ?? []).map(id => init.objectives.find(o => o.id === id)?.taskId));
  const uncovered = init.impacts.filter(x => x.severity === 'high').filter(x => {
    const journeys = init.journeys.filter(j => !x.roleId || j.roleId === x.roleId);
    return journeys.length > 0 && !journeys.some(j => j.nodes.some(nd => taskOfActivity(nd.activityId).has(x.taskId)));
  });
  if (uncovered.length) out.push({ step: 11, title: `${n(uncovered.length, 'high-severity change is', 'high-severity changes are')} not practised in a journey`, why: `${names(uncovered.map(x => x.description))}: the change assessment rates ${uncovered.length === 1 ? 'this' : 'these'} high, and no item in the affected role's journey works on that task.`, suggestion: 'Add an activity on the task to the journey, or record why reinforcement alone is enough.' });

  const noCrit = init.objectives.filter(o => text(o.action) && text(o.criterion).length < 15);
  if (noCrit.length) out.push({ step: 8, title: `${n(noCrit.length, 'objective has', 'objectives have')} a thin criterion`, why: `${names(noCrit.map(o => o.action))}: the “measured by” text is missing or only a few words, so an assessor cannot tell achieved from not achieved.`, suggestion: 'Say what is observed, on what, and how well.' });

  const unassessed = init.objectives.filter(o => o.mandatory && !init.journeys.some(j => j.nodes.some(nd => nd.kind === 'assessment' && (init.activities.find(a => a.id === nd.activityId)?.objectiveIds ?? []).includes(o.id))));
  if (unassessed.length && init.journeys.length) out.push({ step: 11, title: `${n(unassessed.length, 'mandatory objective is', 'mandatory objectives are')} never assessed in a journey`, why: `${names(unassessed.map(o => o.action))}: the journey teaches ${unassessed.length === 1 ? 'it' : 'them'}, and no assessment item checks ${unassessed.length === 1 ? 'it' : 'them'}.`, suggestion: 'Add an assessment item for each, or make the objective optional.' });

  const noJourney = init.roles.filter(r => init.objectives.some(o => o.roleId === r.id) && !init.journeys.some(j => j.roleId === r.id));
  if (noJourney.length) out.push({ step: 11, title: `${n(noJourney.length, 'role has', 'roles have')} objectives and no journey`, why: `${names(noJourney.map(r => r.name))}: objectives are written, and nothing arranges the learning for ${noJourney.length === 1 ? 'this role' : 'these roles'}.`, suggestion: 'Draft a journey for each role.' });

  const blind = init.journeys.filter(j => (j.tracks ?? []).some(t => t.supports.length > 0) && !roleMix(init, j.roleId));
  if (blind.length) out.push({ step: 7, title: `Support tracks rest on no adoption evidence`, why: `${names(blind.map(j => j.title))}: support is planned by persona, and no persona mix is recorded for the role's cohorts.`, suggestion: 'Record the mix from the change team, or keep the tracks as a plan to confirm.' });

  const unknown = init.targets.filter(t => t.level !== 'excluded' && capabilityGap(t, init.evidence.find(e => e.roleId === t.roleId && e.domainId === t.domainId)).kind === 'unknown');
  const required = init.targets.filter(t => t.level !== 'excluded').length;
  if (required > 0 && unknown.length / required > 0.5) out.push({ step: 6, title: `Current capability is unknown for ${unknown.length} of ${required} targets`, why: 'More than half of the design is sized without knowing where people are now, so the depth of learning is a guess.', suggestion: 'Run the diagnostic for the roles with the most unknowns before the journeys are finalised.' });
  return out;
}

// What the model reads for a second opinion: the whole design, compact, with ids left out.
export function critiqueBrief(init: Initiative, taxonomy: Taxonomy, solution?: Solution) {
  const role = (id: Id | null) => init.roles.find(r => r.id === id)?.name ?? null;
  const task = (id: Id) => init.tasks.find(t => t.id === id)?.name ?? null;
  const p = progress(init, solution);
  return {
    solution: solution ? { name: solution.name, description: solution.purpose, status: solution.status } : null,
    tasks: init.tasks.map(t => ({ process: t.process, name: t.name, withTheSolution: t.futureState, aiTouchpoint: t.aiTouchpoint, humanCheckpoint: t.humanCheckpoint, exception: t.exception, expectedOutcome: t.expectedOutcome })),
    changeImpacts: init.impacts.map(x => ({ task: task(x.taskId), role: role(x.roleId), description: x.description, severity: x.severity, barrier: x.barrier })),
    roles: init.roles.map(r => ({
      name: r.name, tasks: r.taskLinks.map(l => task(l.taskId)),
      capability: init.targets.filter(t => t.roleId === r.id && t.level !== 'excluded').map(t => { const e = init.evidence.find(x => x.roleId === r.id && x.domainId === t.domainId); return { domain: domainName(taxonomy, t.domainId), target: levelName(taxonomy, t.level), current: !e || e.current === 'unknown' ? 'Unknown' : levelName(taxonomy, e.current) }; })
    })),
    adoptionCohorts: init.cohorts.map(c => ({ role: role(c.roleId), name: c.name, mix: c.mix ?? 'not assessed', supportNeed: c.supportNeed })),
    objectives: init.objectives.map(o => ({ role: role(o.roleId), task: task(o.taskId), domain: domainName(taxonomy, o.domainId), action: o.action, measuredBy: o.criterion, priority: o.priority, mandatory: o.mandatory })),
    activities: init.activities.map(a => ({ title: a.title, type: a.type, objectives: a.objectiveIds.map(id => short(init.objectives.find(o => o.id === id)?.action ?? '', 70)) })),
    journeys: init.journeys.map(j => { const node = new Map(j.nodes.map(x => [x.id, x])); return { title: j.title, role: role(j.roleId), minutes: journeyDuration(j), milestones: j.milestones.map(m => ({ title: m.title, outcome: m.outcome, items: m.modules.flatMap(mod => mod.nodeIds.map(id => node.get(id)).filter(Boolean).map(x => ({ title: x!.title, kind: x!.kind, mandatory: x!.mandatory }))) })), supportTracks: (j.tracks ?? []).map(t => ({ persona: t.segment, supports: t.supports.map(s => s.title) })) }; }),
    reinforcement: init.reinforcement.map(r => ({ barrier: short(init.impacts.find(x => x.id === r.impactId)?.barrier ?? '', 120), action: r.intervention, exception: r.exception, owner: r.owner, timing: r.timing, indicator: r.indicator })),
    readinessEvidence: init.evidenceDesign,
    openSteps: p.steps.filter(s => s.state !== 'complete').map(s => ({ step: s.step.n, title: s.step.title, missing: s.missing })),
    alreadyFlaggedByTheStudio: ruleCritique(init).map(x => x.title)
  };
}
export function tidyCritique(notes: CritiqueNote[]): CritiqueNote[] {
  return (notes ?? []).map(x => ({ step: Math.round(Number(x.step)), title: text(x.title).slice(0, 160), why: text(x.why).slice(0, 700), suggestion: text(x.suggestion).slice(0, 400) }))
    .filter(x => x.step >= 1 && x.step <= 13 && x.title && x.why).slice(0, 8);
}

// ---------- 3. Arabic for the text a learner reads ----------
export interface ArabicSlot { key: string; group: string; label: string; en: string; long: boolean }
export type ArabicState = 'missing' | 'draft' | 'stale' | 'confirmed';
// Every piece of learner-facing text in a journey, with a stable key for where it belongs.
export function arabicSlots(j: Journey): ArabicSlot[] {
  const out: ArabicSlot[] = [];
  const add = (key: string, group: string, label: string, en: string | undefined, long = false) => { if (text(en)) out.push({ key, group, label, en: text(en), long }); };
  add('title', 'Journey', 'Title', j.title);
  add('outcomes', 'Journey', 'Outcomes', j.outcomes, true);
  add('welcome', 'Journey', 'Welcome narration', j.welcome, true);
  const node = new Map(j.nodes.map(x => [x.id, x]));
  j.milestones.forEach((m, i) => {
    const g = `Milestone ${i + 1}`;
    add(`m:${m.id}:title`, g, 'Title', m.title);
    add(`m:${m.id}:outcome`, g, 'Outcome', m.outcome, true);
    add(`m:${m.id}:narration`, g, 'Narration', m.narration, true);
    m.modules.forEach(mod => { add(`d:${mod.id}:title`, g, 'Module', mod.title); mod.nodeIds.forEach(id => add(`n:${id}:title`, g, 'Item', node.get(id)?.title)); });
  });
  (j.tracks ?? []).forEach(t => t.supports.forEach(s => { add(`s:${s.id}:title`, 'Support', 'Support', s.title); add(`s:${s.id}:message`, 'Support', 'Message', s.message, true); }));
  return out;
}
export function arabicState(j: Journey, slot: ArabicSlot): ArabicState {
  const a = j.arabic?.[slot.key];
  if (!a || !text(a.ar)) return 'missing';
  if (a.en !== slot.en) return 'stale';
  return a.confirmed ? 'confirmed' : 'draft';
}
export function arabicCount(j: Journey) {
  const c = { total: 0, missing: 0, draft: 0, stale: 0, confirmed: 0 };
  for (const s of arabicSlots(j)) { c.total++; c[arabicState(j, s)]++; }
  return c;
}
// What goes into the manifest and the learner preview: only Arabic a person has confirmed, for the English as it is now.
export function confirmedArabic(j: Journey): Record<string, string> {
  return Object.fromEntries(arabicSlots(j).filter(s => arabicState(j, s) === 'confirmed').map(s => [s.key, j.arabic![s.key].ar]));
}
// Arabic left over for text that no longer exists is dropped when the journey is saved from the panel.
export function pruneArabic(j: Journey): void {
  if (!j.arabic) return;
  const keys = new Set(arabicSlots(j).map(s => s.key));
  for (const k of Object.keys(j.arabic)) if (!keys.has(k)) delete j.arabic[k];
}
export const ARABIC_SCHEMA = obj({ items: { type: 'array', items: obj({ key: str, ar: str }) } });
export const MAX_ARABIC_SLOTS = 80;

// ---------- 4. Support messages for a persona ----------
export const MESSAGE_SCHEMA = obj({ message: str, rationale: str });
// Rafeeq drafts wording only for a persona the change team has found among the role's cohorts.
// It never places anyone in a persona. Returns the reason when it will not draft.
export function messageBlocked(init: Initiative, j: Journey, segment: SegmentId, model: AdoptionModel): string | null {
  const mix = roleMix(init, j.roleId);
  const who = model.personas[segment].name;
  if (!mix) return `No persona mix is recorded for this role's cohorts, so Rafeeq does not draft wording for ${who}. Write it yourself, or record the mix in “Adoption needs” first.`;
  if (!((mix[segment] ?? 0) > 0)) return `The recorded mix for this role has no ${who}, so Rafeeq does not draft wording for them. Write it yourself if you still want this support.`;
  return null;
}
export function ruleMessage(j: Journey, s: TrackSupport): string {
  const when = timingName(j, s.timing);
  const what = text(s.title) || 'Extra support';
  return [`${what}${text(s.format) ? ` (${text(s.format).toLowerCase()})` : ''} is available to you ${when.charAt(0).toLowerCase()}${when.slice(1)}.`, sentence(s.note), 'It is optional and sits beside your journey. It does not change what you need to complete.'].filter(Boolean).join(' ');
}
export function messageBrief(j: Journey, segment: SegmentId, s: TrackSupport, model: AdoptionModel, focus: string) {
  const p = model.personas[segment];
  return { journey: { title: j.title, audience: j.audience }, persona: { name: p.name, who: p.who, whatHelps: p.helps, whatBackfires: p.backfires }, trackFocus: focus, support: { what: s.title, format: s.format, when: timingName(j, s.timing), note: s.note } };
}

// ---------- 5. A one-page summary for leadership ----------
export const BRIEF_SCHEMA = obj({ text: str, rationale: str });
// The facts a summary may use. The rule-based summary and the model both work from this and nothing else.
export function briefFacts(init: Initiative, solution?: Solution) {
  const steps = progress(init, solution).steps.filter(s => s.step.n <= 13);
  const required = init.targets.filter(t => t.level !== 'excluded');
  const gaps = required.map(t => capabilityGap(t, init.evidence.find(e => e.roleId === t.roleId && e.domainId === t.domainId)));
  const high = init.impacts.filter(x => x.severity === 'high');
  const approval = standingApproval(init);
  return {
    initiative: init.name,
    solution: solution ? { name: solution.name, description: text(solution.purpose) } : null,
    roles: init.roles.map(r => r.name),
    tasksChanged: init.tasks.map(t => t.name),
    changeImpacts: { total: init.impacts.length, high: high.length, highBarriers: high.map(x => (text(x.barrier) || text(x.description)).replace(/[.;]+$/, '')).filter(Boolean).slice(0, 4) },
    capability: { targets: required.length, confirmed: required.filter(t => t.confirmed).length, currentUnknown: gaps.filter(g => g.kind === 'unknown').length, belowTarget: gaps.filter(g => g.kind === 'gap').length, atTarget: gaps.filter(g => g.kind !== 'unknown' && g.kind !== 'gap').length },
    adoption: { cohorts: init.cohorts.length, assessed: init.cohorts.filter(c => roleMixOf(c)).length },
    learning: { objectives: init.objectives.length, mandatoryObjectives: init.objectives.filter(o => o.mandatory).length, activities: init.activities.length, journeys: init.journeys.map(j => ({ title: j.title, role: init.roles.find(r => r.id === j.roleId)?.name ?? '', status: j.status, ...journeyDuration(j), supportTracks: (j.tracks ?? []).filter(t => t.supports.length).length })) },
    reinforcementActions: init.reinforcement.filter(r => text(r.intervention)).length,
    readinessEvidenceDesigned: init.evidenceDesign.length,
    progress: { stepsComplete: steps.filter(s => s.state === 'complete').length, steps: steps.length, open: steps.filter(s => s.state !== 'complete').map(s => s.step.title) },
    approval: approval ? { by: approval.by, at: approval.at.slice(0, 10) } : null
  };
}
const roleMixOf = (c: { mix?: Record<string, number> }) => !!c.mix && Object.values(c.mix).some(v => v > 0);
const hours = (min: number) => min >= 60 ? `${Math.round(min / 6) / 10} hours` : `${min} minutes`;
const and = (items: string[]) => items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

export function ruleBrief(init: Initiative, solution?: Solution): string {
  const f = briefFacts(init, solution);
  const c = f.capability;
  const paras = [
    `Purpose. ${f.initiative} prepares ${f.roles.length ? `${n(f.roles.length, 'role', 'roles')} (${and(f.roles)})` : 'the affected roles'} to work with ${f.solution?.name ?? 'the AI solution'}.${f.solution?.description ? ` ${sentence(f.solution.description)}` : ''}`,
    f.tasksChanged.length ? `What changes. The solution changes ${n(f.tasksChanged.length, 'task', 'tasks')}: ${and(f.tasksChanged.slice(0, 5))}${f.tasksChanged.length > 5 ? ' and others' : ''}. The change assessment records ${n(f.changeImpacts.total, 'impact', 'impacts')}, ${f.changeImpacts.high} of them high severity.${f.changeImpacts.highBarriers.length ? ` The main barriers: ${f.changeImpacts.highBarriers.map(b => short(b, 110)).join('; ')}.` : ''}` : '',
    c.targets ? `Capability. ${n(c.targets, 'target level is', 'target levels are')} set across the roles, ${c.confirmed} confirmed. Current capability is below target for ${c.belowTarget}, at target for ${c.atTarget} and unknown for ${c.currentUnknown}.${c.currentUnknown ? ' Where it is unknown, a diagnostic is recommended before the learning is sized.' : ''}` : '',
    f.learning.journeys.length ? `Learning. ${n(f.learning.objectives, 'objective', 'objectives')} (${f.learning.mandatoryObjectives} mandatory) and ${n(f.learning.activities, 'activity', 'activities')} are arranged into ${n(f.learning.journeys.length, 'journey', 'journeys')}: ${f.learning.journeys.map(j => `${j.title}${j.role ? ` for ${j.role}` : ''}, about ${hours(j.mandatoryMin)} of mandatory learning`).join('; ')}.` : f.learning.objectives ? `Learning. ${n(f.learning.objectives, 'objective is', 'objectives are')} written. No journey is built yet.` : '',
    f.adoption.cohorts ? `Adoption. ${f.adoption.assessed} of ${n(f.adoption.cohorts, 'cohort has', 'cohorts have')} a recorded persona mix. ${n(f.reinforcementActions, 'reinforcement action is', 'reinforcement actions are')} planned against the barriers. Adoption evidence shapes support only; it does not change what anyone must learn.` : '',
    `Readiness. ${f.readinessEvidenceDesigned ? `${n(f.readinessEvidenceDesigned, 'readiness measure is', 'readiness measures are')} designed.` : 'How readiness will be assessed is not designed yet.'} This is a design. It defines how readiness will be assessed and does not report that anyone is ready.`,
    `Status. ${f.progress.stepsComplete} of ${f.progress.steps} design steps before review are complete.${f.progress.open.length ? ` Open: ${and(f.progress.open.slice(0, 4))}${f.progress.open.length > 4 ? ' and others' : ''}.` : ''} ${f.approval ? `The design was approved by ${f.approval.by || 'the reviewer'} on ${f.approval.at}.` : 'The design has not been approved.'}`
  ];
  return paras.filter(Boolean).join('\n\n');
}
