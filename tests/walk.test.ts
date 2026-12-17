// The guided demo points at records of the demonstration set. If a seed id changes, this fails.
import { describe, expect, it } from 'vitest';
import { FULL_WALK, WALK, WALKS, WALK_INITIATIVE, WALK_ITEM, WALK_JOURNEY, needsOf, onStep } from '../src/demo/walk.ts';
import { FILL_STEPS, LIVE_ID } from '../shared/demoLive.ts';
import { DEMO_INITIATIVE_ID, DEMO_THREAD, permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';

describe('the guided demo walk', () => {
  const init = permitLicensingInitiative();
  it('points at the demonstration initiative, the thread journey and the thread item', () => {
    expect(WALK_INITIATIVE).toBe(DEMO_INITIATIVE_ID);
    expect(WALK_JOURNEY).toBe(DEMO_THREAD.journeyId);
    expect(WALK_ITEM).toBe(DEMO_THREAD.nodeId);
    expect(init.journeys.find(j => j.id === WALK_JOURNEY)?.nodes.some(n => n.id === WALK_ITEM)).toBe(true);
  });
  it('has unique step ids, and every address is inside the tool', () => {
    const ALL = [...WALK, ...FULL_WALK];
    expect(new Set(ALL.map(s => s.id)).size).toBe(ALL.length);
    for (const s of ALL) for (const to of [s.to, s.more?.to].filter(Boolean) as string[]) {
      expect(to.startsWith('/')).toBe(true);
      const step = to.match(/\/steps\/(\d+)/);
      if (step) expect(+step[1]).toBeGreaterThanOrEqual(1), expect(+step[1]).toBeLessThanOrEqual(15);
      const j = to.match(/\/journeys\/([\w-]+)/);
      if (j) expect(init.journeys.some(x => x.id === j[1])).toBe(true);
    }
  });
  it('opens with the question, finds the three parts in order, then answers it', () => {
    expect(WALK[0].stage).toBe('Before we start');
    expect(WALK.filter(s => s.answer).map(s => s.answer)).toEqual([1, 2, 3, 4]);
  });
  it('follows the order of the tool and never steps back', () => {
    const steps = WALK.map(s => s.to.match(/\/steps\/(\d+)/)).filter(Boolean).map(m => +m![1]);
    const back = steps.filter((n, k) => k > 0 && n < steps[k - 1]);
    expect(back).toEqual([]);
  });
  it('keeps the presenter\'s notes off the strip: every step has a plain line for the room', () => {
    for (const s of [...WALK, ...FULL_WALK]) {
      expect(s.show.length, s.id).toBeGreaterThan(20);
      expect(s.show.length, s.id).toBeLessThanOrEqual(150);
      expect(s.show).not.toBe(s.notice);
      // Nothing addressed to the presenter, and no instruction to do something.
      expect(s.show, s.id).not.toMatch(/\b(you|your|ask|press|open|try|keep|look|read|don't)\b/i);
    }
  });
  it('offers two demos, and the full one walks the fifteen steps in order from starting an initiative', () => {
    expect(Object.keys(WALKS)).toEqual(['short', 'full']);
    expect(FULL_WALK[0].to).toBe('/initiatives/new');
    const steps = FULL_WALK.map(s => s.to.match(/\/steps\/(\d+)/)).filter(Boolean).map(m => +m![1]);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13]) expect(steps, `step ${n}`).toContain(n);
    for (const s of FULL_WALK) for (const a of s.press ?? []) expect(a.find.length, s.id).toBeGreaterThan(5);
  });
  it('fills the empty initiative one step at a time, in order, and never points the full demo at the finished one', () => {
    expect(FULL_WALK.filter(s => s.fill).map(s => s.fill)).toEqual(FILL_STEPS);
    for (const s of FULL_WALK) {
      expect(s.to.includes(WALK_INITIATIVE), s.id).toBe(false);
      if (s.empty) expect(s.fill, s.id).toBeTruthy(), expect(s.empty.find.length, s.id).toBeGreaterThan(5);
      if (s.to.startsWith('/i/')) expect(s.to.startsWith(`/i/${LIVE_ID}/`), s.id).toBe(true);
    }
    // A screen never needs more than what the screens before it could have filled.
    let reached = 1;
    for (const s of FULL_WALK) { expect(needsOf(s), s.id).toBeLessThanOrEqual(Math.max(reached, 1)); if (s.fill) reached = s.fill; }
    expect(reached).toBe(15);
  });
  it('knows when the presenter is on the step, whatever the query', () => {
    expect(onStep(WALK[0], `/i/${WALK_INITIATIVE}/journeys/${WALK_JOURNEY}/preview`)).toBe(true);
    expect(onStep(WALK[1], `/i/${WALK_INITIATIVE}/steps/2`)).toBe(true);
    expect(onStep(WALK[1], '/dashboard')).toBe(false);
  });
});
