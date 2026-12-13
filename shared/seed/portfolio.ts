// Synthetic demonstration data: four more AI solutions at different stages, so the portfolio shows
// more than one finished design. A citizen enquiry assistant whose design has reached Learning
// design, an inspection triage model whose design has only just started, and two solutions that
// have a profile and no design yet. Illustrative only: not an approved MoMAH curriculum, role model
// or assessment standard. Everything is synthetic and tagged "Demo". People are roles and groups;
// no person is named.
import { newInitiative, type Initiative, type LevelId, type Origin, type Provenance, type Solution, type SolutionRole, type UserType } from '../model.ts';
import { confirmBasis } from '../rules/review.ts';
import { STARTER_USER_TYPES } from '../rules/architecture.ts';
import { DEFAULT_TAXONOMY } from '../taxonomy.ts';

export const CITIZEN_ENQUIRY_INITIATIVE_ID = 'demo-citizen-enquiry';
export const INSPECTION_TRIAGE_INITIATIVE_ID = 'demo-inspection-triage';

// Each solution starts from the five ministry-wide user types, as its own copy.
const userTypes = (): UserType[] => STARTER_USER_TYPES.map(({ was: _was, ...u }) => ({ ...u, standardId: u.id, defaults: { ...u.defaults }, milestones: [...u.milestones] }));
const solutionRoles = (prefix: string, fn: string, roles: readonly { id: string; name: string; type: string }[]): SolutionRole[] =>
  roles.map(r => ({ id: `sr-${prefix}-${r.id}`, name: r.name, function: fn, userTypeId: r.type }));

// ---- Citizen enquiry assistant: design under way, stopped inside Learning design ----
const CE_ROLES = [
  { id: 'agent', name: 'Contact Centre Agent', type: 'ut-operator', people: 200, cohort: 'Contact centre agents' },
  { id: 'supervisor', name: 'Contact Centre Team Supervisor', type: 'ut-supervisor', people: 20, cohort: 'Team supervisors' },
  { id: 'content', name: 'Knowledge Content Owner', type: 'ut-administrator', people: 8, cohort: 'Knowledge content owners' }
] as const;

export const CITIZEN_ENQUIRY_SOLUTION: Solution = {
  id: 'sol-citizen-enquiry',
  name: 'Citizen Enquiry Assistant',
  sector: 'Municipalities',
  owner: 'Unified Contact Centre (demonstration)',
  purpose: 'Suggests a reply to a citizen enquiry from the approved knowledge articles, and shows the articles it used. A contact centre agent checks the reply, corrects it where needed, and sends it or hands the enquiry to the responsible department.',
  purposeConfirmed: true,
  status: 'pilot',
  rolloutDate: '2027-03-15',
  expectedUsers: CE_ROLES.map(r => `${r.cohort} (${r.people})`),
  planningNote: 'Pilot on two enquiry lines, 228 people. Illustrative value: more enquiries answered at first contact. This is a planning assumption, not a measured result.',
  synthetic: true,
  demo: true,
  userTypes: userTypes(),
  roles: solutionRoles('ce', 'Contact centre', CE_ROLES)
};

const F = 'ai-fundamentals', W = 'ai-workflow', V = 'output-verification', R = 'responsible-ai', X = 'workflow-redesign', D = 'ai-decision-making', L = 'ai-leadership';
const DOMAINS = [F, W, V, R, X, D, L];
type Lv = LevelId | 'excluded' | 'unknown';
const LV: Record<string, Lv> = { Aw: 'awareness', Ap: 'application', Ma: 'mastery', Ad: 'advocacy', '-': 'excluded', '?': 'unknown' };
// Target and current level per role, in domain order: Literacy, Prompting, Data judgement,
// Responsible AI, Workflow redesign, Decision-making, Leadership. "?" is Unknown: the diagnostic
// did not cover that domain for that role, so nothing is assumed.
const CE_LEVELS: Record<string, { target: string; current: string; why: string; task: string }> = {
  agent: { target: 'Ap Ap Ap Ap Aw Ap -', current: 'Aw Aw Aw ? Aw Aw -', why: 'Agents use the assistant on every enquiry and are answerable for the reply that is sent.', task: 't-ce-answer' },
  supervisor: { target: 'Ap Aw Ma Ma Ap Ma Ap', current: 'Ap Aw Aw Ap Aw ? Aw', why: 'Supervisors own answer quality in the team and decide the enquiries agents are unsure of.', task: 't-ce-quality' },
  content: { target: 'Ma Ap Ma Ap Ap Aw -', current: 'Ap Ap Ap Ap ? Aw -', why: 'Content owners keep the articles the assistant draws on correct, current and free of personal data.', task: 't-ce-content' }
};

