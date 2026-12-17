// The guided demo: the order a presenter walks the finished demonstration initiative in. Every step
// names a live screen, never a picture. The ids below belong to the demonstration set in
// shared/seed/permitLicensing.ts; a test checks they still exist there.
import { useSyncExternalStore } from 'react';
import { LIVE_ID } from '../../shared/demoLive.ts';

export const WALK_INITIATIVE = 'demo-permit-licensing';
export const WALK_JOURNEY = 'j-officer';
export const WALK_ITEM = 'n-lab';
const I = `/i/${WALK_INITIATIVE}`;
const J = `${I}/journeys/${WALK_JOURNEY}`;
// The full demo's own initiative, which starts empty.
const L = `/i/${LIVE_ID}`;
const LJ = `${L}/journeys/${WALK_JOURNEY}`;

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
  // Controls on this screen the strip can press for the presenter, such as opening a side panel.
  // find is the start of the control's own label, so the strip presses the real control.
  press?: { label: string; find: string }[];
  // Full demo only. fill: this screen starts empty, and "Fill in the data" loads this step of the
  // flow (2 to 15). The press buttons then appear, because they open filled records.
  fill?: number;
  // The control that opens the blank form on the empty screen.
  empty?: { label: string; find: string };
  // The steps of the flow that must be filled for this screen to show anything. A screen with
  // fill needs everything before it; this is for the screens that fill nothing themselves.
  needs?: number;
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

