// Delivery standards: how each learning mode and each persona's support track must be developed,
// implemented and accepted. One ministry-wide set, edited in Settings and read in Foundations. A
// handoff package carries only the standards its design uses, with the version it was built on.
// The set that ships here is a starter drawn from common practice. It is not ministry policy until
// the ministry confirms it.
import { MODALITIES, SEGMENT_IDS, type Initiative, type Modality, type SegmentId } from './model.ts';

export const STANDARDS_ID = 'delivery-standards';
export const STANDARD_PARTS = ['develop', 'implement', 'accept'] as const;
export type StandardPart = (typeof STANDARD_PARTS)[number];
export const PART_NAMES: Record<StandardPart, string> = { develop: 'Develop', implement: 'Implement', accept: 'Accept' };
export const PART_HINTS: Record<StandardPart, string> = { develop: 'How it must be built', implement: 'How it must be delivered', accept: 'What is checked before sign-off' };
export type Standard = Record<StandardPart, string[]>;
export interface StandardsRecord {
  id: typeof STANDARDS_ID; name: string; version: number;
  // False while the set is still the starter or an unconfirmed edit of it.
  confirmed: boolean;
  modes: Record<Modality, Standard>;
  tracks: Record<SegmentId, Standard>;
  changedAt?: string;
}
// A design's recorded departure from one standard. The key is "mode:<modality>" or "track:<segment>".
export interface StandardException { key: string; reason: string }
export const modeKey = (m: Modality) => `mode:${m}`;
export const trackKey = (s: SegmentId) => `track:${s}`;

const ALL = [
  'English and Modern Standard Arabic, with the Arabic confirmed by a fluent reviewer.',
  'Meets WCAG 2.1 AA: keyboard use, captions or transcripts, readable contrast.'
];
const s = (develop: string[], implement: string[], accept: string[]): Standard => ({ develop, implement, accept });

const MODES: Record<Modality, Standard> = {
  elearning: s(
    ['One module covers one objective and runs 20 minutes or less.', 'The learner does something at least every three screens: a decision, a check or a practice.', 'Uses the real task and screens of the AI solution, not generic examples.', ...ALL, 'Packaged as SCORM 2004 or xAPI so completion and score can be recorded.'],
    ['Assigned by role through the learning platform, with a stated completion date.', 'Can be paused and resumed, and works on a ministry laptop without extra software.'],
    ['Reviewed by a subject expert for accuracy against the current version of the solution.', 'Tested end to end on the learning platform before release.']),
  microlearning: s(
    ['One idea per item, five minutes or less.', 'Stands alone: makes sense without the item before it.', ...ALL],
    ['Released in a planned sequence, no more than three a week.', 'Reachable from where the work happens, in two clicks or fewer.'],
    ['Each item names the one thing the learner will do differently.', 'Reviewed by a subject expert.']),
  video: s(
    ['Six minutes or less per video. Longer topics are split.', 'Shows the real task on the real screens, recorded on the current version of the solution.', 'Captions in both languages and a written transcript.'],
    ['Hosted where the ministry can replace it when the solution changes.', 'Each video is followed by a question or a practice step, never left on its own.'],
    ['Reviewed by a subject expert.', 'Re-recorded when a screen it shows changes.']),
  workshop: s(
    ['A facilitator guide with timings, the activities and the answers expected.', 'At least half the time is practice on real cases, not presentation.', 'Participant materials in both languages.'],
    ['No more than 16 participants to one facilitator.', 'The facilitator has used the solution on real work.', 'Run in person or live online, with joining details sent at least five working days ahead.'],
    ['Piloted once with a small group before the full schedule.', 'Attendance and the practice results are recorded.']),
  lab: s(
    ['A practice environment that mirrors the live solution, with synthetic cases only.', 'Step-by-step tasks with the expected result for each.', 'Cases include at least one exception the AI handles badly.'],
    ['Each learner has their own access. No shared logins.', 'A coach or expert is available during the session.'],
    ['Every task has been run through by a subject expert.', 'No real personal or case data anywhere in the environment.']),
  simulation: s(
    ['Built from a real case, with decision points where the learner must judge the AI output.', 'At least one path where accepting the AI output is the wrong choice.', 'Feedback explains why, at every decision.', ...ALL],
    ['Completed individually. Repeatable until the learner is confident.', 'Results are visible to the learner and, in summary, to their supervisor.'],
    ['Every branch has been tested.', 'Reviewed by a subject expert for realism.']),
  scenarioAssessment: s(
    ['A written rubric with the behaviours that earn each score.', 'A stated pass threshold and number of attempts.', 'Scenarios are drawn from real work and differ between attempts.'],
    ['Taken without help, under the conditions stated in the design.', 'A learner who does not pass is sent to the remediation set in the journey.'],
    ['Rubric and threshold approved by the capability owner.', 'Two assessors score a sample the same way before it is used.']),
  coaching: s(
    ['A short coach guide: what to observe, the questions to ask and what good looks like.', 'A record sheet for each conversation.'],
    ['One to one, 30 minutes, at the learner\'s place of work or live online.', 'The coach is a supervisor or expert who has been briefed on the guide.', 'The first conversation happens within two weeks of the learner starting to use the solution.'],
    ['Each conversation is recorded as held, with one agreed next step.', 'The capability owner samples the records each month.']),
  peerLearning: s(
    ['A simple format: one real case brought, discussed and a lesson written down.', 'A named convenor for each group.'],
    ['Groups of four to eight from the same role.', 'Held at a regular time, at least monthly, for 45 minutes or less.'],
    ['Lessons are written down and shared with the change team.', 'Attendance is recorded.']),
  jobAid: s(
    ['One page, or one screen, for one task.', 'Written as steps to follow, with the checks a person must make on AI output.', 'Shows the version of the solution it was written for.', ...ALL],
    ['Available at the point of work: in the solution, pinned, or printed at the desk.', 'Replaced within five working days when the solution changes.'],
    ['Tested by someone new to the task, who completes it using only the aid.', 'Reviewed by a subject expert.']),
  guidedWalkthrough: s(
    ['Built on the exact screen and task it guides, on the current version of the solution.', 'Each step states what to do and what to check.', 'Can be dismissed and restarted by the learner.'],
    ['Delivered only when its on-screen guidance overlay is validated and in date.', 'When it is not, the alternative named in the design is delivered instead.'],
    ['Validated on the live screen by a subject expert.', 'Revalidated after every release of the solution.']),
  inWorkflowPractice: s(
    ['Practice happens on real work, with a person checking the output before it counts.', 'States which cases are suitable for practice and which are not.'],
    ['Delivered only when its on-screen guidance overlay is validated and in date.', 'A named reviewer checks each practice case in the first weeks.'],
    ['The reviewer and the review period are named before launch.', 'Practice results are kept apart from performance records.'])
};

