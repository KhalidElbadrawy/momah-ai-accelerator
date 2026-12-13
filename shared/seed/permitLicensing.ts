// Synthetic demonstration data: the Permit & Licensing Agent, designed end to end. One AI solution,
// five roles (one per user type), seven capability domains, five complete journeys, a design review
// and a handoff package. It is illustrative only: not an approved MoMAH curriculum, role model or
// assessment standard. Every screen and export labels it as synthetic, and it is tagged "Demo".
// People are roles and groups; no person is named.
import { newInitiative, type Activity, type Initiative, type Journey, type JourneyNode, type LevelId, type Modality, type Origin, type Provenance, type Solution, type SupportTrack } from '../model.ts';
import { confirmBasis } from '../rules/review.ts';
import { designMark } from '../rules/summary.ts';
import { snapshotOf } from '../rules/changes.ts';
import { STARTER_USER_TYPES } from '../rules/architecture.ts';
import { packageCaveats } from '../package.ts';
import { usualTrack } from '../adoption.ts';
import { DEFAULT_TAXONOMY } from '../taxonomy.ts';

export const DEMO_INITIATIVE_ID = 'demo-permit-licensing';
// The one item the guided demo follows from the learner's screen back to the change behind it.
export const DEMO_THREAD = { journeyId: 'j-officer', nodeId: 'n-lab', activityId: 'a-lab', objectiveId: 'o-verify', impactId: 'i-verify', roleId: 'r-officer', domainId: 'output-verification' };
// The change a presenter re-rates live, to show the design review react.
export const DEMO_LIVE_IMPACT = 'i-plan';

const ROLES = [
  { id: 'officer', name: 'Licensing Officer', type: 'ut-operator', people: 120, cohort: 'Licensing officers' },
  { id: 'reviewer', name: 'Senior Licensing Reviewer', type: 'ut-reviewer', people: 25, cohort: 'Senior licensing reviewers' },
  { id: 'manager', name: 'Licensing Section Head', type: 'ut-supervisor', people: 18, cohort: 'Licensing section heads' },
  { id: 'admin', name: 'Permit System Administrator', type: 'ut-administrator', people: 6, cohort: 'Permit system administrators' },
  { id: 'director', name: 'Director of Licensing Services', type: 'ut-decision-maker', people: 5, cohort: 'Directors of licensing services' }
] as const;

// Arabic for the Licensing Officer's journey: [key, the English it stands for, the Arabic].
// Terms kept the same throughout: الوكيل الذكي للتراخيص والتصاريح (the agent, then الوكيل الذكي),
// المرحلة (milestone), التحقق من المخرجات (verifying output), نقطة التحقق البشري (human checkpoint).
export const OFFICER_ARABIC: [key: string, en: string, ar: string][] = [
  ['title', 'Licensing Officer: working with the Permit & Licensing Agent', 'موظف التراخيص: العمل مع الوكيل الذكي للتراخيص والتصاريح'],
  ['outcomes', 'Review permits with the agent, verify its output, decide, and escalate exceptions.', 'مراجعة طلبات التصاريح بمساندة الوكيل الذكي، والتحقق من مخرجاته، واتخاذ القرار، وتصعيد الحالات الاستثنائية.'],
  ['welcome', 'Welcome to your learning journey for working with the Permit and Licensing Agent. Over five milestones, you will learn what the agent does, prepare for the new way of reviewing permits, practise in a safe environment, show what you can do, and build habits that last. Let\'s begin.',
    'مرحبًا بك في رحلتك التعليمية للعمل مع الوكيل الذكي للتراخيص والتصاريح. على مدى خمس مراحل، ستتعرّف على ما يقوم به الوكيل الذكي، وتستعد للأسلوب الجديد في مراجعة التصاريح، وتتدرّب في بيئة آمنة، وتُثبت ما تستطيع القيام به، وتبني عادات عمل تدوم. لنبدأ.'],

  ['m:ms-understand:title', 'Understand', 'الفهم'],
  ['m:ms-understand:outcome', 'Knows what the agent does and how to use it responsibly.', 'يعرف ما يقوم به الوكيل الذكي وكيف يستخدمه استخدامًا مسؤولًا.'],
  ['m:ms-understand:narration', 'Milestone one: Understand. Here you learn what the Permit and Licensing Agent can and cannot do, and how to use it responsibly.',
    'المرحلة الأولى: الفهم. تتعرّف هنا على ما يستطيع الوكيل الذكي للتراخيص والتصاريح القيام به وما لا يستطيعه، وعلى كيفية استخدامه استخدامًا مسؤولًا.'],
  ['d:mod-start:title', 'Where you are starting from', 'من أين تبدأ'],
  ['n:n-check:title', 'Prior proficiency check', 'قياس مستوى الإتقان السابق'],
  ['d:mod-foundations:title', 'Foundations', 'الأساسيات'],
  ['n:n-fundamentals:title', 'AI fundamentals for permit work', 'أساسيات الذكاء الاصطناعي في أعمال التصاريح'],
  ['d:mod-responsible:title', 'Responsible use', 'الاستخدام المسؤول'],
  ['n:n-responsible:title', 'Responsible use of the agent: policy and data rules', 'الاستخدام المسؤول للوكيل الذكي: السياسة وضوابط البيانات'],
  ['n:n-knowledge:title', 'Knowledge check', 'اختبار المعرفة'],

  ['m:ms-prepare:title', 'Prepare', 'الاستعداد'],
  ['m:ms-prepare:outcome', 'Has seen the workflow and knows each human checkpoint.', 'اطّلع على سير العمل ويعرف كل نقطة تحقق بشري فيه.'],
  ['m:ms-prepare:narration', 'Milestone two: Prepare. You will watch the new review workflow, and get a job aid for checking the agent\'s output.',
    'المرحلة الثانية: الاستعداد. ستشاهد سير العمل الجديد للمراجعة، وتحصل على دليل مساند للتحقق من مخرجات الوكيل الذكي.'],
  ['d:mod-ready:title', 'Get ready', 'التهيئة'],
  ['n:n-demo:title', 'Workflow demonstration', 'عرض توضيحي لسير العمل'],
  ['n:n-jobaid:title', 'Verification job aid', 'الدليل المساند للتحقق'],
  ['n:n-ack:title', 'Human checkpoint acknowledgement', 'الإقرار بنقاط التحقق البشري'],

  ['m:ms-apply:title', 'Apply', 'التطبيق'],
  ['m:ms-apply:outcome', 'Can carry out and verify a review in a safe environment.', 'يستطيع إجراء المراجعة والتحقق منها في بيئة آمنة.'],
  ['m:ms-apply:narration', 'Milestone three: Apply. Practise reviewing permit applications in a sandbox, and verify what the agent recommends before you decide.',
    'المرحلة الثالثة: التطبيق. تدرّب على مراجعة طلبات التصاريح في بيئة تجريبية، وتحقّق من توصيات الوكيل الذكي قبل أن تتخذ قرارك.'],
  ['d:mod-practise:title', 'Practise', 'التدرّب'],
  ['n:n-lab:title', 'Sandbox review lab', 'مختبر المراجعة في البيئة التجريبية'],
  ['n:n-exercise:title', 'Output verification exercise', 'تمرين التحقق من المخرجات'],
  ['n:n-walkthrough:title', 'Guided walkthrough in the live workflow', 'جولة إرشادية في سير العمل الفعلي'],

  ['m:ms-demonstrate:title', 'Demonstrate', 'الإثبات'],
  ['m:ms-demonstrate:outcome', 'Shows the capability against a rubric.', 'يُثبت القدرة وفق معايير تقييم محددة.'],
  ['m:ms-demonstrate:narration', 'Milestone four: Demonstrate. Complete an applied permit review, assessed against a clear rubric.',
    'المرحلة الرابعة: الإثبات. أنجز مراجعة تطبيقية لطلب تصريح، تُقيَّم وفق معايير تقييم واضحة.'],
  ['d:mod-show:title', 'Show readiness', 'إثبات الجاهزية'],
  ['n:n-applied:title', 'Applied permit review', 'مراجعة تطبيقية لطلب تصريح'],
  ['n:n-case:title', 'Exception escalation case', 'حالة تطبيقية في تصعيد الاستثناءات'],

  ['m:ms-reinforce:title', 'Reinforce', 'الترسيخ'],
  ['m:ms-reinforce:outcome', 'Keeps the practice going on the job.', 'يواصل الممارسة الجديدة في عمله اليومي.'],
  ['m:ms-reinforce:narration', 'Milestone five: Reinforce. Your supervisor, a checklist and a peer clinic help you keep the new practice going on the job.',
    'المرحلة الخامسة: الترسيخ. يساعدك مشرفك المباشر وقائمة التحقق وجلسة تبادل الخبرات بين الزملاء على مواصلة الممارسة الجديدة في عملك اليومي.'],
  ['d:mod-sustain:title', 'Keep it going', 'الاستمرار'],
  ['n:n-coaching:title', 'Supervisor coaching conversation', 'جلسة توجيه مع المشرف المباشر'],
  ['n:n-checklist:title', 'Verification checklist', 'قائمة التحقق من المخرجات'],
  ['n:n-clinic:title', 'Peer clinic', 'جلسة تبادل الخبرات بين الزملاء'],

  ['s:ts-o-skeptics-1:title', 'A peer shows one real case, start to finish', 'زميل يعرض حالة واقعية واحدة من بدايتها إلى نهايتها'],
  ['s:ts-o-skeptics-2:title', 'Questions and concerns session with the solution owner', 'جلسة للأسئلة والملاحظات مع مالك الحل'],
  ['s:ts-o-skeptics-3:title', 'Safe practice where mistakes do not count', 'تدرّب آمن لا تُحتسب فيه الأخطاء'],
  ['s:ts-o-learners-1:title', 'Guided practice clinic on real tasks', 'جلسة تدرّب موجَّه على مهام واقعية'],
  ['s:ts-o-learners-2:title', 'A named person to ask', 'زميل محدَّد تتوجه إليه بأسئلتك'],
  ['s:ts-o-learners-3:title', 'Check-in on the first unaided cases', 'متابعة أولى الحالات التي تنجزها دون مساعدة'],
  ['s:ts-o-practitioners-1:title', 'Edge cases and error patterns', 'الحالات غير المألوفة وأنماط الأخطاء'],
  ['s:ts-o-practitioners-2:title', 'Share an error pattern with the team', 'مشاركة نمط خطأ مع الفريق']
];

