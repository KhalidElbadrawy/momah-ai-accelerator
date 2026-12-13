// The data model. One initiative is one versioned record; every item inside it has a stable id and
// names the items it depends on, so a journey activity can be traced back to an objective, a
// capability, a task and the evidence behind it.
//
// Three things are kept apart on purpose:
//   role        what work is performed        -> decides target capabilities
//   proficiency what can be done now vs target -> decides learning depth and assessment
//   adoption    what support a cohort needs    -> decides coaching and reinforcement only

export type Id = string;

// ---- Taxonomy (editable in Settings; each change makes a new version) ----
export const LEVEL_IDS = ['awareness', 'application', 'mastery', 'advocacy'] as const;
export type LevelId = (typeof LEVEL_IDS)[number];
export interface LevelDef { id: LevelId; name: string; definition: string }
export interface DomainDef { id: Id; name: string; description: string; retired?: boolean }
// changedAt and note record when and why a version was made (absent on the starting version).
// indicators: the capability framework. For each domain and level, two or three behaviours that can
// be observed at work. They are what a level means in practice, and they are versioned with the rest.
export type Indicators = Record<Id, Partial<Record<LevelId, string[]>>>;
export interface Taxonomy { version: number; levels: LevelDef[]; domains: DomainDef[]; indicators?: Indicators; changedAt?: string; note?: string }

export const SEGMENT_IDS = ['skeptics', 'learners', 'practitioners', 'roleModels'] as const;
export type SegmentId = (typeof SEGMENT_IDS)[number];

// ---- Evidence and review ----
export type Validation = 'provisional' | 'validated';
export type Confidence = 'low' | 'medium' | 'high';
export interface Provenance { source: string; validation: Validation; confidence?: Confidence }

// What an item was confirmed against: a fingerprint of each upstream item at that moment.
// When an upstream item changes, the fingerprints stop matching and the item needs review.
export type Basis = Record<string, string>;
export interface Reviewable { basis?: Basis }

// Where an item came from when it was not typed in this studio: a spreadsheet, the Change
// Management Studio's assessment file, or a document read by Rafeeq. A snapshot, never a live link.
export interface Origin {
  kind: 'file' | 'changeStudio' | 'document';
  name: string;          // the file name
  at: string;            // when it was imported
  where?: string;        // row, page or slide
  version?: string;      // the assessment version, for the Change Management Studio
  assessedOn?: string;
  ref?: string;          // the item's own reference in the source, used to match a newer file
}

// ---- AI solution (shared by many initiatives) ----
// A user type groups the roles that use the solution in the same way (an operator, a reviewer).
// It carries a default capability architecture and a default journey outline. Both are starting
// points for a role: the role's own tasks decide, and every default is confirmed by a person.
export interface UserType {
  id: Id;
  // The ministry-wide user type this one stands for. Its name and description come from there.
  standardId?: Id;
  name: string;
  description: string;
  defaults: Record<Id, LevelId | 'excluded'>;
  milestones: string[];
}
// A role defined once on the solution, so each initiative does not retype it.
export interface SolutionRole { id: Id; name: string; function: string; userTypeId: Id | null }

export type SolutionStatus = 'unknown' | 'planned' | 'pilot' | 'live';
export interface Solution {
  id: Id;
  name: string;
  sector: string;
  owner: string;
  purpose: string;
  purposeConfirmed: boolean;
  status: SolutionStatus;
  rolloutDate: string;
  // Expected, not validated: shown as proposals in step 4, never as confirmed roles.
  expectedUsers: string[];
  // A planning assumption only. It never fills in adoption data.
  planningNote: string;
  synthetic: boolean;
  // Part of the guided demonstration. Loaded and reset as a set; never mixed with real work.
  demo?: boolean;
  // Retired from the list of solutions and from "Start an initiative". Its initiatives are kept.
  archived?: boolean;
  userTypes?: UserType[];
  roles?: SolutionRole[];
}

// ---- Discover ----
export interface Task extends Reviewable {
  id: Id;
  process: string;
  name: string;
  currentState: string;
  futureState: string;
  aiTouchpoint: string;
  humanCheckpoint: string;
  exception: string;
  expectedOutcome: string;
  provenance: Provenance;
  origin?: Origin;
}

