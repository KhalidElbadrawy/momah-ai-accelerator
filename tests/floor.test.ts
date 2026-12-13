import { describe, expect, it } from 'vitest';
import { DEFAULT_ADOPTION } from '../shared/adoption.ts';
import { twoRoleDesign } from './fixtures/twoRoleDesign.ts';
import { startingStandards } from '../shared/standards.ts';
import { AGENT_IDS, groupPlan, productionBrief, workPlan } from '../shared/authoring.ts';
import { CREDITS, STATUS_KIND, dayVerdict, frameStatuses, simulateDay, statusProblem } from '../shared/floor.ts';

const plan = () => workPlan(structuredClone(twoRoleDesign()), startingStandards(), DEFAULT_ADOPTION);

describe('simulated day on the authoring floor', () => {
  it('brings every asset to the sign-off desk when the team has enough credits', () => {
    const p = plan(), day = simulateDay(p, CREDITS.max);
    expect(day.outcome).toBe('finished');
    expect(day.atDesk).toBe(p.assets.length);
    expect(new Set(day.frames.at(-1)!.desk)).toEqual(new Set(p.assets.map(a => a.id)));
    expect(dayVerdict(day)).toContain(`All ${p.assets.length} assets reached the sign-off desk`);
    expect(dayVerdict(day)).toContain('People still decide');
  });
  it('stalls and says who ran out when credits are short', () => {
    const day = simulateDay(plan(), CREDITS.min);
    expect(day.outcome).toBe('stalled');
    expect(day.atDesk).toBeLessThan(day.assets);
    expect(day.outOfCredits.length).toBeGreaterThan(0);
    expect(dayVerdict(day)).toMatch(/ran out of credits/);
    const last = day.frames.at(-1)!;
    for (const a of day.outOfCredits) expect(last.agents[a]).toMatchObject({ doing: 'break', why: 'credits', credits: 0 });
  });
  it('is the same day every time, and never spends credits it does not have', () => {
    const a = simulateDay(plan(), CREDITS.start, { reject: 5 }), b = simulateDay(plan(), CREDITS.start, { reject: 5 });
    expect(a).toEqual(b);
    for (const f of a.frames) for (const id of AGENT_IDS) {
      const s = f.agents[id];
      expect(s.credits).toBeGreaterThanOrEqual(0);
      expect(s.credits).toBeLessThanOrEqual(CREDITS.start);
      if (s.doing === 'chatting') expect(f.agents[s.with!].with).toBe(id);
      if (s.doing === 'working') expect(s.asset).toBeTruthy();
    }
    expect(a.frames.at(-1)!.spent).toBe(AGENT_IDS.reduce((n, id) => n + CREDITS.start - a.frames.at(-1)!.agents[id].credits, 0));
  });
  it('shows working, waiting, meeting, talking sent-back work through, and taking a break', () => {
    const seen = new Set(simulateDay(plan(), 60, { reject: 3 }).frames.flatMap(f => AGENT_IDS.map(a => f.agents[a].doing)));
    expect([...seen].sort()).toEqual(['break', 'chatting', 'meeting', 'waiting', 'working']);
  });
  it('lets the reviewer send work back, which costs steps and still ends at the sign-off desk', () => {
    const p = plan(), clean = simulateDay(p, CREDITS.max), strict = simulateDay(p, CREDITS.max, { reject: 5 });
    expect(clean.sentBack).toBe(0);
    expect(strict.sentBack).toBe(Math.floor(p.assets.length / 5));
    expect(strict.outcome).toBe('finished');
    expect(strict.frames.length).toBeGreaterThanOrEqual(clean.frames.length);
    expect(strict.frames.at(-1)!.spent).toBeGreaterThan(clean.frames.at(-1)!.spent);
    const back = strict.frames.flatMap(f => f.moves).filter(m => m.back);
    expect(back).toHaveLength(strict.sentBack);
    expect(back.every(m => m.from === 'reviewer')).toBe(true);
  });
  it('lets a person send an asset back from the sign-off desk without changing what came before', () => {
    const p = plan(), base = simulateDay(p, CREDITS.max);
    const at = base.frames.find(f => f.desk.length > 0)!, id = at.desk[0];
    const again = simulateDay(p, CREDITS.max, { sendBacks: [{ assetId: id, step: at.step }] });
    expect(again.frames.slice(0, at.step)).toEqual(base.frames.slice(0, at.step));
    expect(again.frames[at.step].desk).not.toContain(id);
    expect(again.frames[at.step].moves.some(m => m.from === 'people' && m.assetId === id && m.back)).toBe(true);
    expect(again.outcome).toBe('finished');
    expect(again.frames.at(-1)!.desk).toContain(id);
    // The same asset is reworked once only.
    const twice = simulateDay(p, CREDITS.max, { sendBacks: [{ assetId: id, step: at.step }, { assetId: id, step: again.frames.length }] });
    expect(twice.sentBack).toBe(1);
    // A decision made after the day ended still plays out.
    const late = simulateDay(p, CREDITS.max, { sendBacks: [{ assetId: id, step: base.frames.length }] });
    expect(late.frames.length).toBeGreaterThan(base.frames.length);
    expect(late.outcome).toBe('finished');
  });
  it('says which asset each event is about, so the feed can open it in the work plan', () => {
    const p = plan(), ids = new Set(p.assets.map(a => a.id)), day = simulateDay(p, CREDITS.max, { reject: 5 });
    for (const f of day.frames) {
      expect(f.refs).toHaveLength(f.events.length);
      f.events.forEach((e, i) => {
        const ref = f.refs[i];
        if (ref === null) expect(e).not.toContain('“');
        else { expect(ids.has(ref)).toBe(true); expect(e).toContain(`“${p.assets.find(a => a.id === ref)!.title}”`); }
      });
    }
    expect(day.frames.flatMap(f => f.refs).filter(Boolean).length).toBeGreaterThan(p.assets.length);
  });
  it('has nothing to play without a work plan', () => {
    const p = plan(); p.assets = [];
    const day = simulateDay(p, CREDITS.start);
    expect(day.outcome).toBe('empty');
    expect(day.frames).toEqual([]);
  });
});

