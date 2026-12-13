// A simulated day on the authoring engine's floor. Nothing here runs an agent: it is a worked
// example of how the team would move through the work plan, one step at a time, by fixed rules.
// The same plan, credits, review rule and decisions always give the same day.
import { AGENT_IDS, PERSON, STATUS_KIND, STATUS_VERSION, type AgentId, type AgentStatus, type PlanAsset, type StatusMessage, type WorkPlan } from './authoring.ts';
export { AGENT_STATUSES, STATUS_FIELDS, STATUS_KIND, STATUS_VERSION, statusProblem, type AgentStatus, type StatusMessage } from './authoring.ts';

export const FLOOR_NOTE = 'A simulation, not live work. No agent is running: the floor plays out how this team would move through your work plan. Steps, credits and send-backs are illustrative.';
export const CREDITS = { min: 10, max: 100, step: 10, start: 40 } as const;
// How often the reviewer sends an asset back the first time it is checked: never, or one in N.
export const REJECT_RULES = [0, 5, 3] as const;
export type RejectRule = typeof REJECT_RULES[number];
const MAX_STEPS = 1200;

// An agent with nothing waiting stays at the desk for a good while before taking a break.
export type Doing = 'working' | 'waiting' | 'chatting' | 'meeting' | 'break';
const PATIENCE = 6;
// How many steps two people spend at the table talking through work that was sent back.
const TALK_STEPS = 2;
// The whole team meets to align when the day starts and again when half the work has reached the sign-off desk.
const MEET_STEPS = 2;
export const MEETINGS = { start: 'Aligning on the plan for the day', half: 'Checking progress at the halfway point' } as const;
export interface AgentNow {
  doing: Doing;
  // Why the agent is on a break: out of credits with work waiting, or nothing to do.
  why?: 'credits' | 'idle';
  // What is in hand, and the verb for this agent's part in it.
  assetId?: string; asset?: string; verb?: string;
  with?: AgentId;
  credits: number;
  waiting: number;
  finished: number;
}
// Where a piece of work went in a step: to another agent, or to the people who sign off.
export interface Move { from: AgentId | 'people'; to: AgentId | 'people'; assetId: string; asset: string; back: boolean }
export interface Frame {
  step: number;
  agents: Record<AgentId, AgentNow>;
  events: string[];
  // For each event, the asset it is about, or null when it is about nobody's work in particular.
  refs: (string | null)[];
  moves: Move[];
  // The assets at the sign-off desk, in the order they arrived.
  desk: string[];
  spent: number;
}
// A decision made at the sign-off desk while watching: sent back after this step.
export interface SendBack { assetId: string; step: number }
export interface Day {
  frames: Frame[];
  assets: number;
  outcome: 'finished' | 'stalled' | 'empty';
  atDesk: number;
  sentBack: number;
  outOfCredits: AgentId[];
  credits: number;
  // The agent with the most work waiting at any one step.
  bottleneck: { agent: AgentId; waiting: number } | null;
}

interface Stage { agent: AgentId; units: number; verb: string; done: string }
const chain = (a: PlanAsset): Stage[] => {
  const helpers = a.withAgents.filter(x => x !== a.owner && x !== 'localiser' && x !== 'reviewer' && x !== 'producer');
  return [
    { agent: 'producer', units: 1, verb: 'Planning', done: 'planned' },
    { agent: a.owner, units: 2 + Math.min(4, Math.ceil(a.learnerMinutes / 20)), verb: 'Building', done: 'built' },
    ...helpers.map(h => ({ agent: h, units: 1, verb: 'Helping with', done: 'added to' })),
    { agent: 'localiser', units: 2, verb: 'Making the Arabic of', done: 'made the Arabic of' },
    { agent: 'reviewer', units: 1, verb: 'Checking', done: 'checked' }
  ];
};
const rework = (owner: AgentId): Stage[] => [
  { agent: owner, units: 1, verb: 'Reworking', done: 'reworked' },
  { agent: 'localiser', units: 1, verb: 'Updating the Arabic of', done: 'updated the Arabic of' },
  { agent: 'reviewer', units: 1, verb: 'Checking again', done: 'checked' }
];

