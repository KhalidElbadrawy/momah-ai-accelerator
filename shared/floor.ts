// A simulated day on the authoring engine's floor. Nothing here runs an agent: it is a worked
// example of how the team would move through the work plan, one step at a time, by fixed rules.
// The same plan and the same credits always give the same day.
import { AGENT_IDS, PERSON, type AgentId, type PlanAsset, type WorkPlan } from './authoring.ts';

export const FLOOR_NOTE = 'A simulation, not live work. No agent is running: the floor plays out how this team would move through your work plan. Steps and credits are illustrative.';
export const CREDITS = { min: 10, max: 100, step: 10, start: 40 } as const;
const MAX_STEPS = 800;

// An agent with nothing waiting stays at the desk for a couple of steps before taking a break.
export type Doing = 'working' | 'waiting' | 'chatting' | 'break';
const PATIENCE = 2;
export interface AgentNow {
  doing: Doing;
  // Why the agent is on a break: out of credits with work waiting, or nothing to do.
  why?: 'credits' | 'idle';
  // What is in hand, and the verb for this agent's part in it.
  asset?: string; verb?: string;
  with?: AgentId;
  credits: number;
  waiting: number;
  finished: number;
}
export interface Frame { step: number; agents: Record<AgentId, AgentNow>; events: string[]; ready: number }
export interface Day {
  frames: Frame[];
  assets: number;
  outcome: 'finished' | 'stalled' | 'empty';
  ready: number;
  outOfCredits: AgentId[];
  credits: number;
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

export function simulateDay(plan: WorkPlan, credits: number): Day {
  const budget = Math.max(CREDITS.min, Math.min(CREDITS.max, Math.round(credits)));
  if (plan.assets.length === 0) return { frames: [], assets: 0, outcome: 'empty', ready: 0, outOfCredits: [], credits: budget };
  const jobs = plan.assets.map(a => ({ title: a.title, stages: chain(a), at: 0, left: 1 }));
  const queue = Object.fromEntries(AGENT_IDS.map(a => [a, [] as number[]])) as Record<AgentId, number[]>;
  jobs.forEach((_, i) => queue.producer.push(i));
  const left = Object.fromEntries(AGENT_IDS.map(a => [a, budget])) as Record<AgentId, number>;
  const finished = Object.fromEntries(AGENT_IDS.map(a => [a, 0])) as Record<AgentId, number>;
  // A handover in progress: the giver walks the asset over and the two talk for one step.
  let talks: { from: AgentId; to: AgentId; job: number }[] = [];
  const was = Object.fromEntries(AGENT_IDS.map(a => [a, 'working' as Doing | 'credits'])) as Record<AgentId, Doing | 'credits'>;
  const idle = Object.fromEntries(AGENT_IDS.map(a => [a, 0])) as Record<AgentId, number>;
  const frames: Frame[] = [];
  let ready = 0;

  for (let step = 1; step <= MAX_STEPS; step++) {
    const events: string[] = [], now = {} as Record<AgentId, AgentNow>, arriving: [AgentId, number][] = [], next: typeof talks = [];
    const busy = new Set<AgentId>();
    for (const t of talks) {
      busy.add(t.from); busy.add(t.to); idle[t.to] = 0; was[t.to] = 'working';
      const title = jobs[t.job].title;
      now[t.from] = { doing: 'chatting', with: t.to, asset: title, verb: 'Handing over', credits: 0, waiting: 0, finished: 0 };
      now[t.to] = { doing: 'chatting', with: t.from, asset: title, verb: 'Taking on', credits: 0, waiting: 0, finished: 0 };
      arriving.push([t.to, t.job]);
    }
    let moved = talks.length > 0;
    for (const a of AGENT_IDS) {
      if (busy.has(a)) continue;
      const q = queue[a];
      if (q.length === 0) {
        idle[a]++;
        if (idle[a] <= PATIENCE) { now[a] = { doing: 'waiting', credits: 0, waiting: 0, finished: 0 }; was[a] = 'waiting'; continue; }
        now[a] = { doing: 'break', why: 'idle', credits: 0, waiting: 0, finished: 0 };
        if (was[a] !== 'break') events.push(`${PERSON[a].name} has nothing waiting and went to the break area.`);
        was[a] = 'break';
        continue;
      }
      idle[a] = 0;
      if (left[a] <= 0) {
        now[a] = { doing: 'break', why: 'credits', asset: jobs[q[0]].title, credits: 0, waiting: 0, finished: 0 };
        if (was[a] !== 'credits') events.push(`${PERSON[a].name} ran out of credits with ${q.length} waiting, and went to the break area.`);
        was[a] = 'credits';
        continue;
      }
      if (was[a] === 'break' || was[a] === 'credits') events.push(`${PERSON[a].name} is back at the desk.`);
      was[a] = 'working';
      const job = jobs[q[0]], stage = job.stages[job.at];
      now[a] = { doing: 'working', asset: job.title, verb: stage.verb, credits: 0, waiting: 0, finished: 0 };
      left[a]--; job.left--; moved = true;
      if (job.left > 0) continue;
      const i = q.shift()!;
      finished[a]++;
      job.at++;
      const after = job.stages[job.at];
      if (!after) { ready++; events.push(`${PERSON[a].name} ${stage.done} “${job.title}”. It is ready for people to sign off.`); continue; }
      job.left = after.units;
      events.push(`${PERSON[a].name} ${stage.done} “${job.title}” and passed it to ${PERSON[after.agent].name}.`);
      // The two talk it through only when the receiver is free; otherwise it joins the queue.
      const free = queue[after.agent].length === 0 && !busy.has(after.agent) && !next.some(t => t.to === after.agent || t.from === after.agent || t.from === a) && !arriving.some(([to]) => to === after.agent);
      if (free) next.push({ from: a, to: after.agent, job: i });
      else arriving.push([after.agent, i]);
    }
    for (const [to, i] of arriving) queue[to].push(i);
    // An agent picked for a talk next step must not also have been handed work this step.
    talks = next.filter(t => { if (queue[t.to].length === 0) return true; queue[t.to].push(t.job); return false; });
    for (const a of AGENT_IDS) { now[a].credits = left[a]; now[a].waiting = queue[a].length; now[a].finished = finished[a]; }
    frames.push({ step, agents: now, events, ready });
    if (ready === jobs.length) return { frames, assets: jobs.length, outcome: 'finished', ready, outOfCredits: [], credits: budget };
    if (!moved && talks.length === 0) break;
  }
  return { frames, assets: jobs.length, outcome: 'stalled', ready, outOfCredits: AGENT_IDS.filter(a => left[a] <= 0 && queue[a].length > 0), credits: budget };
}

export function dayVerdict(day: Day): string {
  if (day.outcome === 'empty') return 'There is no work plan yet, so the floor is empty.';
  if (day.outcome === 'finished') return `All ${day.assets} assets reached the people who sign off, in ${day.frames.length} steps with ${day.credits} credits each.`;
  const who = day.outOfCredits.map(a => PERSON[a].name);
  const names = who.length <= 1 ? who.join('') : `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}`;
  return `The work stopped at step ${day.frames.length}: ${day.ready} of ${day.assets} assets were ready. ${names || 'The team'} ran out of credits with work still waiting. Give the team more credits and play the day again.`;
}