const TRACKS: Record<SegmentId, Standard> = {
  skeptics: s(
    ['Starts from the concern, stated in the group\'s own words, and answers it with evidence from the ministry\'s own cases.', 'Says plainly what the AI does not do and where a person still decides.'],
    ['Led by a respected peer or direct supervisor, in person or live. Not by email alone.', 'Begins before launch and continues for at least six weeks after.', 'Concerns raised are written down and answered within ten working days.'],
    ['Every concern raised has a recorded answer.', 'The pulse survey is repeated after the track, and the result is reported for the group, never for a person.']),
  learners: s(
    ['Extra guided practice on the tasks the group finds hardest.', 'Short, frequent and low-stakes. Mistakes are expected and safe.'],
    ['A named person to ask, reachable within one working day.', 'Runs alongside the core journey, in the first four weeks of use.'],
    ['Each learner has had at least one practice session with feedback.', 'Questions asked are collected and fed back into the job aids.']),
  practitioners: s(
    ['Material that goes beyond the basics: harder cases, exceptions and efficient ways of working.', 'Optional. Never a condition of completing the core journey.'],
    ['Offered once the core journey is complete.', 'Kept short, so it does not take time from the work itself.'],
    ['Take-up is recorded for the group.', 'Reviewed each quarter against what practitioners say they need.']),
  roleModels: s(
    ['A brief for the role: what is asked of them, how much time, and what they are not responsible for.', 'Talking points and real examples they can use with colleagues.'],
    ['Taking part is voluntary and agreed with the person\'s supervisor.', 'Time for it is protected: at least two hours a month.', 'A regular check-in with the change team.'],
    ['Each role model has an agreed brief and protected time.', 'What they hear from colleagues reaches the change team at least monthly.'])
};

export const startingStandards = (): StandardsRecord => ({ id: STANDARDS_ID, name: 'Delivery standards', version: 1, confirmed: false, modes: structuredClone(MODES), tracks: structuredClone(TRACKS) });

const lines = (v: unknown) => Array.isArray(v) && v.length <= 12 && v.every(l => typeof l === 'string' && l.length <= 400);
const whole = (v: unknown): v is Standard => !!v && typeof v === 'object' && STANDARD_PARTS.every(p => lines((v as Standard)[p]));
export function standardsProblem(data: unknown): string | null {
  const r = data as StandardsRecord | null;
  if (!r || typeof r !== 'object' || !r.modes || !r.tracks) return 'The delivery standards are missing.';
  if (!Number.isInteger(r.version) || r.version < 1 || typeof r.confirmed !== 'boolean') return 'The delivery standards are not in the expected form.';
  if (!MODALITIES.every(m => whole(r.modes[m])) || !SEGMENT_IDS.every(x => whole(r.tracks[x]))) return 'A standard is missing a part, has more than 12 lines in a part, or has a line over 400 characters.';
  return null;
}

// The learning modes and support tracks a design uses: modes chosen for an objective or given to
// an activity, and personas with at least one support in a journey's track.
export function usedStandards(init: Initiative): { modes: Modality[]; tracks: SegmentId[] } {
  const modes = new Set<Modality>([...init.interventions.map(i => i.modality), ...init.activities.map(a => a.type)]);
  const tracks = new Set<SegmentId>(init.journeys.flatMap(j => (j.tracks ?? []).filter(t => t.supports.length > 0).map(t => t.segment)));
  return { modes: MODALITIES.filter(m => modes.has(m)), tracks: SEGMENT_IDS.filter(x => tracks.has(x)) };
}

// The part of the package that tells whoever builds the learning what standard to build it to.
export function standardsForPackage(init: Initiative, rec: StandardsRecord, names: { mode: (m: Modality) => string; track: (s: SegmentId) => string }) {
  const used = usedStandards(init);
  const why = (key: string) => init.standardExceptions?.find(e => e.key === key)?.reason ?? null;
  return {
    version: rec.version,
    status: rec.confirmed ? 'Confirmed by the ministry' : 'Starter set from common practice. Not yet confirmed by the ministry.',
    learningModes: used.modes.map(m => ({ mode: m, name: names.mode(m), ...rec.modes[m], exception: why(modeKey(m)) })),
    supportTracks: used.tracks.map(x => ({ persona: x, name: names.track(x), ...rec.tracks[x], exception: why(trackKey(x)) }))
  };
}