// The full demo: every screen a designer works on, in the order an initiative is built, from
// "Start an initiative" to the handoff. It runs on an initiative of its own that starts empty.
// On each screen the presenter shows the empty form, then presses "Fill in the data", which loads
// that step from the finished demonstration design. The saves are real, to that one Demo record.
export const FULL_WALK: WalkStep[] = [
  { id: 'f-start', stage: 'Start', title: 'Start an initiative', to: '/initiatives/new',
    show: 'An initiative starts from one AI solution. It can begin empty, or from a design that is already approved.',
    notice: 'This is where every design begins. Point at the list of AI solutions and at the choice to start from an approved design, which saves most of the work. Do not press Create: the demo has already made an empty initiative on the Permit & Licensing Agent, and the next screens fill it step by step.' },
  { id: 'f-solution', stage: '1 · Solution and business', title: 'Describe the AI solution', to: `${L}/steps/1`,
    show: 'The solution profile: what the agent does, who owns it, where it is rolled out and which roles use it.',
    notice: 'Step 1 of 15. This screen is already filled, because the profile belongs to the solution and every initiative on it shares the profile. Open "Name and purpose" to show the fields. From the next screen on, each one starts empty.',
    press: [{ label: 'Open name and purpose', find: 'Name and purpose' }, { label: 'Open the roles', find: 'Roles that use this solution' }] },
  { id: 'f-tasks', stage: '1 · Solution and business', title: 'The tasks that change', to: `${L}/steps/2`, fill: 2,
    show: 'The tasks the solution changes. Each task says how the work is done today and how it is done with the agent.',
    notice: 'The screen starts empty. Show the empty form and walk the fields: the task, how it is done today, how it is done with the agent. Close it, then press "Fill in the data": six tasks appear. Open one to show the same fields filled. Tasks can also be imported from a spreadsheet.',
    empty: { label: 'Show the empty form', find: 'Add task' },
    press: [{ label: 'Open a task', find: 'Edit task: Review a permit application' }, { label: 'Import tasks', find: 'Import tasks' }] },
  { id: 'f-change', stage: '2 · Change impact', title: 'What changes for people', to: `${L}/steps/3`, fill: 3,
    show: 'The change impacts: what changes for people on each task, with a severity rating and the roles it touches.',
    notice: 'Empty at first. Show the empty form: the task, the role, what changes and how severe it is. Then fill: six impacts arrive as a snapshot from the Change Management Studio, not a live feed. Open one to show the rating and its reason.',
    empty: { label: 'Show the empty form', find: 'Add change impact' },
    press: [{ label: 'Open a change impact', find: 'Edit change impact: Officers move' }, { label: 'Import a newer assessment', find: 'Import a newer assessment' }] },
  { id: 'f-roles', stage: '3 · People and capability', title: 'The roles it touches', to: `${L}/steps/4`, fill: 4,
    show: 'The roles the change touches, each with a user type and the tasks it carries out.',
    notice: 'Empty at first. Show the empty form: the role, its user type and its tasks. Then fill: five roles. Open the Licensing Officer. The user type gives the role a starting level on each domain; it is never an adoption persona. Roles and their tasks can also be imported together.',
    empty: { label: 'Show the empty form', find: 'Add role' },
    press: [{ label: 'Open a role', find: 'Edit role: Licensing Officer' }, { label: 'Import roles', find: 'Import roles and their tasks' }] },
  { id: 'f-arch', stage: '3 · People and capability', title: 'Set the target for every role', to: `${L}/steps/5`, fill: 5,
    show: 'Five roles across seven capability domains. Each cell is a target level, or a decision that the role does not need that domain.',
    notice: 'The grid is there, and no target is set. Open the Licensing Officer\'s cell for Data Judgement to show how a target is chosen and confirmed on purpose. Close it and fill: every role gets its targets. Then switch to the gap heat-map and scroll to the role profiles.',
    empty: { label: 'Open an empty cell', find: 'Licensing Officer, Data Judgement' },
    press: [{ label: 'Open a target', find: 'Licensing Officer, Data Judgement' }, { label: 'Show the heat-map', find: 'Gap heat-map' }] },
  { id: 'f-current', stage: '3 · People and capability', title: 'Record where people are today', to: `${L}/steps/6`, fill: 6,
    show: 'Current levels come from evidence only. Where there is none, the cell says Unknown, never zero.',
    notice: 'Every cell says Unknown, which is the honest starting point: the studio never assumes Awareness. Open a cell to show how a level is recorded with its evidence. Then fill. Some cells stay Unknown on purpose, and the studio recommends a diagnostic for them.',
    empty: { label: 'Open an empty cell', find: 'Licensing Officer, Data Judgement' },
    press: [{ label: 'Open a current level', find: 'Licensing Officer, Data Judgement' }, { label: 'Import current capability', find: 'Import current capability' }] },
  { id: 'f-adoption', stage: '3 · People and capability', title: 'How each group is meeting the change', to: `${L}/steps/7`, fill: 7,
    show: 'Each group\'s persona mix comes from a short survey, never from a job title.',
    notice: 'Empty at first. Show the empty form: the group, its size, and the persona mix from the survey. Then fill and open the pilot group. A group that was not surveyed says so. Personas decide the support people get; they never change a capability target.',
    empty: { label: 'Show the empty form', find: 'Add adoption cohort' },
    press: [{ label: 'Open a group', find: 'Edit adoption cohort: Licensing officers, pilot group' }, { label: 'Meet the personas', find: 'Meet the four personas' }] },
  { id: 'f-objectives', stage: '4 · Learning design', title: 'Write the objectives', to: `${L}/steps/8`, fill: 8,
    show: 'Each objective comes from a capability gap, and shows the change and the gap behind it.',
    notice: 'The gaps are listed at the top, and no objective is written yet. Show the empty form, then fill. Open the objective about verifying the agent\'s output: it names the task, the domain and the level it moves people to.',
    empty: { label: 'Show the empty form', find: 'Add objective' },
    press: [{ label: 'Open an objective', find: 'Edit objective: Verify the agent' }] },
  { id: 'f-modes', stage: '4 · Learning design', title: 'Choose how each objective is learned and assessed', to: `${L}/steps/9`, fill: 9,
    show: 'A learning mode and an assessment mode for each objective.',
    notice: 'Empty at first. Show the empty form: the objective, the mode and the reason for it. Then fill and open one. A mode that depends on on-screen guidance in the live system needs an alternative, and the studio asks for one.',
    empty: { label: 'Show the empty form', find: 'Add learning mode' },
    press: [{ label: 'Open a learning mode', find: 'Edit learning mode: Simulation' }] },
  { id: 'f-catalogue', stage: '4 · Learning design', title: 'Build the activity catalogue', to: `${L}/steps/10`, fill: 10,
    show: 'The activities the journeys will draw on, each tied to an objective.',
    notice: 'Empty at first. Show the empty form, then fill and open the Sandbox review lab: its mode, level, duration and the objective it serves. One activity can be used in more than one journey.',
    empty: { label: 'Show the empty form', find: 'Add activity' },
    press: [{ label: 'Open an activity', find: 'Edit activity: Sandbox review lab' }] },
  { id: 'f-journeys', stage: '5 · Learning journey', title: 'One journey for each role', to: `${L}/journeys`, fill: 11,
    show: 'One journey per role. Rafeeq can suggest a first draft, and nothing changes until it is accepted.',
    notice: 'No journey exists yet. Show how a new one is started, then fill: five journeys, one per role. Rafeeq is optional: the rules of the studio decide, and the tool works with AI switched off.',
    empty: { label: 'Start a new journey', find: 'New journey' },
    press: [{ label: 'Draft with Rafeeq', find: 'Draft with Rafeeq' }] },
  { id: 'f-builder', stage: '5 · Learning journey', title: 'Build the journey', to: `${LJ}`, needs: 11,
    show: 'The journey builder: milestones, modules and items, with coverage of the role\'s capability gaps.',
    notice: 'This is the canvas. Items can be added, moved and linked. Open the capability coverage to show which gaps the journey closes, then the support tracks: extra support for each adoption persona, added beside the core journey.',
    press: [{ label: 'Show coverage', find: 'Capability coverage' }, { label: 'Show support tracks', find: 'Support tracks by adoption persona' }],
    more: { label: 'Open one item', to: `${LJ}?item=${WALK_ITEM}` } },
  { id: 'f-preview', stage: '5 · Learning journey', title: 'See it as the learner', to: `${LJ}/preview`, needs: 11,
    show: 'The same journey as the learner sees it. Progress and scores here are simulated and labelled that way.',
    notice: 'Show the Arabic view and the phone view. Open the Sandbox review lab to show one lesson. Say clearly that progress here is simulated: the studio designs the journey and does not deliver it.',
    more: { label: 'Open the Sandbox review lab', to: `${LJ}/preview?item=${WALK_ITEM}` } },
  { id: 'f-reinforce', stage: '6 · Readiness and handoff', title: 'Plan the reinforcement', to: `${L}/steps/12`, fill: 12,
    show: 'Actions that hold the new way of working in place after the learning, each tied to a change impact.',
    notice: 'Empty at first. Show the empty form: the change it supports, who does it and when. Then fill and open the first action.',
    empty: { label: 'Show the empty form', find: 'Add reinforcement action' },
    press: [{ label: 'Open an action', find: 'Edit reinforcement action: Supervisor' }] },
  { id: 'f-evidence', stage: '6 · Readiness and handoff', title: 'Define the readiness evidence', to: `${L}/steps/13`, fill: 13,
    show: 'The evidence that would show each role is ready. The studio defines how readiness will be assessed and never claims anyone is ready.',
    notice: 'Empty at first. Show the empty form: the assessment, the rubric, the threshold and who collects the evidence. Then fill and open the applied permit review. The studio holds no results.',
    empty: { label: 'Show the empty form', find: 'Add evidence design' },
    press: [{ label: 'Open an evidence design', find: 'Edit evidence design: Applied permit review' }] },
  { id: 'f-review', stage: '6 · Readiness and handoff', title: 'A person reviews and approves', to: `${L}/review`, fill: 14,
    show: 'The design review: what is ready, what is still outstanding, and the log of decisions.',
    notice: 'The design is complete and nobody has reviewed it yet. Fill adds the two decisions from the finished design: a reviewer sent it back once, then approved it. Scroll to the decision log. Do not press Approve or Return yourself.' },
  { id: 'f-handoff', stage: '6 · Readiness and handoff', title: 'Hand the design over', to: `${L}/handoff`, fill: 15,
    show: 'One package holds every journey, the catalogue and the matrices for the delivery team.',
    notice: 'This is today\'s output. No package has been issued yet; fill adds the one from the finished design. Show the downloads and open the delivery standards the package carries. The design document is the same content, ready to read or print.',
    press: [{ label: 'Open the standards', find: 'Read the ' }],
    more: { label: 'Design document', to: `${L}/document` } },
  { id: 'f-summary', stage: 'Finish', title: 'The whole initiative on one page', to: `${L}/summary`, needs: 15,
    show: 'A summary of the initiative for leaders: the change, the roles, the gaps and the journeys.',
    notice: 'This is the page to send a sponsor. Everything on it is drawn from the design that was just filled in, not written by hand.' },
  { id: 'f-floor', stage: 'Finish', title: 'What comes after handoff', to: `${L}/authoring`, needs: 15,
    show: 'After handoff the package needs real content. This floor simulates six AI agents working through the plan, and nothing is produced yet.',
    notice: 'A future feature. Press "Play the day" on the page to run the simulation, and say plainly that nothing is produced yet.' },
  { id: 'f-across', stage: 'Finish', title: 'Across all solutions', to: '/dashboard?view=capability',
    show: 'One row per solution, one column per capability domain. Each cell shows the biggest gap.',
    notice: 'This is where a leader sees which capability needs attention across the ministry.' },
  { id: 'f-reset', stage: 'After the demo', title: 'Put the demo back', to: '/demo',
    show: 'The end of the demo. Resetting the demo data only touches records tagged Demo.',
    notice: 'That is the end. Press "Reset demo data" to remove the initiative this demo filled in. Starting the full demo again also empties it.' }
];