describe('status feed contract', () => {
  it('can say every step of the simulation in the messages a real engine would send', () => {
    const day = simulateDay(plan(), CREDITS.start, { reject: 5 });
    for (const f of day.frames) for (const m of frameStatuses(f, '2026-12-13T09:00:00Z')) expect(statusProblem(m)).toBeNull();
    const all = day.frames.flatMap(f => frameStatuses(f, '2026-12-13T09:00:00Z').map(m => m.status));
    expect(new Set(all)).toEqual(new Set(['working', 'waiting', 'handing-over', 'in-meeting', 'on-break', 'out-of-credits']));
  });
  it('refuses a message that is not well formed', () => {
    const good = { kind: STATUS_KIND, version: 1, agent: 'writer', status: 'working', asset: 'Welcome lesson', at: '2026-12-13T09:00:00Z' };
    expect(statusProblem(good)).toBeNull();
    expect(statusProblem({ ...good, agent: 'intern' })).toMatch(/agent/);
    expect(statusProblem({ ...good, status: 'sleeping' })).toMatch(/status/);
    expect(statusProblem({ ...good, at: 'yesterday' })).toMatch(/at/);
    expect(statusProblem({ ...good, kind: 'other' })).toMatch(/kind/);
    expect(statusProblem('working')).toMatch(/object/);
  });
  it('is part of the production brief', () => {
    const b = productionBrief(structuredClone(twoRoleDesign()), startingStandards(), DEFAULT_ADOPTION, new Date('2026-12-13T00:00:00Z'));
    expect(b.statusFeed.kind).toBe(STATUS_KIND);
    expect(b.statusFeed.connected).toBe(false);
    expect(statusProblem(b.statusFeed.example)).toBeNull();
  });
});

describe('work plan grouped for reading', () => {
  it('names each journey once, keeps every asset, and keeps the order', () => {
    const p = plan(), grouped = groupPlan(p.assets);
    expect(new Set(grouped.map(j => j.journeyId)).size).toBe(grouped.length);
    expect(grouped.flatMap(j => j.groups.flatMap(g => g.assets)).map(a => a.id).sort()).toEqual(p.assets.map(a => a.id).sort());
    for (const j of grouped) {
      expect(j.count).toBe(j.groups.reduce((n, g) => n + g.assets.length, 0));
      expect(new Set(j.groups.map(g => g.name)).size).toBe(j.groups.length);
      for (const g of j.groups) for (const a of g.assets) { expect(a.journeyId).toBe(j.journeyId); expect(a.where.startsWith(g.name)).toBe(true); }
    }
    expect(groupPlan([])).toEqual([]);
  });
});