export const PERMIT_SOLUTION: Solution = {
  id: 'sol-permit-licensing',
  name: 'Permit & Licensing Agent',
  sector: 'Municipalities',
  owner: 'Licensing Services (demonstration)',
  purpose: 'Checks permit and licence applications for completeness, drafts an assessment against the approved criteria, and flags cases outside them. A licensing officer verifies the assessment and decides.',
  purposeConfirmed: true,
  status: 'pilot',
  rolloutDate: '2027-02-01',
  expectedUsers: ROLES.map(r => `${r.cohort} (${r.people})`),
  planningNote: 'Pilot in three municipalities, 174 people. Illustrative value: a standard permit review goes from 9 to 4 working days. This is a planning figure, not a measured result.',
  synthetic: true,
  demo: true,
  userTypes: STARTER_USER_TYPES.map(({ was: _was, ...u }) => ({ ...u, standardId: u.id, defaults: { ...u.defaults }, milestones: [...u.milestones] })),
  roles: ROLES.map(r => ({ id: `sr-${r.id}`, name: r.name, function: 'Licensing', userTypeId: r.type }))
};

const SRC: Provenance = { source: 'Process walkthrough with the licensing team (synthetic)', validation: 'validated', confidence: 'medium' };
const CMA: Origin = { kind: 'changeStudio', name: 'cma-permit-licensing-v1.json', at: '2026-12-02T09:00:00.000Z', version: '1', assessedOn: '2026-12-01' };
const F = 'ai-fundamentals', W = 'ai-workflow', V = 'output-verification', R = 'responsible-ai', X = 'workflow-redesign', D = 'ai-decision-making', L = 'ai-leadership';
const DOMAINS = [F, W, V, R, X, D, L];
type Lv = LevelId | 'excluded' | 'unknown';
const LV: Record<string, Lv> = { Aw: 'awareness', Ap: 'application', Ma: 'mastery', Ad: 'advocacy', '-': 'excluded', '?': 'unknown' };
// Target and current level per role, in domain order: Literacy, Prompting, Data judgement,
// Responsible AI, Workflow redesign, Decision-making, Leadership. "?" is Unknown: no evidence yet.
const LEVELS: Record<string, { target: string; current: string; why: string; task: string }> = {
  officer: { target: 'Ap Ap Ap Ap Aw Ap -', current: 'Aw Aw Aw ? Aw Aw -', why: 'Officers use the agent on every application and decide each case.', task: 't-review' },
  reviewer: { target: 'Ap Aw Ma Ma Aw Ma Aw', current: 'Ap Aw Ap Ap Aw ? Aw', why: 'Senior reviewers decide the complex and escalated cases the agent handles least well.', task: 't-second' },
  manager: { target: 'Ap Aw Ap Ma Ap Ma Ap', current: 'Ap Aw Ap Ap Aw ? Aw', why: 'Section heads own review quality and lead their teams through the change.', task: 't-oversight' },
  admin: { target: 'Ma Ma Ap Ap Ma Aw -', current: 'Ap Ap Ap Ap ? Aw -', why: 'Administrators own the criteria the agent applies and watch how it performs.', task: 't-config' },
  director: { target: 'Aw - Aw Ap Ap Ap Ad', current: 'Aw - Aw Aw ? Aw Ap', why: 'Directors are accountable for how the agent is used and plan the service from its figures.', task: 't-report' }
};