export function simulateDay(plan: WorkPlan, credits: number, opts: { reject?: RejectRule; sendBacks?: SendBack[] } = {}): Day {
  const budget = Math.max(CREDITS.min, Math.min(CREDITS.max, Math.round(credits)));
  const reject = opts.reject ?? 0, sendBacks = opts.sendBacks ?? [];
  if (plan.assets.length === 0) return { frames: [], assets: 0, outcome: 'empty', atDesk: 0, sentBack: 0, outOfCredits: [], credits: budget, bottleneck: null };
  const jobs = plan.assets.map(a => ({ id: a.id, title: a.title, owner: a.owner, stages: chain(a), at: 0, left: 1, returned: false }));
  const queue = Object.fromEntries(AGENT_IDS.map(a => [a, [] as number[]])) as Record<AgentId, number[]>;
  jobs.forEach((_, i) => queue.producer.push(i));
  const left = Object.fromEntries(AGENT_IDS.map(a => [a, budget])) as Record<AgentId, number>;
  const finished = Object.fromEntries(AGENT_IDS.map(a => [a, 0])) as Record<AgentId, number>;
  // Work normally passes from desk to desk with nobody getting up. Only work the reviewer sends back is
  // talked through in person: the two meet at the table for a couple of steps.
  let talks: { from: AgentId; to: AgentId; job: number; left: number }[] = [];
  const was = Object.fromEntries(AGENT_IDS.map(a => [a, 'working' as Doing | 'credits'])) as Record<AgentId, Doing | 'credits'>;
  const idle = Object.fromEntries(AGENT_IDS.map(a => [a, 0])) as Record<AgentId, number>;
  const frames: Frame[] = [];
  let desk: string[] = [], checks = 0, sentBack = 0, spent = 0;
  let bottleneck: Day['bottleneck'] = null;
  let meeting: { left: number; topic: string } | null = { left: MEET_STEPS, topic: MEETINGS.start }, half = false;
  const lastDecision = sendBacks.reduce((m, s) => Math.max(m, s.step), 0);
  const end = (outcome: Day['outcome']): Day => ({ frames, assets: jobs.length, outcome, atDesk: desk.length, sentBack, outOfCredits: AGENT_IDS.filter(a => left[a] <= 0 && queue[a].length > 0), credits: budget, bottleneck });

  for (let step = 1; step <= MAX_STEPS; step++) {
    const events: string[] = [], refs: (string | null)[] = [], moves: Move[] = [], now = {} as Record<AgentId, AgentNow>, arriving: [AgentId, number][] = [], next: typeof talks = [], going: typeof talks = [];
    const say = (text: string, assetId: string | null = null) => { events.push(text); refs.push(assetId); };
    // What the people at the sign-off desk sent back after the step before this one.
    for (const s of sendBacks) {
      if (s.step !== step - 1) continue;
      const i = jobs.findIndex(j => j.id === s.assetId), job = jobs[i];
      if (!job || !desk.includes(job.id) || job.returned) continue;
      desk = desk.filter(id => id !== job.id);
      job.returned = true; job.stages.push(...rework(job.owner)); job.left = 1;
      sentBack++;
      queue[job.owner].push(i);
      moves.push({ from: 'people', to: job.owner, assetId: job.id, asset: job.title, back: true });
      say(`You sent “${job.title}” back to ${PERSON[job.owner].name} from the sign-off desk.`, job.id);
    }
    if (!meeting && !half && talks.length === 0 && desk.length >= Math.ceil(jobs.length / 2) && desk.length < jobs.length) { half = true; meeting = { left: MEET_STEPS, topic: MEETINGS.half }; }
    if (meeting) {
      if (meeting.left === MEET_STEPS) say(`The team met in the meeting room. ${meeting.topic}.`);
      for (const a of AGENT_IDS) now[a] = { doing: 'meeting', verb: meeting.topic, credits: left[a], waiting: queue[a].length, finished: finished[a] };
      if (--meeting.left === 0) meeting = null;
      frames.push({ step, agents: now, events, refs, moves, desk, spent });
      continue;
    }
    const busy = new Set<AgentId>();
    for (const t of talks) {
      busy.add(t.from); busy.add(t.to); idle[t.to] = 0; was[t.to] = 'working';
      const job = jobs[t.job];
      now[t.from] = { doing: 'chatting', with: t.to, assetId: job.id, asset: job.title, verb: 'Sending back', credits: 0, waiting: 0, finished: 0 };
      now[t.to] = { doing: 'chatting', with: t.from, assetId: job.id, asset: job.title, verb: 'Taking back', credits: 0, waiting: 0, finished: 0 };
      if (t.left > 1) going.push({ ...t, left: t.left - 1 }); else arriving.push([t.to, t.job]);
    }
    let moved = talks.length > 0 || moves.length > 0;
    for (const a of AGENT_IDS) {
      if (busy.has(a)) continue;
      const q = queue[a];
      if (q.length === 0) {
        idle[a]++;
        if (idle[a] <= PATIENCE) { now[a] = { doing: 'waiting', credits: 0, waiting: 0, finished: 0 }; was[a] = 'waiting'; continue; }
        now[a] = { doing: 'break', why: 'idle', credits: 0, waiting: 0, finished: 0 };
        if (was[a] !== 'break') say(`${PERSON[a].name} has nothing waiting and went to the break area.`);
        was[a] = 'break';
        continue;
      }
      idle[a] = 0;
      if (left[a] <= 0) {
        now[a] = { doing: 'break', why: 'credits', assetId: jobs[q[0]].id, asset: jobs[q[0]].title, credits: 0, waiting: 0, finished: 0 };
        if (was[a] !== 'credits') say(`${PERSON[a].name} ran out of credits with ${q.length} waiting, and went to the break area.`);
        was[a] = 'credits';
        continue;
      }
      if (was[a] === 'break' || was[a] === 'credits') say(`${PERSON[a].name} is back at the desk.`);
      was[a] = 'working';
      const job = jobs[q[0]], stage = job.stages[job.at];
      now[a] = { doing: 'working', assetId: job.id, asset: job.title, verb: stage.verb, credits: 0, waiting: 0, finished: 0 };
      left[a]--; spent++; job.left--; moved = true;
      if (job.left > 0) continue;
      const i = q.shift()!;
      finished[a]++;
      // The reviewer's first check of every Nth asset fails, and the asset goes back to its builder.
      if (a === 'reviewer' && stage.verb === 'Checking' && reject > 0 && ++checks % reject === 0) {
        job.stages.splice(job.at + 1, 0, ...rework(job.owner));
        sentBack++;
        job.at++; job.left = 1;
        // The two talk it through when the builder is free; otherwise it joins the builder's queue.
        const o = job.owner, free = o !== a && queue[o].length === 0 && !busy.has(o) && !next.some(t => t.to === o || t.from === o || t.from === a) && !arriving.some(([to]) => to === o);
        if (free) next.push({ from: a, to: o, job: i, left: TALK_STEPS }); else arriving.push([o, i]);
        moves.push({ from: a, to: job.owner, assetId: job.id, asset: job.title, back: true });
        say(`${PERSON[a].name} sent “${job.title}” back to ${PERSON[job.owner].name}: it does not meet its standard yet.`, job.id);
        continue;
      }
      job.at++;
      const after = job.stages[job.at];
      if (!after) {
        desk = [...desk, job.id];
        moves.push({ from: a, to: 'people', assetId: job.id, asset: job.title, back: false });
        say(`${PERSON[a].name} ${stage.done} “${job.title}”. It is at the sign-off desk, waiting for people.`, job.id);
        continue;
      }
      job.left = after.units;
      moves.push({ from: a, to: after.agent, assetId: job.id, asset: job.title, back: false });
      say(`${PERSON[a].name} ${stage.done} “${job.title}” and passed it to ${PERSON[after.agent].name}.`, job.id);
      arriving.push([after.agent, i]);
    }
    for (const [to, i] of arriving) queue[to].push(i);
    // An agent picked for a talk next step must not also have been handed work this step.
    talks = [...going, ...next.filter(t => { if (queue[t.to].length === 0) return true; queue[t.to].push(t.job); return false; })];
    for (const a of AGENT_IDS) {
      now[a].credits = left[a]; now[a].waiting = queue[a].length; now[a].finished = finished[a];
      if (queue[a].length > (bottleneck?.waiting ?? 1) && a !== 'producer') bottleneck = { agent: a, waiting: queue[a].length };
    }
    frames.push({ step, agents: now, events, refs, moves, desk, spent });
    if (step <= lastDecision) continue;
    if (desk.length === jobs.length) return end('finished');
    if (!moved && talks.length === 0) break;
  }
  return end('stalled');
}

