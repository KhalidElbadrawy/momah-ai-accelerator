// Synthetic demonstration data: the Permit & Licensing Agent scenario from the architecture
// documents. It is illustrative only. It is not an approved MoMAH curriculum, role model or
// assessment standard, and every screen and export labels it as synthetic.
import { newInitiative, type Activity, type Initiative, type JourneyNode, type Modality, type Provenance, type Solution } from '../model.ts';
import { confirmBasis } from '../rules/review.ts';
import { DEFAULT_TAXONOMY } from '../taxonomy.ts';

export const PERMIT_SOLUTION: Solution = {
  id: 'sol-permit-licensing',
  name: 'Permit & Licensing Agent',
  sector: 'Municipalities',
  owner: '',
  purpose: 'Supports licensing officers in reviewing permit and licence applications.',
  purposeConfirmed: false,
  status: 'unknown',
  rolloutDate: '',
  expectedUsers: ['Licensing officers'],
  planningNote: 'Expected adoption focus: Practitioners and Learners. This is a planning assumption, not evidence about any cohort.',
  synthetic: true,
  userTypes: [
    { id: 'ut-operator', standardId: 'ut-operator', name: 'End User', description: 'An operator who uses the solution to carry out the task, case by case.',
      defaults: { 'ai-fundamentals': 'application', 'responsible-ai': 'application', 'ai-workflow': 'application', 'output-verification': 'application', 'ai-leadership': 'awareness' },
      milestones: ['Understand the agent and the rules', 'Review an application with the agent', 'Check, decide and escalate'] },
    { id: 'ut-supervisor', standardId: 'ut-supervisor', name: 'People Manager', description: 'A supervisor who oversees a team that uses the solution and leads them through the change.',
      defaults: { 'ai-fundamentals': 'application', 'responsible-ai': 'mastery', 'ai-workflow': 'awareness', 'output-verification': 'mastery', 'ai-leadership': 'advocacy' },
      milestones: ['Understand the agent and the rules', 'Oversee quality and risk', 'Lead the team through the change'] }
  ],
  roles: [
    { id: 'sr-officer', name: 'Licensing Officer', function: 'Licensing', userTypeId: 'ut-operator' },
    { id: 'sr-manager', name: 'Licensing Manager', function: 'Licensing', userTypeId: 'ut-supervisor' }
  ]
};

const SRC: Provenance = { source: 'Illustrative scenario from the architecture documents', validation: 'provisional', confidence: 'low' };
const TBD = '[to be set with MoMAH]';

