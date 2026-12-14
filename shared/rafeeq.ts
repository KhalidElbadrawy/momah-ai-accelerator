// Rafeeq, the optional assistant. Everything here is deterministic: the rule-based journey draft
// and narration used when AI is off, the checks applied to any draft before it becomes a journey
// (whoever wrote it), and what Rafeeq points out on a screen. An AI draft is only ever a
// suggestion; these rules decide what is allowed into the design.
import { openImpacts } from './rules/impacts.ts';
import { DAP_MODALITIES, stepPath, type Activity, type Edge, type Initiative, type Journey, type JourneyNode, type Milestone, type Modality, type NodeKind, type Solution, type Taxonomy } from './model.ts';
import { MODALITY_NAMES } from './names.ts';
import { domainName, levelName } from './taxonomy.ts';
import { capabilityGap, needsLearning } from './rules/gap.ts';
import { dapReadiness } from './rules/dap.ts';
import { dapBlocked, validateJourney } from './rules/graph.ts';
import { needsReview } from './rules/review.ts';
import { progress } from './rules/gates.ts';

export const COVER_KEYS: Record<string, string> = {
  'cover-officer': 'a permit desk with documents and a small assistant robot', 'cover-manager': 'oversight dashboards and a quality shield',
  understand: 'a glowing idea above an open book', prepare: 'a checklist beside a workflow', apply: 'hands-on practice on a laptop',
  demonstrate: 'a scorecard with a target and a rosette', reinforce: 'peers talking around a table', microlearning: 'a short lesson on a phone',
  video: 'a video lesson', workshop: 'a workshop room', simulation: 'a branching scenario path', coaching: 'a coaching conversation', walkthrough: 'on-screen guidance', verify: 'a magnifying glass over permit documents with a tick and a flag'
};

export interface DraftItem { activityId: string; title: string; kind: NodeKind; mandatory: boolean }
export interface DraftModule { title: string; mandatory: boolean; items: DraftItem[] }
export interface DraftMilestone { title: string; outcome: string; cover: string; narration: string; modules: DraftModule[] }
export interface JourneyDraft {
  title: string; audience: string; outcomes: string; welcome: string;
  milestones: DraftMilestone[];
  rationale: string; assumptions: string[];
}
export interface Suggestion<T> { source: 'ai' | 'rules'; model?: string; value: T; rationale: string; assumptions: string[]; basedOn: string[] }

// The JSON shape an AI draft must follow.
const str = { type: 'string' }, obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const DRAFT_SCHEMA = obj({
  title: str, audience: str, outcomes: str, welcome: str,
  milestones: { type: 'array', items: obj({
    title: str, outcome: str, cover: { type: 'string', enum: Object.keys(COVER_KEYS) }, narration: str,
    modules: { type: 'array', items: obj({ title: str, mandatory: { type: 'boolean' },
      items: { type: 'array', items: obj({ activityId: str, title: str, kind: { type: 'string', enum: ['activity', 'assessment', 'practice', 'support'] }, mandatory: { type: 'boolean' } }) } }) }
  }) },
  rationale: str, assumptions: { type: 'array', items: str }
});

const activitiesFor = (init: Initiative, roleId: string) => init.activities.filter(a => a.roleIds.length === 0 || a.roleIds.includes(roleId));
const kindOf = (m: Modality): NodeKind => m === 'scenarioAssessment' ? 'assessment' : ['lab', 'simulation', 'guidedWalkthrough', 'inWorkflowPractice'].includes(m) ? 'practice' : ['coaching', 'peerLearning', 'jobAid'].includes(m) ? 'support' : 'activity';

