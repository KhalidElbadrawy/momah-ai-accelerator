// Adoption personas, the pulse survey that places a person in one, and what follows from it.
//
// A persona describes the support someone needs to adopt the AI solution. It is found from
// evidence: a survey answered by that person, or the change team's assessment of a group. It is
// never read from a job title, and it never changes a capability target, the core learning path
// or an assessment. A role decides which journey a person follows; a persona decides which support
// track they get inside it.
//
// The personas and the survey are proposed working definitions, edited in Settings. Each change
// makes a new version and earlier versions are kept.
import { SEGMENT_IDS, type AdoptionCohort, type Id, type Initiative, type Journey, type PersonaMix, type SegmentId, type SupportTrack } from './model.ts';

export interface PersonaDef {
  name: string;
  tagline: string;
  who: string;
  // A day with the tool: a few moments, each a time and what happens.
  day: { time: string; text: string }[];
  says: string[];
  signals: string[];
  helps: string[];
  backfires: string[];
  next: string;
}

export type Dimension = 'openness' | 'use' | 'advocacy';
export const DIMENSIONS: Dimension[] = ['openness', 'use', 'advocacy'];
export const DIMENSION_NAMES: Record<Dimension, string> = { openness: 'Openness', use: 'Use and confidence', advocacy: 'Advocacy' };
export interface PulseQuestion { id: Id; text: string; dimension: Dimension }
// Every question is answered from 1 (strongly disagree) to 5 (strongly agree). A cut-off is the
// lowest average on its dimension that counts as "yes".
export interface PulseSurvey { questions: PulseQuestion[]; cutoffs: Record<Dimension, number> }
export const SCALE = ['Strongly disagree', 'Disagree', 'Neither agree nor disagree', 'Agree', 'Strongly agree'];

export interface AdoptionModel { version: number; personas: Record<SegmentId, PersonaDef>; survey: PulseSurvey; changedAt?: string; note?: string }
export interface AdoptionRecord { id: 'adoption'; name: string; versions: AdoptionModel[] }
export const ADOPTION_ID = 'adoption';