export function citizenEnquiryInitiative(): Initiative {
  const i = newInitiative(CITIZEN_ENQUIRY_INITIATIVE_ID, 'Citizen Enquiry Assistant: capability and adoption design', CITIZEN_ENQUIRY_SOLUTION.id, DEFAULT_TAXONOMY.version, new Date('2026-12-03T08:00:00Z'));
  i.owner = 'Capability design team (demonstration)';
  i.demo = true;

  const SRC: Provenance = { source: 'Process walkthrough with the contact centre team (synthetic)', validation: 'validated', confidence: 'medium' };
  const CMA: Origin = { kind: 'changeStudio', name: 'cma-citizen-enquiry-v1.json', at: '2026-12-07T09:00:00.000Z', version: '1', assessedOn: '2026-12-06' };

  const task = (id: string, name: string, currentState: string, futureState: string, aiTouchpoint: string, humanCheckpoint: string, exception: string, expectedOutcome: string) =>
    ({ id, process: 'Citizen enquiry handling', name, currentState, futureState, aiTouchpoint, humanCheckpoint, exception, expectedOutcome, provenance: SRC });
  i.tasks = [
    task('t-ce-answer', 'Answer a citizen enquiry', 'The agent searches the knowledge base and writes each reply by hand.', 'The assistant suggests a reply with the articles it used; the agent checks it, corrects it and sends it.',
      'The assistant drafts a reply and lists its source articles.', 'The agent checks the reply against the source articles and the citizen\'s question before sending.', 'A reply that reads well and rests on an article that is out of date or about a different service.', 'Consistent, sourced replies, with more enquiries answered at first contact.'),
    task('t-ce-handoff', 'Hand an enquiry to the responsible department', 'The agent decides where to send an enquiry from experience, and the citizen is sometimes passed on twice.', 'The assistant proposes a department and a summary; the agent confirms the route and what the citizen is told.',
      'The assistant proposes a department and drafts a summary of the enquiry.', 'The agent confirms the route and removes personal data the department does not need.', 'A complaint or a safety report that the assistant treats as a routine question.', 'Enquiries reach the right department the first time, with a usable summary.'),
    task('t-ce-quality', 'Review answer quality in the team', 'The supervisor listens to a few calls each month and reviews complaints as they arrive.', 'The supervisor samples sent replies each week, comparing them with what the assistant suggested and the articles behind it.',
      'The assistant keeps the suggested reply, the sent reply and the source articles for each enquiry.', 'The supervisor judges whether replies were checked, and acts on what the sample shows.', 'Agents sending suggested replies unchanged on enquiries where the suggestion was wrong.', 'Quality problems are found in the week they start.'),
    task('t-ce-content', 'Maintain the knowledge articles the assistant draws on', 'Articles are updated when a department sends a change, with no fixed review date.', 'The content owner reviews the articles the assistant uses most and those behind corrected replies, and retires what is out of date.',
      'The assistant reports which articles it used and which replies agents corrected.', 'The content owner confirms each change with the responsible department before it is published.', 'Two articles that give different answers to the same question.', 'The assistant answers from current, approved content.')
  ];

  i.roles = [
    { taskLinks: [{ taskId: 't-ce-answer', frequency: 'Daily', decisionRights: 'Decides what is sent to the citizen' }, { taskId: 't-ce-handoff', frequency: 'Daily', decisionRights: 'Confirms the route' }] },
    { taskLinks: [{ taskId: 't-ce-quality', frequency: 'Weekly', decisionRights: 'Owns answer quality in the team' }, { taskId: 't-ce-handoff', frequency: 'As needed', decisionRights: 'Decides the route when an agent is unsure' }] },
    { taskLinks: [{ taskId: 't-ce-content', frequency: 'Weekly', decisionRights: 'Proposes changes; the responsible department approves' }] }
  ].map((x, n) => ({ id: `r-ce-${CE_ROLES[n].id}`, name: CE_ROLES[n].name, function: 'Contact centre', cohort: `${CE_ROLES[n].cohort} (${CE_ROLES[n].people})`, userTypeId: CE_ROLES[n].type, ...x }));

  const impact = (id: string, taskId: string, role: string, description: string, severity: 'low' | 'medium' | 'high', barrier: string) =>
    ({ id, taskId, roleId: `r-ce-${role}`, description, severity, barrier, provenance: { source: 'Change Management Studio assessment, version 1 (synthetic)', validation: 'validated' as const, confidence: 'medium' as const }, origin: { ...CMA, ref: id } });
  i.impacts = [
    impact('i-ce-answer', 't-ce-answer', 'agent', 'Agents move from writing replies to checking and correcting a suggested reply.', 'high', 'Pressure on handling time, so a suggested reply is sent without being checked.'),
    impact('i-ce-handoff', 't-ce-handoff', 'agent', 'Agents confirm a proposed route where they used to choose one from experience.', 'medium', 'Experienced agents distrust the proposed route and ignore the summary.'),
    impact('i-ce-quality', 't-ce-quality', 'supervisor', 'Supervisors take on weekly sampling of sent replies against what the assistant suggested.', 'medium', 'Limited time for sampling beside live queue management.'),
    impact('i-ce-content', 't-ce-content', 'content', 'Content owners become answerable for what the assistant says, not only for what the knowledge base holds.', 'high', 'No agreed review cycle with the departments that own the content.')
  ];
  i.changeSource = { name: CMA.name, version: '1', assessedOn: '2026-12-06', importedAt: CMA.at };

  for (const r of CE_ROLES) {
    const row = CE_LEVELS[r.id], t = row.target.split(' '), c = row.current.split(' ');
    DOMAINS.forEach((domainId, k) => {
      const level = LV[t[k]] as LevelId | 'excluded', current = LV[c[k]] as LevelId | 'unknown' | 'excluded';
      i.targets.push({ id: `tg-r-ce-${r.id}-${domainId}`, roleId: `r-ce-${r.id}`, domainId, level, rationale: level === 'excluded' ? 'Not part of this role\'s work with the assistant.' : row.why, source: 'Default for the user type, confirmed against the role\'s tasks', confirmed: true, taskId: level === 'excluded' ? null : row.task, example: '' });
      if (level === 'excluded') return;
      const known = current !== 'unknown';
      i.evidence.push({ id: `ev-r-ce-${r.id}-${domainId}`, roleId: `r-ce-${r.id}`, domainId, current: current as LevelId | 'unknown', method: known ? 'Baseline diagnostic, November 2026 (synthetic)' : '', evidenceDate: known ? '2026-11-26' : '' });
    });
  }
  const example = (role: string, domainId: string, text: string) => { i.targets.find(t => t.roleId === `r-ce-${role}` && t.domainId === domainId)!.example = text; };
  example('agent', V, 'Reads the source articles behind a suggested reply and corrects the reply before sending it.');
  example('agent', D, 'Decides whether to answer or hand the enquiry on, with the proposed route as one input.');
  example('supervisor', V, 'Finds, in a weekly sample, the replies that were sent unchanged and were wrong.');
  example('supervisor', D, 'Decides the route for an enquiry where the assistant and the agent disagree.');
  example('content', V, 'Traces a corrected reply back to the article behind it and fixes the article.');

  i.cohorts = [
    { id: 'c-ce-agent-pilot', roleId: 'r-ce-agent', name: 'Contact centre agents, pilot lines', segment: 'learners', mix: { skeptics: 25, learners: 40, practitioners: 25, roleModels: 10 }, mixSource: 'changeStudio', sourceVersion: '1', assessedOn: '2026-12-06', evidence: 'Adoption pulse survey, December 2026 (synthetic). 52 of 60 agents on the two pilot lines answered.', confidence: 'medium', supportNeed: 'Practice on real enquiry types, with handling-time targets relaxed while checking becomes a habit.', origin: { ...CMA, ref: 'c-ce-agent-pilot' } },
    { id: 'c-ce-agent-rest', roleId: 'r-ce-agent', name: 'Contact centre agents, all other lines', segment: 'unassessed', evidence: '', confidence: null, supportNeed: 'Neutral support until the survey reaches these lines.' },
    { id: 'c-ce-supervisor', roleId: 'r-ce-supervisor', name: 'Team supervisors', segment: 'unassessed', evidence: '', confidence: null, supportNeed: 'Neutral support. Supervisors are surveyed in the next round.' },
    { id: 'c-ce-content', roleId: 'r-ce-content', name: 'Knowledge content owners', segment: 'unassessed', evidence: '', confidence: null, supportNeed: 'Neutral support. The group of 8 is too small to report a mix without pointing at individuals.' }
  ];

  // Learning design has started: three objectives are written. The other gaps have none yet, and no
  // learning modes, activities or journeys exist.
  const obj = (id: string, role: string, taskId: string, domainId: string, priority: 'critical' | 'high' | 'standard', mandatory: boolean, action: string, criterion: string) =>
    ({ id, roleId: `r-ce-${role}`, taskId, domainId, action, criterion, priority, mandatory });
  i.objectives = [
    obj('o-ce-verify', 'agent', 't-ce-answer', V, 'critical', true, 'Check a suggested reply against its source articles and correct it before sending.', 'Finds and corrects at least 4 of the 5 seeded errors across the sample enquiries.'),
    obj('o-ce-route', 'agent', 't-ce-handoff', D, 'high', true, 'Decide whether to answer an enquiry or hand it on, and confirm the route.', 'Routes every enquiry in the scenario set to the right department, with a reason recorded where the proposed route was changed.'),
    obj('o-ce-sample', 'supervisor', 't-ce-quality', V, 'critical', true, 'Review a weekly sample of sent replies and identify those sent without an adequate check.', 'Judges at least 10 of 12 sampled replies in line with the calibration panel.')
  ];

  confirmBasis(i);
  return i;
}