// What the assistant is told about the design. Only what a journey needs; no free-text evidence.
export function journeyBrief(init: Initiative, roleId: string, taxonomy: Taxonomy, solution?: Solution) {
  const role = init.roles.find(r => r.id === roleId);
  const objectives = init.objectives.filter(o => o.roleId === roleId);
  return {
    solution: solution ? { name: solution.name, purpose: solution.purpose } : null,
    role: role ? { name: role.name, function: role.function, tasks: role.taskLinks.map(l => init.tasks.find(t => t.id === l.taskId)?.name).filter(Boolean) } : null,
    capabilityGaps: init.targets.filter(t => t.roleId === roleId && t.level !== 'excluded').map(t => {
      const g = capabilityGap(t, init.evidence.find(e => e.roleId === roleId && e.domainId === t.domainId));
      return { domain: domainName(taxonomy, t.domainId), target: levelName(taxonomy, t.level), current: g.kind === 'unknown' ? 'Unknown' : g.kind === 'notRequired' ? 'Not required' : levelName(taxonomy, g.current), needsLearning: needsLearning(g) };
    }),
    objectives: objectives.map(o => ({ id: o.id, action: o.action, criterion: o.criterion, priority: o.priority, mandatory: o.mandatory, domain: domainName(taxonomy, o.domainId) })),
    activities: activitiesFor(init, roleId).map(a => {
      const dap = DAP_MODALITIES.includes(a.type);
      const task = objectives.find(o => a.objectiveIds.includes(o.id))?.taskId;
      return { id: a.id, title: a.title, type: MODALITY_NAMES[a.type], level: levelName(taxonomy, a.level), minutes: a.durationMin, objectiveIds: a.objectiveIds,
        ...(dap ? { dapDeliveryReady: dapReadiness(init.dap.find(d => d.taskId === task)).deliveryReady } : {}) };
    }),
    covers: COVER_KEYS
  };
}

// The rule-based draft: the catalogue's activities for the role, arranged by the kind of learning.
const STAGES: { title: string; cover: string; outcome: string; types: Modality[] }[] = [
  { title: 'Understand', cover: 'understand', outcome: 'Knows what the AI solution does and how to use it responsibly.', types: ['elearning', 'microlearning', 'video'] },
  { title: 'Prepare', cover: 'prepare', outcome: 'Has seen the new way of working and knows where a person must check.', types: ['workshop', 'jobAid'] },
  { title: 'Apply', cover: 'apply', outcome: 'Can carry out the task in a safe environment.', types: ['lab', 'simulation', 'guidedWalkthrough', 'inWorkflowPractice'] },
  { title: 'Demonstrate', cover: 'demonstrate', outcome: 'Shows the capability against a rubric.', types: ['scenarioAssessment'] },
  { title: 'Reinforce', cover: 'reinforce', outcome: 'Keeps the practice going on the job.', types: ['coaching', 'peerLearning'] }
];
export function ruleNarration(journeyTitle: string, ms: { title: string; outcome: string } | null, count = 0): string {
  if (!ms) return `Welcome to ${journeyTitle}. Over ${count} milestone${count === 1 ? '' : 's'} you will learn the new way of working, practise it safely and show what you can do. Let's begin.`;
  const goal = ms.outcome.trim().replace(/\.$/, '');
  return `This milestone is called ${ms.title}.${goal ? ` By the end of it, the aim is this: ${goal.charAt(0).toLowerCase()}${goal.slice(1)}.` : ''} Take each item in order, and use the support items whenever you need them.`;
}
export function ruleDraft(init: Initiative, roleId: string): Suggestion<JourneyDraft> {
  const role = init.roles.find(r => r.id === roleId);
  const acts = activitiesFor(init, roleId);
  const mandatoryObj = new Set(init.objectives.filter(o => o.mandatory).map(o => o.id));
  const title = `${role?.name ?? 'Role'}: learning journey`;
  const milestones: DraftMilestone[] = STAGES.map(s => {
    const items: DraftItem[] = acts.filter(a => s.types.includes(a.type)).map(a => {
      const kind = kindOf(a.type);
      return { activityId: a.id, title: a.title, kind, mandatory: kind !== 'support' && !DAP_MODALITIES.includes(a.type) && a.objectiveIds.some(o => mandatoryObj.has(o)) };
    });
    return { title: s.title, outcome: s.outcome, cover: s.cover, narration: ruleNarration(title, s), modules: items.length ? [{ title: s.title, mandatory: items.some(i => i.mandatory), items }] : [] };
  }).filter(m => m.modules.length > 0);
  return {
    source: 'rules',
    value: { title, audience: role?.name ?? '', outcomes: init.objectives.filter(o => o.roleId === roleId && o.priority === 'critical').map(o => o.action).join(' ') , welcome: ruleNarration(title, null, milestones.length), milestones, rationale: '', assumptions: [] },
    rationale: 'Activities from the catalogue for this role are placed by their type: self-paced learning first, then demonstrations and job aids, hands-on practice, assessment, and reinforcement last. An item is mandatory when it serves a mandatory objective; support items and items that depend on on-screen guidance are optional.',
    assumptions: ['The order inside a milestone follows the catalogue.', 'Every mandatory item opens after the mandatory item before it.'],
    basedOn: [`${acts.length} activit${acts.length === 1 ? 'y' : 'ies'} in the catalogue for this role`, `${mandatoryObj.size} mandatory objective${mandatoryObj.size === 1 ? '' : 's'}`]
  };
}

