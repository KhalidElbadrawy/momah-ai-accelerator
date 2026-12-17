// The full demo fills an empty initiative step by step from the finished demonstration design.
import { describe, expect, it } from 'vitest';
import { FILL_STEPS, LIVE_ID, LIVE_SOLUTION_ID, blankSolution, filledSolution, solutionFilled, STEP_FILLS, blankLive, fillStep, fillThrough, isFilled, replaceWith } from '../shared/demoLive.ts';
import { PERMIT_SOLUTION, permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';

describe('the live demo initiative', () => {
  const source = permitLicensingInitiative();
  it('starts empty, tagged Demo, on the same solution', () => {
    const live = blankLive(source);
    expect(live.id).toBe(LIVE_ID); expect(live.demo).toBe(true); expect(live.synthetic).toBe(true); expect(live.solutionId).toBe(LIVE_SOLUTION_ID);
    for (const n of FILL_STEPS) expect(isFilled(live, n, source), `step ${n}`).toBe(false);
  });
  it('covers every step from 2 to 15, and the finished design has content for each', () => {
    expect(FILL_STEPS).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    for (const n of FILL_STEPS) expect(isFilled(source, n, source), `step ${n}`).toBe(true);
  });
  it('fills one step at a time with a copy, not the same objects', () => {
    const live = blankLive(source);
    fillStep(live, source, 2);
    expect(live.tasks).toEqual(source.tasks); expect(live.tasks).not.toBe(source.tasks);
    expect(isFilled(live, 2, source)).toBe(true); expect(isFilled(live, 3, source)).toBe(false);
  });
  it('fills the steps that were skipped, and leaves a filled step as the presenter left it', () => {
    const live = blankLive(source);
    fillStep(live, source, 2); live.tasks[0].name = 'Changed by hand';
    fillThrough(live, source, 6);
    expect(live.tasks[0].name).toBe('Changed by hand');
    for (const n of [3, 4, 5, 6]) expect(isFilled(live, n, source), `step ${n}`).toBe(true);
    expect(isFilled(live, 7, source)).toBe(false);
    fillThrough(live, source, 15);
    for (const key of Object.values(STEP_FILLS).flat()) if (key !== 'tasks') expect(live[key], key).toEqual(source[key]);
  });
  it('does not count a blank record added while showing the empty form, and the fill replaces it', () => {
    const live = blankLive(source);
    live.tasks.push({ ...structuredClone(source.tasks[0]), id: 't-new', name: '' });
    expect(isFilled(live, 2, source)).toBe(false);
    fillThrough(live, source, 2);
    expect(live.tasks).toEqual(source.tasks);
  });
  it('can be put back to empty in place', () => {
    const live = blankLive(source); fillThrough(live, source, 15);
    replaceWith(live, blankLive(source));
    for (const n of FILL_STEPS) expect(isFilled(live, n, source)).toBe(false);
    expect(live.brief).toBeUndefined(); expect(live.id).toBe(LIVE_ID);
  });
  it('has a solution of its own whose profile starts empty and fills from the finished one', () => {
    const blank = blankSolution();
    expect(blank.id).toBe(LIVE_SOLUTION_ID); expect(blank.demo).toBe(true); expect(solutionFilled(blank)).toBe(false);
    const full = filledSolution(PERMIT_SOLUTION);
    expect(full.id).toBe(LIVE_SOLUTION_ID); expect(solutionFilled(full)).toBe(true);
    expect({ ...full, id: PERMIT_SOLUTION.id }).toEqual({ ...PERMIT_SOLUTION, demo: true, synthetic: true, archived: false });
    expect(PERMIT_SOLUTION.id).not.toBe(LIVE_SOLUTION_ID);
  });
});