export type Severity = 'low' | 'medium' | 'high';
export interface ChangeImpact extends Reviewable {
  id: Id;
  taskId: Id;
  roleId: Id | null;
  description: string;
  severity: Severity;
  barrier: string;
  provenance: Provenance;
  origin?: Origin;
}

// ---- Diagnose ----
export interface RoleTaskLink { taskId: Id; frequency: string; decisionRights: string }
export interface Role extends Reviewable {
  id: Id;
  name: string;
  function: string;
  cohort: string;
  taskLinks: RoleTaskLink[];
  // The user type on the solution this role belongs to, if any. It supplies defaults only.
  userTypeId?: Id | null;
  origin?: Origin;
}

export interface CapabilityTarget extends Reviewable {
  id: Id;
  roleId: Id;
  domainId: Id;
  // 'excluded' records a decision that this domain is not required for the role.
  level: LevelId | 'excluded';
  rationale: string;
  source: string;
  confirmed: boolean;
  // The task that makes this level necessary, and what the level looks like on this solution.
  taskId?: Id | null;
  example?: string;
}

export interface CapabilityEvidence extends Reviewable {
  id: Id;
  roleId: Id;
  domainId: Id;
  // Unknown stays unknown. It is never treated as Awareness.
  current: LevelId | 'unknown';
  method: string;
  evidenceDate: string;
  origin?: Origin;
}

export type PersonaMix = Partial<Record<SegmentId, number>>;
export interface AdoptionCohort extends Reviewable {
  id: Id;
  roleId: Id;
  name: string;
  // 'unassessed' is a valid answer. A segment is never inferred from the role.
  segment: SegmentId | 'unassessed';
  // The share of the cohort in each persona, in whole percent adding up to 100. It is the change
  // team's finding about a group; it places no individual. Empty means not assessed.
  mix?: PersonaMix;
  mixSource?: 'studio' | 'changeStudio';
  assessedOn?: string;
  sourceVersion?: string;
  origin?: Origin;
  evidence: string;
  confidence: Confidence | null;
  supportNeed: string;
}

// ---- Architect ----
export type Priority = 'critical' | 'high' | 'standard';
export interface Objective extends Reviewable {
  id: Id;
  roleId: Id;
  taskId: Id;
  domainId: Id;
  action: string;
  criterion: string;
  priority: Priority;
  mandatory: boolean;
}

export const MODALITIES = [
  'elearning', 'microlearning', 'video', 'workshop', 'lab', 'simulation', 'scenarioAssessment',
  'coaching', 'peerLearning', 'jobAid', 'guidedWalkthrough', 'inWorkflowPractice'
] as const;
export type Modality = (typeof MODALITIES)[number];
// These two need a Digital Adoption Platform overlay on the exact task before they can be delivered.
export const DAP_MODALITIES: readonly Modality[] = ['guidedWalkthrough', 'inWorkflowPractice'];

export interface Intervention extends Reviewable {
  id: Id;
  objectiveId: Id;
  modality: Modality;
  assessment: string;
  rationale: string;
  dapCoverageId: Id | null;
  fallbackModality: Modality | null;
}

// ---- Design ----
export interface Activity extends Reviewable {
  id: Id;
  title: string;
  type: Modality;
  level: LevelId;
  roleIds: Id[];
  objectiveIds: Id[];
  durationMin: number;
  assetUrl: string;
  language: string;
  owner: string;
  status: 'draft' | 'ready';
  origin?: Origin;
}

export type DapState = 'notAssessed' | 'unavailable' | 'planned' | 'unvalidated' | 'validated';
export interface DapCoverage extends Reviewable {
  id: Id;
  taskId: Id;
  product: string;
  environment: string;
  state: DapState;
  owner: string;
  plannedDate: string;
  validationEvidence: string;
  validationDate: string;
  launchUrl: string;
  accessApproved: boolean;
  fallback: string;
  risk: string;
  revalidationDate: string;
}