// Turns a draft into a journey. Applies to every draft, AI or rule-based: unknown activities are
// dropped, DAP dependencies come from the register, and links are rebuilt by rule.
export function draftToJourney(init: Initiative, draft: JourneyDraft, roleId: string, makeId: (prefix: string) => string): { journey: Journey; dropped: string[] } {
  const byId = new Map(init.activities.map(a => [a.id, a]));
  const dropped: string[] = [], nodes: JourneyNode[] = [], used = new Set<string>();
  const acts = new Map<string, Activity>();
  const milestones: Milestone[] = draft.milestones.map(m => ({
    id: makeId('ms'), title: m.title.trim() || 'Milestone', outcome: m.outcome.trim(), cover: m.cover in COVER_KEYS ? m.cover : undefined, narration: m.narration.trim() || undefined,
    modules: m.modules.map(mod => {
      const nodeIds: string[] = [];
      for (const it of mod.items) {
        const a = byId.get(it.activityId);
        if (!a || used.has(a.id)) { dropped.push(it.title || it.activityId); continue; }
        used.add(a.id);
        const kind: NodeKind = ['activity', 'assessment', 'practice', 'support'].includes(it.kind) ? it.kind : kindOf(a.type);
        const dap = DAP_MODALITIES.includes(a.type);
        const taskId = init.objectives.find(o => a.objectiveIds.includes(o.id))?.taskId;
        const iv = init.interventions.find(x => a.objectiveIds.includes(x.objectiveId) && x.assessment.trim());
        const id = makeId('n');
        nodes.push({ id, kind, title: a.title, activityId: a.id, mandatory: dap ? false : !!it.mandatory, durationMin: a.durationMin,
          assessment: kind === 'assessment' ? { rubric: iv?.assessment ?? '', passThreshold: '', attempts: 2, remediationNodeId: null } : null,
          dapCoverageId: dap ? init.dap.find(d => d.taskId === taskId)?.id ?? null : null, fallbackNodeId: null, evidence: '' });
        acts.set(id, a); nodeIds.push(id);
      }
      return { id: makeId('mod'), title: mod.title.trim() || 'Module', objectiveIds: [...new Set(nodeIds.flatMap(n => acts.get(n)!.objectiveIds))], mandatory: !!mod.mandatory, nodeIds };
    }).filter(mod => mod.nodeIds.length > 0)
  })).filter(m => m.modules.length > 0);
  // A DAP-dependent item gets, as its alternative, another item that serves one of the same objectives.
  for (const n of nodes) if (n.dapCoverageId || DAP_MODALITIES.includes(acts.get(n.id)!.type)) {
    const mine = acts.get(n.id)!.objectiveIds;
    n.fallbackNodeId = nodes.find(o => o.id !== n.id && !DAP_MODALITIES.includes(acts.get(o.id)!.type) && o.kind !== 'support' && acts.get(o.id)!.objectiveIds.some(x => mine.includes(x)))?.id ?? null;
  }
  const edges: Edge[] = [];
  const chain = nodes.filter(n => n.mandatory);
  chain.forEach((n, i) => { if (i > 0) edges.push({ id: makeId('e'), from: chain[i - 1].id, to: n.id, kind: 'prerequisite', condition: { type: chain[i - 1].kind === 'assessment' ? 'passed' : 'completed' } }); });
  return {
    dropped,
    journey: { id: makeId('j'), title: draft.title.trim() || 'Learning journey', roleId, audience: draft.audience.trim(), outcomes: draft.outcomes.trim(), language: 'English', version: 1, status: 'draft',
      cover: milestones[0]?.cover, welcome: draft.welcome.trim() || undefined, milestones, nodes, edges }
  };
}

