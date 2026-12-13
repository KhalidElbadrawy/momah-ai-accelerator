// The authoring engine, as a concept: a team of agents that would build the learning assets from a
// design package. Nothing here runs an agent or produces an asset. What is real is the work plan:
// every asset the design calls for, who in the team would build it, and the delivery standard it
// would have to meet, all worked out from the design by rule.
import type { Initiative, Journey, Modality, SegmentId } from './model.ts';
import { MODALITY_NAMES, NODE_KIND_NAMES } from './names.ts';
import { dapBlocked } from './rules/graph.ts';
import { modeKey, trackKey, type StandardsRecord } from './standards.ts';
import { timingName, type AdoptionModel } from './adoption.ts';

export const CONCEPT_NOTE = 'Conceptual, not functional. The authoring engine does not exist yet: no agent runs, nothing is generated and nothing is sent. The work plan is real and is worked out from this design.';

export const AGENT_IDS = ['producer', 'writer', 'assessor', 'media', 'localiser', 'reviewer'] as const;
export type AgentId = (typeof AGENT_IDS)[number];
export const AGENTS: Record<AgentId, { name: string; does: string; receives: string; produces: string }> = {
  producer: { name: 'Producer', does: 'Plans the work and keeps it moving.', receives: 'The whole design package.', produces: 'The work plan: every asset, its owner, its order and its standard.' },
  writer: { name: 'Learning writer', does: 'Writes what the learner reads, does and is told.', receives: 'Objectives, tasks, the activity catalogue and narration scripts.', produces: 'Storyboards, lesson text, job aids, facilitator and coach guides, support messages.' },
  assessor: { name: 'Assessment designer', does: 'Builds the practice and the tests of capability.', receives: 'Objectives, practice scenarios, rubrics and pass thresholds.', produces: 'Simulations, scenario assessments, questions and scoring guides.' },
  media: { name: 'Media producer', does: 'Makes what is seen and heard.', receives: 'Storyboards, narration scripts and cover references.', produces: 'Video, visuals, short clips and recorded narration.' },
  localiser: { name: 'Arabic localiser', does: 'Makes every asset work in Arabic.', receives: 'Each finished English asset and the Arabic a person has already confirmed.', produces: 'The Arabic version, for a fluent person to confirm.' },
  reviewer: { name: 'Quality reviewer', does: 'Checks each asset before a person sees it.', receives: 'Each asset and the “Accept” part of its delivery standard.', produces: 'A pass, or a list of what does not meet the standard.' }
};
// What each agent is responsible for inside the engine, what it is good at, and where its part ends.
export const AGENT_ROLE: Record<AgentId, { duties: string[]; skills: string[]; limit: string }> = {
  producer: {
    duties: ['Turns the approved design into a work plan: every asset, its owner, its order and its standard.', 'Keeps work moving between desks and spots where it queues up.', 'Tracks what has reached the sign-off desk and what was sent back.'],
    skills: ['Work planning', 'Sequencing and dependencies', 'Reading a design package', 'Progress tracking'],
    limit: 'Does not change the design or decide that an asset is good enough.'
  },
  writer: {
    duties: ['Writes storyboards, lesson text and job aids from the objectives and tasks.', 'Writes facilitator and coach guides and the support messages for each persona track.', 'Reworks text the reviewer or a person sends back.'],
    skills: ['Instructional writing', 'Storyboarding', 'Plain language', 'Writing for the workflow'],
    limit: 'Does not invent content the design does not ask for, or confirm accuracy: a subject expert does.'
  },
  assessor: {
    duties: ['Builds simulations and scenario assessments from the practice scenarios.', 'Writes questions and scoring guides against the rubrics.', 'Keeps every test tied to an objective and its pass threshold.'],
    skills: ['Assessment design', 'Scenario and simulation design', 'Rubric-based scoring', 'Question writing'],
    limit: 'Does not set rubrics or pass thresholds: the capability owner approves them.'
  },
  media: {
    duties: ['Produces video, visuals and short clips from the storyboards.', 'Records narration from the approved scripts.', 'Keeps media to the delivery standard for its learning mode.'],
    skills: ['Video production', 'Visual design', 'Narration and audio', 'Accessible media'],
    limit: 'Does not change a script or publish anything to a learning platform.'
  },
  localiser: {
    duties: ['Makes the Arabic version of every finished asset.', 'Reuses Arabic a person has already confirmed, word for word.', 'Updates the Arabic when an asset is reworked.'],
    skills: ['Arabic localisation', 'Terminology consistency', 'Right-to-left layout', 'Tone for a government audience'],
    limit: 'Does not confirm its own Arabic: a fluent Arabic reviewer does.'
  },
  reviewer: {
    duties: ['Checks each asset against the “Accept” part of its delivery standard.', 'Passes it, or sends it back to its builder with what does not meet the standard.', 'Checks reworked assets again before people see them.'],
    skills: ['Quality review', 'Reading delivery standards', 'Accessibility checks', 'Clear, specific feedback'],
    limit: 'Does not sign anything off: people decide at the sign-off desk.'
  }
};
// What stays with people, whatever the engine does.
export const HUMAN_CHECKS = [
  { who: 'Subject expert', what: 'Confirms each asset is accurate against the current version of the solution.' },
  { who: 'Fluent Arabic reviewer', what: 'Confirms the Arabic of every asset.' },
  { who: 'Capability owner', what: 'Approves every rubric and pass threshold, and signs off the finished set.' }
];
export const ENGINE_FLOW = [
  { title: 'Receive', text: 'The engine takes the design package as it was approved.' },
  { title: 'Plan', text: 'The Producer turns the design into a list of assets, each with an owner and a standard.' },
  { title: 'Build', text: 'The writer, assessment designer and media producer build each asset.' },
  { title: 'Localise', text: 'Every asset is made in Arabic.' },
  { title: 'Check', text: 'The Quality reviewer checks each asset against its delivery standard.' },
  { title: 'People decide', text: 'Subject experts and the capability owner review and sign off. Only then is anything handed to the learning platform.' }
];