export type NodeKind = 'activity' | 'assessment' | 'practice' | 'support';
export interface AssessmentRule { rubric: string; passThreshold: string; attempts: number; remediationNodeId: Id | null }
export interface JourneyNode extends Reviewable {
  id: Id;
  kind: NodeKind;
  title: string;
  activityId: Id | null;
  mandatory: boolean;
  durationMin: number;
  assessment: AssessmentRule | null;
  dapCoverageId: Id | null;
  // Shown to the learner in place of this node while its DAP dependency is blocked.
  fallbackNodeId: Id | null;
  evidence: string;
}
export interface JourneyModule { id: Id; title: string; objectiveIds: Id[]; mandatory: boolean; nodeIds: Id[] }
// cover: a picture from the media library, or one Rafeeq generated ("media:<id>").
// narration: the script read to the learner when the milestone opens.
export interface Milestone { id: Id; title: string; outcome: string; modules: JourneyModule[]; cover?: string; narration?: string }
export type EdgeCondition =
  | { type: 'completed' }
  | { type: 'passed' }
  | { type: 'proficiencyMeetsTarget'; domainId: Id };
export interface Edge { id: Id; from: Id; to: Id; kind: 'prerequisite' | 'branch'; condition: EdgeCondition }
// A support track: what a persona gets beside the core journey. It adds support only; it never
// changes the path, the mandatory items or an assessment. timing is 'start', 'during', 'end' or a
// milestone id (after that milestone).
// message: the wording a learner in this persona receives. Written or confirmed by a person.
export interface TrackSupport { id: Id; title: string; format: string; timing: string; note: string; message?: string }
export interface SupportTrack { segment: SegmentId; focus: string; supports: TrackSupport[] }
export type JourneyStatus = 'draft' | 'inReview' | 'approved';
export interface Journey {
  id: Id;
  title: string;
  roleId: Id;
  audience: string;
  outcomes: string;
  language: string;
  version: number;
  status: JourneyStatus;
  cover?: string;
  welcome?: string;
  milestones: Milestone[];
  nodes: JourneyNode[];
  edges: Edge[];
  tracks?: SupportTrack[];
  // High-severity changes a person decided to answer by reinforcement and not by a practice item:
  // impact id to the reason given.
  changeWaivers?: Record<Id, string>;
  // Arabic for the text a learner reads, keyed by where it belongs (see shared/arabic.ts). Each
  // entry keeps the English it was written for, so a later change to the English is noticed.
  arabic?: Record<string, ArabicText>;
}
export interface ArabicText { ar: string; en: string; confirmed: boolean; source: 'ai' | 'person' }

export interface Reinforcement extends Reviewable {
  id: Id;
  impactId: Id;
  cohortId: Id | null;
  intervention: string;
  owner: string;
  timing: string;
  channel: string;
  indicator: string;
  // Recorded when a barrier is knowingly left unaddressed.
  exception: string;
}

// ---- Validate and hand over ----
export interface EvidenceDesign extends Reviewable {
  id: Id;
  objectiveId: Id;
  assessment: string;
  rubric: string;
  threshold: string;
  artifact: string;
  timing: string;
  collector: string;
}

// snapshot: what the design held when it was approved, so later changes can be listed.
export type Snapshot = Record<string, [label: string, fingerprint: string, facts: string]>;
export interface Decision { id: Id; at: string; by: string; kind: 'approved' | 'returned' | 'exception'; note: string; snapshotVersion: number | null; snapshot?: Snapshot }

// A practice scenario for one objective: a situation from the task, and questions that test what a
// person must check. "lookFor" says what a good answer shows; it is not a pass mark.
export interface ScenarioQuestion { id: Id; prompt: string; lookFor: string }
export interface Scenario { id: Id; objectiveId: Id; title: string; situation: string; questions: ScenarioQuestion[]; source: 'ai' | 'rules' | 'person' }
export interface PackageRecord { id: Id; at: string; snapshotVersion: number; recipient: string; caveats: string[] }