export function dayVerdict(day: Day): string {
  if (day.outcome === 'empty') return 'There is no work plan yet, so the floor is empty.';
  const back = day.sentBack ? ` ${day.sentBack} ${day.sentBack === 1 ? 'was' : 'were'} sent back and reworked on the way.` : '';
  if (day.outcome === 'finished') return `All ${day.assets} assets reached the sign-off desk in ${day.frames.length} steps, with ${day.credits} credits for each agent.${back} People still decide whether each one is good enough.`;
  const who = day.outOfCredits.map(a => PERSON[a].name);
  const names = who.length <= 1 ? who.join('') : `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}`;
  return `The work stopped at step ${day.frames.length}: ${day.atDesk} of ${day.assets} assets reached the sign-off desk. ${names || 'The team'} ran out of credits with work still waiting. Give the team more credits and play the day again.`;
}

// One step of the simulation, said in the same messages a real engine would send.
export function frameStatuses(frame: Frame, at: string): StatusMessage[] {
  return AGENT_IDS.map(agent => {
    const s = frame.agents[agent];
    const status: AgentStatus = s.doing === 'working' ? 'working' : s.doing === 'chatting' ? 'handing-over' : s.doing === 'meeting' ? 'in-meeting' : s.doing === 'waiting' ? 'waiting' : s.why === 'credits' ? 'out-of-credits' : 'on-break';
    return { kind: STATUS_KIND, version: STATUS_VERSION, agent, status, ...(s.assetId ? { assetId: s.assetId, asset: s.asset } : {}), ...(s.with ? { with: s.with } : {}), at };
  });
}
