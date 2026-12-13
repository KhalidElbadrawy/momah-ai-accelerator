import { describe, expect, it } from 'vitest';
import { MODALITIES, SEGMENT_IDS, type Initiative } from '../shared/model.ts';
import { MODALITY_NAMES } from '../shared/names.ts';
import { handoffPackage } from '../shared/package.ts';
import { journeyManifest } from '../shared/manifest.ts';
import { DEFAULT_TAXONOMY } from '../shared/taxonomy.ts';
import { permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';
import { modeKey, standardsForPackage, standardsProblem, startingStandards, usedStandards } from '../shared/standards.ts';

const seed = (): Initiative => structuredClone(permitLicensingInitiative());
const names = { mode: (m: keyof typeof MODALITY_NAMES) => MODALITY_NAMES[m], track: (s: string) => s };

describe('delivery standards', () => {
  it('ships a starter for every learning mode and persona, marked as not confirmed', () => {
    const s = startingStandards();
    expect(standardsProblem(s)).toBeNull();
    expect(s.confirmed).toBe(false);
    for (const m of MODALITIES) for (const p of ['develop', 'implement', 'accept'] as const) expect(s.modes[m][p].length).toBeGreaterThan(0);
    for (const x of SEGMENT_IDS) for (const p of ['develop', 'implement', 'accept'] as const) expect(s.tracks[x][p].length).toBeGreaterThan(0);
  });
  it('refuses a set with a part missing or too long', () => {
    const s = startingStandards();
    expect(standardsProblem({ ...s, modes: { ...s.modes, video: { develop: [], implement: [] } } })).toBeTruthy();
    expect(standardsProblem({ ...s, tracks: { ...s.tracks, skeptics: { ...s.tracks.skeptics, accept: Array(13).fill('x') } } })).toBeTruthy();
    expect(standardsProblem({ ...s, version: 0 })).toBeTruthy();
    expect(standardsProblem(null)).toBeTruthy();
  });
  it('lists only the modes and support tracks a design uses', () => {
    const i = seed();
    const used = usedStandards(i);
    const chosen = new Set([...i.interventions.map(x => x.modality), ...i.activities.map(a => a.type)]);
    expect(used.modes).toEqual(MODALITIES.filter(m => chosen.has(m)));
    expect(used.modes.length).toBeLessThan(MODALITIES.length);
    i.interventions = []; i.activities = []; i.journeys.forEach(j => { j.tracks = []; });
    expect(usedStandards(i)).toEqual({ modes: [], tracks: [] });
  });
  it('puts them in the package with the version, the status and any exception', () => {
    const i = seed();
    const m = usedStandards(i).modes[0];
    i.standardExceptions = [{ key: modeKey(m), reason: 'The pilot group is remote.' }];
    const rec = { ...startingStandards(), version: 4 };
    const out = standardsForPackage(i, rec, names as never);
    expect(out.version).toBe(4);
    expect(out.status).toMatch(/Not yet confirmed/);
    expect(out.learningModes[0]).toMatchObject({ mode: m, name: MODALITY_NAMES[m], exception: 'The pilot group is remote.' });
    expect(out.learningModes[0].develop.length).toBeGreaterThan(0);
    expect(out.learningModes.slice(1).every(x => x.exception === null)).toBe(true);
    const pkg = handoffPackage(i, DEFAULT_TAXONOMY, { id: 'p', at: '2026-12-13T00:00:00Z', snapshotVersion: 1, recipient: '', caveats: [] }, { standards: { ...rec, confirmed: true } }) as any;
    expect(pkg.deliveryStandards.status).toBe('Confirmed by the ministry');
    expect(pkg.deliveryStandards.learningModes.length).toBe(usedStandards(i).modes.length);
    expect(pkg.journeys[0].deliveryStandards).toEqual({ version: 4, confirmed: true });
    expect(journeyManifest(i, i.journeys[0], DEFAULT_TAXONOMY).deliveryStandards).toEqual({ version: 1, confirmed: false });
  });
});
