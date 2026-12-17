// The full guided demo runs on an initiative of its own that starts empty. Each step is filled, on
// the presenter's button, with that step's content from the finished demonstration design. The
// copy keeps every id, so links between tasks, roles, objectives and journey items still hold.
import { newInitiative } from './model.ts';
import type { Initiative, Solution } from './model.ts';

export const LIVE_ID = 'demo-live';
export const LIVE_SOLUTION_ID = 'sol-demo-live';
export const LIVE_NAME = 'Permit & Licensing Agent: live demo';

// What each step of the flow adds to the design. Step 1 is the solution profile, which belongs to
// the solution and is already there.
export const STEP_FILLS: Record<number, (keyof Initiative)[]> = {
  2: ['tasks'], 3: ['impacts', 'changeSource'], 4: ['roles'], 5: ['targets'], 6: ['evidence'], 7: ['cohorts', 'assignment'],
  8: ['objectives'], 9: ['interventions'], 10: ['activities'], 11: ['journeys', 'dap', 'scenarios'], 12: ['reinforcement'],
  13: ['evidenceDesign'], 14: ['decisions', 'brief'], 15: ['packages', 'standardExceptions']
};
export const FILL_STEPS = Object.keys(STEP_FILLS).map(Number);

export function blankLive(source: Initiative, now = new Date()): Initiative {
  const i = newInitiative(LIVE_ID, LIVE_NAME, LIVE_SOLUTION_ID, source.taxonomyVersion, now);
  i.owner = source.owner; i.demo = true;
  return i;
}

// A step counts as filled when its main list holds a record of the finished design. A blank record
// the presenter added while showing the empty form does not count, and the fill replaces it.
export function isFilled(live: Initiative, n: number, source: Initiative): boolean {
  const key = STEP_FILLS[n]?.[0]; if (!key) return false;
  const ids = (v: unknown) => (Array.isArray(v) ? v : []).map(x => (x as { id?: string }).id);
  const from = new Set(ids(source[key]));
  return ids(live[key]).some(id => from.has(id));
}

export function fillStep(live: Initiative, source: Initiative, n: number): void {
  const draft = live as unknown as Record<string, unknown>, from = source as unknown as Record<string, unknown>;
  for (const key of STEP_FILLS[n] ?? []) {
    if (from[key] === undefined) delete draft[key]; else draft[key] = structuredClone(from[key]);
  }
}

// Fills every step up to and including n that is still empty. A step the presenter already filled,
// or changed by hand, is left as it is.
export function fillThrough(live: Initiative, source: Initiative, n: number): void {
  for (const k of FILL_STEPS) if (k <= n && !isFilled(live, k, source)) fillStep(live, source, k);
}

// Replaces everything in the stored live initiative with next, in place.
export function replaceWith(live: Initiative, next: Initiative): void {
  const draft = live as unknown as Record<string, unknown>;
  for (const key of Object.keys(draft)) delete draft[key];
  Object.assign(draft, structuredClone(next));
}

// ---- Step 1: the solution profile. The demo's own solution starts with every field empty. ----
export function blankSolution(): Solution {
  return { id: LIVE_SOLUTION_ID, name: '', sector: '', owner: '', purpose: '', purposeConfirmed: false, status: 'unknown', rolloutDate: '', expectedUsers: [], planningNote: '', synthetic: true, demo: true, userTypes: [], roles: [] };
}
export const solutionFilled = (s: Solution): boolean => !!(s.name.trim() && s.purpose.trim());
// The finished solution's profile, under the demo solution's own id.
export function filledSolution(source: Solution): Solution {
  return { ...structuredClone(source), id: LIVE_SOLUTION_ID, demo: true, synthetic: true, archived: false };
}
