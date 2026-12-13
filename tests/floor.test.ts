import { describe, expect, it } from 'vitest';
import { DEFAULT_ADOPTION } from '../shared/adoption.ts';
import { permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';
import { startingStandards } from '../shared/standards.ts';
import { AGENT_IDS, workPlan } from '../shared/authoring.ts';
import { CREDITS, dayVerdict, simulateDay } from '../shared/floor.ts';

const plan = () => workPlan(structuredClone(permitLicensingInitiative()), startingStandards(), DEFAULT_ADOPTION);

describe('simulated day on the authoring floor', () => {
  it('finishes every asset when the team has enough credits', () => {
    const p = plan(), day = simulateDay(p, CREDITS.max);
    expect(day.outcome).toBe('finished');
    expect(day.ready).toBe(p.assets.length);
    expect(day.frames.at(-1)!.ready).toBe(p.assets.length);
    expect(dayVerdict(day)).toContain(`All ${p.assets.length} assets`);
  });
  it('stalls and says who ran out when credits are short', () => {
    const day = simulateDay(plan(), CREDITS.min);
    expect(day.outcome).toBe('stalled');
    expect(day.ready).toBeLessThan(day.assets);
    expect(day.outOfCredits.length).toBeGreaterThan(0);
    expect(dayVerdict(day)).toMatch(/ran out of credits/);
    const last = day.frames.at(-1)!;
    for (const a of day.outOfCredits) expect(last.agents[a]).toMatchObject({ doing: 'break', why: 'credits', credits: 0 });
  });
  it('is the same day every time, and never spends credits it does not have', () => {
    const a = simulateDay(plan(), CREDITS.start), b = simulateDay(plan(), CREDITS.start);
    expect(a).toEqual(b);
    for (const f of a.frames) for (const id of AGENT_IDS) {
      const s = f.agents[id];
      expect(s.credits).toBeGreaterThanOrEqual(0);
      expect(s.credits).toBeLessThanOrEqual(CREDITS.start);
      if (s.doing === 'chatting') expect(f.agents[s.with!].with).toBe(id);
      if (s.doing === 'working') expect(s.asset).toBeTruthy();
    }
  });
  it('shows all three behaviours: working, talking a handover through, and taking a break', () => {
    const seen = new Set(simulateDay(plan(), CREDITS.start).frames.flatMap(f => AGENT_IDS.map(a => f.agents[a].doing)));
    expect([...seen].sort()).toEqual(['break', 'chatting', 'waiting', 'working']);
  });
  it('has nothing to play without a work plan', () => {
    const p = plan(); p.assets = [];
    const day = simulateDay(p, CREDITS.start);
    expect(day.outcome).toBe('empty');
    expect(day.frames).toEqual([]);
  });
});