// ---- Inspection triage model: design just started ----
const IT_ROLES = [
  { id: 'inspector', name: 'Field Inspector', type: 'ut-operator', people: 90 },
  { id: 'planner', name: 'Inspection Planner', type: 'ut-reviewer', people: 12 },
  { id: 'head', name: 'Inspection Unit Head', type: 'ut-supervisor', people: 9 },
  { id: 'admin', name: 'Inspection System Administrator', type: 'ut-administrator', people: 3 }
] as const;

export const INSPECTION_TRIAGE_SOLUTION: Solution = {
  id: 'sol-inspection-triage',
  name: 'Inspection Triage Model',
  sector: 'Municipalities',
  owner: 'Municipal Inspection and Compliance (demonstration)',
  purpose: 'Ranks premises and sites for inspection by estimated risk, from past inspection results, complaints and licence data, and gives the reasons for each ranking. An inspection planner reviews the ranking and decides the weekly plan.',
  purposeConfirmed: true,
  status: 'planned',
  rolloutDate: '2027-06-01',
  expectedUsers: ['Field inspectors (90)', 'Inspection planners (12)', 'Inspection unit heads (9)', 'Inspection system administrators (3)'],
  planningNote: 'First use planned in one municipality. Illustrative value: a larger share of inspections find a real problem. This is a planning assumption, not a measured result.',
  synthetic: true,
  demo: true,
  userTypes: userTypes(),
  roles: solutionRoles('it', 'Inspection', IT_ROLES)
};