export function permitLicensingInitiative(): Initiative {
  const i = newInitiative('demo-permit-licensing', 'Permit & Licensing Agent: capability and adoption design', PERMIT_SOLUTION.id, DEFAULT_TAXONOMY.version, new Date('2026-12-12T08:00:00Z'));
  i.owner = 'Demonstration';

  i.tasks = [
    { id: 't-review', process: 'Permit and licence processing', name: 'Review a permit application',
      currentState: 'The officer checks every document by hand against the criteria.',
      futureState: 'The agent checks completeness and drafts an assessment; the officer verifies it and decides.',
      aiTouchpoint: 'The agent produces a completeness check and a draft assessment.',
      humanCheckpoint: 'The officer verifies the AI output against the approved criteria before deciding.',
      exception: 'Incomplete or contradictory documents.', expectedOutcome: 'Consistent reviews with a verified human decision.', provenance: SRC },
    { id: 't-exception', process: 'Permit and licence processing', name: 'Handle an exception or escalation',
      currentState: 'Unusual cases are passed to a manager informally.',
      futureState: 'The officer escalates cases the agent flags, or gets wrong, through a defined route.',
      aiTouchpoint: 'The agent flags cases outside its criteria.',
      humanCheckpoint: 'The officer decides whether to escalate; the manager decides the case.',
      exception: 'The agent does not flag a case it should have.', expectedOutcome: 'Exceptions reach the right decision-maker.', provenance: SRC },
    { id: 't-oversight', process: 'Permit and licence processing', name: 'Oversee AI-supported reviews',
      currentState: 'The manager reviews decisions when a complaint is raised.',
      futureState: 'The manager samples AI-supported decisions and reviews exceptions routinely.',
      aiTouchpoint: 'The agent provides a record of its checks for each case.',
      humanCheckpoint: 'The manager samples decisions for quality.',
      exception: 'A pattern of errors in AI output.', expectedOutcome: 'Quality problems are found early.', provenance: SRC }
  ];

  i.roles = [
    { id: 'r-officer', name: 'Licensing Officer', function: 'Licensing', cohort: 'Licensing officers', userTypeId: 'ut-operator', taskLinks: [
      { taskId: 't-review', frequency: 'Daily', decisionRights: 'Decides standard applications' },
      { taskId: 't-exception', frequency: 'As needed', decisionRights: 'Escalates' }] },
    { id: 'r-manager', name: 'Licensing Manager', function: 'Licensing', cohort: 'Licensing managers', userTypeId: 'ut-supervisor', taskLinks: [
      { taskId: 't-exception', frequency: 'As needed', decisionRights: 'Decides escalated cases' },
      { taskId: 't-oversight', frequency: 'Weekly', decisionRights: 'Owns review quality' }] }
  ];

  i.impacts = [
    { id: 'i-verify', taskId: 't-review', roleId: 'r-officer', description: 'Officers move from checking documents by hand to verifying AI output.', severity: 'high', barrier: 'Low trust in the AI output, or too much reliance on it.', provenance: SRC },
    { id: 'i-escalate', taskId: 't-exception', roleId: 'r-officer', description: 'Officers must judge when a case should not be left to the agent.', severity: 'medium', barrier: 'Uncertainty about when to escalate.', provenance: SRC },
    { id: 'i-sampling', taskId: 't-oversight', roleId: 'r-manager', description: 'Managers take on routine quality sampling.', severity: 'medium', barrier: 'Limited time for sampling.', provenance: SRC }
  ];

  const target = (roleId: string, domainId: string, level: Initiative['targets'][number]['level']) =>
    ({ id: `tg-${roleId}-${domainId}`, roleId, domainId, level, rationale: 'Illustrative target from the roles and proficiency note.', source: SRC.source, confirmed: true });
  i.targets = [
    target('r-officer', 'ai-fundamentals', 'application'), target('r-officer', 'responsible-ai', 'application'),
    target('r-officer', 'ai-workflow', 'application'), target('r-officer', 'output-verification', 'application'),
    target('r-officer', 'ai-leadership', 'awareness'),
    target('r-manager', 'ai-fundamentals', 'application'), target('r-manager', 'responsible-ai', 'mastery'),
    target('r-manager', 'ai-workflow', 'awareness'), target('r-manager', 'output-verification', 'mastery'),
    target('r-manager', 'ai-leadership', 'advocacy')
  ];

  const ev = (roleId: string, domainId: string, current: Initiative['evidence'][number]['current']) =>
    ({ id: `ev-${roleId}-${domainId}`, roleId, domainId, current, method: current === 'unknown' ? '' : 'Illustrative baseline survey', evidenceDate: current === 'unknown' ? '' : '2026-11-30' });
  i.evidence = [
    ev('r-officer', 'ai-fundamentals', 'awareness'), ev('r-officer', 'responsible-ai', 'unknown'),
    ev('r-officer', 'ai-workflow', 'awareness'), ev('r-officer', 'output-verification', 'awareness'),
    ev('r-officer', 'ai-leadership', 'awareness'),
    ev('r-manager', 'ai-fundamentals', 'application'), ev('r-manager', 'responsible-ai', 'application'),
    ev('r-manager', 'ai-workflow', 'awareness'), ev('r-manager', 'output-verification', 'unknown'),
    ev('r-manager', 'ai-leadership', 'application')
  ];

  i.cohorts = [
    { id: 'c-officer-pilot', roleId: 'r-officer', name: 'Licensing officers, pilot group', segment: 'learners', mix: { skeptics: 25, learners: 50, practitioners: 20, roleModels: 5 }, mixSource: 'studio', assessedOn: '2026-11-30', evidence: 'Illustrative pulse survey of the pilot group.', confidence: 'low', supportNeed: 'Structured practice with a supervisor close by.' },
    { id: 'c-officer-rest', roleId: 'r-officer', name: 'Licensing officers, all others', segment: 'unassessed', evidence: '', confidence: null, supportNeed: 'Neutral support until evidence exists.' },
    { id: 'c-manager', roleId: 'r-manager', name: 'Licensing managers', segment: 'unassessed', evidence: '', confidence: null, supportNeed: 'Neutral support until evidence exists.' }
  ];

  i.objectives = [
    { id: 'o-verify', roleId: 'r-officer', taskId: 't-review', domainId: 'output-verification', action: 'Verify AI-generated permit information against the approved criteria.', criterion: `Finds the seeded errors in a sample review; threshold ${TBD}.`, priority: 'critical', mandatory: true },
    { id: 'o-workflow', roleId: 'r-officer', taskId: 't-review', domainId: 'ai-workflow', action: 'Complete a permit review using the approved AI workflow.', criterion: 'Completes a standard review in the sandbox without help.', priority: 'high', mandatory: true },
    { id: 'o-escalate', roleId: 'r-officer', taskId: 't-exception', domainId: 'responsible-ai', action: 'Recognise and escalate cases the agent should not decide.', criterion: 'Escalates each exception correctly in a scenario exercise.', priority: 'critical', mandatory: true },
    { id: 'o-fundamentals', roleId: 'r-officer', taskId: 't-review', domainId: 'ai-fundamentals', action: 'Explain the purpose and limits of the Permit & Licensing Agent.', criterion: `Passes a knowledge check; pass mark ${TBD}.`, priority: 'standard', mandatory: false },
    { id: 'o-sampling', roleId: 'r-manager', taskId: 't-oversight', domainId: 'output-verification', action: 'Review a sample of AI-supported decisions for quality.', criterion: 'Applies the review rubric consistently to a sample set.', priority: 'critical', mandatory: true },
    { id: 'o-decide', roleId: 'r-manager', taskId: 't-exception', domainId: 'responsible-ai', action: 'Decide escalated exceptions in line with policy.', criterion: 'Decides each case in a scenario set with a recorded reason.', priority: 'high', mandatory: true },
    { id: 'o-coach', roleId: 'r-manager', taskId: 't-oversight', domainId: 'ai-leadership', action: 'Coach officers on verifying AI output.', criterion: 'Holds an observed coaching conversation against a checklist.', priority: 'standard', mandatory: false }
  ];

  i.dap = [
    { id: 'd-review', taskId: 't-review', product: '', environment: '', state: 'planned', owner: '', plannedDate: '', validationEvidence: '', validationDate: '', launchUrl: '', accessApproved: false,
      fallback: 'Sandbox review lab', risk: 'The walkthrough cannot be delivered until an overlay exists and is validated for this task.', revalidationDate: '' }
  ];

  const mode = (id: string, objectiveId: string, modality: Modality, assessment: string, dapCoverageId: string | null = null, fallbackModality: Modality | null = null) =>
    ({ id, objectiveId, modality, assessment, rationale: 'Illustrative choice for the demonstration scenario.', dapCoverageId, fallbackModality });
  i.interventions = [
    mode('m-verify', 'o-verify', 'simulation', 'Scenario-based practical demonstration'),
    mode('m-workflow-lab', 'o-workflow', 'lab', 'Applied permit review in the sandbox'),
    mode('m-workflow-dap', 'o-workflow', 'guidedWalkthrough', 'Applied permit review in the sandbox', 'd-review', 'lab'),
    mode('m-escalate', 'o-escalate', 'scenarioAssessment', 'Exception escalation case'),
    mode('m-fundamentals', 'o-fundamentals', 'elearning', 'Knowledge check'),
    mode('m-sampling', 'o-sampling', 'workshop', 'Rubric-based review of a sample set'),
    mode('m-decide', 'o-decide', 'scenarioAssessment', 'Escalation decisions case'),
    mode('m-coach', 'o-coach', 'coaching', 'Observed coaching conversation')
  ];

  const act = (id: string, title: string, type: Modality, durationMin: number, objectiveIds: string[], roleId = 'r-officer', level: Activity['level'] = 'application'): Activity =>
    ({ id, title, type, level, roleIds: [roleId], objectiveIds, durationMin, assetUrl: '', language: 'English', owner: '', status: 'draft' });
  i.activities = [
    act('a-check', 'Prior proficiency check', 'scenarioAssessment', 10, ['o-fundamentals'], 'r-officer', 'awareness'),
    act('a-fundamentals', 'AI fundamentals for permit work', 'elearning', 25, ['o-fundamentals'], 'r-officer', 'awareness'),
    act('a-responsible', 'Responsible use scenario', 'microlearning', 20, ['o-escalate']),
    act('a-knowledge', 'Knowledge check', 'scenarioAssessment', 10, ['o-fundamentals', 'o-escalate'], 'r-officer', 'awareness'),
    act('a-demo', 'Workflow demonstration', 'workshop', 30, ['o-workflow']),
    act('a-jobaid', 'Verification job aid', 'jobAid', 10, ['o-verify']),
    act('a-ack', 'Human checkpoint acknowledgement', 'scenarioAssessment', 10, ['o-workflow', 'o-verify']),
    act('a-lab', 'Sandbox review lab', 'lab', 45, ['o-workflow', 'o-verify']),
    act('a-exercise', 'Output verification exercise', 'simulation', 30, ['o-verify']),
    act('a-walkthrough', 'Guided walkthrough in the live workflow', 'guidedWalkthrough', 15, ['o-workflow']),
    act('a-applied', 'Applied permit review', 'scenarioAssessment', 35, ['o-verify', 'o-workflow']),
    act('a-case', 'Exception escalation case', 'scenarioAssessment', 25, ['o-escalate']),
    act('a-coaching', 'Supervisor coaching conversation', 'coaching', 30, ['o-verify']),
    act('a-checklist', 'Verification checklist', 'jobAid', 0, ['o-verify']),
    act('a-clinic', 'Peer clinic', 'peerLearning', 0, ['o-verify', 'o-escalate']),
    act('a-sampling', 'Quality sampling workshop', 'workshop', 60, ['o-sampling'], 'r-manager', 'mastery'),
    act('a-decisions', 'Escalation decisions case', 'scenarioAssessment', 40, ['o-decide'], 'r-manager', 'mastery'),
    act('a-coach', 'Coaching for verification', 'coaching', 30, ['o-coach'], 'r-manager', 'advocacy')
  ];

  const byAct = new Map(i.activities.map(a => [a.id, a]));
  const node = (id: string, activityId: string, kind: JourneyNode['kind'], mandatory: boolean, extra: Partial<JourneyNode> = {}): JourneyNode => {
    const a = byAct.get(activityId)!;
    return { id, kind, title: a.title, activityId, mandatory, durationMin: a.durationMin, assessment: null, dapCoverageId: null, fallbackNodeId: null, evidence: '', ...extra };
  };
  const rubric = (r: string, passThreshold = TBD) => ({ assessment: { rubric: r, passThreshold, attempts: 2, remediationNodeId: null } });
  const pre = (from: string, to: string, type: 'completed' | 'passed' = 'completed') => ({ id: `e-${from}-${to}`, from, to, kind: 'prerequisite' as const, condition: { type } });

  i.journeys = [
    { id: 'j-officer', title: 'Licensing Officer: working with the Permit & Licensing Agent', roleId: 'r-officer', audience: 'Licensing officers',
      outcomes: 'Review permits with the agent, verify its output, and escalate exceptions.', language: 'English', version: 1, status: 'draft', cover: 'cover-officer', welcomeAudio: 'welcome',
      welcome: 'Welcome to your learning journey for working with the Permit and Licensing Agent. Over five milestones, you will learn what the agent does, prepare for the new way of reviewing permits, practise in a safe environment, show what you can do, and build habits that last. Let\'s begin.',
      milestones: [
        { id: 'ms-understand', title: 'Understand', cover: 'understand', audio: 'understand', narration: 'Milestone one: Understand. Here you learn what the Permit and Licensing Agent can and cannot do, and how to use it responsibly.', outcome: 'Knows what the agent does and how to use it responsibly.', modules: [
          { id: 'mod-start', title: 'Where you are starting from', objectiveIds: ['o-fundamentals'], mandatory: false, nodeIds: ['n-check'] },
          { id: 'mod-foundations', title: 'Foundations', objectiveIds: ['o-fundamentals'], mandatory: false, nodeIds: ['n-fundamentals'] },
          { id: 'mod-responsible', title: 'Responsible use', objectiveIds: ['o-escalate'], mandatory: true, nodeIds: ['n-responsible', 'n-knowledge'] }] },
        { id: 'ms-prepare', title: 'Prepare', cover: 'prepare', audio: 'prepare', narration: 'Milestone two: Prepare. You will watch the new review workflow, and get a job aid for checking the agent\'s output.', outcome: 'Has seen the workflow and knows each human checkpoint.', modules: [
          { id: 'mod-ready', title: 'Get ready', objectiveIds: ['o-workflow', 'o-verify'], mandatory: true, nodeIds: ['n-demo', 'n-jobaid', 'n-ack'] }] },
        { id: 'ms-apply', title: 'Apply', cover: 'apply', audio: 'apply', narration: 'Milestone three: Apply. Practise reviewing permit applications in a sandbox, and verify what the agent recommends before you decide.', outcome: 'Can carry out and verify a review in a safe environment.', modules: [
          { id: 'mod-practise', title: 'Practise', objectiveIds: ['o-workflow', 'o-verify'], mandatory: true, nodeIds: ['n-lab', 'n-exercise', 'n-walkthrough'] }] },
        { id: 'ms-demonstrate', title: 'Demonstrate', cover: 'demonstrate', audio: 'demonstrate', narration: 'Milestone four: Demonstrate. Complete an applied permit review, assessed against a clear rubric.', outcome: 'Shows the capability against a rubric.', modules: [
          { id: 'mod-show', title: 'Show readiness', objectiveIds: ['o-verify', 'o-workflow', 'o-escalate'], mandatory: true, nodeIds: ['n-applied', 'n-case'] }] },
        { id: 'ms-reinforce', title: 'Reinforce', cover: 'reinforce', audio: 'reinforce', narration: 'Milestone five: Reinforce. Your supervisor, a checklist and a peer clinic help you keep the new practice going on the job.', outcome: 'Keeps the practice going on the job.', modules: [
          { id: 'mod-sustain', title: 'Keep it going', objectiveIds: ['o-verify'], mandatory: false, nodeIds: ['n-coaching', 'n-checklist', 'n-clinic'] }] }
      ],
      nodes: [
        node('n-check', 'a-check', 'assessment', false, rubric('Short diagnostic on AI fundamentals.')),
        node('n-fundamentals', 'a-fundamentals', 'activity', false),
        node('n-responsible', 'a-responsible', 'activity', true),
        node('n-knowledge', 'a-knowledge', 'assessment', true, { ...rubric('Questions on purpose, limits and responsible use.'), evidence: 'Knowledge check' }),
        node('n-demo', 'a-demo', 'activity', true),
        node('n-jobaid', 'a-jobaid', 'support', false),
        node('n-ack', 'a-ack', 'assessment', true, { ...rubric('The learner confirms each human checkpoint in the review workflow.', 'All checkpoints acknowledged'), evidence: 'Human checkpoint acknowledgement' }),
        node('n-lab', 'a-lab', 'practice', true, { evidence: 'Practice artifact' }),
        node('n-exercise', 'a-exercise', 'practice', true, { evidence: 'Practice artifact' }),
        node('n-walkthrough', 'a-walkthrough', 'practice', false, { dapCoverageId: 'd-review', fallbackNodeId: 'n-lab' }),
        node('n-applied', 'a-applied', 'assessment', true, { ...rubric('Rubric for an applied permit review: workflow followed, output verified, decision recorded.'), evidence: 'Rubric-based assessment' }),
        node('n-case', 'a-case', 'assessment', true, { ...rubric('Rubric for an exception case: exception recognised, route chosen, reason recorded.'), evidence: 'Rubric-based assessment' }),
        node('n-coaching', 'a-coaching', 'support', false, { evidence: 'Follow-up plan' }),
        node('n-checklist', 'a-checklist', 'support', false),
        node('n-clinic', 'a-clinic', 'support', false)
      ],
      edges: [
        pre('n-check', 'n-fundamentals'), pre('n-fundamentals', 'n-responsible'), pre('n-responsible', 'n-knowledge'),
        // Fast-track: validated proficiency in AI fundamentals skips the Foundations module.
        // The mandatory responsible-use scenario and every assessment are kept.
        { id: 'e-fasttrack', from: 'n-check', to: 'n-responsible', kind: 'branch', condition: { type: 'proficiencyMeetsTarget', domainId: 'ai-fundamentals' } },
        pre('n-knowledge', 'n-demo', 'passed'), pre('n-demo', 'n-ack'), pre('n-ack', 'n-lab', 'passed'),
        pre('n-lab', 'n-exercise'), pre('n-lab', 'n-walkthrough'), pre('n-exercise', 'n-applied'), pre('n-exercise', 'n-case'),
        pre('n-applied', 'n-coaching', 'passed')
      ] },
    { id: 'j-manager', title: 'Licensing Manager: overseeing AI-supported reviews', roleId: 'r-manager', audience: 'Licensing managers',
      outcomes: 'Sample decisions for quality, decide escalations, and coach officers.', language: 'English', version: 1, status: 'draft', cover: 'cover-manager',
      milestones: [
        { id: 'ms-oversee', title: 'Oversee', cover: 'workshop', outcome: 'Can review quality and decide exceptions.', modules: [
          { id: 'mod-quality', title: 'Quality and exceptions', objectiveIds: ['o-sampling', 'o-decide'], mandatory: true, nodeIds: ['n-sampling', 'n-decisions'] }] },
        { id: 'ms-lead', title: 'Lead', cover: 'coaching', outcome: 'Supports officers in verifying AI output.', modules: [
          { id: 'mod-coach', title: 'Coach others', objectiveIds: ['o-coach'], mandatory: false, nodeIds: ['n-coach'] }] }
      ],
      nodes: [
        node('n-sampling', 'a-sampling', 'activity', true),
        node('n-decisions', 'a-decisions', 'assessment', true, { ...rubric('Rubric for escalation decisions: policy applied, reason recorded.'), evidence: 'Rubric-based assessment' }),
        node('n-coach', 'a-coach', 'support', false)
      ],
      edges: [pre('n-sampling', 'n-decisions'), pre('n-decisions', 'n-coach', 'passed')] }
  ];

  i.reinforcement = [
    { id: 'rf-verify', impactId: 'i-verify', cohortId: 'c-officer-pilot', intervention: 'Supervisor-supported practice, with a demonstration of appropriate human oversight.', owner: 'Licensing manager',
      timing: 'First four weeks after go-live', channel: 'Team huddles', indicator: TBD, exception: '' }
  ];

  // Steps 13 to 15 are left open so the demonstration shows a design that is not yet reviewed.
  confirmBasis(i);
  return i;
}