// How far the design must be filled before this step's screen works.
export const needsOf = (s: WalkStep): number => s.needs ?? (s.fill ? s.fill - 1 : 0);

export type WalkKind = 'short' | 'full';
export const WALKS: Record<WalkKind, { name: string; about: string; steps: WalkStep[] }> = {
  short: { name: 'Short demo', about: 'About 12 minutes. The story of one finished design, for leaders.', steps: WALK },
  full: { name: 'Full demo', about: 'About 30 minutes. Every screen starts empty and is filled in front of the room, from starting an initiative to the handoff.', steps: FULL_WALK }
};

// Presses a control on the page for the presenter: the first one in the main content whose label
// starts with find. An open side panel is closed first. Returns false when the control is not there.
export function closePanels() { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }
export function pressOnPage(find: string): boolean {
  const label = (e: Element) => (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim();
  const el = [...document.querySelectorAll<HTMLElement>('main button, main summary, main [role="tab"]')].find(e => !e.closest('.guide-strip') && label(e).startsWith(find));
  if (!el) return false;
  el.scrollIntoView({ block: 'center' }); el.click(); return true;
}

// The parts of the answer, in the order the walk reaches them.
export const ANSWER_PARTS = ['The change', 'The gap', 'The objective'];

// ---- Where the walk stands. Kept in this browser so it can be left and resumed. ----
export interface WalkState { on: boolean; step: number; small: boolean; kind: WalkKind }
const KEY = 'momah-demo-walk';
const read = (): WalkState => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && typeof v.step === 'number') { const kind: WalkKind = v.kind === 'full' ? 'full' : 'short'; return { on: !!v.on, small: !!v.small, kind, step: Math.min(Math.max(0, Math.floor(v.step)), WALKS[kind].steps.length - 1) }; }
  } catch { /* an unreadable value is the same as none */ }
  return { on: false, step: 0, small: false, kind: 'short' };
};
let state: WalkState = typeof localStorage === 'undefined' ? { on: false, step: 0, small: false, kind: 'short' } : read();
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
  if (next.on && (next.step !== state.step || next.kind !== state.kind)) remote = next.step;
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