export function inspectionTriageInitiative(): Initiative {
  const i = newInitiative(INSPECTION_TRIAGE_INITIATIVE_ID, 'Inspection Triage Model: capability and adoption design', INSPECTION_TRIAGE_SOLUTION.id, DEFAULT_TAXONOMY.version, new Date('2026-12-10T08:00:00Z'));
  i.owner = 'Capability design team (demonstration)';
  i.demo = true;

  const SRC: Provenance = { source: 'Process walkthrough with the inspection planning team (synthetic)', validation: 'validated', confidence: 'medium' };
  const task = (id: string, name: string, currentState: string, futureState: string, aiTouchpoint: string, humanCheckpoint: string, exception: string, expectedOutcome: string, provenance: Provenance = SRC) =>
    ({ id, process: 'Inspection planning and delivery', name, currentState, futureState, aiTouchpoint, humanCheckpoint, exception, expectedOutcome, provenance });
  i.tasks = [
    task('t-it-plan', 'Plan the weekly inspection list', 'The planner builds the list from the inspection cycle and the complaints received that week.', 'The model ranks sites by estimated risk with its reasons; the planner reviews the ranking and decides the list.',
      'The model produces a ranked list with the factors behind each ranking.', 'The planner questions rankings that do not fit local knowledge and decides the final list.', 'A site ranked low because its records are missing, not because its risk is low.', 'More inspections go where a problem is likely.'),
    task('t-it-inspect', 'Carry out an inspection from the ranked list', 'The inspector visits each site with the standard checklist and no indication of what to look for.', 'The inspector sees why the site was ranked and still completes the full checklist.',
      'The model shows the factors behind the ranking of the site.', 'The inspector completes every checklist item, whatever the ranking suggests.', 'An inspector looks only for what the model pointed to and misses another breach.', 'Inspections are better prepared and no less thorough.'),
    // Heard in the walkthrough and not yet confirmed with the unit heads.
    task('t-it-feedback', 'Record inspection outcomes so the ranking can be checked', 'Outcomes are recorded as free text, in different ways by different teams.', 'Outcomes are recorded against fixed categories, and the unit head reviews how often high rankings were borne out.',
      'The model compares its rankings with recorded outcomes and reports the result.', 'The unit head reviews the comparison each month and raises concerns with the solution owner.', 'Outcomes recorded to match the ranking, which would hide the model\'s errors.', 'The ranking is checked against what inspectors find.',
      { source: 'Process walkthrough with the inspection planning team (synthetic)', validation: 'provisional', confidence: 'low' })
  ];

  // The first change noted in the walkthrough: a draft. It has no role and no source yet, so the
  // change assessment is started and not complete. Roles, targets and everything after are not begun.
  i.impacts = [
    { id: 'i-it-plan', taskId: 't-it-plan', roleId: null, description: 'Planners move from building the inspection list by cycle and complaint to reviewing a ranking they did not produce.', severity: 'high', barrier: 'Planners may defer to the ranking, or set it aside, without looking at its reasons.', provenance: { source: '', validation: 'provisional' } }
  ];

  confirmBasis(i);
  return i;
}