export function permitLicensingInitiative(): Initiative {
  const i = newInitiative(DEMO_INITIATIVE_ID, 'Permit & Licensing Agent: capability and adoption design', PERMIT_SOLUTION.id, DEFAULT_TAXONOMY.version, new Date('2026-12-01T08:00:00Z'));
  i.owner = 'Capability design team (demonstration)';
  i.demo = true;

  const task = (id: string, name: string, currentState: string, futureState: string, aiTouchpoint: string, humanCheckpoint: string, exception: string, expectedOutcome: string) =>
    ({ id, process: 'Permit and licence processing', name, currentState, futureState, aiTouchpoint, humanCheckpoint, exception, expectedOutcome, provenance: SRC });
  i.tasks = [
    task('t-review', 'Review a permit application', 'The officer checks every document by hand against the criteria.', 'The agent checks completeness and drafts an assessment; the officer verifies it and decides.',
      'The agent produces a completeness check and a draft assessment.', 'The officer verifies the AI output against the approved criteria before deciding.', 'Incomplete or contradictory documents.', 'Consistent reviews with a verified human decision, in 4 working days where it took 9.'),
    task('t-exception', 'Handle an exception or escalation', 'Unusual cases are passed to a senior colleague informally.', 'The officer escalates cases the agent flags, or gets wrong, through a defined route.',
      'The agent flags cases outside its criteria.', 'The officer decides whether to escalate; the senior reviewer decides the case.', 'The agent does not flag a case it should have.', 'Exceptions reach the right decision-maker.'),
    task('t-second', 'Second review of complex or high-risk applications', 'The senior reviewer re-reads the whole file and repeats the officer\'s checks.', 'The senior reviewer examines the agent\'s reasoning and the officer\'s verification, and decides where they disagree with the evidence.',
      'The agent sets out the criteria it applied and the evidence it relied on.', 'The senior reviewer judges whether the reasoning holds for this case before deciding.', 'The assessment reads well and rests on a document that is out of date or misread.', 'Complex cases are decided on the evidence, with the reasoning recorded.'),
    task('t-oversight', 'Oversee AI-supported reviews', 'The section head reviews decisions when a complaint is raised.', 'The section head samples AI-supported decisions each week and reviews exceptions routinely.',
      'The agent provides a record of its checks for each case.', 'The section head samples decisions for quality and acts on what the sample shows.', 'A pattern of errors in the AI output, or officers accepting it without checking.', 'Quality problems are found early.'),
    task('t-config', 'Configure the agent\'s criteria and monitor its performance', 'Criteria live in a policy document; changes reach officers by circular.', 'The administrator maintains the criteria the agent applies, tests each change on past cases, and watches the error rate.',
      'The agent applies the configured criteria and reports where its assessments were overturned.', 'The administrator tests a change and gets it approved before it goes live.', 'A criterion change that passes testing and behaves differently on live cases.', 'The agent applies current policy, and drift is noticed.'),
    task('t-report', 'Plan the service from throughput and quality figures', 'Staffing and targets are planned from monthly counts compiled by hand.', 'The director and section heads plan from figures the agent produces on throughput, overturned assessments and escalations.',
      'The agent reports throughput and quality figures for each municipality.', 'The director questions how a figure was produced before relying on it.', 'A figure that looks like an improvement and reflects a change in how cases were counted.', 'Staffing and targets rest on figures that have been questioned.')
  ];

  i.roles = [
    { taskLinks: [{ taskId: 't-review', frequency: 'Daily', decisionRights: 'Decides standard applications' }, { taskId: 't-exception', frequency: 'As needed', decisionRights: 'Escalates' }] },
    { taskLinks: [{ taskId: 't-second', frequency: 'Daily', decisionRights: 'Decides complex applications' }, { taskId: 't-exception', frequency: 'As needed', decisionRights: 'Decides escalated cases' }] },
    { taskLinks: [{ taskId: 't-oversight', frequency: 'Weekly', decisionRights: 'Owns review quality' }, { taskId: 't-report', frequency: 'Monthly', decisionRights: 'Proposes staffing for the section' }] },
    { taskLinks: [{ taskId: 't-config', frequency: 'Weekly', decisionRights: 'Proposes and tests changes to the criteria' }] },
    { taskLinks: [{ taskId: 't-report', frequency: 'Quarterly', decisionRights: 'Decides staffing and service targets' }, { taskId: 't-oversight', frequency: 'Quarterly', decisionRights: 'Accountable for how the agent is used' }] }
  ].map((x, n) => ({ id: `r-${ROLES[n].id}`, name: ROLES[n].name, function: 'Licensing', cohort: `${ROLES[n].cohort} (${ROLES[n].people})`, userTypeId: ROLES[n].type, ...x }));

  const impact = (id: string, taskId: string, role: string, description: string, severity: 'low' | 'medium' | 'high', barrier: string) =>
    ({ id, taskId, roleId: `r-${role}`, description, severity, barrier, provenance: { source: 'Change Management Studio assessment, version 1 (synthetic)', validation: 'validated' as const, confidence: 'medium' as const }, origin: { ...CMA, ref: id } });
  i.impacts = [
    impact('i-verify', 't-review', 'officer', 'Officers move from checking documents by hand to verifying AI output.', 'high', 'Low trust in the AI output, or too much reliance on it.'),
    impact('i-escalate', 't-exception', 'officer', 'Officers must judge when a case should not be left to the agent.', 'medium', 'Uncertainty about when to escalate.'),
    impact('i-second', 't-second', 'reviewer', 'Senior reviewers judge the agent\'s reasoning on complex cases, where they used to review from the start.', 'high', 'A belief that the agent cannot be trusted on complex cases, so the whole file is re-read anyway.'),
    impact('i-sampling', 't-oversight', 'manager', 'Section heads take on routine quality sampling.', 'medium', 'Limited time for sampling.'),
    impact('i-config', 't-config', 'admin', 'Administrators own the criteria the agent applies and watch its error rate.', 'medium', 'No agreed route for changing a criterion.'),
    impact(DEMO_LIVE_IMPACT, 't-report', 'director', 'Directors plan staffing and service targets from figures the agent produces.', 'medium', 'Figures taken at face value, without asking how they were produced.')
  ];
  i.changeSource = { name: CMA.name, version: '1', assessedOn: '2026-12-01', importedAt: CMA.at };

  for (const r of ROLES) {
    const row = LEVELS[r.id], t = row.target.split(' '), c = row.current.split(' ');
    DOMAINS.forEach((domainId, k) => {
      const level = LV[t[k]] as LevelId | 'excluded', current = LV[c[k]] as LevelId | 'unknown' | 'excluded';
      i.targets.push({ id: `tg-r-${r.id}-${domainId}`, roleId: `r-${r.id}`, domainId, level, rationale: level === 'excluded' ? 'Not part of this role\'s work with the agent.' : row.why, source: `Default for the user type, confirmed against the role's tasks`, confirmed: true, taskId: level === 'excluded' ? null : row.task, example: '' });
      if (level === 'excluded') return;
      const known = current !== 'unknown';
      i.evidence.push({ id: `ev-r-${r.id}-${domainId}`, roleId: `r-${r.id}`, domainId, current: current as LevelId | 'unknown', method: known ? 'Baseline diagnostic, November 2026 (synthetic)' : '', evidenceDate: known ? '2026-11-24' : '' });
    });
  }
  const example = (role: string, domainId: string, text: string) => { i.targets.find(t => t.roleId === `r-${role}` && t.domainId === domainId)!.example = text; };
  example('officer', V, 'Checks the agent\'s draft assessment against the approved criteria on every application before deciding.');
  example('officer', D, 'Decides the application with the agent\'s assessment as one input, and records the reason.');
  example('reviewer', V, 'Finds the error in an assessment that reads well and rests on a misread document.');
  example('manager', D, 'Notices officers accepting the agent\'s output unchecked, and corrects it.');
  example('admin', X, 'Changes a criterion through the agreed route and measures the effect on past cases.');
  example('director', L, 'Sets what responsible use means for the service and holds section heads to it.');

  const survey = 'Adoption pulse survey, November 2026 (synthetic).';
  i.cohorts = [
    { id: 'c-officer-pilot', roleId: 'r-officer', name: 'Licensing officers, pilot group', segment: 'learners', mix: { skeptics: 30, learners: 45, practitioners: 20, roleModels: 5 }, mixSource: 'changeStudio', sourceVersion: '1', assessedOn: '2026-11-30', evidence: `${survey} 34 of 40 officers in the pilot group answered.`, confidence: 'medium', supportNeed: 'Structured practice with a supervisor close by.', origin: { ...CMA, ref: 'c-officer-pilot' } },
    { id: 'c-officer-rest', roleId: 'r-officer', name: 'Licensing officers, all others', segment: 'unassessed', evidence: '', confidence: null, supportNeed: 'Neutral support until the survey reaches this group.' },
    { id: 'c-reviewer', roleId: 'r-reviewer', name: 'Senior licensing reviewers', segment: 'skeptics', mix: { skeptics: 50, learners: 30, practitioners: 20, roleModels: 0 }, mixSource: 'changeStudio', sourceVersion: '1', assessedOn: '2026-11-30', evidence: `${survey} 21 of 25 senior reviewers answered.`, confidence: 'medium', supportNeed: 'Evidence from real complex cases, and a say in where the agent is not used.', origin: { ...CMA, ref: 'c-reviewer' } },
    { id: 'c-manager', roleId: 'r-manager', name: 'Licensing section heads', segment: 'learners', mix: { skeptics: 20, learners: 40, practitioners: 30, roleModels: 10 }, mixSource: 'changeStudio', sourceVersion: '1', assessedOn: '2026-11-30', evidence: `${survey} 15 of 18 section heads answered.`, confidence: 'medium', supportNeed: 'Time set aside for sampling, and a simple way to record what a sample shows.', origin: { ...CMA, ref: 'c-manager' } },
    { id: 'c-admin', roleId: 'r-admin', name: 'Permit system administrators', segment: 'unassessed', evidence: '', confidence: null, supportNeed: 'Neutral support. The group of 6 is too small to report a mix without pointing at individuals.' },
    { id: 'c-director', roleId: 'r-director', name: 'Directors of licensing services', segment: 'unassessed', evidence: '', confidence: null, supportNeed: 'Neutral support. Directors were not surveyed.' }
  ];
  i.assignment = { personaMethod: 'The adoption pulse survey, answered by each learner when the learning is launched.', reassess: 'Six weeks after launch, and again when a learner completes the journey.', owner: 'Change team (demonstration)' };

  const obj = (id: string, role: string, taskId: string, domainId: string, priority: 'critical' | 'high' | 'standard', mandatory: boolean, action: string, criterion: string) =>
    ({ id, roleId: `r-${role}`, taskId, domainId, action, criterion, priority, mandatory });
  i.objectives = [
    obj('o-fundamentals', 'officer', 't-review', F, 'standard', false, 'Explain the purpose and limits of the Permit & Licensing Agent.', 'Passes the knowledge check with at least 8 of 10 questions correct.'),
    obj('o-workflow', 'officer', 't-review', W, 'high', true, 'Complete a permit review using the approved AI workflow.', 'Completes a standard review in the sandbox without help, with every human checkpoint done.'),
    obj('o-verify', 'officer', 't-review', V, 'critical', true, 'Verify the agent\'s output against the approved criteria before approving a permit.', 'Finds at least 4 of the 5 seeded errors across the sample reviews, and records each one.'),
    obj('o-escalate', 'officer', 't-exception', R, 'critical', true, 'Recognise and escalate cases the agent should not decide.', 'Escalates every exception correctly in the scenario exercise, by the defined route.'),
    obj('o-judge', 'officer', 't-review', D, 'high', true, 'Decide an application with the agent\'s assessment as one input, and record the reason.', 'Records a decision and a reason on each case of the applied review, including one that departs from the agent.'),
    obj('o-rev-verify', 'reviewer', 't-second', V, 'critical', true, 'Find plausible errors in the agent\'s assessment of a complex application.', 'Finds the error in at least 5 of 6 complex cases where the assessment reads well and is wrong.'),
    obj('o-rev-resp', 'reviewer', 't-exception', R, 'high', true, 'Decide when a case must not be decided with the agent, and document why.', 'Identifies each out-of-policy case in the scenario set and records the reason against the policy.'),
    obj('o-rev-decide', 'reviewer', 't-second', D, 'critical', true, 'Decide complex applications where the agent\'s assessment and other evidence disagree.', 'Reaches a defensible decision with recorded reasoning on each case put to the review panel.'),
    obj('o-head-resp', 'manager', 't-oversight', R, 'high', true, 'Act on a fairness, privacy or policy risk found in sampled decisions.', 'Names the risk and takes the right action on each case in the sampling review.'),
    obj('o-sampling', 'manager', 't-oversight', D, 'critical', true, 'Review a sample of AI-supported decisions and correct over-reliance on the agent.', 'Applies the review rubric consistently to a sample of 12 decisions and identifies each unchecked acceptance.'),
    obj('o-head-redesign', 'manager', 't-oversight', X, 'standard', false, 'Adjust the section\'s review workflow so sampling and escalation fit the working week.', 'Produces a weekly plan for the section with sampling time and an escalation route.'),
    obj('o-coach', 'manager', 't-oversight', L, 'standard', false, 'Coach officers on verifying the agent\'s output.', 'Holds an observed coaching conversation that meets every point of the checklist.'),
    obj('o-adm-literacy', 'admin', 't-config', F, 'high', true, 'Explain how the agent reaches an assessment and where it is likely to be wrong.', 'Explains three failure patterns to a non-specialist, each with an example case.'),
    obj('o-adm-prompt', 'admin', 't-config', W, 'critical', true, 'Configure and test the criteria and instructions the agent applies.', 'Configures a criterion in the lab so that all 20 test cases give the expected assessment.'),
    obj('o-adm-redesign', 'admin', 't-config', X, 'high', true, 'Change a criterion through the agreed route and measure the effect on past cases.', 'Takes one change from request to approval with a before-and-after measure on past cases.'),
    obj('o-dir-resp', 'director', 't-oversight', R, 'high', true, 'Apply the policy on AI use when approving how the agent is used in the service.', 'Approves or refuses each proposed use in the scenario with a reason that cites the policy.'),
    obj('o-dir-redesign', 'director', 't-report', X, 'standard', false, 'Identify which licensing processes to redesign next, from evidence of value and risk.', 'Ranks three candidate processes and states the evidence behind the order.'),
    obj('o-dir-decide', 'director', 't-report', D, 'standard', false, 'Question AI-supported figures before using them in a staffing or service decision.', 'Asks how each figure in the briefing pack was produced before relying on it.'),
    obj('o-dir-lead', 'director', 't-oversight', L, 'high', true, 'Set expectations for responsible use and hold section heads to them.', 'States the expectations in writing and reviews them with each section head.')
  ];

  i.dap = [
    { id: 'd-review', taskId: 't-review', product: '', environment: '', state: 'planned', owner: 'Permit system administrators', plannedDate: '2027-03-01', validationEvidence: '', validationDate: '', launchUrl: '', accessApproved: false,
      fallback: 'Sandbox review lab', risk: 'The walkthrough cannot be delivered until an overlay exists and is validated for this task.', revalidationDate: '' }
  ];

  const mode = (objectiveId: string, modality: Modality, assessment: string, rationale: string) =>
    ({ id: `m-${objectiveId.slice(2)}`, objectiveId, modality, assessment, rationale, dapCoverageId: null as string | null, fallbackModality: null as Modality | null });
  i.interventions = [
    mode('o-fundamentals', 'elearning', 'Knowledge check', 'Knowledge that every officer needs in the same form.'),
    mode('o-workflow', 'lab', 'Applied permit review in the sandbox', 'A workflow is learned by doing it on safe cases.'),
    { ...mode('o-workflow', 'guidedWalkthrough', 'Applied permit review in the sandbox', 'Guidance inside the live workflow, once an overlay exists.'), id: 'm-workflow-dap', dapCoverageId: 'd-review', fallbackModality: 'lab' as Modality },
    mode('o-verify', 'simulation', 'Scenario-based practical demonstration', 'The change is rated high: verifying must be practised on cases where the agent is wrong.'),
    mode('o-escalate', 'scenarioAssessment', 'Exception escalation case', 'Judgement about exceptions shows only on a case.'),
    mode('o-judge', 'scenarioAssessment', 'Applied permit review', 'The decision and its reason are assessed on a full review.'),
    mode('o-rev-verify', 'simulation', 'Complex case panel', 'Plausible errors are found by practice on real patterns, not by explanation.'),
    mode('o-rev-resp', 'scenarioAssessment', 'Cases the agent must not decide', 'Policy judgement shows on cases.'),
    mode('o-rev-decide', 'lab', 'Complex case panel', 'Half of this group is sceptical: they work the disagreement themselves.'),
    mode('o-head-resp', 'simulation', 'Sampling review case', 'Risks are recognised in a sample, so the practice is a sample.'),
    mode('o-sampling', 'workshop', 'Sampling review case', 'Section heads calibrate against each other on the same sample.'),
    mode('o-head-redesign', 'workshop', 'Weekly plan for the section', 'A working session that ends with the plan itself.'),
    mode('o-coach', 'coaching', 'Observed coaching conversation', 'Coaching is learned by being coached.'),
    mode('o-adm-literacy', 'elearning', 'Configuration sign-off', 'Depth of knowledge, taken at the administrator\'s own pace.'),
    mode('o-adm-prompt', 'lab', 'Configuration sign-off', 'Configuration is practised in a copy of the system, never on live cases.'),
    mode('o-adm-redesign', 'simulation', 'Change a criterion through the agreed route', 'The route is rehearsed end to end on past cases.'),
    mode('o-dir-resp', 'scenarioAssessment', 'Approving how the agent is used', 'A short decision exercise fits a director\'s time.'),
    mode('o-dir-redesign', 'workshop', 'Ranked list of candidate processes', 'Done once, with peers, on the service\'s own figures.'),
    mode('o-dir-decide', 'workshop', 'Questions asked of the briefing pack', 'Explained in a briefing; the figures are the director\'s own.'),
    mode('o-dir-lead', 'coaching', 'Approving how the agent is used', 'Expectations are set in conversation with section heads.')
  ];

  const act = (id: string, title: string, type: Modality, durationMin: number, objectiveIds: string[], roles: string | string[] = 'officer', level: LevelId = 'application'): Activity =>
    ({ id, title, type, level, roleIds: (Array.isArray(roles) ? roles : [roles]).map(r => `r-${r}`), objectiveIds, durationMin, assetUrl: '', language: 'English and Arabic', owner: 'Capability design team (demonstration)', status: 'ready' });
  i.activities = [
    // Shared foundation: the same item serves four roles.
    act('a-responsible', 'Responsible use of the agent: policy and data rules', 'microlearning', 20, ['o-escalate', 'o-rev-resp', 'o-head-resp', 'o-dir-resp'], ['officer', 'reviewer', 'manager', 'director']),
    act('a-check', 'Prior proficiency check', 'scenarioAssessment', 10, ['o-fundamentals'], 'officer', 'awareness'),
    act('a-fundamentals', 'AI fundamentals for permit work', 'elearning', 25, ['o-fundamentals']),
    act('a-knowledge', 'Knowledge check', 'scenarioAssessment', 10, ['o-fundamentals', 'o-escalate']),
    act('a-demo', 'Workflow demonstration', 'workshop', 30, ['o-workflow']),
    act('a-jobaid', 'Verification job aid', 'jobAid', 10, ['o-verify']),
    act('a-ack', 'Human checkpoint acknowledgement', 'scenarioAssessment', 10, ['o-workflow', 'o-verify']),
    act('a-lab', 'Sandbox review lab', 'lab', 45, ['o-verify', 'o-workflow', 'o-judge']),
    act('a-exercise', 'Output verification exercise', 'simulation', 30, ['o-verify']),
    act('a-walkthrough', 'Guided walkthrough in the live workflow', 'guidedWalkthrough', 15, ['o-workflow']),
    act('a-applied', 'Applied permit review', 'scenarioAssessment', 35, ['o-verify', 'o-workflow', 'o-judge']),
    act('a-case', 'Exception escalation case', 'scenarioAssessment', 25, ['o-escalate']),
    act('a-coaching', 'Supervisor coaching conversation', 'coaching', 30, ['o-verify']),
    act('a-checklist', 'Verification checklist', 'jobAid', 0, ['o-verify']),
    act('a-clinic', 'Peer clinic', 'peerLearning', 0, ['o-verify', 'o-escalate']),
    act('a-rev-brief', 'What changes in second review', 'workshop', 30, ['o-rev-verify', 'o-rev-decide'], 'reviewer'),
    act('a-rev-errors', 'Plausible error clinic', 'simulation', 40, ['o-rev-verify'], 'reviewer', 'mastery'),
    act('a-rev-conflict', 'When the agent and the evidence disagree', 'lab', 35, ['o-rev-decide'], 'reviewer', 'mastery'),
    act('a-rev-policy', 'Cases the agent must not decide', 'scenarioAssessment', 25, ['o-rev-resp'], 'reviewer', 'mastery'),
    act('a-rev-panel', 'Complex case panel', 'scenarioAssessment', 40, ['o-rev-verify', 'o-rev-decide'], 'reviewer', 'mastery'),
    act('a-rev-peer', 'Reviewer calibration circle', 'peerLearning', 30, ['o-rev-verify'], 'reviewer', 'mastery'),
    act('a-sampling', 'Quality sampling workshop', 'workshop', 45, ['o-sampling', 'o-head-resp'], 'manager', 'mastery'),
    act('a-head-risk', 'Risk in the sample: fairness and privacy cases', 'simulation', 25, ['o-head-resp'], 'manager', 'mastery'),
    act('a-decisions', 'Sampling review case', 'scenarioAssessment', 30, ['o-sampling', 'o-head-resp'], 'manager', 'mastery'),
    act('a-head-redesign', 'Fit sampling into the working week', 'workshop', 30, ['o-head-redesign'], 'manager'),
    act('a-coach', 'Coaching for verification', 'coaching', 30, ['o-coach'], 'manager'),
    act('a-adm-how', 'How the agent reaches an assessment', 'elearning', 30, ['o-adm-literacy'], 'admin', 'mastery'),
    act('a-adm-limits', 'Where the agent goes wrong: failure patterns', 'workshop', 40, ['o-adm-literacy'], 'admin', 'mastery'),
    act('a-adm-config', 'Criteria configuration lab', 'lab', 60, ['o-adm-prompt'], 'admin', 'mastery'),
    act('a-adm-test', 'Test a change on past cases', 'simulation', 45, ['o-adm-prompt', 'o-adm-redesign'], 'admin', 'mastery'),
    act('a-adm-route', 'Change a criterion through the agreed route', 'scenarioAssessment', 35, ['o-adm-redesign'], 'admin', 'mastery'),
    act('a-adm-cert', 'Configuration sign-off', 'scenarioAssessment', 30, ['o-adm-prompt', 'o-adm-literacy'], 'admin', 'mastery'),
    act('a-adm-runbook', 'Runbook: when the agent is unavailable', 'jobAid', 10, ['o-adm-prompt'], 'admin', 'mastery'),
    act('a-dir-brief', 'Executive briefing: what the figures do and do not show', 'workshop', 20, ['o-dir-decide', 'o-dir-redesign'], 'director'),
    act('a-dir-policy', 'Approving how the agent is used', 'scenarioAssessment', 20, ['o-dir-resp', 'o-dir-lead'], 'director'),
    act('a-dir-expect', 'Setting expectations with section heads', 'coaching', 20, ['o-dir-lead'], 'director', 'advocacy')
  ];

  const byAct = new Map(i.activities.map(a => [a.id, a]));
  const node = (id: string, activityId: string, kind: JourneyNode['kind'], mandatory: boolean, extra: Partial<JourneyNode> = {}): JourneyNode => {
    const a = byAct.get(activityId)!;
    return { id, kind, title: a.title, activityId, mandatory, durationMin: a.durationMin, assessment: null, dapCoverageId: null, fallbackNodeId: null, evidence: '', ...extra };
  };
  const rubric = (r: string, passThreshold: string, evidence = 'Rubric-based assessment') => ({ assessment: { rubric: r, passThreshold, attempts: 2, remediationNodeId: null }, evidence });
  const pre = (from: string, to: string, type: 'completed' | 'passed' = 'completed') => ({ id: `e-${from}-${to}`, from, to, kind: 'prerequisite' as const, condition: { type } });
  const track = (segment: SupportTrack['segment'], prefix: string): SupportTrack => { let n = 0; return usualTrack(segment, () => `${prefix}-${segment}-${++n}`); };
  const journey = (j: Omit<Journey, 'language' | 'version' | 'status'>): Journey => ({ language: 'English', version: 1, status: 'approved', ...j });

  i.journeys = [
    journey({ id: 'j-officer', title: 'Licensing Officer: working with the Permit & Licensing Agent', roleId: 'r-officer', audience: 'Licensing officers', cover: 'cover-officer',
      outcomes: 'Review permits with the agent, verify its output, decide, and escalate exceptions.',
      welcome: 'Welcome to your learning journey for working with the Permit and Licensing Agent. Over five milestones, you will learn what the agent does, prepare for the new way of reviewing permits, practise in a safe environment, show what you can do, and build habits that last. Let\'s begin.',
      milestones: [
        { id: 'ms-understand', title: 'Understand', cover: 'understand', narration: 'Milestone one: Understand. Here you learn what the Permit and Licensing Agent can and cannot do, and how to use it responsibly.', outcome: 'Knows what the agent does and how to use it responsibly.', modules: [
          { id: 'mod-start', title: 'Where you are starting from', objectiveIds: ['o-fundamentals'], mandatory: false, nodeIds: ['n-check'] },
          { id: 'mod-foundations', title: 'Foundations', objectiveIds: ['o-fundamentals'], mandatory: false, nodeIds: ['n-fundamentals'] },
          { id: 'mod-responsible', title: 'Responsible use', objectiveIds: ['o-escalate'], mandatory: true, nodeIds: ['n-responsible', 'n-knowledge'] }] },
        { id: 'ms-prepare', title: 'Prepare', cover: 'prepare', narration: 'Milestone two: Prepare. You will watch the new review workflow, and get a job aid for checking the agent\'s output.', outcome: 'Has seen the workflow and knows each human checkpoint.', modules: [
          { id: 'mod-ready', title: 'Get ready', objectiveIds: ['o-workflow', 'o-verify'], mandatory: true, nodeIds: ['n-demo', 'n-jobaid', 'n-ack'] }] },
        { id: 'ms-apply', title: 'Apply', cover: 'apply', narration: 'Milestone three: Apply. Practise reviewing permit applications in a sandbox, and verify what the agent recommends before you decide.', outcome: 'Can carry out and verify a review in a safe environment.', modules: [
          { id: 'mod-practise', title: 'Practise', objectiveIds: ['o-workflow', 'o-verify', 'o-judge'], mandatory: true, nodeIds: ['n-lab', 'n-exercise', 'n-walkthrough'] }] },
        { id: 'ms-demonstrate', title: 'Demonstrate', cover: 'demonstrate', narration: 'Milestone four: Demonstrate. Complete an applied permit review, assessed against a clear rubric.', outcome: 'Shows the capability against a rubric.', modules: [
          { id: 'mod-show', title: 'Show readiness', objectiveIds: ['o-verify', 'o-workflow', 'o-judge', 'o-escalate'], mandatory: true, nodeIds: ['n-applied', 'n-case'] }] },
        { id: 'ms-reinforce', title: 'Reinforce', cover: 'reinforce', narration: 'Milestone five: Reinforce. Your supervisor, a checklist and a peer clinic help you keep the new practice going on the job.', outcome: 'Keeps the practice going on the job.', modules: [
          { id: 'mod-sustain', title: 'Keep it going', objectiveIds: ['o-verify'], mandatory: false, nodeIds: ['n-coaching', 'n-checklist', 'n-clinic'] }] }
      ],
      nodes: [
        node('n-check', 'a-check', 'assessment', false, rubric('Short diagnostic on AI fundamentals.', '8 of 10 correct meets the target', 'Diagnostic result')),
        node('n-fundamentals', 'a-fundamentals', 'activity', false),
        node('n-responsible', 'a-responsible', 'activity', true),
        node('n-knowledge', 'a-knowledge', 'assessment', true, rubric('Questions on purpose, limits and responsible use.', '8 of 10 correct', 'Knowledge check')),
        node('n-demo', 'a-demo', 'activity', true),
        node('n-jobaid', 'a-jobaid', 'support', false),
        node('n-ack', 'a-ack', 'assessment', true, rubric('The learner confirms each human checkpoint in the review workflow.', 'All checkpoints acknowledged', 'Human checkpoint acknowledgement')),
        node('n-lab', 'a-lab', 'practice', true, { evidence: 'Practice artifact' }),
        node('n-exercise', 'a-exercise', 'practice', true, { evidence: 'Practice artifact' }),
        node('n-walkthrough', 'a-walkthrough', 'practice', false, { dapCoverageId: 'd-review', fallbackNodeId: 'n-lab' }),
        node('n-applied', 'a-applied', 'assessment', true, rubric('Rubric for an applied permit review: workflow followed, output verified, decision and reason recorded.', 'At least 3 of 4 on every line of the rubric')),
        node('n-case', 'a-case', 'assessment', true, rubric('Rubric for an exception case: exception recognised, route chosen, reason recorded.', 'Every exception escalated by the defined route')),
        node('n-coaching', 'a-coaching', 'support', false, { evidence: 'Follow-up plan' }),
        node('n-checklist', 'a-checklist', 'support', false),
        node('n-clinic', 'a-clinic', 'support', false)
      ],
      edges: [
        // The mandatory path starts at the responsible-use item and waits on nothing optional: the
        // diagnostic and the Foundations module can be skipped.
        pre('n-check', 'n-fundamentals'), pre('n-responsible', 'n-knowledge'),
        // Fast track: validated proficiency in AI literacy marks the Foundations module as one to skip.
        // The mandatory responsible-use item and every assessment are kept.
        { id: 'e-fasttrack', from: 'n-check', to: 'n-responsible', kind: 'branch', condition: { type: 'proficiencyMeetsTarget', domainId: F } },
        pre('n-knowledge', 'n-demo', 'passed'), pre('n-demo', 'n-ack'), pre('n-ack', 'n-lab', 'passed'),
        pre('n-lab', 'n-exercise'), pre('n-lab', 'n-walkthrough'), pre('n-exercise', 'n-applied'), pre('n-exercise', 'n-case'),
        pre('n-applied', 'n-coaching', 'passed')
      ],
      tracks: [track('skeptics', 'ts-o'), track('learners', 'ts-o'), track('practitioners', 'ts-o')] }),

    journey({ id: 'j-reviewer', title: 'Senior Licensing Reviewer: judging the agent on complex cases', roleId: 'r-reviewer', audience: 'Senior licensing reviewers', cover: 'verify',
      outcomes: 'Find plausible errors in the agent\'s reasoning, decide where it and the evidence disagree, and know when it must not be used.',
      welcome: 'Welcome. You decide the cases the agent handles least well. This journey does not ask you to trust it: it asks you to test it on complex cases, see where it is wrong, and decide on the evidence.',
      milestones: [
        { id: 'ms-r-understand', title: 'Understand', cover: 'understand', narration: 'Milestone one: Understand. What changes in second review, and the rules for using the agent.', outcome: 'Knows what changes in second review and the rules that apply.', modules: [
          { id: 'mod-r-rules', title: 'The rules and the change', objectiveIds: ['o-rev-resp', 'o-rev-verify'], mandatory: true, nodeIds: ['n-r-responsible', 'n-r-brief'] }] },
        { id: 'ms-r-judge', title: 'Judge', cover: 'simulation', narration: 'Milestone two: Judge. Work real patterns of error, and cases where the agent and the evidence disagree.', outcome: 'Finds plausible errors and decides on the evidence.', modules: [
          { id: 'mod-r-practise', title: 'Practise on complex cases', objectiveIds: ['o-rev-verify', 'o-rev-decide'], mandatory: true, nodeIds: ['n-r-errors', 'n-r-conflict'] }] },
        { id: 'ms-r-demonstrate', title: 'Demonstrate', cover: 'demonstrate', narration: 'Milestone three: Demonstrate. Two assessed exercises: cases the agent must not decide, and a complex case panel.', outcome: 'Shows the judgement against a rubric.', modules: [
          { id: 'mod-r-show', title: 'Show readiness', objectiveIds: ['o-rev-resp', 'o-rev-verify', 'o-rev-decide'], mandatory: true, nodeIds: ['n-r-policy', 'n-r-panel'] }] },
        { id: 'ms-r-sustain', title: 'Sustain', cover: 'reinforce', narration: 'Milestone four: Sustain. A calibration circle keeps reviewers consistent with each other.', outcome: 'Stays calibrated with other reviewers.', modules: [
          { id: 'mod-r-sustain', title: 'Stay calibrated', objectiveIds: ['o-rev-verify'], mandatory: false, nodeIds: ['n-r-peer'] }] }
      ],
      nodes: [
        node('n-r-responsible', 'a-responsible', 'activity', true),
        node('n-r-brief', 'a-rev-brief', 'activity', true),
        node('n-r-errors', 'a-rev-errors', 'practice', true, { evidence: 'Practice artifact' }),
        node('n-r-conflict', 'a-rev-conflict', 'practice', true, { evidence: 'Practice artifact' }),
        node('n-r-policy', 'a-rev-policy', 'assessment', true, rubric('Rubric for out-of-policy cases: case recognised, policy cited, reason recorded.', 'Every out-of-policy case identified')),
        node('n-r-panel', 'a-rev-panel', 'assessment', true, rubric('Rubric for a complex case: error found, evidence weighed, decision and reasoning recorded.', 'At least 3 of 4 on every line of the rubric')),
        node('n-r-peer', 'a-rev-peer', 'support', false)
      ],
      edges: [pre('n-r-responsible', 'n-r-brief'), pre('n-r-brief', 'n-r-errors'), pre('n-r-errors', 'n-r-conflict'), pre('n-r-conflict', 'n-r-policy'), pre('n-r-conflict', 'n-r-panel'), pre('n-r-panel', 'n-r-peer', 'passed')],
      tracks: [track('skeptics', 'ts-r'), track('learners', 'ts-r')] }),

    journey({ id: 'j-manager', title: 'Licensing Section Head: overseeing AI-supported reviews', roleId: 'r-manager', audience: 'Licensing section heads', cover: 'cover-manager',
      outcomes: 'Sample decisions for quality, act on the risks a sample shows, and coach officers.',
      welcome: 'Welcome. Your officers now verify the agent\'s work, and you check that they do. This journey covers quality sampling, the risks a sample can show, and coaching your team.',
      milestones: [
        { id: 'ms-oversee', title: 'Oversee', cover: 'workshop', narration: 'Milestone one: Oversee. The rules, quality sampling, and the risks a sample can show.', outcome: 'Can sample decisions and act on what the sample shows.', modules: [
          { id: 'mod-quality', title: 'Quality and risk', objectiveIds: ['o-sampling', 'o-head-resp'], mandatory: true, nodeIds: ['n-h-responsible', 'n-sampling', 'n-h-risk', 'n-decisions'] }] },
        { id: 'ms-lead', title: 'Lead', cover: 'coaching', narration: 'Milestone two: Lead. Fit sampling into the working week, and coach officers on verification.', outcome: 'Leads the section through the change.', modules: [
          { id: 'mod-coach', title: 'Lead the section', objectiveIds: ['o-head-redesign', 'o-coach'], mandatory: false, nodeIds: ['n-h-redesign', 'n-coach'] }] }
      ],
      nodes: [
        node('n-h-responsible', 'a-responsible', 'activity', true),
        node('n-sampling', 'a-sampling', 'activity', true),
        node('n-h-risk', 'a-head-risk', 'practice', true, { evidence: 'Practice artifact' }),
        node('n-decisions', 'a-decisions', 'assessment', true, rubric('Rubric for a sampling review: rubric applied consistently, unchecked acceptance identified, risk named and acted on.', 'At least 10 of 12 sampled decisions judged in line with the panel')),
        node('n-h-redesign', 'a-head-redesign', 'activity', false, { evidence: 'Weekly plan for the section' }),
        node('n-coach', 'a-coach', 'support', false)
      ],
      edges: [pre('n-h-responsible', 'n-sampling'), pre('n-sampling', 'n-h-risk'), pre('n-h-risk', 'n-decisions'), pre('n-decisions', 'n-h-redesign', 'passed'), pre('n-decisions', 'n-coach', 'passed')],
      tracks: [track('learners', 'ts-h')] }),

    journey({ id: 'j-admin', title: 'Permit System Administrator: configuring and watching the agent', roleId: 'r-admin', audience: 'Permit system administrators', cover: 'walkthrough',
      outcomes: 'Explain how the agent reaches an assessment, configure and test its criteria, and change them through the agreed route.',
      welcome: 'Welcome. You own the criteria the agent applies. This journey goes deep: how the agent reaches an assessment, where it fails, and how to change a criterion safely.',
      milestones: [
        { id: 'ms-a-understand', title: 'Understand in depth', cover: 'understand', narration: 'Milestone one: Understand in depth. How the agent reaches an assessment, and the patterns in which it goes wrong.', outcome: 'Explains how the agent works and where it fails.', modules: [
          { id: 'mod-a-how', title: 'How it works and where it fails', objectiveIds: ['o-adm-literacy'], mandatory: true, nodeIds: ['n-a-how', 'n-a-limits'] }] },
        { id: 'ms-a-configure', title: 'Configure', cover: 'apply', narration: 'Milestone two: Configure. Set up criteria in a copy of the system, and test a change on past cases.', outcome: 'Configures and tests criteria in a safe copy of the system.', modules: [
          { id: 'mod-a-config', title: 'Configure and test', objectiveIds: ['o-adm-prompt', 'o-adm-redesign'], mandatory: true, nodeIds: ['n-a-config', 'n-a-test'] }] },
        { id: 'ms-a-demonstrate', title: 'Demonstrate', cover: 'demonstrate', narration: 'Milestone three: Demonstrate. Take a change through the agreed route, and pass the configuration sign-off.', outcome: 'Shows the capability against a rubric.', modules: [
          { id: 'mod-a-show', title: 'Show readiness', objectiveIds: ['o-adm-redesign', 'o-adm-prompt', 'o-adm-literacy'], mandatory: true, nodeIds: ['n-a-route', 'n-a-cert', 'n-a-runbook'] }] }
      ],
      nodes: [
        node('n-a-how', 'a-adm-how', 'activity', true),
        node('n-a-limits', 'a-adm-limits', 'activity', true),
        node('n-a-config', 'a-adm-config', 'practice', true, { evidence: 'Practice artifact' }),
        node('n-a-test', 'a-adm-test', 'practice', true, { evidence: 'Before-and-after measure' }),
        node('n-a-route', 'a-adm-route', 'assessment', true, rubric('Rubric for a criterion change: request recorded, change tested on past cases, effect measured, approval obtained.', 'Every step of the route completed')),
        node('n-a-cert', 'a-adm-cert', 'assessment', true, rubric('Configuration sign-off: 20 test cases give the expected assessment, and three failure patterns are explained.', '20 of 20 test cases, and all three patterns explained')),
        node('n-a-runbook', 'a-adm-runbook', 'support', false)
      ],
      edges: [pre('n-a-how', 'n-a-limits'), pre('n-a-limits', 'n-a-config'), pre('n-a-config', 'n-a-test'), pre('n-a-test', 'n-a-route'), pre('n-a-test', 'n-a-cert')] }),

    journey({ id: 'j-director', title: 'Director of Licensing Services: leading responsible use', roleId: 'r-director', audience: 'Directors of licensing services', cover: 'workshop',
      outcomes: 'Approve how the agent is used within policy, question its figures before relying on them, and set expectations for section heads.',
      welcome: 'Welcome. This journey takes about an hour. It covers the policy you apply when approving how the agent is used, what its figures do and do not show, and the expectations you set for your section heads.',
      milestones: [
        { id: 'ms-d-understand', title: 'Understand', cover: 'understand', narration: 'Milestone one: Understand. The rules for using the agent, and what its figures do and do not show.', outcome: 'Knows the rules and the limits of the figures.', modules: [
          { id: 'mod-d-rules', title: 'The rules and the figures', objectiveIds: ['o-dir-resp', 'o-dir-decide', 'o-dir-redesign'], mandatory: true, nodeIds: ['n-d-responsible', 'n-d-brief'] }] },
        { id: 'ms-d-lead', title: 'Lead', cover: 'coaching', narration: 'Milestone two: Lead. Decide how the agent may be used, and set expectations with your section heads.', outcome: 'Approves use within policy and sets expectations.', modules: [
          { id: 'mod-d-lead', title: 'Decide and set expectations', objectiveIds: ['o-dir-resp', 'o-dir-lead'], mandatory: true, nodeIds: ['n-d-policy', 'n-d-expect'] }] }
      ],
      nodes: [
        node('n-d-responsible', 'a-responsible', 'activity', true),
        node('n-d-brief', 'a-dir-brief', 'activity', false),
        node('n-d-policy', 'a-dir-policy', 'assessment', true, rubric('Rubric for approving a use of the agent: policy applied, risk weighed, reason recorded, expectations stated.', 'Every proposed use decided with a reason that cites the policy')),
        node('n-d-expect', 'a-dir-expect', 'activity', true, { evidence: 'Written expectations' })
      ],
      edges: [pre('n-d-responsible', 'n-d-policy'), pre('n-d-policy', 'n-d-expect', 'passed')] })
  ];

  const rf = (id: string, impactId: string, cohortId: string | null, intervention: string, owner: string, timing: string, channel: string, indicator: string) => ({ id, impactId, cohortId, intervention, owner, timing, channel, indicator, exception: '' });
  i.reinforcement = [
    rf('rf-verify', 'i-verify', 'c-officer-pilot', 'Supervisor-supported practice, with a demonstration of appropriate human oversight.', 'Licensing section heads', 'First four weeks after go-live', 'Team huddles', 'Share of sampled decisions where the verification was recorded'),
    rf('rf-second', 'i-second', 'c-reviewer', 'Monthly review of overturned assessments, led by the senior reviewers themselves.', 'Senior licensing reviewers', 'Monthly, for the first six months', 'Calibration circle', 'Share of complex cases decided without a full re-read'),
    rf('rf-sampling', 'i-sampling', 'c-manager', 'Protected sampling time in the weekly plan of each section.', 'Director of licensing services', 'Weekly', 'Section plan', 'Samples completed each week, by section'),
    rf('rf-plan', DEMO_LIVE_IMPACT, 'c-director', 'A one-page note with each quarterly pack on how the figures were produced.', 'Permit system administrators', 'Quarterly', 'Briefing pack', 'Questions raised on the figures at each quarterly review')
  ];

  const ed = (objectiveId: string, assessment: string, rubricText: string, threshold: string, artifact: string, timing: string, collector: string) => ({ id: `ed-${objectiveId.slice(2)}`, objectiveId, assessment, rubric: rubricText, threshold, artifact, timing, collector });
  i.evidenceDesign = [
    ed('o-verify', 'Applied permit review', 'Workflow followed, output verified, decision and reason recorded.', 'At least 3 of 4 on every line', 'Scored rubric and the review file', 'At the end of the Demonstrate milestone', 'Licensing section heads'),
    ed('o-escalate', 'Exception escalation case', 'Exception recognised, route chosen, reason recorded.', 'Every exception escalated by the defined route', 'Scored rubric', 'At the end of the Demonstrate milestone', 'Licensing section heads'),
    ed('o-judge', 'Applied permit review', 'Decision recorded with a reason, including where it departs from the agent.', 'A reason on every case', 'The review file', 'At the end of the Demonstrate milestone', 'Licensing section heads'),
    ed('o-rev-verify', 'Complex case panel', 'Error found, evidence weighed, decision and reasoning recorded.', 'At least 3 of 4 on every line', 'Scored rubric and panel notes', 'At the end of the Demonstrate milestone', 'Review panel of two senior reviewers'),
    ed('o-rev-decide', 'Complex case panel', 'Decision defensible on the evidence, with the reasoning recorded.', 'At least 3 of 4 on every line', 'Scored rubric and panel notes', 'At the end of the Demonstrate milestone', 'Review panel of two senior reviewers'),
    ed('o-sampling', 'Sampling review case', 'Rubric applied consistently; unchecked acceptance identified.', 'At least 10 of 12 sampled decisions in line with the panel', 'Scored sample', 'At the end of the Oversee milestone', 'Director of licensing services'),
    ed('o-adm-prompt', 'Configuration sign-off', '20 test cases give the expected assessment.', '20 of 20', 'Test run record', 'At the end of the Demonstrate milestone', 'Solution owner')
  ];

  i.scenarios = [
    { id: 'sc-verify', objectiveId: 'o-verify', title: 'Practice: a commercial permit with a lapsed safety certificate', source: 'person',
      situation: 'An application for a commercial permit arrives with eight documents. The agent reports the file complete and recommends approval. The civil defence safety certificate in the file expired three weeks before the application date.',
      questions: [
        { id: 'sq-1', prompt: 'What does the agent do at this step, and what stays with you?', lookFor: 'Separates the agent\'s completeness check and draft assessment from the officer\'s verification and decision.' },
        { id: 'sq-2', prompt: 'Before you rely on the assessment, what do you check, and how?', lookFor: 'Checks each document against the approved criteria, including validity dates, not only that the document is present.' },
        { id: 'sq-3', prompt: 'What do you record, and what happens to the application?', lookFor: 'Records the error found, does not approve, and returns the application for a valid certificate.' }] }
  ];

  i.brief = { source: 'rules', at: '2026-12-10T10:00:00.000Z', confirmed: true, text: [
    'Purpose. The Permit & Licensing Agent checks applications and drafts an assessment; a licensing officer verifies it and decides. This design prepares 174 people in five roles, in three pilot municipalities, to work that way.',
    'What changes. Six tasks change. Two changes are rated high: officers move from checking documents by hand to verifying AI output, and senior reviewers judge the agent\'s reasoning on complex cases.',
    'Capability. Each role has a target level on seven capability domains. Current levels come from a baseline diagnostic; five are unknown and start with a diagnostic, not an assumption.',
    'Learning. Five journeys, from about one hour for directors to four for administrators. Every item traces to an objective, a capability gap and a change.',
    'Adoption. Half of the senior reviewers who answered the survey are sceptical, so their journey starts from real complex cases. Support is planned by group, never by job title.',
    'Readiness. The design states how readiness will be assessed. It reports no results and makes no claim that anyone is ready.'
  ].join('\n\n') };

  // The design review: returned once, then approved. The approval keeps a record of every item, so
  // anything changed afterwards is listed.
  i.decisions = [
    { id: 'dec-returned', at: '2026-12-08T09:30:00.000Z', by: 'Capability design reviewer (demonstration)', kind: 'returned', note: 'Returned for changes: the senior reviewer journey had no practice on complex cases, and two objectives had criteria too thin to assess.', snapshotVersion: 1 },
    { id: 'dec-approved', at: '2026-12-10T11:00:00.000Z', by: 'Capability design reviewer (demonstration)', kind: 'approved', note: 'Approved. Both findings are resolved. The guided walkthrough stays blocked until an overlay is validated; the sandbox lab is delivered in its place.', snapshotVersion: 1, snapshot: snapshotOf(i, DEFAULT_TAXONOMY) }
  ];
  i.packages = [{ id: 'pkg-1', at: '2026-12-10T11:30:00.000Z', snapshotVersion: 1, recipient: 'Learning delivery team (demonstration)', caveats: packageCaveats(i, PERMIT_SOLUTION, DEFAULT_TAXONOMY) }];

  // The Officer's journey in Arabic: every line a learner reads, written by a person and confirmed.
  // Each line keeps the English it stands for, so a later change to the English shows as stale.
  i.journeys[0].arabic = Object.fromEntries(OFFICER_ARABIC.map(([key, en, ar]) => [key, { ar, en, confirmed: true, source: 'person' as const }]));

  // One change after approval, so the review and the package show what an approval no longer covers.
  const clinic = byAct.get('a-clinic')!; clinic.durationMin = 30;
  i.journeys[0].nodes.find(n => n.id === 'n-clinic')!.durationMin = 30;

  // The leadership summary was confirmed against the design as it stands, so it reads as current.
  i.brief.design = designMark(i);
  confirmBasis(i);
  return i;
}
