import { describe, expect, it } from 'vitest';
import type { Initiative } from '../shared/model.ts';
import { DEFAULT_ADOPTION } from '../shared/adoption.ts';
import { permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';
import { startingStandards } from '../shared/standards.ts';
import { AGENT_IDS, AGENT_ROLE, AGENT_TOPICS, PERSON, agentAnswer, agentBrief, productionBrief, workPlan } from '../shared/authoring.ts';

const seed = (): Initiative => structuredClone(permitLicensingInitiative());
const plan = (i: Initiative) => workPlan(i, startingStandards(), DEFAULT_ADOPTION);

describe('authoring engine work plan', () => {
  it('lists one asset for every journey item, narration script and support', () => {
    const i = seed(), p = plan(i);
    const items = i.journeys.reduce((n, j) => n + j.nodes.length, 0);
    const scripts = i.journeys.reduce((n, j) => n + (j.welcome?.trim() ? 1 : 0) + j.milestones.filter(m => m.narration?.trim()).length, 0);
    const supports = i.journeys.reduce((n, j) => n + (j.tracks ?? []).reduce((k, t) => k + t.supports.length, 0), 0);
    expect(p.assets.filter(a => a.kind === 'journey item').length).toBe(items);
    expect(p.assets.filter(a => a.kind === 'narration').length).toBe(scripts);
    expect(p.assets.filter(a => a.kind === 'support').length).toBe(supports);
    expect(new Set(p.assets.map(a => a.id)).size).toBe(p.assets.length);
    expect(p.learnerMinutes).toBe(i.journeys.reduce((n, j) => n + j.nodes.reduce((k, x) => k + x.durationMin, 0), 0));
  });
  it('gives every asset an owner, and sends each through Arabic and quality review', () => {
    const p = plan(seed());
    for (const a of p.assets) { expect(AGENT_IDS).toContain(a.owner); expect(a.withAgents).toEqual(expect.arrayContaining(['localiser', 'reviewer'])); expect(a.withAgents).not.toContain(a.owner); }
    expect(AGENT_IDS.reduce((n, a) => n + p.byAgent[a].owns, 0)).toBe(p.assets.length);
    expect(p.assets.filter(a => a.kind === 'narration').every(a => a.owner === 'media')).toBe(true);
  });
  it('ties a journey item to the standard for its learning mode, with the design\'s exception', () => {
    const i = seed();
    const first = plan(i).assets.find(a => a.standard && a.kind === 'journey item')!;
    expect(first.standard!.acceptChecks).toBeGreaterThan(0);
    i.standardExceptions = [{ key: first.standard!.key, reason: 'Remote pilot group.' }];
    const again = plan(i).assets.find(a => a.id === first.id)!;
    expect(again.standard!.exception).toBe('Remote pilot group.');
    expect(again.notes.join(' ')).toContain('Remote pilot group.');
  });
  it('says what the engine would have to ask first', () => {
    const i = seed();
    expect(plan(i).openPoints).toContain('The delivery standards are a starter set that the ministry has not confirmed.');
    const a = i.journeys[0].nodes.find(n => n.kind === 'assessment');
    if (a) { a.assessment = { rubric: '', passThreshold: '', attempts: 1, remediationNodeId: null }; expect(plan(i).openPoints.some(p => p.includes(a.title) && p.includes('rubric'))).toBe(true); }
    i.journeys = [];
    const none = plan(i);
    expect(none.assets).toEqual([]);
    expect(none.openPoints).toContain('No journey has been built, so there is nothing to produce yet.');
  });
  it('downloads as a brief that says it is conceptual', () => {
    const b = productionBrief(seed(), startingStandards(), DEFAULT_ADOPTION, new Date('2026-12-13T00:00:00Z'));
    expect(b.kind).toBe('momah.production-brief');
    expect(b.notice).toMatch(/^Conceptual, not functional/);
    expect(b.team.map(t => t.name)).toContain('Quality reviewer');
    expect(b.totals.assets).toBe(b.assets.length);
    expect(typeof b.assets[0].owner).toBe('string');
  });
});

describe('authoring engine team conversations', () => {
  const std = startingStandards();
  it('gives every agent a name and an answer to every suggested question', () => {
    const i = seed();
    expect(new Set(AGENT_IDS.map(a => PERSON[a].name)).size).toBe(AGENT_IDS.length);
    for (const a of AGENT_IDS) for (const t of AGENT_TOPICS) {
      const said = agentAnswer(i, std, DEFAULT_ADOPTION, a, t);
      expect(said.length).toBeGreaterThan(30);
      expect(said).not.toMatch(/undefined|NaN|\[object/);
      expect(said).not.toMatch(/\bI (have|\'ve) (built|written|recorded|produced|finished)\b/i);
    }
  });
  it('answers from the design: the numbers match the work plan', () => {
    const i = seed(), p = plan(i);
    expect(agentAnswer(i, std, DEFAULT_ADOPTION, 'producer', 'work')).toContain(`all ${p.assets.length} assets`);
    expect(agentAnswer(i, std, DEFAULT_ADOPTION, 'writer', 'work')).toContain(`${p.byAgent.writer.owns} asset`);
    const brief = agentBrief(i, std, DEFAULT_ADOPTION, 'assessor');
    expect(brief.totals).toEqual({ assetsInTheDesign: p.assets.length, youOwn: p.byAgent.assessor.owns, youHelpWith: p.byAgent.assessor.helps });
    expect(brief.concept).toMatch(/^Conceptual, not functional/);
    expect(brief.team).toHaveLength(5);
  });
  it('says there is nothing to do when the design has no journey', () => {
    const i = seed(); i.journeys = [];
    for (const a of AGENT_IDS) expect(agentAnswer(i, std, DEFAULT_ADOPTION, a, 'work')).toMatch(/nothing for me to do yet/);
  });
});

describe('what each agent is responsible for', () => {
  it('gives every agent responsibilities, skills and a limit that leaves decisions with people', () => {
    for (const a of AGENT_IDS) {
      expect(AGENT_ROLE[a].duties.length).toBeGreaterThanOrEqual(3);
      expect(AGENT_ROLE[a].skills.length).toBeGreaterThanOrEqual(3);
      expect(AGENT_ROLE[a].limit).toMatch(/^Does not /);
    }
  });
});