export const DEFAULT_ADOPTION: AdoptionModel = {
  version: 1,
  personas: {
    skeptics: {
      name: 'Skeptics', tagline: 'Not convinced yet, and often for a good reason.',
      who: 'People who doubt that the AI solution will help them, or who worry about what it means for their work. They have usually seen tools come and go. Their doubt is information: they often see real risks first.',
      day: [
        { time: '08:30', text: 'Opens the case list and starts the first review the way it has always been done.' },
        { time: '10:15', text: 'The solution offers a draft assessment. It stays unopened; the documents are checked by hand.' },
        { time: '13:00', text: 'Hears a colleague mention an AI mistake at lunch, and remembers it.' },
        { time: '15:40', text: 'Tries the solution once on a simple case, checks everything twice, and says nothing about it.' }
      ],
      says: ['“I have done this for years without it.”', '“Who is accountable when it is wrong?”', '“Show me it works on a real case.”'],
      signals: ['Low or no use where use is optional', 'Works around the solution', 'Asks about accountability and errors'],
      helps: ['A peer they respect showing a real case', 'Honest talk about limits and who is accountable', 'A safe place to try it where mistakes do not count', 'Their concerns recorded and answered'],
      backfires: ['Mandating use without listening', 'Overselling what the solution can do', 'Treating doubt as resistance'],
      next: 'Learners, once one real case has gone well and their main concern has an answer.'
    },
    learners: {
      name: 'Learners', tagline: 'Willing, and still finding their feet.',
      who: 'People who are open to the solution and want to use it, but are not yet confident. They follow the steps carefully and need to know they are doing it right.',
      day: [
        { time: '08:30', text: 'Opens the job aid beside the solution before starting the first case.' },
        { time: '10:15', text: 'Uses the draft assessment, then checks every line against the criteria, slowly.' },
        { time: '13:00', text: 'Asks a colleague whether an odd output is normal.' },
        { time: '15:40', text: 'Finishes a case with the solution unaided for the first time today.' }
      ],
      says: ['“Am I doing this right?”', '“What do I do when it looks wrong?”', '“Can someone check this with me?”'],
      signals: ['Uses the solution on simple cases', 'Asks many questions', 'Slower than before while learning'],
      helps: ['Guided practice on real tasks', 'Short job aids at the point of work', 'Quick feedback and a named person to ask', 'Time to practise without pressure on speed'],
      backfires: ['Too much theory before practice', 'Measuring speed too early', 'Leaving questions unanswered'],
      next: 'Practitioners, once routine cases are done unaided and errors are caught.'
    },
    practitioners: {
      name: 'Practitioners', tagline: 'Using it well, every day.',
      who: 'People who use the solution as part of normal work, check its output properly and know what to do when it is wrong. They are the steady middle the change depends on.',
      day: [
        { time: '08:30', text: 'Works through the morning cases with the solution, checking each output against the criteria.' },
        { time: '10:15', text: 'Spots a plausible but wrong output, corrects it and records why.' },
        { time: '13:00', text: 'Escalates a case the solution should not decide, through the defined route.' },
        { time: '15:40', text: 'Notices a pattern in the errors and mentions it to the supervisor.' }
      ],
      says: ['“It saves me time on the routine cases.”', '“I still check it; that is the job.”', '“It gets this kind of case wrong.”'],
      signals: ['Regular, appropriate use', 'Catches and records errors', 'Escalates correctly'],
      helps: ['Harder scenarios and edge cases', 'A way to report error patterns that is acted on', 'Recognition for good checking, not only speed'],
      backfires: ['Repeating basic training', 'Ignoring the problems they report', 'Assuming they need no support at all'],
      next: 'Role models, when they start helping others and improving how the team works.'
    },
    roleModels: {
      name: 'Role models', tagline: 'Showing others the way.',
      who: 'People who use the solution well and bring others with them. Colleagues ask them first. They improve how the team works with the solution and are honest about its limits.',
      day: [
        { time: '08:30', text: 'Shows a new colleague how they check an output before deciding.' },
        { time: '10:15', text: 'Shares a short tip with the team on a tricky kind of case.' },
        { time: '13:00', text: 'Tells the solution owner about a limit they have found, with examples.' },
        { time: '15:40', text: 'Sits with a doubtful colleague on one real case, at that colleague\'s pace.' }
      ],
      says: ['“Let me show you how I check it.”', '“Here is where it helps, and here is where it does not.”', '“We could do this step better.”'],
      signals: ['Others go to them for help', 'Suggests improvements', 'Speaks honestly about limits'],
      helps: ['A recognised role as a champion or coach', 'Time set aside to help others', 'A direct line to the solution owner'],
      backfires: ['Adding the role on top of a full workload', 'Using them to push a message they do not believe', 'Taking their goodwill for granted'],
      next: 'They stay role models while they have the time and the standing to help.'
    }
  },
  survey: {
    questions: [
      { id: 'q1', dimension: 'openness', text: 'I believe this AI solution can help me do my work better.' },
      { id: 'q2', dimension: 'openness', text: 'I am willing to change how I work in order to use it.' },
      { id: 'q3', dimension: 'openness', text: 'I trust its output enough to work with it, once I have checked it.' },
      { id: 'q4', dimension: 'use', text: 'I use the solution in my day-to-day work.' },
      { id: 'q5', dimension: 'use', text: 'I can complete my tasks with it without help.' },
      { id: 'q6', dimension: 'use', text: 'I know what to do when its output is wrong.' },
      { id: 'q7', dimension: 'advocacy', text: 'I help colleagues use the solution.' },
      { id: 'q8', dimension: 'advocacy', text: 'I suggest ways to use it better.' }
    ],
    cutoffs: { openness: 3, use: 3.5, advocacy: 4 }
  }
};

export const startingAdoption = (): AdoptionRecord => ({ id: ADOPTION_ID, name: 'Adoption personas and pulse survey', versions: [DEFAULT_ADOPTION] });
export const currentAdoption = (r: AdoptionRecord): AdoptionModel => r.versions[r.versions.length - 1];

