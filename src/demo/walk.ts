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
  // What the room reads on the strip: one plain line about the screen, with no instructions in it.
  show: string;
  // The presenter's own notes: what to point at and say. Shown only in the presenter-notes window.
  notice: string;
  to: string;
  // An extra place this step visits, offered as a second button.
  more?: { label: string; to: string };
  // Which part of the opening question this step answers. 4 means it is answered in full.
  answer?: 1 | 2 | 3 | 4;
}

export const WALK: WalkStep[] = [
  { id: 'open', stage: 'Before we start', title: 'Start with one lesson', to: `${J}/preview`,
    show: 'This is what a Licensing Officer will see when the learning goes live.',
    notice: 'This is what a Licensing Officer will see when the learning goes live. Open the Sandbox review lab and ask the room: why is this lesson here, for this person, at this point? Don\'t answer yet. The rest of the demo is the answer.',
    more: { label: 'Open the Sandbox review lab', to: `${J}/preview?item=${WALK_ITEM}` } },
  { id: 'solution', stage: '1 · Solution and business', title: 'We start from the solution', to: `${I}/steps/1`,
    show: 'The AI solution: what the agent does, where it is piloted and who it touches. Three municipalities, 174 people.',
    notice: 'Before any course, we describe the solution: what the agent does, where it is piloted and who it touches. Here that is three municipalities and 174 people.',
    more: { label: 'Process and value', to: `${I}/steps/2` } },
  { id: 'change', stage: '2 · Change impact', title: 'What changes for people', to: `${I}/steps/3`, answer: 1,
    show: 'Six things change for people, and each one has a rating.',
    notice: 'Six things change, and each has a rating. Look at the first: officers stop checking documents by hand and start verifying what the AI produced. It is rated High. Keep it in mind, it is the first part of our answer.' },
  { id: 'architecture', stage: '3 · People and capability', title: 'What each role needs to be able to do', to: `${I}/steps/5`,
    show: 'Five roles across seven capability domains. Each cell is a target level, or a decision that the role does not need that domain.',
    notice: 'Five roles across seven capability domains. Each cell is a target level, or a clear decision that the role does not need that domain. The targets come from the role\'s tasks.' },
  { id: 'gaps', stage: '3 · People and capability', title: 'Where people are today', to: `${I}/steps/6`, answer: 2,
    show: 'Current levels come from evidence only. Where there is none, the cell says Unknown, never zero.',
    notice: 'Current levels come from evidence only. Where we have none, the cell says Unknown, and we never treat that as zero. See the Officer\'s gap in Data judgement: that is the second part of our answer.' },
  { id: 'adoption', stage: '3 · People and capability', title: 'How people are meeting the change', to: `${I}/steps/7`,
    show: 'How each group is meeting the change, from a short survey and never from a job title.',
    notice: 'This comes from a short survey of each group, never from a job title. If a group was not surveyed, the page says so.' },
  { id: 'objectives', stage: '4 · Learning design', title: 'Every objective has a reason', to: `${I}/steps/8`, answer: 3,
    show: 'Each objective shows the change and the gap it comes from.',
    notice: 'Open the objective about verifying the agent\'s output before approving a permit. You can see the change and the gap it comes from. That is the third part of our answer.',
    more: { label: 'Activity catalogue', to: `${I}/steps/10` } },
  { id: 'draft', stage: '5 · Learning journey', title: 'Rafeeq drafts, you decide', to: `${I}/journeys`,
    show: 'One journey per role. Rafeeq can suggest a first draft, and nothing changes until it is accepted.',
    notice: 'One journey per role. You can ask Rafeeq for a first draft. It shows why it suggests each item, and nothing changes until you accept it.',
    more: { label: 'Ask Rafeeq for a draft', to: `${I}/journeys?draft=1` } },
  { id: 'answer', stage: '5 · Learning journey', title: 'Now we can answer the question', to: `${J}?item=${WALK_ITEM}`, answer: 4,
    show: 'The Sandbox review lab in the builder, with the reason it is here: the change, the gap and the objective.',
    notice: 'Here is the Sandbox review lab again, this time in the builder. Read "Why this item is here": the change, the gap and the objective. That is why this lesson is here, for this person, at this point.' },
  { id: 'learner', stage: '5 · Learning journey', title: 'Back to the learner\'s view', to: `${J}/preview`,
    show: 'The same journey as the learner sees it. Progress and scores here are simulated and labelled that way.',
    notice: 'Same journey, seen as the learner. Try the Arabic view and the phone view. Progress and scores here are simulated and labelled that way.' },
  { id: 'evidence', stage: '6 · Readiness and handoff', title: 'How we will know people are ready', to: `${I}/steps/13`,
    show: 'The evidence that would show each role is ready. The studio defines how readiness will be assessed and never claims anyone is ready.',
    notice: 'The design is done. Now we say what evidence would show each role is ready. The studio only defines how readiness will be assessed. It never claims anyone is ready.' },
  { id: 'review', stage: '6 · Readiness and handoff', title: 'A person reviews and approves', to: `${I}/review`,
    show: 'A reviewer sent this design back once, then approved it. Anything changed after the approval is listed here.',
    notice: 'A reviewer sent this design back once, then approved it. Anything changed after the approval is listed here. If you have time, use the button to change one rating and come back: the page will show what that change touches.',
    more: { label: 'Optional: change a rating', to: `${I}/steps/3` } },
  { id: 'handoff', stage: '6 · Readiness and handoff', title: 'The handoff package', to: `${I}/handoff`,
    show: 'One package holds every journey, the catalogue and the matrices for the delivery team.',
    notice: 'This is where the design leaves the studio. One package holds every journey, the catalogue and the matrices for the delivery team. The design document is the same content, ready to read or print.',
    more: { label: 'Design document', to: `${I}/document` } },
  { id: 'floor', stage: '7 · Authoring engine', title: 'What happens after handoff', to: `${I}/authoring`,
    show: 'After handoff the package needs real content. This floor simulates six AI agents working through the plan, and nothing is produced yet.',
    notice: 'The package now needs real content: videos, labs, job aids. Press "Play the day" to watch six AI agents work through the plan. This part is a simulation, so nothing is produced yet.' },
  { id: 'portfolio', stage: 'Finish', title: 'Not just one solution', to: '/solutions',
    show: 'Five AI solutions at different stages. A new initiative can start from an approved design.',
    notice: 'The ministry will have many AI solutions. Here are five: one finished, one midway, one just started and two with a profile only. A new one can start from an approved design, so it goes faster.',
    more: { label: 'Start an initiative', to: '/initiatives/new' } },
  { id: 'across', stage: 'Finish', title: 'The picture across all solutions', to: '/dashboard?view=capability',
    show: 'One row per solution, one column per capability domain. Each cell shows the biggest gap.',
    notice: 'One row per solution, one column per capability domain. Each cell shows the biggest gap. This is where a leader sees which capability needs attention across the ministry.' },
  { id: 'reset', stage: 'After the demo', title: 'Put the demo back', to: '/demo',
    show: 'The end of the demo. Resetting the demo data only touches records tagged Demo.',
    notice: 'That is the end. If you changed anything on the way, press "Reset demo data" so the next demo starts clean. It only touches records tagged Demo.' }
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
// Another window of this browser (the presenter notes, or the main screen) moved the walk: follow it.
// remote holds the step that came from the other window until the strip has gone there.
let remote = -1;
export const takeRemoteStep = (): number => { const k = remote; remote = -1; return k; };
if (typeof window !== 'undefined') window.addEventListener('storage', e => {
  if (e.key !== KEY) return;
  const next = read();
  if (next.on && next.step !== state.step) remote = next.step;
  state = next; listeners.forEach(l => l());
});
export const NOTES_PATH = '/demo/notes';
export function openNotes() { window.open(NOTES_PATH, 'momah-presenter-notes', 'width=480,height=760'); }
export function useWalk(): WalkState {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
}

// True when the address is the step's own screen or the extra place it visits.
export function onStep(step: WalkStep, pathname: string): boolean {
  const path = (to: string) => to.split('?')[0];
  return pathname === path(step.to) || (!!step.more && pathname === path(step.more.to));
}
