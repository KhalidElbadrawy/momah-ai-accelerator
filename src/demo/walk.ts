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
  // Controls on this screen the strip can press for the presenter, such as opening a side panel.
  // find is the start of the control's own label, so the strip presses the real control.
  press?: { label: string; find: string }[];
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
// "Start an initiative" to the handoff. It runs on the finished demonstration initiative, so every
// screen has content, and the strip opens the real panels on it. Nothing is typed or saved.
export const FULL_WALK: WalkStep[] = [
  { id: 'f-start', stage: 'Start', title: 'Start an initiative', to: '/initiatives/new',
    show: 'An initiative starts from one AI solution. It can begin empty, or from a design that is already approved.',
    notice: 'This is where every design begins. Point at the list of AI solutions and at the choice to start from an approved design, which saves most of the work. Do not press Create: the rest of the demo uses the finished Permit & Licensing initiative, so every screen has something to show.' },
  { id: 'f-solution', stage: '1 · Solution and business', title: 'Describe the AI solution', to: `${I}/steps/1`,
    show: 'The solution profile: what the agent does, who owns it, where it is rolled out and which roles use it.',
    notice: 'Step 1 of 15. The profile belongs to the solution, so every initiative on this solution shares it. Open "Name and purpose" to show the fields. Mention that a profile can be imported from a file and exported again.',
    press: [{ label: 'Open name and purpose', find: 'Name and purpose' }, { label: 'Open the roles', find: 'Roles that use this solution' }] },
  { id: 'f-tasks', stage: '1 · Solution and business', title: 'The tasks that change', to: `${I}/steps/2`,
    show: 'Six tasks the solution changes. Each one opens in a side panel.',
    notice: 'Everything later hangs on these tasks. Open the first task to show the side panel: what the task is, how it is done today and how it is done with the agent. Then show that tasks can be imported from a spreadsheet, with a preview before anything is added.',
    press: [{ label: 'Open a task', find: 'Edit task: Review a permit application' }, { label: 'Import tasks', find: 'Import tasks' }] },
  { id: 'f-change', stage: '2 · Change impact', title: 'What changes for people', to: `${I}/steps/3`,
    show: 'Six change impacts, each with a severity rating and the roles it touches.',
    notice: 'These came from the Change Management Studio as a snapshot, not a live feed. Open the first impact to show the rating and its reason. Then open "Import a newer assessment": the studio shows what would change and marks the affected items Needs review.',
    press: [{ label: 'Open a change impact', find: 'Edit change impact: Officers move' }, { label: 'Import a newer assessment', find: 'Import a newer assessment' }] },
  { id: 'f-roles', stage: '3 · People and capability', title: 'The roles it touches', to: `${I}/steps/4`,
    show: 'Five roles, each with a user type and the tasks it carries out.',
    notice: 'Roles come from the groups named in the change assessment. Open the Licensing Officer to show its user type and tasks. The user type gives the role a starting level on each domain; it is never an adoption persona. Roles and their tasks can also be imported together.',
    press: [{ label: 'Open a role', find: 'Edit role: Licensing Officer' }, { label: 'Import roles', find: 'Import roles and their tasks' }] },
  { id: 'f-arch', stage: '3 · People and capability', title: 'Set the target for every role', to: `${I}/steps/5`,
    show: 'Five roles across seven capability domains. Each cell is a target level, or a decision that the role does not need that domain.',
    notice: 'Open the Licensing Officer\'s cell for Data Judgement to show how a target is set and confirmed on purpose. Then switch to the gap heat-map, and scroll to the role profiles: the target is the outline, the current level is the fill.',
    press: [{ label: 'Open a target', find: 'Licensing Officer, Data Judgement' }, { label: 'Show the heat-map', find: 'Gap heat-map' }] },
  { id: 'f-current', stage: '3 · People and capability', title: 'Record where people are today', to: `${I}/steps/6`,
    show: 'Current levels come from evidence only. Where there is none, the cell says Unknown, never zero.',
    notice: 'Open the same cell to show how a current level is recorded with its evidence. Point at an Unknown cell: the studio recommends a diagnostic and never assumes Awareness. Current levels can be imported from an assessment file.',
    press: [{ label: 'Open a current level', find: 'Licensing Officer, Data Judgement' }, { label: 'Import current capability', find: 'Import current capability' }] },
  { id: 'f-adoption', stage: '3 · People and capability', title: 'How each group is meeting the change', to: `${I}/steps/7`,
    show: 'Each group\'s persona mix comes from a short survey, never from a job title.',
    notice: 'Open the pilot group to show its persona mix and where it came from. A group that was not surveyed says so. Then open "Meet the four personas". Personas decide the support people get; they never change a capability target.',
    press: [{ label: 'Open a group', find: 'Edit adoption cohort: Licensing officers, pilot group' }, { label: 'Meet the personas', find: 'Meet the four personas' }] },
  { id: 'f-objectives', stage: '4 · Learning design', title: 'Write the objectives', to: `${I}/steps/8`,
    show: 'Each objective comes from a capability gap, and shows the change and the gap behind it.',
    notice: 'The strip of gaps at the top filters the list. Open the objective about verifying the agent\'s output: it names the task, the domain and the level it moves people to.',
    press: [{ label: 'Open an objective', find: 'Edit objective: Verify the agent' }] },
  { id: 'f-modes', stage: '4 · Learning design', title: 'Choose how each objective is learned and assessed', to: `${I}/steps/9`,
    show: 'A learning mode and an assessment mode for each objective.',
    notice: 'Open one to show the choice of mode and the reason for it. A mode that depends on on-screen guidance in the live system needs an alternative, and the studio asks for one.',
    press: [{ label: 'Open a learning mode', find: 'Edit learning mode: Simulation' }] },
  { id: 'f-catalogue', stage: '4 · Learning design', title: 'Build the activity catalogue', to: `${I}/steps/10`,
    show: 'The activities the journeys will draw on, each tied to an objective.',
    notice: 'Open the Sandbox review lab: its mode, level, duration and the objective it serves. One activity can be used in more than one journey.',
    press: [{ label: 'Open an activity', find: 'Edit activity: Sandbox review lab' }] },
  { id: 'f-journeys', stage: '5 · Learning journey', title: 'One journey for each role', to: `${I}/journeys`,
    show: 'One journey per role. Rafeeq can suggest a first draft, and nothing changes until it is accepted.',
    notice: 'Open "Draft with Rafeeq" to show a draft with the reason for each item. Rafeeq is optional: the rules of the studio decide, and the tool works with AI switched off. Close the draft without accepting it.',
    press: [{ label: 'Draft with Rafeeq', find: 'Draft with Rafeeq' }] },
  { id: 'f-builder', stage: '5 · Learning journey', title: 'Build the journey', to: `${J}`,
    show: 'The journey builder: milestones, modules and items, with coverage of the role\'s capability gaps.',
    notice: 'This is the canvas. Items can be added, moved and linked. Open the capability coverage to show which gaps the journey closes, then the support tracks: extra support for each adoption persona, added beside the core journey.',
    press: [{ label: 'Show coverage', find: 'Capability coverage' }, { label: 'Show support tracks', find: 'Support tracks by adoption persona' }],
    more: { label: 'Open one item', to: `${J}?item=${WALK_ITEM}` } },
  { id: 'f-preview', stage: '5 · Learning journey', title: 'See it as the learner', to: `${J}/preview`,
    show: 'The same journey as the learner sees it. Progress and scores here are simulated and labelled that way.',
    notice: 'Show the Arabic view and the phone view. Open the Sandbox review lab to show one lesson. Say clearly that progress here is simulated: the studio designs the journey and does not deliver it.',
    more: { label: 'Open the Sandbox review lab', to: `${J}/preview?item=${WALK_ITEM}` } },
  { id: 'f-reinforce', stage: '6 · Readiness and handoff', title: 'Plan the reinforcement', to: `${I}/steps/12`,
    show: 'Actions that hold the new way of working in place after the learning, each tied to a change impact.',
    notice: 'Open the first action: who does it, when, and which change it supports.',
    press: [{ label: 'Open an action', find: 'Edit reinforcement action: Supervisor' }] },
  { id: 'f-evidence', stage: '6 · Readiness and handoff', title: 'Define the readiness evidence', to: `${I}/steps/13`,
    show: 'The evidence that would show each role is ready. The studio defines how readiness will be assessed and never claims anyone is ready.',
    notice: 'Open the applied permit review: the assessment, the rubric, the threshold and who collects the evidence. The studio holds no results.',
    press: [{ label: 'Open an evidence design', find: 'Edit evidence design: Applied permit review' }] },
  { id: 'f-review', stage: '6 · Readiness and handoff', title: 'A person reviews and approves', to: `${I}/review`,
    show: 'The design review: what is ready, what changed since the approval, and the decision log.',
    notice: 'A reviewer sent this design back once, then approved it. Scroll to the decision log. Do not press Approve or Return in the demo: they record a real decision on the demo record.' },
  { id: 'f-handoff', stage: '6 · Readiness and handoff', title: 'Hand the design over', to: `${I}/handoff`,
    show: 'One package holds every journey, the catalogue and the matrices for the delivery team.',
    notice: 'This is today\'s output. Show the downloads and open the delivery standards the package carries. The design document is the same content, ready to read or print.',
    press: [{ label: 'Open the standards', find: 'Read the ' }],
    more: { label: 'Design document', to: `${I}/document` } },
  { id: 'f-summary', stage: 'Finish', title: 'The whole initiative on one page', to: `${I}/summary`,
    show: 'A summary of the initiative for leaders: the change, the roles, the gaps and the journeys.',
    notice: 'This is the page to send a sponsor. Everything on it is drawn from the design, not written by hand.' },
  { id: 'f-floor', stage: 'Finish', title: 'What comes after handoff', to: `${I}/authoring`,
    show: 'After handoff the package needs real content. This floor simulates six AI agents working through the plan, and nothing is produced yet.',
    notice: 'A future feature. Press "Play the day" on the page to run the simulation, and say plainly that nothing is produced yet.' },
  { id: 'f-across', stage: 'Finish', title: 'Across all solutions', to: '/dashboard?view=capability',
    show: 'One row per solution, one column per capability domain. Each cell shows the biggest gap.',
    notice: 'This is where a leader sees which capability needs attention across the ministry.' },
  { id: 'f-reset', stage: 'After the demo', title: 'Put the demo back', to: '/demo',
    show: 'The end of the demo. Resetting the demo data only touches records tagged Demo.',
    notice: 'That is the end. If you saved anything on the way, press "Reset demo data" so the next demo starts clean.' }
];

export type WalkKind = 'short' | 'full';
export const WALKS: Record<WalkKind, { name: string; about: string; steps: WalkStep[] }> = {
  short: { name: 'Short demo', about: 'About 12 minutes. The story of one finished design, for leaders.', steps: WALK },
  full: { name: 'Full demo', about: 'About 30 minutes. Every screen, from starting an initiative to the handoff.', steps: FULL_WALK }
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
