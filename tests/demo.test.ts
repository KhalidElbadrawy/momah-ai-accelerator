// The shipped demonstration: a finished five-role design on the seven-domain framework, how a
// saved five-domain framework is brought up to seven, and how the demonstration set is reset.
import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { DEMO_INITIATIVE_ID, DEMO_LIVE_IMPACT, OFFICER_ARABIC, PERMIT_SOLUTION, permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';
import { arabicCount, arabicSlots, arabicState, confirmedArabic } from '../shared/assist.ts';
import { demoInitiatives, demoSolutions } from '../shared/seed/demo.ts';
import { CITIZEN_ENQUIRY_INITIATIVE_ID, INSPECTION_TRIAGE_INITIATIVE_ID } from '../shared/seed/portfolio.ts';
import { architecture } from '../shared/rules/architecture.ts';
import { DEFAULT_TAXONOMY, FIVE_DOMAIN_TAXONOMY, NEW_DOMAIN_IDS, currentTaxonomy, startingRecord, taxonomyProblem, withSevenDomains, type TaxonomyRecord } from '../shared/taxonomy.ts';
import { progress } from '../shared/rules/gates.ts';
import { needsReview } from '../shared/rules/review.ts';
import { changesSince, standingApproval } from '../shared/rules/changes.ts';
import { validateJourney } from '../shared/rules/graph.ts';
import { ruleCritique } from '../shared/assist.ts';
import { createApp, resetDemo } from '../server/index.ts';
import { memoryStore } from '../server/store.ts';

describe('the shipped demonstration initiative', () => {
  const domainIds = DEFAULT_TAXONOMY.domains.map(d => d.id);

  it('is a finished five-role design on the current framework, tagged Demo', () => {
    const init = permitLicensingInitiative();
    expect(init.id).toBe(DEMO_INITIATIVE_ID);
    expect(init.demo).toBe(true);
    expect(PERMIT_SOLUTION).toMatchObject({ demo: true, synthetic: true, status: 'pilot' });
    expect(PERMIT_SOLUTION.userTypes).toHaveLength(5);
    expect(PERMIT_SOLUTION.roles).toHaveLength(5);
    expect(init.taxonomyVersion).toBe(DEFAULT_TAXONOMY.version);
    expect(init.roles).toHaveLength(5);
    expect(init.objectives).toHaveLength(19);
    expect(init.activities).toHaveLength(36);
    expect(init.journeys.map(j => j.id)).toEqual(['j-officer', 'j-reviewer', 'j-manager', 'j-admin', 'j-director']);
    expect(init.packages).toHaveLength(1);
  });
  it('has all fifteen steps complete', () => {
    const p = progress(permitLicensingInitiative(), PERMIT_SOLUTION, domainIds);
    expect(p.steps).toHaveLength(15);
    expect(p.steps.filter(s => s.state !== 'complete').map(s => `${s.step.n}: ${s.missing.join(' ')}`)).toEqual([]);
  });
  it('has nothing for a second reading to raise and nothing waiting for review', () => {
    const init = permitLicensingInitiative();
    expect(ruleCritique(init)).toEqual([]);
    expect(needsReview(init)).toEqual([]);
  });
  it('was approved, and has changed since', () => {
    const init = permitLicensingInitiative();
    const approval = standingApproval(init);
    expect(approval?.kind).toBe('approved');
    expect(changesSince(init, approval!.snapshot!, DEFAULT_TAXONOMY).total).toBeGreaterThanOrEqual(1);
  });
  it('has no critical finding in any journey', () => {
    const init = permitLicensingInitiative();
    expect(init.journeys).toHaveLength(5);
    for (const j of init.journeys) expect(validateJourney(j, init.dap).filter(f => f.severity === 'critical'), j.id).toEqual([]);
  });
  it('raising the planning change to high severity is noticed: nothing practises it', () => {
    const init = permitLicensingInitiative();
    const impact = init.impacts.find(x => x.id === DEMO_LIVE_IMPACT)!;
    expect(DEMO_LIVE_IMPACT).toBe('i-plan');
    expect(impact.severity).not.toBe('high');
    impact.severity = 'high';
    const notes = ruleCritique(init);
    expect(notes).toHaveLength(1);
    expect(notes[0].step).toBe(11);
    expect(notes[0].title).toBe('1 high-severity change is not practised in a journey');
    expect(notes[0].why).toContain(impact.description.slice(0, 40));
  });
});

describe('the demonstration portfolio', () => {
  const domainIds = DEFAULT_TAXONOMY.domains.map(d => d.id);
  const sols = demoSolutions(), inits = demoInitiatives();
  const byId = (id: string) => inits.find(i => i.id === id)!;
  const progressOf = (id: string) => { const i = byId(id); return progress(i, sols.find(s => s.id === i.solutionId), domainIds); };
  const done = (id: string) => progressOf(id).steps.filter(s => s.state === 'complete').map(s => s.step.n);

  it('has five solutions and three initiatives, all tagged Demo, with the finished design first', () => {
    expect(sols).toHaveLength(5);
    expect(inits).toHaveLength(3);
    expect(sols[0].id).toBe(PERMIT_SOLUTION.id);
    expect(inits[0].id).toBe(DEMO_INITIATIVE_ID);
    expect(new Set(sols.map(s => s.id)).size).toBe(5);
    expect(new Set(inits.map(i => i.id)).size).toBe(3);
    for (const s of sols) expect(s, s.id).toMatchObject({ demo: true, synthetic: true });
    for (const i of inits) expect(i, i.id).toMatchObject({ demo: true, synthetic: true, taxonomyVersion: DEFAULT_TAXONOMY.version });
  });
  it('every solution has a full profile, an owner marked as a demonstration and five user types', () => {
    for (const s of sols) {
      expect(s.name && s.sector && s.purpose, s.id).toBeTruthy();
      expect(s.owner, s.id).toMatch(/\(demonstration\)$/);
      expect(['planned', 'pilot', 'live'], s.id).toContain(s.status);
      expect(s.userTypes, s.id).toHaveLength(5);
      expect(s.roles!.length, s.id).toBeGreaterThanOrEqual(3);
      for (const r of s.roles!) expect(s.userTypes!.some(u => u.id === r.userTypeId), `${s.id} ${r.id}`).toBe(true);
    }
    expect(new Set(sols.flatMap(s => s.roles!.map(r => r.id))).size).toBe(sols.reduce((n, s) => n + s.roles!.length, 0));
  });
  it('every initiative belongs to a solution in the set, and two solutions have no design yet', () => {
    for (const i of inits) expect(sols.some(s => s.id === i.solutionId), i.id).toBe(true);
    expect(sols.filter(s => !inits.some(i => i.solutionId === s.id)).map(s => s.id)).toEqual(['sol-land-asset-copilot', 'sol-housing-analytics']);
  });
  it('gives a fresh copy each time, so an edit to one does not reach the next', () => {
    const a = demoSolutions(), b = demoInitiatives();
    a[1].name = 'Edited'; b[1].roles.length = 0;
    expect(demoSolutions()[1].name).toBe(sols[1].name);
    expect(demoInitiatives()[1].roles).toHaveLength(3);
  });
  it('writes no em-dash anywhere in the set', () => {
    expect(JSON.stringify([demoSolutions().slice(1), demoInitiatives().slice(1)])).not.toMatch(/—/);
  });

  it('the citizen enquiry design is complete through People and capability and stops in Learning design', () => {
    const p = progressOf(CITIZEN_ENQUIRY_INITIATIVE_ID);
    expect(done(CITIZEN_ENQUIRY_INITIATIVE_ID)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(p.completeCount).toBeGreaterThanOrEqual(7);
    expect(p.completeCount).toBeLessThanOrEqual(9);
    expect(p.current!.step.stage).toBe('Learning design');
    expect(p.current!.state).toBe('draft');
    const i = byId(CITIZEN_ENQUIRY_INITIATIVE_ID);
    expect(i.roles).toHaveLength(3);
    expect(i.tasks).toHaveLength(4);
    expect(i.impacts).toHaveLength(4);
    expect(i.targets).toHaveLength(3 * domainIds.length);
    expect(i.objectives.length).toBeGreaterThanOrEqual(2);
    expect([i.interventions, i.activities, i.journeys, i.reinforcement, i.evidenceDesign, i.decisions, i.packages].map(x => x.length)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
  it('the citizen enquiry design has at least five gaps, one of them two levels, and its unknowns stay unknown', () => {
    const i = byId(CITIZEN_ENQUIRY_INITIATIVE_ID);
    const cells = architecture(i, DEFAULT_TAXONOMY).rows.flatMap(r => r.cells);
    const gaps = cells.flatMap(c => c.gap.kind === 'gap' ? [c.gap] : []);
    expect(gaps.length).toBeGreaterThanOrEqual(5);
    expect(gaps.some(g => g.levels >= 2)).toBe(true);
    expect(cells.every(c => c.gap.kind !== 'unset')).toBe(true);
    // Unknown is recorded as Unknown, with no method and no date: never defaulted to a level.
    const unknown = i.evidence.filter(e => e.current === 'unknown');
    expect(unknown.map(e => e.id)).toEqual(['ev-r-ce-agent-responsible-ai', 'ev-r-ce-supervisor-ai-decision-making', 'ev-r-ce-content-workflow-redesign']);
    for (const e of unknown) expect([e.method, e.evidenceDate], e.id).toEqual(['', '']);
    expect(cells.filter(c => c.gap.kind === 'unknown').map(c => c.evidence!.id)).toEqual(unknown.map(e => e.id));
    for (const e of i.evidence.filter(x => x.current !== 'unknown')) expect(e.method && e.evidenceDate, e.id).toBeTruthy();
  });
  it('the citizen enquiry design has one surveyed cohort with a persona mix, and the rest unassessed', () => {
    const i = byId(CITIZEN_ENQUIRY_INITIATIVE_ID);
    const surveyed = i.cohorts.filter(c => c.segment !== 'unassessed');
    expect(surveyed).toHaveLength(1);
    expect(Object.values(surveyed[0].mix!).reduce((n, v) => n + v, 0)).toBe(100);
    expect(i.cohorts.filter(c => c.segment === 'unassessed' && !c.mix).length).toBeGreaterThanOrEqual(1);
    for (const r of i.roles) expect(i.cohorts.some(c => c.roleId === r.id), r.id).toBe(true);
  });
  it('the inspection triage design has only just started: no roles, and nothing after the change assessment', () => {
    const p = progressOf(INSPECTION_TRIAGE_INITIATIVE_ID);
    expect(done(INSPECTION_TRIAGE_INITIATIVE_ID)).toEqual([1, 2]);
    expect(['Solution and business', 'Change impact']).toContain(p.current!.step.stage);
    const i = byId(INSPECTION_TRIAGE_INITIATIVE_ID);
    expect(i.tasks.length).toBeGreaterThanOrEqual(1);
    expect([i.roles, i.targets, i.evidence, i.cohorts, i.objectives, i.interventions, i.activities, i.journeys, i.reinforcement, i.evidenceDesign, i.decisions, i.packages].map(x => x.length)).toEqual(Array(12).fill(0));
  });
  it('neither unfinished design has anything waiting for review or any blocker', () => {
    for (const id of [CITIZEN_ENQUIRY_INITIATIVE_ID, INSPECTION_TRIAGE_INITIATIVE_ID]) {
      expect(needsReview(byId(id)), id).toEqual([]);
      expect(progressOf(id).blockers, id).toEqual([]);
    }
  });
  it('an unfinished design has no step complete after the first one that is not', () => {
    for (const id of [CITIZEN_ENQUIRY_INITIATIVE_ID, INSPECTION_TRIAGE_INITIATIVE_ID]) {
      const p = progressOf(id);
      expect(p.steps.filter(s => s.step.n > p.current!.step.n && s.state === 'complete').map(s => s.step.n), id).toEqual([]);
    }
  });
});

describe('bringing a saved framework up to seven domains', () => {
  const onlyFive = (first = FIVE_DOMAIN_TAXONOMY): TaxonomyRecord => ({ ...startingRecord(), versions: [first] });

  it('the starting record holds both versions and the current one is the seven-domain framework', () => {
    const rec = startingRecord();
    expect(rec.versions.map(v => v.version)).toEqual([1, 2]);
    expect(rec.versions.map(v => v.domains.length)).toEqual([5, 7]);
    expect(currentTaxonomy(rec)).toBe(DEFAULT_TAXONOMY);
    expect(taxonomyProblem(rec)).toBeNull();
  });
  it('adds one version with the two new domains, and the record is still well formed', () => {
    const rec = onlyFive();
    const next = withSevenDomains(rec, new Date('2026-12-13T09:00:00Z'))!;
    expect(next.versions).toHaveLength(2);
    expect(next.versions[0]).toBe(FIVE_DOMAIN_TAXONOMY);                       // what was saved is kept as it was
    const cur = currentTaxonomy(next);
    expect(cur.version).toBe(2);
    expect(cur.changedAt).toBe('2026-12-13T09:00:00.000Z');
    expect(cur.domains.map(d => d.id)).toEqual(DEFAULT_TAXONOMY.domains.map(d => d.id));
    expect(cur.domains.map(d => d.name)).toEqual(DEFAULT_TAXONOMY.domains.map(d => d.name));
    for (const id of NEW_DOMAIN_IDS) expect(cur.indicators?.[id], id).toEqual(DEFAULT_TAXONOMY.indicators![id]);
    expect(taxonomyProblem(next)).toBeNull();
    expect(rec.versions).toHaveLength(1);                                       // the record passed in is not changed
  });
  it('keeps the name a person gave a domain', () => {
    const renamed = { ...FIVE_DOMAIN_TAXONOMY, domains: FIVE_DOMAIN_TAXONOMY.domains.map(d => d.id === 'ai-fundamentals' ? { ...d, name: 'AI Basics' } : d) };
    const next = withSevenDomains(onlyFive(renamed))!;
    const cur = currentTaxonomy(next);
    expect(cur.domains.find(d => d.id === 'ai-fundamentals')!.name).toBe('AI Basics');
    expect(cur.domains.find(d => d.id === 'ai-workflow')!.name).toBe('Prompting & AI Interaction');
    expect(cur.domains).toHaveLength(7);
    expect(taxonomyProblem(next)).toBeNull();
  });
  it('returns null when the record already has the seven', () => {
    expect(withSevenDomains(startingRecord())).toBeNull();
    expect(withSevenDomains(withSevenDomains(onlyFive())!)).toBeNull();
  });
});

describe('resetting the demonstration set', () => {
  type Data = Record<string, unknown>;
  const asData = (x: unknown) => JSON.parse(JSON.stringify(x)) as Data;

  it('restores an edited demonstration, removes other Demo designs and leaves untagged work alone', async () => {
    const store = await memoryStore();
    expect(await resetDemo(store)).toEqual({ solutions: 5, initiatives: 3, removed: 0 });
    const find = async (id: string) => (await store.initiatives.list()).find(r => r.id === id);
    const seeded = (await find(DEMO_INITIATIVE_ID))!;
    expect(seeded.data).toEqual(asData(permitLicensingInitiative()));

    // A presenter edits the demonstration, starts a second Demo design, and someone does real work.
    await store.initiatives.save(DEMO_INITIATIVE_ID, { ...seeded.data, name: 'Edited during a walk', objectives: [] }, seeded.version);
    await store.initiatives.save('demo-started-in-a-walk', { ...seeded.data, id: 'demo-started-in-a-walk', name: 'Started in a walk', demo: true }, null);
    const real = { ...seeded.data, id: 'real-work', name: 'Real work', demo: undefined };
    await store.initiatives.save('real-work', asData(real), null);
    const realBefore = (await find('real-work'))!;

    expect(await resetDemo(store)).toEqual({ solutions: 5, initiatives: 3, removed: 1 });
    expect((await find(DEMO_INITIATIVE_ID))!.data).toEqual(asData(permitLicensingInitiative()));
    expect(await find('demo-started-in-a-walk')).toBeUndefined();
    const realAfter = (await find('real-work'))!;
    expect(realAfter.version).toBe(realBefore.version);
    expect(realAfter.data).toEqual(realBefore.data);
    expect((await store.solutions.list()).map(s => s.id).sort()).toEqual(demoSolutions().map(s => s.id).sort());
    expect((await store.initiatives.list()).map(r => r.id).sort()).toEqual([...demoInitiatives().map(i => i.id), 'real-work'].sort());
    await store.close();
  });
  it('brings the demonstration back after it was deleted', async () => {
    const store = await memoryStore();
    await resetDemo(store);
    await store.initiatives.remove(DEMO_INITIATIVE_ID);
    await resetDemo(store);
    expect((await store.initiatives.list()).find(r => r.id === DEMO_INITIATIVE_ID)!.data).toEqual(asData(permitLicensingInitiative()));
    await store.close();
  });
  it('is offered over the API by POST only, and not while the demonstration is parked', async () => {
    const store = await memoryStore();
    const WRITE = { 'content-type': 'application/json', 'x-momah-request': '1' };
    const open = async (scenario?: boolean) => {
      const app = createApp({ store, staticDir: '/nonexistent', ...(scenario === undefined ? {} : { scenario }) });
      await new Promise<void>(r => app.listen(0, r));
      return { app, at: `http://127.0.0.1:${(app.address() as AddressInfo).port}` };
    };
    const shown = await open(), parked = await open(false);
    try {
      expect((await fetch(`${shown.at}/api/demo/reset`)).status).toBe(405);
      const r = await fetch(`${shown.at}/api/demo/reset`, { method: 'POST', headers: WRITE });
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ solutions: 5, initiatives: 3, removed: 0 });
      // Shown unless parked: the default lists the demonstration, `scenario: false` hides it.
      expect((await (await fetch(`${shown.at}/api/initiatives`)).json()).items.some((x: { id: string }) => x.id === DEMO_INITIATIVE_ID)).toBe(true);
      expect((await (await fetch(`${parked.at}/api/initiatives`)).json()).items.some((x: { id: string }) => x.id === DEMO_INITIATIVE_ID)).toBe(false);
      const refused = await fetch(`${parked.at}/api/demo/reset`, { method: 'POST', headers: WRITE });
      expect(refused.status).toBe(409);
      expect(await refused.json()).toEqual({ error: 'demo_parked' });
    } finally { shown.app.close(); parked.app.close(); await store.close(); }
  });
});

describe('DM7: the Officer journey in Arabic', () => {
  const j = permitLicensingInitiative().journeys.find(x => x.id === 'j-officer')!;
  const slots = arabicSlots(j);
  it('every line a learner reads is filled, confirmed by a person, and matches its current English', () => {
    expect(slots.length).toBe(48);
    for (const s of slots) {
      const a = j.arabic?.[s.key];
      expect(a, s.key).toBeDefined();
      expect(a!.en, s.key).toBe(s.en);
      expect(a!.confirmed, s.key).toBe(true);
      expect(a!.source, s.key).toBe('person');
      expect(a!.ar.trim().length, s.key).toBeGreaterThan(0);
      expect(/[\u0600-\u06FF]/.test(a!.ar), s.key).toBe(true);
      expect(/[A-Za-z]/.test(a!.ar), s.key).toBe(false);
      expect(arabicState(j, s), s.key).toBe('confirmed');
    }
    expect(arabicCount(j)).toEqual({ total: 48, missing: 0, draft: 0, stale: 0, confirmed: 48 });
    expect(Object.keys(confirmedArabic(j)).sort()).toEqual(slots.map(s => s.key).sort());
  });
  it('holds no Arabic for text that does not exist, and uses the agreed name for the agent', () => {
    expect(Object.keys(j.arabic!).sort()).toEqual(slots.map(s => s.key).sort());
    expect(new Set(OFFICER_ARABIC.map(x => x[0])).size).toBe(OFFICER_ARABIC.length);
    for (const key of ['title', 'welcome', 'm:ms-understand:narration']) expect(j.arabic![key].ar).toContain('الوكيل الذكي للتراخيص والتصاريح');
  });
});