const OWNER: Record<Modality, AgentId> = {
  elearning: 'writer', microlearning: 'writer', video: 'media', workshop: 'writer', lab: 'writer', simulation: 'assessor',
  scenarioAssessment: 'assessor', coaching: 'writer', peerLearning: 'writer', jobAid: 'writer', guidedWalkthrough: 'writer', inWorkflowPractice: 'writer'
};
const WITH: Partial<Record<Modality, AgentId[]>> = { elearning: ['media'], microlearning: ['media'], video: ['writer'], simulation: ['writer'], lab: ['assessor'] };
const DELIVERABLE: Record<Modality, string> = {
  elearning: 'Storyboard, built module and its package for the learning platform',
  microlearning: 'One short lesson with its visual',
  video: 'Script, recorded video, captions and transcript',
  workshop: 'Facilitator guide, slides and participant materials',
  lab: 'Practice tasks with expected results, and the synthetic cases',
  simulation: 'Branching scenario with feedback at every decision',
  scenarioAssessment: 'Scenarios, scoring rubric and assessor guide',
  coaching: 'Coach guide and conversation record sheet',
  peerLearning: 'Session format and convenor notes',
  jobAid: 'One-page job aid',
  guidedWalkthrough: 'Step-by-step guidance text for the on-screen overlay',
  inWorkflowPractice: 'Practice brief and reviewer checklist'
};