// What Rafeeq points out for an initiative. Each line says which rule it comes from, in plain words.
// id names the point so a person can mark it "Noted"; pages are the screens the point is about,
// besides the one its link opens.
export interface Observation { id: string; text: string; why: string; to: string; action: string; tone: 'warn' | 'info' | 'ok'; pages?: string[] }
export function observations(init: Initiative, solution: Solution | undefined): Observation[] {
  const out: Observation[] = [], base = `/i/${init.id}`, p = progress(init, solution);
  if (p.current) out.push({ id: `step:${p.current.step.n}`, tone: 'info', text: `Next: step ${p.current.step.n}, ${p.current.step.title}. ${p.current.missing[0]}`, why: 'It is the first step that still has something open.', to: stepPath(init.id, p.current.step.n), action: `Go to step ${p.current.step.n}` });
  const review = needsReview(init).length;
  if (review) out.push({ id: 'review', tone: 'warn', text: `${review} item${review === 1 ? ' needs' : 's need'} review because an earlier decision changed.`, why: 'Each item remembers what it was confirmed against, and asks to be looked at again when that changes.', to: `${base}/review`, action: 'Open the review' });
  for (const j of init.journeys) {
    const waiting = j.nodes.filter(n => dapBlocked(n, init.dap)), covered = waiting.filter(n => n.fallbackNodeId).length;
    if (waiting.length) out.push({ id: `guidance:${j.id}`, tone: 'warn', text: `${j.title}: ${waiting.length} activit${waiting.length === 1 ? 'y is' : 'ies are'} waiting for on-screen guidance that is not ready (${covered} with an alternative in place).`, why: 'A guided walkthrough can be delivered only when the on-screen guidance for that exact task has been checked.', to: `${base}/dap`, action: 'Open guidance readiness', pages: [`${base}/journeys/${j.id}`] });
    const critical = validateJourney(j, init.dap).filter(f => f.severity === 'critical' && f.code !== 'dapBlockedNoFallback');
    if (critical.length) out.push({ id: `journey:${j.id}`, tone: 'warn', text: `${j.title}: ${critical[0].message}`, why: 'The journey checks mark this as a problem to fix before the design review.', to: `${base}/journeys/${j.id}`, action: 'Open the journey' });
  }
  const unknown = init.targets.filter(t => capabilityGap(t, init.evidence.find(e => e.roleId === t.roleId && e.domainId === t.domainId)).kind === 'unknown').length;
  if (unknown) out.push({ id: 'unknown', tone: 'info', text: `The current level is unknown for ${unknown} capabilit${unknown === 1 ? 'y' : 'ies'}. A diagnostic is recommended before assigning learning.`, why: 'With no evidence a current level stays Unknown. It is never counted as the lowest level.', to: `${base}/steps/6`, action: 'Open current capability' });
  const noJourney = init.roles.filter(r => !init.journeys.some(j => j.roleId === r.id) && init.activities.some(a => a.roleIds.includes(r.id)));
  for (const r of noJourney) out.push({ id: `nojourney:${r.id}`, tone: 'info', text: `${r.name} has activities in the catalogue but no journey yet. I can draft one.`, why: 'This role has activities in the catalogue and nothing arranges them yet.', to: `${base}/journeys?draft=${r.id}`, action: 'Draft a journey' });
  for (const j of init.journeys) {
    const open = openImpacts(init, j);
    if (open.length) out.push({ id: `impacts:${j.id}`, tone: 'warn', text: `${open.length} high-severity change${open.length === 1 ? ' is' : 's are'} not practised in “${j.title}”.`, why: 'The change assessment rates it high, and no practice or assessment item in the journey works on that task.', to: `${base}/journeys/${j.id}`, action: 'Open the journey' });
  }
  if (!out.length) out.push({ id: 'ok', tone: 'ok', text: 'Nothing needs attention on this initiative.', why: 'All fifteen steps are complete and nothing is waiting for review.', to: `${base}/summary`, action: 'Open the summary' });
  return out;
}