// ---- Initiative ----
export const SCHEMA_VERSION = 1;
export interface Initiative {
  id: Id;
  schemaVersion: number;
  name: string;
  solutionId: Id;
  owner: string;
  createdAt: string;
  // Labelled on every screen and export. Real MoMAH data waits for approved controls.
  synthetic: boolean;
  // Part of the guided demonstration: restored or removed by "Reset demo data".
  demo?: boolean;
  taxonomyVersion: number;
  // The newest taxonomy version someone has looked at and decided to keep this initiative's own
  // version against. A newer taxonomy than both marks the initiative as needing review.
  taxonomyReviewed?: number;
  tasks: Task[];
  impacts: ChangeImpact[];
  roles: Role[];
  targets: CapabilityTarget[];
  evidence: CapabilityEvidence[];
  cohorts: AdoptionCohort[];
  objectives: Objective[];
  interventions: Intervention[];
  activities: Activity[];
  dap: DapCoverage[];
  journeys: Journey[];
  reinforcement: Reinforcement[];
  evidenceDesign: EvidenceDesign[];
  decisions: Decision[];
  packages: PackageRecord[];
  // How the learning platform is to place each learner. A requirement, not a placement.
  assignment?: { personaMethod: string; reassess: string; owner: string };
  // The design this one was started from. Everything copied arrived to be confirmed.
  copiedFrom?: { id: Id; name: string; at: string };
  // A one-page summary for leadership. A draft until a person confirms it.
  // `design` is a fingerprint of the design content when the summary was drafted or last confirmed.
  brief?: { text: string; source: 'ai' | 'rules'; at: string; confirmed: boolean; design?: string };
  // Where this design departs from a delivery standard, and why. Key: "mode:<modality>" or "track:<segment>".
  standardExceptions?: { key: string; reason: string }[];
  // Practice scenarios and questions for the people who build the learning content.
  scenarios?: Scenario[];
  // The Change Management Studio assessment last imported: a snapshot with its version and date.
  changeSource?: { name: string; version: string; assessedOn: string; importedAt: string };
}

export function newInitiative(id: Id, name: string, solutionId: Id, taxonomyVersion: number, now = new Date()): Initiative {
  return {
    id, schemaVersion: SCHEMA_VERSION, name, solutionId, owner: '', createdAt: now.toISOString(), synthetic: true, taxonomyVersion,
    tasks: [], impacts: [], roles: [], targets: [], evidence: [], cohorts: [], objectives: [], interventions: [],
    activities: [], dap: [], journeys: [], reinforcement: [], evidenceDesign: [], decisions: [], packages: []
  };
}

// ---- The flow: six groups, fifteen steps ----
// A group is what the designer sees on the progress bar; the steps are the screens inside it.
export interface StepDef { n: number; stage: string; title: string; output: string }
export const STAGES = ['Solution and business', 'Change impact', 'People and capability', 'Learning design', 'Learning journey', 'Readiness and handoff'] as const;
export const STEPS: StepDef[] = [
  { n: 1, stage: 'Solution and business', title: 'AI solution', output: 'Versioned solution profile' },
  { n: 2, stage: 'Solution and business', title: 'Business process and value', output: 'Process impact map' },
  { n: 3, stage: 'Change impact', title: 'Change assessment', output: 'Change impact register' },
  { n: 4, stage: 'People and capability', title: 'Affected roles', output: 'Role and task matrix' },
  { n: 5, stage: 'People and capability', title: 'Capability architecture', output: 'Capability architecture: every role on every domain' },
  { n: 6, stage: 'People and capability', title: 'Current capability', output: 'Capability gap register' },
  { n: 7, stage: 'People and capability', title: 'Adoption needs', output: 'Adoption support map' },
  { n: 8, stage: 'Learning design', title: 'Objectives', output: 'Measurable objectives for the gaps' },
  { n: 9, stage: 'Learning design', title: 'Learning and assessment modes', output: 'Intervention and assessment strategy' },
  { n: 10, stage: 'Learning design', title: 'Activity catalogue', output: 'Versioned activity catalogue' },
  { n: 11, stage: 'Learning journey', title: 'Journey builder', output: 'Interactive pathway and manifest' },
  { n: 12, stage: 'Learning journey', title: 'Adoption reinforcement', output: 'Reinforcement plan' },
  { n: 13, stage: 'Readiness and handoff', title: 'Readiness evidence', output: 'Readiness design, not actual results' },
  { n: 14, stage: 'Readiness and handoff', title: 'Design review', output: 'Validated snapshot and decision log' },
  { n: 15, stage: 'Readiness and handoff', title: 'Handoff package', output: 'Versioned handoff package' }
];
// Where a step lives. Three steps are whole screens of their own.
export const stepPath = (initiativeId: Id, n: number): string =>
  `/i/${initiativeId}/${n === 11 ? 'journeys' : n === 14 ? 'review' : n === 15 ? 'handoff' : `steps/${n}`}`;