export interface PlanAsset {
  id: string;
  kind: 'journey item' | 'narration' | 'support';
  title: string;
  journeyId: string; journey: string;
  where: string;
  mode: Modality | null; modeName: string;
  deliverable: string;
  owner: AgentId; withAgents: AgentId[];
  learnerMinutes: number;
  mandatory: boolean;
  // The delivery standard it must meet: its key, how many acceptance checks, and this design's exception if any.
  standard: { key: string; name: string; acceptChecks: number; exception: string | null } | null;
  notes: string[];
}
export interface WorkPlan {
  assets: PlanAsset[];
  byAgent: Record<AgentId, { owns: number; helps: number }>;
  byMode: { name: string; count: number }[];
  learnerMinutes: number;
  // What the engine would have to ask about before it could start.
  openPoints: string[];
}

const milestoneOf = (j: Journey, nodeId: string) => j.milestones.find(m => m.modules.some(x => x.nodeIds.includes(nodeId)))?.title ?? 'Not placed in a milestone';

export function workPlan(init: Initiative, standards: StandardsRecord, adoption: AdoptionModel): WorkPlan {
  const why = (key: string) => init.standardExceptions?.find(e => e.key === key)?.reason?.trim() || null;
  const assets: PlanAsset[] = [];
  const open: string[] = [];
  for (const j of init.journeys) {
    const narr = (id: string, title: string, where: string) => assets.push({
      id, kind: 'narration', title, journeyId: j.id, journey: j.title, where, mode: null, modeName: 'Narration', deliverable: 'Recorded narration in both languages, from the written script',
      owner: 'media', withAgents: ['localiser', 'reviewer'], learnerMinutes: 0, mandatory: false, standard: null, notes: []
    });
    if (j.welcome?.trim()) narr(`${j.id}:welcome`, 'Welcome narration', 'Journey opening');
    for (const m of j.milestones) if (m.narration?.trim()) narr(`${j.id}:${m.id}:narration`, `Narration: ${m.title}`, m.title);
    for (const n of j.nodes) {
      const act = init.activities.find(a => a.id === n.activityId);
      const mode: Modality | null = act?.type ?? (n.kind === 'assessment' ? 'scenarioAssessment' : null);
      const notes: string[] = [];
      if (!mode) { notes.push('No learning mode is set, so no standard applies and no owner can be chosen.'); open.push(`“${n.title}” in ${j.title} has no learning mode.`); }
      if (n.kind === 'assessment' && !(n.assessment?.rubric.trim() && n.assessment.passThreshold.trim())) { notes.push('Needs a rubric and a pass threshold before it can be built.'); open.push(`The assessment “${n.title}” in ${j.title} has no rubric or pass threshold.`); }
      if (dapBlocked(n, init.dap)) { const fb = j.nodes.find(x => x.id === n.fallbackNodeId); notes.push(`Its on-screen guidance is not delivery-ready. ${fb ? `“${fb.title}” is delivered instead until it is.` : 'No alternative is set.'}`); if (!fb) open.push(`“${n.title}” in ${j.title} depends on on-screen guidance that is not ready, and has no alternative.`); }
      const ex = mode ? why(modeKey(mode)) : null;
      if (ex) notes.push(`This design departs from the standard: ${ex}`);
      assets.push({
        id: `${j.id}:${n.id}`, kind: 'journey item', title: n.title, journeyId: j.id, journey: j.title, where: milestoneOf(j, n.id),
        mode, modeName: mode ? MODALITY_NAMES[mode] : NODE_KIND_NAMES[n.kind], deliverable: mode ? DELIVERABLE[mode] : 'To be decided once a learning mode is set',
        owner: mode ? (n.kind === 'assessment' ? 'assessor' : OWNER[mode]) : 'producer',
        withAgents: [...new Set<AgentId>([...(mode ? WITH[mode] ?? [] : []), 'localiser', 'reviewer'])],
        learnerMinutes: n.durationMin, mandatory: n.mandatory,
        standard: mode ? { key: modeKey(mode), name: MODALITY_NAMES[mode], acceptChecks: standards.modes[mode].accept.length, exception: ex } : null, notes
      });
    }
    for (const t of j.tracks ?? []) for (const sp of t.supports) {
      const seg: SegmentId = t.segment, ex = why(trackKey(seg)), name = adoption.personas[seg].name;
      assets.push({
        id: `${j.id}:${seg}:${sp.id}`, kind: 'support', title: sp.title || 'Untitled support', journeyId: j.id, journey: j.title, where: `Support track · ${name} · ${timingName(j, sp.timing)}`,
        mode: null, modeName: sp.format || 'Support', deliverable: sp.message?.trim() ? 'The support itself, using the wording already written' : 'The support itself and the wording the learner receives',
        owner: 'writer', withAgents: ['localiser', 'reviewer'], learnerMinutes: 0, mandatory: false,
        standard: { key: trackKey(seg), name: `${name} support track`, acceptChecks: standards.tracks[seg].accept.length, exception: ex },
        notes: ex ? [`This design departs from the standard: ${ex}`] : []
      });
    }
  }
  if (init.journeys.length === 0) open.push('No journey has been built, so there is nothing to produce yet.');
  if (!standards.confirmed) open.push('The delivery standards are a starter set that the ministry has not confirmed.');
  const last = init.decisions.filter(d => d.kind !== 'exception').at(-1);
  if (last?.kind !== 'approved') open.push('The design has not been approved in a design review.');
  const byAgent = Object.fromEntries(AGENT_IDS.map(a => [a, { owns: assets.filter(x => x.owner === a).length, helps: assets.filter(x => x.withAgents.includes(a)).length }])) as WorkPlan['byAgent'];
  const modes = new Map<string, number>();
  for (const a of assets) modes.set(a.modeName, (modes.get(a.modeName) ?? 0) + 1);
  return { assets, byAgent, byMode: [...modes].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)), learnerMinutes: assets.reduce((s, a) => s + a.learnerMinutes, 0), openPoints: [...new Set(open)] };
}