// ---- Two solutions with a profile and no design yet ----
const LA_ROLES = [
  { id: 'officer', name: 'Land Records Officer', type: 'ut-operator' },
  { id: 'analyst', name: 'Asset Management Analyst', type: 'ut-operator' },
  { id: 'steward', name: 'Land Data Steward', type: 'ut-administrator' }
] as const;

export const LAND_ASSET_SOLUTION: Solution = {
  id: 'sol-land-asset-copilot',
  name: 'Land & Asset Data Copilot',
  sector: 'Municipalities',
  owner: 'Land and Municipal Assets (demonstration)',
  purpose: 'Answers questions about municipal land parcels and assets in plain language from the land and asset registers, and shows the records behind each answer. A land records officer confirms an answer against the register before it is used.',
  purposeConfirmed: false,
  status: 'planned',
  rolloutDate: '2027-09-01',
  expectedUsers: ['Land records officers (60)', 'Asset management analysts (25)', 'Land data stewards (6)'],
  planningNote: 'In discovery. The purpose wording and the user numbers are working assumptions to be confirmed with the solution owner. No capability design has started.',
  synthetic: true,
  demo: true,
  userTypes: userTypes(),
  roles: solutionRoles('la', 'Land and assets', LA_ROLES)
};

const HP_ROLES = [
  { id: 'analyst', name: 'Housing Programme Analyst', type: 'ut-operator' },
  { id: 'manager', name: 'Housing Programme Manager', type: 'ut-supervisor' },
  { id: 'director', name: 'Director of Housing Programmes', type: 'ut-decision-maker' }
] as const;

export const HOUSING_ANALYTICS_SOLUTION: Solution = {
  id: 'sol-housing-analytics',
  name: 'Housing Programme Analytics',
  sector: 'Housing',
  owner: 'Housing Programmes Performance Unit (demonstration)',
  purpose: 'Forecasts demand and delivery for housing support programmes and drafts the monthly performance summary, with the figures and assumptions behind each forecast. A programme analyst checks the figures before the summary is issued.',
  purposeConfirmed: true,
  status: 'planned',
  rolloutDate: '2027-07-01',
  expectedUsers: ['Housing programme analysts (30)', 'Housing programme managers (14)', 'Directors of housing programmes (4)'],
  planningNote: 'Planned for the 2027 programme year. User numbers are a planning assumption. No capability design has started.',
  synthetic: true,
  demo: true,
  userTypes: userTypes(),
  roles: solutionRoles('hp', 'Housing programmes', HP_ROLES)
};

// The four in portfolio order, after the Permit & Licensing Agent.
export const PORTFOLIO_SOLUTIONS: Solution[] = [CITIZEN_ENQUIRY_SOLUTION, INSPECTION_TRIAGE_SOLUTION, LAND_ASSET_SOLUTION, HOUSING_ANALYTICS_SOLUTION];
export const portfolioInitiatives = (): Initiative[] => [citizenEnquiryInitiative(), inspectionTriageInitiative()];
