// The shipped demonstration: a finished five-role design on the seven-domain framework, how a
// saved five-domain framework is brought up to seven, and how the demonstration set is reset.
import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { DEMO_INITIATIVE_ID, DEMO_LIVE_IMPACT, PERMIT_SOLUTION, permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';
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
    expect(await resetDemo(store)).toEqual({ solutions: 1, initiatives: 1, removed: 0 });
    const find = async (id: string) => (await store.initiatives.list()).find(r => r.id === id);
    const seeded = (await find(DEMO_INITIATIVE_ID))!;
    expect(seeded.data).toEqual(asData(permitLicensingInitiative()));

    // A presenter edits the demonstration, starts a second Demo design, and someone does real work.
    await store.initiatives.save(DEMO_INITIATIVE_ID, { ...seeded.data, name: 'Edited during a walk', objectives: [] }, seeded.version);
    await store.initiatives.save('demo-started-in-a-walk', { ...seeded.data, id: 'demo-started-in-a-walk', name: 'Started in a walk', demo: true }, null);
    const real = { ...seeded.data, id: 'real-work', name: 'Real work', demo: undefined };
    await store.initiatives.save('real-work', asData(real), null);
    const realBefore = (await find('real-work'))!;

    expect(await resetDemo(store)).toEqual({ solutions: 1, initiatives: 1, removed: 1 });
    expect((await find(DEMO_INITIATIVE_ID))!.data).toEqual(asData(permitLicensingInitiative()));
    expect(await find('demo-started-in-a-walk')).toBeUndefined();
    const realAfter = (await find('real-work'))!;
    expect(realAfter.version).toBe(realBefore.version);
    expect(realAfter.data).toEqual(realBefore.data);
    expect((await store.solutions.list()).map(s => s.id)).toEqual([PERMIT_SOLUTION.id]);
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
      expect(await r.json()).toEqual({ solutions: 1, initiatives: 1, removed: 0 });
      // Shown unless parked: the default lists the demonstration, `scenario: false` hides it.
      expect((await (await fetch(`${shown.at}/api/initiatives`)).json()).items.some((x: { id: string }) => x.id === DEMO_INITIATIVE_ID)).toBe(true);
      expect((await (await fetch(`${parked.at}/api/initiatives`)).json()).items.some((x: { id: string }) => x.id === DEMO_INITIATIVE_ID)).toBe(false);
      const refused = await fetch(`${parked.at}/api/demo/reset`, { method: 'POST', headers: WRITE });
      expect(refused.status).toBe(409);
      expect(await refused.json()).toEqual({ error: 'demo_parked' });
    } finally { shown.app.close(); parked.app.close(); await store.close(); }
  });
});