// The work plan as it is read on the page: by journey, then by where in the journey the asset sits,
// so the journey is named once and not on every row.
export interface PlanJourney { journeyId: string; journey: string; count: number; groups: { name: string; assets: PlanAsset[] }[] }
export const groupOf = (a: PlanAsset): string => a.kind === 'support' ? a.where.split(' · ').slice(0, 2).join(' · ') : a.where;
export function groupPlan(assets: PlanAsset[]): PlanJourney[] {
  const out: PlanJourney[] = [];
  for (const a of assets) {
    let j = out.find(x => x.journeyId === a.journeyId);
    if (!j) { j = { journeyId: a.journeyId, journey: a.journey, count: 0, groups: [] }; out.push(j); }
    const name = groupOf(a);
    let g = j.groups.find(x => x.name === name);
    if (!g) { g = { name, assets: [] }; j.groups.push(g); }
    g.assets.push(a); j.count++;
  }
  return out;
}

// The work plan as a file a production team could use today, with or without an engine.
// The status message a connected authoring engine would send for the floor to show real work in
// place of this simulation. Nothing sends or receives it in this version: it is the agreed shape.
export const STATUS_KIND = 'momah.agent-status';
export const STATUS_VERSION = 1;
export const AGENT_STATUSES = ['working', 'waiting', 'handing-over', 'in-meeting', 'on-break', 'out-of-credits', 'needs-people', 'error'] as const;
export type AgentStatus = typeof AGENT_STATUSES[number];
export interface StatusMessage { kind: typeof STATUS_KIND; version: number; agent: AgentId; status: AgentStatus; assetId?: string; asset?: string; with?: AgentId; note?: string; at: string }
export const STATUS_FIELDS: { field: string; meaning: string }[] = [
  { field: 'agent', meaning: `Which agent is reporting: ${AGENT_IDS.join(', ')}.` },
  { field: 'status', meaning: `One of: ${AGENT_STATUSES.join(', ')}. “needs-people” means the asset is waiting for a person to sign it off.` },
  { field: 'assetId, asset', meaning: 'The asset in hand, by its id in the production brief and its title. Left out when the agent has none.' },
  { field: 'with', meaning: 'The other agent in a handover.' },
  { field: 'note', meaning: 'A short plain-language reason, for example why work was sent back or what the error is.' },
  { field: 'at', meaning: 'When the agent reported it, as an ISO date and time. The floor shows a status as stale when it is old.' }
];
export function statusProblem(m: unknown): string | null {
  if (!m || typeof m !== 'object') return 'A status must be an object.';
  const s = m as Record<string, unknown>;
  if (s.kind !== STATUS_KIND) return `kind must be ${STATUS_KIND}.`;
  if (s.version !== STATUS_VERSION) return `version must be ${STATUS_VERSION}.`;
  if (!AGENT_IDS.includes(s.agent as AgentId)) return 'agent is not one of the team.';
  if (!AGENT_STATUSES.includes(s.status as AgentStatus)) return 'status is not one the floor knows.';
  if (s.with !== undefined && !AGENT_IDS.includes(s.with as AgentId)) return 'with is not one of the team.';
  for (const k of ['assetId', 'asset', 'note']) if (s[k] !== undefined && (typeof s[k] !== 'string' || (s[k] as string).length > 300)) return `${k} must be text of at most 300 characters.`;
  if (typeof s.at !== 'string' || Number.isNaN(Date.parse(s.at))) return 'at must be a date and time.';
  return null;
}

