// The guided demo: the order a presenter walks the finished demonstration initiative in. Every step
// names a live screen, never a picture. The ids below belong to the demonstration set in
// shared/seed/permitLicensing.ts; a test checks they still exist there.
import { useSyncExternalStore } from 'react';

export const WALK_INITIATIVE = 'demo-permit-licensing';
export const WALK_JOURNEY = 'j-officer';
export const WALK_ITEM = 'n-lab';
const I = `/i/${WALK_INITIATIVE}`;
const J = `${I}/journeys/${WALK_JOURNEY}`;

export interface WalkStep {
  id: string;
  // The stage of the tool this step belongs to, as shown on the strip.
  stage: string;
  title: string;
  // What the presenter points at and says.
  notice: string;
  to: string;
  // An extra place this step visits, offered as a second button.
  more?: { label: string; to: string };
  // Which part of the opening question this step answers. 4 means it is answered in full.
  answer?: 1 | 2 | 3 | 4;
}

export const WALK: WalkStep[] = [
  { id: 'open', stage: 'Before we start', title: 'One lesson, one question', to: `${J}/preview`,
    notice: 'This is the Licensing Officer\'s finished journey, as a learner would see it. Open the Sandbox review lab and ask the room: why is this lesson here, for this person, at this point? Leave it unanswered.',
    more: { label: 'Open the Sandbox review lab', to: `${J}/preview?item=${WALK_ITEM}` } },
  { id: 'solution', stage: '1 · Solution and business', title: 'It starts from the solution', to: `${I}/steps/1`,
    notice: 'What the agent does, the pilot in three municipalities and the 174 people it touches. The design starts from the solution, not from a course list.',
    more: { label: 'Process and value', to: `${I}/steps/2` } },
  { id: 'change', stage: '2 · Change impact', title: 'Six changes, each rated', to: `${I}/steps/3`, answer: 1,
    notice: 'Pause on the first one: officers move from checking documents by hand to verifying AI output. It is rated High. This is the first part of the answer.' },
  { id: 'architecture', stage: '3 · People and capability', title: 'Five roles on seven domains', to: `${I}/steps/5`,
    notice: 'Every role has a target level on every domain, or a recorded decision that the domain is not required. The role and its tasks set the target.' },
  { id: 'gaps', stage: '3 · People and capability', title: 'Unknown is not zero', to: `${I}/steps/6`, answer: 2,
    notice: 'Current levels come from evidence only. Five cells have none, so they stay Unknown and lead to a diagnostic. The Officer\'s gap in Data judgement is the second part of the answer.' },
  { id: 'adoption', stage: '3 · People and capability', title: 'Support follows the survey', to: `${I}/steps/7`,
    notice: 'The mix of adoption personas comes from the pulse survey for each group, never from a job title. Groups that were not assessed say so.' },
  { id: 'objectives', stage: '4 · Learning design', title: 'Nothing is taught without a reason', to: `${I}/steps/8`, answer: 3,
    notice: 'Open the objective "Verify the agent\'s output against the approved criteria before approving a permit". It is tied to the change and to the gap. This is the third part of the answer.',
    more: { label: 'Activity catalogue', to: `${I}/steps/10` } },
  { id: 'draft', stage: '5 · Learning journey', title: 'Rafeeq drafts, a person decides', to: `${I}/journeys`,
    notice: 'Five journeys, one per role. Ask Rafeeq for a draft: every suggestion shows its reason, and nothing changes until a person accepts it. With AI off, the draft comes from the studio\'s rules.',
    more: { label: 'Ask Rafeeq for a draft', to: `${I}/journeys?draft=1` } },
  { id: 'answer', stage: '5 · Learning journey', title: 'The question is answered', to: `${J}?item=${WALK_ITEM}`, answer: 4,
    notice: 'The Sandbox review lab, opened in the builder. "Why this item is here" names the change, the gap and the objective. That is the answer to the opening question.' },
  { id: 'learner', stage: '5 · Learning journey', title: 'As the learner sees it', to: `${J}/preview`,
    notice: 'The same journey in the learner preview. Progress and scores are simulated and labelled. Switch on the Arabic view; on a phone the layout follows the screen.' },
  { id: 'evidence', stage: '6 · Readiness and handoff', title: 'How readiness will be assessed', to: `${I}/steps/13`,
    notice: 'The evidence that would show each role is ready. The studio defines how readiness will be assessed. It never says readiness has been achieved.' },
  { id: 'review', stage: '6 · Readiness and handoff', title: 'Returned once, then approved', to: `${I}/review`,
    notice: 'The decision log shows the design returned for changes, then approved at version 1. Two things changed after the approval, and the page lists them.' },
  { id: 'rerate', stage: '6 · Readiness and handoff', title: 'Change one rating, live', to: `${I}/steps/3`,
    notice: 'The only step back in the walk. Find "Directors plan staffing and service targets from figures the agent produces" and raise its rating from Medium to High.' },
  { id: 'reacts', stage: '6 · Readiness and handoff', title: 'The design reacts', to: `${I}/review`,
    notice: 'Two things appear. The reinforcement built on that change now needs review, and the second reading notes a change rated High that no journey practises. The rules found both, not AI, and a person decides.' },
  { id: 'handoff', stage: '6 · Readiness and handoff', title: 'One package, one document', to: `${I}/handoff`,
    notice: 'Package version 1 holds every journey, the catalogue and the matrices from one snapshot. It is marked out of date because the design changed after it was generated.',
    more: { label: 'Design document', to: `${I}/document` } },
  { id: 'floor', stage: '7 · Authoring engine', title: 'From design to production', to: `${I}/authoring`,
    notice: 'Press "Play the day". Six AI agents work through the plan for this design. It is a simulation: the engine is not connected and nothing is produced.' },
  { id: 'portfolio', stage: 'Finish', title: 'Five solutions at different stages', to: '/solutions',
    notice: 'One finished, one midway, one just started, two with a profile only. A second initiative can start from the approved architecture, so the second solution is faster.',
    more: { label: 'Start an initiative', to: '/initiatives/new' } },
  { id: 'across', stage: 'Finish', title: 'Capability across solutions', to: '/dashboard?view=capability',
    notice: 'One row per solution, one column per capability domain, the largest gap in each cell. Unknown stays unknown. The view never says anyone is ready.' },
  { id: 'reset', stage: 'After the demo', title: 'Put the demo back', to: '/demo',
    notice: 'Anything changed during the walk stays changed until the demo data is reset. "Reset demo data" touches only records tagged Demo.' }
];

// The parts of the answer, in the order the walk reaches them.
export const ANSWER_PARTS = ['The change', 'The gap', 'The objective'];

// ---- Where the walk stands. Kept in this browser so it can be left and resumed. ----
export interface WalkState { on: boolean; step: number; small: boolean }
const KEY = 'momah-demo-walk';
const read = (): WalkState => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && typeof v.step === 'number') return { on: !!v.on, small: !!v.small, step: Math.min(Math.max(0, Math.floor(v.step)), WALK.length - 1) };
  } catch { /* an unreadable value is the same as none */ }
  return { on: false, step: 0, small: false };
};
let state: WalkState = typeof localStorage === 'undefined' ? { on: false, step: 0, small: false } : read();
const listeners = new Set<() => void>();
export function setWalk(next: Partial<WalkState>) {
  state = { ...state, ...next };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: the walk still works for this visit */ }
  listeners.forEach(l => l());
}
export function useWalk(): WalkState {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
}

// True when the address is the step's own screen or the extra place it visits.
export function onStep(step: WalkStep, pathname: string): boolean {
  const path = (to: string) => to.split('?')[0];
  return pathname === path(step.to) || (!!step.more && pathname === path(step.more.to));
}
