// Deterministic rules, checked against the acceptance tests in Architecture V5 section 17.
import { describe, expect, it } from 'vitest';
import type { CapabilityEvidence, CapabilityTarget, DapCoverage, DapState } from '../shared/model.ts';
import { capabilityGap, needsLearning } from '../shared/rules/gap.ts';
import { dapReadiness } from '../shared/rules/dap.ts';
import { journeyDuration, validateJourney } from '../shared/rules/graph.ts';
import { confirmBasis, needsReview } from '../shared/rules/review.ts';
import { progress } from '../shared/rules/gates.ts';
import { PERMIT_SOLUTION, permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';

const target = (level: CapabilityTarget['level']): CapabilityTarget => ({ id: 't', roleId: 'r', domainId: 'd', level, rationale: '', source: '', confirmed: true });
const evidence = (current: CapabilityEvidence['current']): CapabilityEvidence => ({ id: 'e', roleId: 'r', domainId: 'd', current, method: '', evidenceDate: '' });
const coverage = (state: DapState, extra: Partial<DapCoverage> = {}): DapCoverage => ({
  id: 'd', taskId: 't', product: '', environment: '', state, owner: '', plannedDate: '', validationEvidence: '', validationDate: '',
  launchUrl: '', accessApproved: false, fallback: '', risk: '', revalidationDate: '', ...extra });

describe('capability gap (CAP-02, CAP-03)', () => {
  it('AT-03: unknown proficiency is never assumed to be Awareness', () => {
    expect(capabilityGap(target('application'), evidence('unknown'))).toEqual({ kind: 'unknown', target: 'application' });
    expect(capabilityGap(target('application'), undefined)).toEqual({ kind: 'unknown', target: 'application' });
    expect(capabilityGap(target('awareness'), evidence('unknown')).kind).toBe('unknown');   // not "met"
    expect(needsLearning(capabilityGap(target('awareness'), evidence('unknown')))).toBe(true);
  });
  it('counts ordered levels between current and target', () => {
    expect(capabilityGap(target('advocacy'), evidence('application'))).toMatchObject({ kind: 'gap', levels: 2 });
    expect(capabilityGap(target('application'), evidence('mastery')).kind).toBe('met');
    expect(capabilityGap(target('excluded'), evidence('awareness')).kind).toBe('notRequired');
  });
});

describe('DAP readiness (DAP-01 to DAP-03)', () => {
  it('AT-05, AT-06: every state except validated-with-checks is not delivery-ready', () => {
    for (const s of ['notAssessed', 'unavailable', 'planned', 'unvalidated'] as DapState[]) {
      const r = dapReadiness(coverage(s, { launchUrl: 'https://example.invalid/launch', accessApproved: true }));
      expect(r.deliveryReady, s).toBe(false);
      expect(r.reason.length).toBeGreaterThan(10);
    }
    expect(dapReadiness(undefined).deliveryReady).toBe(false);
    expect(dapReadiness(coverage('planned')).display).toBe('planned');
    expect(dapReadiness(coverage('unvalidated')).display).toBe('blocked');
  });
  it('AT-07: validated is ready only with a launch address and approved access', () => {
    expect(dapReadiness(coverage('validated')).deliveryReady).toBe(false);
    expect(dapReadiness(coverage('validated', { launchUrl: 'https://example.invalid/launch' })).deliveryReady).toBe(false);
    expect(dapReadiness(coverage('validated', { accessApproved: true })).deliveryReady).toBe(false);
    expect(dapReadiness(coverage('validated', { launchUrl: 'https://example.invalid/launch', accessApproved: true })).deliveryReady).toBe(true);
  });
});

describe('journey graph', () => {
  const officer = () => permitLicensingInitiative().journeys[0];
  it('the demonstration journeys are valid and the blocked walkthrough has its fallback', () => {
    const i = permitLicensingInitiative();
    for (const j of i.journeys) expect(validateJourney(j, i.dap)).toEqual([]);
    const walk = i.journeys[0].nodes.find(n => n.id === 'n-walkthrough')!;
    expect(walk.fallbackNodeId).toBe('n-lab');
  });
  it('AT-08: a cycle is a critical finding', () => {
    const i = permitLicensingInitiative(); const j = i.journeys[0];
    j.edges.push({ id: 'loop', from: 'n-applied', to: 'n-lab', kind: 'prerequisite', condition: { type: 'completed' } });
    const f = validateJourney(j, i.dap);
    expect(f.some(x => x.code === 'cycle' && x.severity === 'critical')).toBe(true);
  });
  it('a blocked DAP item with no alternative is critical, and what waits on it is unreachable', () => {
    const i = permitLicensingInitiative(); const j = i.journeys[0];
    const walk = j.nodes.find(n => n.id === 'n-walkthrough')!;
    walk.fallbackNodeId = null;
    j.edges.push({ id: 'needs-walk', from: 'n-walkthrough', to: 'n-applied', kind: 'prerequisite', condition: { type: 'completed' } });
    const codes = validateJourney(j, i.dap).map(x => x.code);
    expect(codes).toContain('dapBlockedNoFallback');
    expect(codes).toContain('unreachableMandatory');
  });
  it('AT-09: an assessment without a rubric is a critical finding', () => {
    const j = officer();
    j.nodes.find(n => n.id === 'n-applied')!.assessment!.rubric = ' ';
    expect(validateJourney(j, []).some(x => x.code === 'assessmentNoRubric')).toBe(true);
  });
  it('reports mandatory and optional time separately', () => {
    expect(journeyDuration(officer())).toEqual({ mandatoryMin: 205, optionalMin: 90 });
  });
});

describe('needs review (REV-01)', () => {
  it('a freshly confirmed design has nothing to review', () => {
    expect(needsReview(permitLicensingInitiative())).toEqual([]);
  });
  it('AT-02: editing a task flags what depends on it, keeps values, and leaves the rest alone', () => {
    const i = permitLicensingInitiative();
    const before = JSON.stringify(i.objectives);
    i.tasks.find(t => t.id === 't-oversight')!.humanCheckpoint = 'The manager samples ten decisions a week.';
    const flags = needsReview(i);
    const keys = flags.map(f => f.key);
    // Oversight is a manager task: manager objectives, activities and journey items are flagged.
    expect(keys).toContain('objective:o-sampling');
    expect(keys).toContain('activity:a-sampling');
    expect(keys).toContain('node:n-sampling');
    expect(flags.find(f => f.key === 'objective:o-sampling')!.reason).toBe('changed');
    expect(flags.find(f => f.key === 'node:n-sampling')!.reason).toBe('inherited');
    // Officer-only items built on other tasks are untouched.
    expect(keys).not.toContain('objective:o-verify');
    expect(keys).not.toContain('node:n-lab');
    expect(JSON.stringify(i.objectives)).toBe(before);
    // Confirming the flagged items again clears the flags.
    confirmBasis(i);
    expect(needsReview(i)).toEqual([]);
  });
  it('AT-04: changing an adoption segment touches reinforcement only, never targets or objectives', () => {
    const i = permitLicensingInitiative();
    const targets = JSON.stringify(i.targets);
    i.cohorts.find(c => c.id === 'c-officer-pilot')!.segment = 'skeptics';
    const kinds = new Set(needsReview(i).map(f => f.kind));
    expect([...kinds]).toEqual(['reinforcement']);
    expect(JSON.stringify(i.targets)).toBe(targets);
  });
});

describe('demonstration scenario', () => {
  const i = permitLicensingInitiative();
  it('every journey activity traces to an objective, a capability target and a task', () => {
    for (const j of i.journeys) for (const n of j.nodes) {
      const a = i.activities.find(x => x.id === n.activityId);
      expect(a, n.id).toBeTruthy();
      expect(a!.objectiveIds.length, n.id).toBeGreaterThan(0);
      for (const oid of a!.objectiveIds) {
        const o = i.objectives.find(x => x.id === oid)!;
        expect(i.tasks.some(t => t.id === o.taskId), oid).toBe(true);
        expect(i.targets.some(t => t.roleId === o.roleId && t.domainId === o.domainId), oid).toBe(true);
      }
    }
  });
  it('is labelled synthetic and stops before review', () => {
    expect(i.synthetic && PERMIT_SOLUTION.synthetic).toBe(true);
    const p = progress(i, PERMIT_SOLUTION);
    expect(p.completeCount).toBe(12);
    expect(p.current!.step.n).toBe(13);
    expect(p.blockers.some(b => b.kind === 'dap')).toBe(true);
  });
  it('a new initiative starts at step 2 with nothing assumed', () => {
    const blank = { ...permitLicensingInitiative(), tasks: [], impacts: [], roles: [], targets: [], evidence: [], cohorts: [], objectives: [], interventions: [], activities: [], dap: [], journeys: [], reinforcement: [] };
    const p = progress(blank, PERMIT_SOLUTION);
    expect(p.current!.step.n).toBe(2);
    expect(p.blockers).toEqual([]);
  });
});

// ---- Learner preview and manifest ----
import { simulate, emptySim } from '../shared/rules/preview.ts';
import { journeyManifest } from '../shared/manifest.ts';
import { DEFAULT_TAXONOMY as TAX } from '../shared/taxonomy.ts';
import { permitLicensingInitiative as seedInit } from '../shared/seed/permitLicensing.ts';

describe('learner preview (simulated)', () => {
  const i = seedInit(); const j = i.journeys[0];
  it('starts with only the first item open', () => {
    const p = simulate(j, i.dap, emptySim());
    expect(p.views.get('n-check')!.status).toBe('available');
    expect(p.views.get('n-fundamentals')!.status).toBe('locked');
    expect(p.next).toBe('n-check');
  });
  it('shows a DAP-blocked item as blocked, with its alternative', () => {
    const v = simulate(j, i.dap, emptySim()).views.get('n-walkthrough')!;
    expect(v.status).toBe('blocked');
    expect(v.fallbackId).toBe('n-lab');
    expect(v.reason).toMatch(/planned/i);
  });
  it('a fast track opens the mandatory scenario and makes the optional module skippable, never the mandatory one', () => {
    const p = simulate(j, i.dap, { done: ['n-check'], failed: [], meets: ['ai-fundamentals'] });
    expect(p.views.get('n-responsible')!.status).toBe('available');
    expect(p.views.get('n-responsible')!.viaBranch).toBe(true);
    expect(p.views.get('n-fundamentals')!.status).toBe('bypassed');
    expect(p.views.get('n-knowledge')!.status).toBe('locked');
  });
  it('without the fast track the same learner must take the foundations first', () => {
    const p = simulate(j, i.dap, { done: ['n-check'], failed: [], meets: [] });
    expect(p.views.get('n-responsible')!.status).toBe('locked');
  });
  it('is complete when every deliverable mandatory item is done', () => {
    const all = j.nodes.filter(n => n.mandatory).map(n => n.id);
    expect(simulate(j, i.dap, { done: all, failed: [], meets: [] }).complete).toBe(true);
    expect(simulate(j, i.dap, { done: all.slice(1), failed: [], meets: [] }).complete).toBe(false);
  });
});

describe('journey manifest', () => {
  const i = seedInit(); const m = journeyManifest(i, i.journeys[0], TAX, { recordVersion: 3, now: new Date('2026-01-01') });
  it('is versioned, labelled synthetic and says it is design only', () => {
    expect(m.manifestVersion).toBe(1); expect(m.synthetic).toBe(true); expect(m.notice).toMatch(/Design only/);
    expect(m.initiative.recordVersion).toBe(3);
  });
  it('traces every item to its objectives and reports DAP readiness with the alternative', () => {
    const items = m.milestones.flatMap(x => x.modules.flatMap(y => y.items));
    expect(items).toHaveLength(15);
    const w = items.find(x => x.id === 'n-walkthrough')!;
    expect(w.dap).toMatchObject({ deliveryReady: false, fallbackItemId: 'n-lab' });
    expect(items.find(x => x.id === 'n-applied')!.objectives.map(o => o.id)).toEqual(['o-verify', 'o-workflow']);
    expect(m.validation.ok).toBe(true);
  });
});

import { handoffPackage, packageCaveats } from '../shared/package.ts';
describe('handoff package', () => {
  it('lists caveats by rule: synthetic, not approved, DAP-blocked', () => {
    const init = permitLicensingInitiative();
    const c = packageCaveats(init, PERMIT_SOLUTION);
    expect(c.some(x => x.startsWith('Synthetic'))).toBe(true);
    expect(c.some(x => x.startsWith('Draft'))).toBe(true);
    expect(c.some(x => x.includes('DAP overlay'))).toBe(true);
  });
  it('drops the draft caveat once the design is approved', () => {
    const init = permitLicensingInitiative();
    init.decisions.push({ id: 'd1', at: '2026-01-01T00:00:00Z', by: 'Reviewer', kind: 'approved', note: '', snapshotVersion: 3 });
    expect(packageCaveats(init, PERMIT_SOLUTION).some(x => x.startsWith('Draft'))).toBe(false);
  });
  it('holds every part of the design and one manifest per journey, with unknown kept unknown', () => {
    const init = permitLicensingInitiative();
    const p = handoffPackage(init, TAX, { id: 'p1', at: '2026-01-01T00:00:00Z', snapshotVersion: 4, recipient: 'Delivery team', caveats: ['x'] }, { solution: PERMIT_SOLUTION });
    expect(p.kind).toBe('momah.handoff-package');
    expect(p.journeys.length).toBe(init.journeys.length);
    expect(p.journeys[0].initiative.recordVersion).toBe(4);
    expect(p.capabilityMatrix.length).toBe(init.targets.length);
    for (const row of p.capabilityMatrix) if (!init.evidence.some(e => e.roleId === row.roleId && e.domainId === row.domainId)) expect(row.current).toBe('unknown');
  });
});

import { draftToJourney, observations, ruleDraft } from '../shared/rafeeq.ts';
describe('Rafeeq rules', () => {
  const ids = () => { let n = 0; return (p: string) => `${p}-${++n}`; };
  it('drafts a journey from the catalogue with AI off; the only open checks are rubrics a person must set', () => {
    const init = seedInit();
    const s = ruleDraft(init, init.roles[0].id);
    expect(s.source).toBe('rules');
    expect(s.value.milestones.length).toBeGreaterThan(2);
    const { journey, dropped } = draftToJourney(init, s.value, init.roles[0].id, ids());
    expect(dropped).toEqual([]);
    // Rafeeq never invents a pass threshold: those stay open for a person.
    expect(validateJourney(journey, init.dap).filter(f => f.severity === 'critical' && f.code !== 'assessmentNoRubric')).toEqual([]);
  });
  it('never lets a draft bring in an activity that is not in the catalogue, or repeat one', () => {
    const init = seedInit();
    const d = ruleDraft(init, init.roles[0].id).value;
    const first = d.milestones[0].modules[0].items[0];
    d.milestones[0].modules[0].items.push({ activityId: 'invented', title: 'Invented', kind: 'activity', mandatory: true }, { ...first });
    const { journey, dropped } = draftToJourney(init, d, init.roles[0].id, ids());
    expect(dropped.length).toBe(2);
    expect(journey.nodes.every(n => init.activities.some(a => a.id === n.activityId))).toBe(true);
  });
  it('keeps a DAP-dependent item optional, tied to the register, with an alternative', () => {
    const init = seedInit();
    const { journey } = draftToJourney(init, ruleDraft(init, init.roles[0].id).value, init.roles[0].id, ids());
    const walk = journey.nodes.find(n => n.dapCoverageId);
    expect(walk).toBeTruthy();
    expect(walk!.mandatory).toBe(false);
    expect(walk!.fallbackNodeId).toBeTruthy();
  });
  it('points out the next step and the DAP blocker, each with its reason', () => {
    const init = seedInit();
    const o = observations(init, PERMIT_SOLUTION);
    expect(o[0].text).toMatch(/^Next: step 13/);
    expect(o.some(x => /DAP/.test(x.text))).toBe(true);
    expect(o.every(x => x.why.length > 0)).toBe(true);
  });
});

import { DEFAULT_TAXONOMY as BASE_TAX, startingRecord, taxonomyAt, taxonomyChanges, taxonomyNeedsReview, taxonomyProblem } from '../shared/taxonomy.ts';
describe('Taxonomy versions', () => {
  const v2 = { ...BASE_TAX, version: 2, domains: [...BASE_TAX.domains.map((d, i) => i === 0 ? { ...d, name: 'AI Basics' } : i === 4 ? { ...d, retired: true } : d), { id: 'data-stewardship', name: 'Data Stewardship', description: '' }] };
  it('describes what changed in words', () => {
    const c = taxonomyChanges(BASE_TAX, v2);
    expect(c).toContain('Domain "AI Fundamentals" is now called "AI Basics".');
    expect(c).toContain('Domain "AI Leadership" was retired.');
    expect(c).toContain('Domain "Data Stewardship" was added.');
    expect(taxonomyChanges(BASE_TAX, BASE_TAX)).toEqual([]);
  });
  it('accepts a well-formed record and keeps every version', () => {
    const rec = { ...startingRecord(), versions: [BASE_TAX, v2] };
    expect(taxonomyProblem(rec)).toBeNull();
    expect(taxonomyAt(rec, 1).domains[0].name).toBe('AI Fundamentals');
    expect(taxonomyAt(rec, 2).domains[0].name).toBe('AI Basics');
    expect(taxonomyAt(rec, 9).version).toBe(2);
  });
  it('refuses removed domains, a changed number of levels and misnumbered versions', () => {
    expect(taxonomyProblem({ ...startingRecord(), versions: [BASE_TAX, { ...v2, domains: v2.domains.slice(1) }] })).toMatch(/retired/);
    expect(taxonomyProblem({ ...startingRecord(), versions: [{ ...BASE_TAX, levels: BASE_TAX.levels.slice(0, 3) }] })).toMatch(/four levels/);
    expect(taxonomyProblem({ ...startingRecord(), versions: [BASE_TAX, { ...v2, version: 3 }] })).toMatch(/numbered/);
    expect(taxonomyProblem({ ...startingRecord(), versions: [{ ...BASE_TAX, domains: BASE_TAX.domains.map(d => ({ ...d, retired: true })) }] })).toMatch(/in use/);
  });
  it('an initiative needs review until someone moves it or decides to keep its version', () => {
    expect(taxonomyNeedsReview({ taxonomyVersion: 1 }, BASE_TAX)).toBe(false);
    expect(taxonomyNeedsReview({ taxonomyVersion: 1 }, v2)).toBe(true);
    expect(taxonomyNeedsReview({ taxonomyVersion: 1, taxonomyReviewed: 2 }, v2)).toBe(false);
    expect(taxonomyNeedsReview({ taxonomyVersion: 2 }, v2)).toBe(false);
  });
});

describe('the flow and on-screen guidance', () => {
  it('has fifteen steps in six groups, in order, each reachable', async () => {
    const { STAGES, STEPS, stepPath } = await import('../shared/model.ts');
    expect(STAGES.length).toBe(6);
    expect(STEPS.map(s => s.n)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(STEPS.map(s => STAGES.indexOf(s.stage as (typeof STAGES)[number]))).toEqual([0, 0, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5]);
    expect([stepPath('x', 3), stepPath('x', 11), stepPath('x', 14), stepPath('x', 15)]).toEqual(['/i/x/steps/3', '/i/x/journeys', '/i/x/review', '/i/x/handoff']);
  });
  it('guidance (DAP) is in use only once a design chooses a guided walkthrough', async () => {
    const { usesDap } = await import('../shared/rules/dap.ts');
    const { newInitiative } = await import('../shared/model.ts');
    const empty = newInitiative('i', 'n', 's', 1);
    expect(usesDap(empty)).toBe(false);
    expect(usesDap({ ...empty, dap: [coverage('validated')] })).toBe(false);   // a register entry alone does not reveal it
    const demo = permitLicensingInitiative();
    expect(usesDap(demo)).toBe(true);
    const without = { ...demo, interventions: demo.interventions.filter(x => !['guidedWalkthrough', 'inWorkflowPractice'].includes(x.modality)),
      activities: demo.activities.filter(a => !['guidedWalkthrough', 'inWorkflowPractice'].includes(a.type)),
      journeys: demo.journeys.map(j => ({ ...j, nodes: j.nodes.map(n => ({ ...n, dapCoverageId: null })) })) };
    expect(usesDap(without)).toBe(false);
  });
});