export function productionBrief(init: Initiative, standards: StandardsRecord, adoption: AdoptionModel, now = new Date()) {
  const plan = workPlan(init, standards, adoption);
  return {
    kind: 'momah.production-brief',
    briefVersion: 1,
    generatedAt: now.toISOString(),
    synthetic: init.synthetic,
    notice: CONCEPT_NOTE,
    initiative: { id: init.id, name: init.name },
    deliveryStandards: { version: standards.version, confirmed: standards.confirmed },
    team: AGENT_IDS.map(a => ({ id: a, ...AGENTS[a], ...plan.byAgent[a] })),
    peopleDecide: HUMAN_CHECKS,
    openPoints: plan.openPoints,
    // How a connected engine would report progress back, so the studio's floor can show real work.
    statusFeed: {
      connected: false,
      kind: STATUS_KIND, version: STATUS_VERSION, statuses: AGENT_STATUSES, fields: STATUS_FIELDS,
      example: { kind: STATUS_KIND, version: STATUS_VERSION, agent: plan.assets[0]?.owner ?? 'writer', status: 'working', ...(plan.assets[0] ? { assetId: plan.assets[0].id, asset: plan.assets[0].title } : {}), at: now.toISOString() } as StatusMessage
    },
    totals: { assets: plan.assets.length, learnerMinutes: plan.learnerMinutes, byMode: plan.byMode },
    assets: plan.assets.map(a => ({ ...a, owner: AGENTS[a.owner].name, withAgents: a.withAgents.map(x => AGENTS[x].name) }))
  };
}

// ---- Talking to the team ----
// Each agent has a name and a way of speaking, so the team reads as people at their desks. An
// agent explains its part of the work on this design. It does not do the work.
export const PERSON: Record<AgentId, { name: string; hello: string }> = {
  producer: { name: 'Noura', hello: 'I plan the work and keep it moving. Ask me what there is to build and who takes what.' },
  writer: { name: 'Faisal', hello: 'I write what the learner reads, does and is told. Ask me what I would write for this design.' },
  assessor: { name: 'Sara', hello: 'I build the practice and the tests of capability. Ask me how I would assess these roles.' },
  media: { name: 'Omar', hello: 'I make what is seen and heard. Ask me what there is to record and film.' },
  localiser: { name: 'Layla', hello: 'I make every asset work in Arabic. Ask me how that would go here.' },
  reviewer: { name: 'Majed', hello: 'Nothing reaches a person before I have checked it. Ask me what I check.' }
};
export const AGENT_TOPICS = ['work', 'first', 'need', 'checked', 'handoff'] as const;
export type AgentTopic = (typeof AGENT_TOPICS)[number];
export const TOPIC_QUESTIONS: Record<AgentTopic, string> = {
  work: 'What would you build for this design?',
  first: 'Where would you start?',
  need: 'What do you need before you can start?',
  checked: 'How is your work checked?',
  handoff: 'Who do you work with?'
};
export const MAX_AGENT_QUESTION = 400;