// ---- The rubric ----
export interface PulseResult {
  persona: SegmentId | 'unassessed';
  // The average on each dimension, or null when a question on it was left unanswered.
  scores: Record<Dimension, number | null>;
  reason: string;
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
// The same rule for the change team's group survey and for one person at launch:
//   incomplete                         -> Unassessed (never guessed)
//   openness below its cut-off         -> Skeptic
//   open, use below its cut-off        -> Learner
//   open and using, advocacy at cut-off -> Role model
//   open and using otherwise           -> Practitioner
export function personaFromScores(s: Record<Dimension, number>, c: Record<Dimension, number>): SegmentId {
  if (s.openness < c.openness) return 'skeptics';
  if (s.use < c.use) return 'learners';
  return s.advocacy >= c.advocacy ? 'roleModels' : 'practitioners';
}
export function pulsePersona(survey: PulseSurvey, answers: Record<Id, number | undefined>): PulseResult {
  const scores = Object.fromEntries(DIMENSIONS.map(d => {
    const qs = survey.questions.filter(q => q.dimension === d);
    const vals = qs.map(q => answers[q.id]);
    return [d, qs.length > 0 && vals.every(v => typeof v === 'number' && v >= 1 && v <= 5) ? mean(vals as number[]) : null];
  })) as Record<Dimension, number | null>;
  const open = survey.questions.filter(q => typeof answers[q.id] !== 'number').length;
  if (DIMENSIONS.some(d => scores[d] === null)) return { persona: 'unassessed', scores, reason: `${open} question${open === 1 ? ' is' : 's are'} unanswered, so no persona is assigned.` };
  const s = scores as Record<Dimension, number>, c = survey.cutoffs, persona = personaFromScores(s, c);
  const f = (n: number) => n.toFixed(1);
  const reason = persona === 'skeptics' ? `Openness averages ${f(s.openness)}, below the cut-off of ${f(c.openness)}.`
    : persona === 'learners' ? `Openness is at or above ${f(c.openness)}, and use and confidence averages ${f(s.use)}, below the cut-off of ${f(c.use)}.`
      : persona === 'roleModels' ? `Openness and use are at or above their cut-offs, and advocacy averages ${f(s.advocacy)}, at or above ${f(c.advocacy)}.`
        : `Openness and use are at or above their cut-offs, and advocacy averages ${f(s.advocacy)}, below ${f(c.advocacy)}.`;
  return { persona, scores, reason };
}
// Personas no set of answers can reach with these cut-offs.
export function unreachablePersonas(survey: PulseSurvey): SegmentId[] {
  const reach = new Set<SegmentId>(), grid = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
  for (const o of grid) for (const u of grid) for (const a of grid) reach.add(personaFromScores({ openness: o, use: u, advocacy: a }, survey.cutoffs));
  return SEGMENT_IDS.filter(s => !reach.has(s));
}

const text = (s: unknown, max: number) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
const list = (v: unknown, max: number) => Array.isArray(v) && v.length <= max && v.every(x => text(x, 300));
export function surveyProblem(s: PulseSurvey): string | null {
  if (!s || !Array.isArray(s.questions) || s.questions.length < 3 || s.questions.length > 20) return 'The survey needs between 3 and 20 questions.';
  if (s.questions.some(q => !q || !/^[a-z0-9-]{1,40}$/.test(q.id) || !text(q.text, 300) || !DIMENSIONS.includes(q.dimension))) return 'Each question needs wording and a dimension.';
  if (new Set(s.questions.map(q => q.id)).size !== s.questions.length) return 'Two questions share an identifier.';
  if (DIMENSIONS.some(d => !s.questions.some(q => q.dimension === d))) return 'Each dimension needs at least one question: openness, use and confidence, and advocacy.';
  if (!s.cutoffs || DIMENSIONS.some(d => typeof s.cutoffs[d] !== 'number' || !(s.cutoffs[d] >= 1 && s.cutoffs[d] <= 5))) return 'Each cut-off is a number from 1 to 5.';
  return null;
}
// Why a record cannot be saved, or null when it can. The server applies this to every save.
export function adoptionProblem(data: unknown): string | null {
  const r = data as AdoptionRecord;
  if (!r || r.id !== ADOPTION_ID || !Array.isArray(r.versions) || r.versions.length === 0 || r.versions.length > 500) return 'The record is not an adoption model.';
  for (const [i, v] of r.versions.entries()) {
    if (!v || v.version !== i + 1) return 'Versions must be numbered in order from 1.';
    if (!v.personas || SEGMENT_IDS.some(s => {
      const p = v.personas[s];
      return !p || !text(p.name, 60) || !text(p.tagline, 200) || !text(p.who, 800) || !text(p.next, 300) || !list(p.says, 8) || !list(p.signals, 8) || !list(p.helps, 8) || !list(p.backfires, 8)
        || !Array.isArray(p.day) || p.day.length > 8 || p.day.some(d => !d || !text(d.time, 20) || !text(d.text, 300));
    })) return 'Each of the four personas needs a name, a description and its lists, each line a short sentence.';
    const sp = surveyProblem(v.survey);
    if (sp) return sp;
  }
  return null;
}
export function adoptionChanges(from: AdoptionModel, to: AdoptionModel): string[] {
  const out: string[] = [];
  for (const s of SEGMENT_IDS) if (JSON.stringify(from.personas[s]) !== JSON.stringify(to.personas[s])) out.push(`The description of ${to.personas[s].name} changed.`);
  if (JSON.stringify(from.survey.questions) !== JSON.stringify(to.survey.questions)) out.push('The survey questions changed.');
  for (const d of DIMENSIONS) if (from.survey.cutoffs[d] !== to.survey.cutoffs[d]) out.push(`The cut-off for ${DIMENSION_NAMES[d].toLowerCase()} changed from ${from.survey.cutoffs[d]} to ${to.survey.cutoffs[d]}.`);
  return out;
}

// ---- The mix of personas in a group ----
export const mixTotal = (m: PersonaMix | undefined): number => SEGMENT_IDS.reduce((n, s) => n + (m?.[s] ?? 0), 0);
export const hasMix = (c: Pick<AdoptionCohort, 'mix'>): boolean => mixTotal(c.mix) > 0;
export function mixProblem(m: PersonaMix | undefined): string | null {
  if (!m || mixTotal(m) === 0) return null;
  if (SEGMENT_IDS.some(s => { const v = m[s] ?? 0; return !Number.isInteger(v) || v < 0 || v > 100; })) return 'Each share is a whole number from 0 to 100.';
  return mixTotal(m) === 100 ? null : `The shares add up to ${mixTotal(m)}%. They must add up to 100%.`;
}
// The largest share, for a one-word summary. A tie has no single answer.
export function largestShare(m: PersonaMix | undefined): SegmentId | null {
  const ranked = SEGMENT_IDS.map(s => [s, m?.[s] ?? 0] as const).sort((a, b) => b[1] - a[1]);
  return ranked[0][1] > 0 && ranked[0][1] > ranked[1][1] ? ranked[0][0] : null;
}
// The mix of a role across its cohorts that have one. Cohorts are not weighted: sizes are unknown.
export function roleMix(init: Initiative, roleId: Id): PersonaMix | null {
  const mixes = init.cohorts.filter(c => c.roleId === roleId && hasMix(c) && !mixProblem(c.mix)).map(c => c.mix!);
  if (mixes.length === 0) return null;
  return Object.fromEntries(SEGMENT_IDS.map(s => [s, Math.round(mixes.reduce((n, m) => n + (m[s] ?? 0), 0) / mixes.length)]));
}
export const MIX_SOURCES = { studio: 'Entered in this studio', changeStudio: 'From the Change Management Studio' } as const;

// ---- Support tracks ----
// What each persona usually needs beside the core journey. A start, to edit.
const USUAL: Record<SegmentId, { focus: string; supports: { title: string; format: string; timing: 'start' | 'during' | 'end' }[] }> = {
  skeptics: { focus: 'Build trust first: real cases, honest limits, a safe place to try.', supports: [
    { title: 'A peer shows one real case, start to finish', format: 'Peer session, 30 minutes', timing: 'start' },
    { title: 'Questions and concerns session with the solution owner', format: 'Group session', timing: 'start' },
    { title: 'Safe practice where mistakes do not count', format: 'Practice space', timing: 'during' }] },
  learners: { focus: 'Build confidence: guided practice, help at the point of work, quick feedback.', supports: [
    { title: 'Guided practice clinic on real tasks', format: 'Clinic, weekly', timing: 'during' },
    { title: 'A named person to ask', format: 'Buddy', timing: 'during' },
    { title: 'Check-in on the first unaided cases', format: 'Coaching, 15 minutes', timing: 'end' }] },
  practitioners: { focus: 'Stretch and keep: harder cases, and a way to report what goes wrong.', supports: [
    { title: 'Edge cases and error patterns', format: 'Scenario set', timing: 'during' },
    { title: 'Share an error pattern with the team', format: 'Team huddle', timing: 'end' }] },
  roleModels: { focus: 'Equip them to bring others along, with time to do it.', supports: [
    { title: 'Champion briefing: the role, the time and the limits', format: 'Briefing', timing: 'start' },
    { title: 'Coach a colleague on one real case', format: 'Peer coaching', timing: 'during' },
    { title: 'Feedback line to the solution owner', format: 'Monthly call', timing: 'end' }] }
};
export const TIMING_NAMES: Record<string, string> = { start: 'Before the journey', during: 'During the journey', end: 'After the journey' };
export function usualTrack(segment: SegmentId, makeId: () => Id): SupportTrack {
  return { segment, focus: USUAL[segment].focus, supports: USUAL[segment].supports.map(s => ({ id: makeId(), ...s, note: '' })) };
}
export const trackOf = (j: Journey, segment: SegmentId): SupportTrack | undefined => j.tracks?.find(t => t.segment === segment);
export const timingName = (j: Journey, timing: string): string => TIMING_NAMES[timing] ?? `After “${j.milestones.find(m => m.id === timing)?.title ?? 'a milestone that was removed'}”`;

// ---- The assignment rule: a requirement for whoever implements the learning ----
// The studio never places a named person. It states the rule the learning platform must follow.
export const DEFAULT_ASSIGNMENT = {
  personaMethod: 'The adoption pulse survey, answered by each learner when the learning is launched.',
  reassess: 'Six weeks after launch, and again when a learner completes the journey.',
  owner: ''
};
export function assignmentStatements(init: Initiative, model: AdoptionModel): string[] {
  const a = { ...DEFAULT_ASSIGNMENT, ...init.assignment };
  const byRole = init.roles.map(r => {
    const js = init.journeys.filter(j => j.roleId === r.id);
    return `${r.name || 'Unnamed role'}: ${js.length ? js.map(j => `“${j.title}”`).join(' and ') : 'no journey has been built yet'}`;
  });
  const tracked = init.journeys.filter(j => j.tracks?.some(t => t.supports.length > 0));
  return [
    `Each learner is assigned a learning journey by their role. ${byRole.join('; ')}.`,
    tracked.length
      ? `Inside the journey, each learner gets the support track for their adoption persona: ${SEGMENT_IDS.map(s => model.personas[s].name).join(', ')}. A track adds support. It does not change the core path, the mandatory items or any assessment.`
      : 'No support tracks have been designed yet, so every learner gets the core journey with standard support.',
    `How the persona is found: ${a.personaMethod.trim() || DEFAULT_ASSIGNMENT.personaMethod} The survey and its scoring rubric are version ${model.version} and are included in this package.`,
    'A learner with no persona, or with an incomplete survey, gets the core journey with standard support. A persona is never taken from a job title, and it never changes a capability target.',
    `Re-assessment: ${a.reassess.trim() || DEFAULT_ASSIGNMENT.reassess} A learner whose persona changes moves to the matching track and keeps their progress.`,
    'The group mix recorded in this design is the change team\'s finding for planning. It does not place any individual.'
  ];
}