const low = (s: string) => s.startsWith('Arabic') ? s : s.charAt(0).toLowerCase() + s.slice(1);
const list = (xs: string[], max = 4) => xs.length <= max ? xs.join('; ') : `${xs.slice(0, max).join('; ')}; and ${xs.length - max} more`;
const mine = (plan: WorkPlan, a: AgentId) => a === 'producer' ? plan.assets : plan.assets.filter(x => x.owner === a);
const helped = (plan: WorkPlan, a: AgentId) => plan.assets.filter(x => x.withAgents.includes(a));

// The facts an agent speaks from: its job, its assets in this design, the standards they must meet
// and what is still open. Used for the rule-based answers and given to the model when AI is on.
export function agentBrief(init: Initiative, standards: StandardsRecord, adoption: AdoptionModel, agent: AgentId) {
  const plan = workPlan(init, standards, adoption);
  const own = mine(plan, agent), help = helped(plan, agent);
  const keys = [...new Set([...own, ...help].flatMap(a => a.standard ? [a.standard.key] : []))];
  return {
    concept: CONCEPT_NOTE,
    you: { name: PERSON[agent].name, role: AGENTS[agent].name, does: AGENTS[agent].does, receives: AGENTS[agent].receives, produces: AGENTS[agent].produces },
    team: AGENT_IDS.filter(a => a !== agent).map(a => ({ name: PERSON[a].name, role: AGENTS[a].name, does: AGENTS[a].does })),
    peopleDecide: HUMAN_CHECKS,
    initiative: init.name,
    totals: { assetsInTheDesign: plan.assets.length, youOwn: own.length, youHelpWith: help.length },
    yourAssets: own.slice(0, 40).map(a => ({ title: a.title, journey: a.journey, where: a.where, kind: a.modeName, produces: a.deliverable, learnerMinutes: a.learnerMinutes, mandatory: a.mandatory, standard: a.standard?.name ?? null, notes: a.notes })),
    youHelpWith: help.slice(0, 40).map(a => ({ title: a.title, kind: a.modeName, owner: PERSON[a.owner].name })),
    standards: {
      version: standards.version, confirmedByTheMinistry: standards.confirmed,
      thatApply: keys.map(k => { const [t, id] = k.split(':'); const st = t === 'mode' ? standards.modes[id as Modality] : standards.tracks[id as SegmentId]; return { name: t === 'mode' ? MODALITY_NAMES[id as Modality] : `${adoption.personas[id as SegmentId].name} support track`, ...st, exceptionInThisDesign: init.standardExceptions?.find(e => e.key === k)?.reason ?? null }; })
    },
    openPoints: plan.openPoints
  };
}

// An answer worked out from the design by rule, for when AI is off or cannot be reached.
export function agentAnswer(init: Initiative, standards: StandardsRecord, adoption: AdoptionModel, agent: AgentId, topic: AgentTopic): string {
  const plan = workPlan(init, standards, adoption);
  const own = mine(plan, agent), help = helped(plan, agent);
  const n = (k: number, word: string) => `${k} ${word}${k === 1 ? '' : 's'}`;
  if (plan.assets.length === 0) return 'There is nothing for me to do yet: this design has no journey. Once a journey is built, its items become the assets my team and I would work on.';
  if (topic === 'work') {
    if (agent === 'producer') return `I would plan all ${n(plan.assets.length, 'asset')} in this design: ${list(plan.byMode.map(m => `${m.count} × ${m.name}`), 6)}. I give each one an owner, an order and the standard it has to meet.`;
    if (agent === 'localiser') return `Every one of the ${n(help.length, 'asset')} comes to me once the English is finished, and I make the Arabic version. A fluent person then confirms it; I do not sign off my own Arabic.`;
    if (agent === 'reviewer') return `I would check all ${n(help.length, 'asset')} against the “Accept” part of its delivery standard before a person sees it. An asset either passes, or goes back with a list of what does not meet the standard.`;
    if (own.length === 0) return `Nothing in this design is mine to build. ${help.length ? `I would help with ${n(help.length, 'asset')}: ${list(help.map(a => a.title))}.` : 'I would have no part in it as it stands.'}`;
    return `I would build ${n(own.length, 'asset')}: ${list(own.map(a => `${a.title} (${a.modeName})`))}.${help.length ? ` I would also help with ${n(help.length, 'other')}.` : ''}`;
  }
  if (topic === 'first') {
    const first = own.find(a => a.mandatory) ?? own[0] ?? help[0];
    if (!first) return 'I have nothing to start on in this design as it stands.';
    if (agent === 'producer') return `With the plan itself. Then the mandatory items in the first milestone, beginning with “${first.title}”, because everything later in the journey builds on them.`;
    return `With “${first.title}” in ${first.journey}${first.mandatory ? ', because it is mandatory and sits early in the journey' : ''}. What I produce there: ${first.deliverable.charAt(0).toLowerCase()}${first.deliverable.slice(1)}.`;
  }
  if (topic === 'need') {
    const flagged = (agent === 'producer' ? plan.assets : [...own, ...help]).filter(a => a.notes.length);
    const parts = [`I work from what the design package gives me: ${AGENTS[agent].receives.charAt(0).toLowerCase()}${AGENTS[agent].receives.slice(1)}`];
    if (plan.openPoints.length) parts.push(`Before starting I would ask about ${n(plan.openPoints.length, 'thing')}: ${list(plan.openPoints, 3)}`);
    else parts.push('Nothing is open. The design gives me what I need to start.');
    if (flagged.length) parts.push(`${n(flagged.length, 'asset')} of mine carr${flagged.length === 1 ? 'ies' : 'y'} a note, starting with “${flagged[0].title}”.`);
    return parts.join(' ');
  }
  if (topic === 'checked') {
    const st = [...new Set((agent === 'producer' || agent === 'reviewer' || agent === 'localiser' ? plan.assets : own).flatMap(a => a.standard ? [a.standard.name] : []))];
    if (agent === 'reviewer') return `I am the check. I hold each asset against its delivery standard${st.length ? ` (${list(st, 5)})` : ''}, version ${standards.version}. After me, people decide: ${list(HUMAN_CHECKS.map(h => low(h.who)))}.`;
    return `${st.length ? `Against the delivery standards for ${list(st, 5)}, version ${standards.version}${standards.confirmed ? '' : ', which the ministry has not confirmed yet'}.` : 'No delivery standard applies to what I would make here.'} ${PERSON.reviewer.name} checks each asset first. Then people decide: ${list(HUMAN_CHECKS.map(h => low(h.who)))}.`;
  }
  const mates = [...new Set(agent === 'producer' ? AGENT_IDS.filter(a => a !== 'producer') : [...own.flatMap(a => a.withAgents), ...help.map(a => a.owner)])].filter(a => a !== agent);
  return `${mates.length ? `With ${list(mates.map(a => `${PERSON[a].name}, the ${low(AGENTS[a].name)}`), 6)}.` : 'With nobody on this design as it stands.'} ${agent === 'producer' ? 'I hand each of them their part of the plan.' : `${PERSON.producer.name} gives me my part of the plan, and ${PERSON.reviewer.name} checks what I finish.`} Nothing goes to the learning platform until people have signed it off.`;
}
