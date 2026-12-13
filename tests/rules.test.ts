// Deterministic rules, checked against the acceptance tests in Architecture V5 section 17.
import { describe, expect, it } from 'vitest';
import type { CapabilityEvidence, CapabilityTarget, DapCoverage, DapState } from '../shared/model.ts';
import { capabilityGap, needsLearning } from '../shared/rules/gap.ts';
import { dapReadiness } from '../shared/rules/dap.ts';
import { journeyDuration, mandatoryAfterOptional, validateJourney } from '../shared/rules/graph.ts';
import { confirmBasis, needsReview } from '../shared/rules/review.ts';
import { progress } from '../shared/rules/gates.ts';
import { TWO_ROLE_SOLUTION, twoRoleDesign } from './fixtures/twoRoleDesign.ts';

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

describe('guidance register: checklist, fields, needed tasks, removal', async () => {
  const { dapChecklist, dapFieldGroups, dapTaskNeeds, dapDependents, removeDapRecord, dapUnlinked, linkDapRecord } = await import('../shared/rules/dap.ts');
  const states = ['notAssessed', 'unavailable', 'planned', 'unvalidated', 'validated'] as DapState[];
  it('the checklist ticks each condition as it is met, and all four met is delivery-ready', () => {
    const met = (c: DapCoverage) => dapChecklist(c).filter(x => x.met).map(x => x.key);
    expect(dapChecklist(coverage('planned')).map(x => x.key)).toEqual(['implemented', 'validated', 'launch', 'access']);
    expect(met(coverage('planned'))).toEqual([]);
    expect(met(coverage('unvalidated'))).toEqual(['implemented']);
    expect(met(coverage('validated'))).toEqual(['implemented', 'validated']);
    expect(met(coverage('planned', { launchUrl: 'https://example.invalid/launch', accessApproved: true }))).toEqual(['launch', 'access']);
    for (const s of states) for (const launchUrl of ['', 'https://example.invalid/launch']) for (const accessApproved of [false, true]) {
      const c = coverage(s, { launchUrl, accessApproved });
      expect(dapChecklist(c).every(x => x.met), `${s} ${launchUrl} ${accessApproved}`).toBe(dapReadiness(c).deliveryReady);
    }
  });
  it('the checklist says what is planned and whether evidence is recorded', () => {
    expect(dapChecklist(coverage('planned', { plannedDate: '2027-03-01', owner: 'System administrators' }))[0].note).toBe('Planned for 2027-03-01, owned by System administrators.');
    expect(dapChecklist(coverage('validated'))[1].note).toMatch(/No validation evidence/);
    expect(dapChecklist(coverage('validated', { validationEvidence: 'Pilot run', validationDate: '2027-04-01' }))[1].note).toBe('Evidence: Pilot run (2027-04-01)');
  });
  it('fields appear as the state moves forward and stay while they hold something', () => {
    expect(dapFieldGroups(coverage('notAssessed'))).toEqual([]);
    expect(dapFieldGroups(coverage('unavailable'))).toEqual([]);
    expect(dapFieldGroups(coverage('planned'))).toEqual(['plan']);
    expect(dapFieldGroups(coverage('unvalidated'))).toEqual(['plan', 'launch']);
    expect(dapFieldGroups(coverage('validated'))).toEqual(['plan', 'launch', 'validation']);
    expect(dapFieldGroups(coverage('notAssessed', { owner: 'Someone' }))).toEqual(['plan']);
    expect(dapFieldGroups(coverage('planned', { validationEvidence: 'Pilot run', accessApproved: true }))).toEqual(['plan', 'launch', 'validation']);
  });
  it('only a task with a guided walkthrough needs a record', () => {
    const demo = twoRoleDesign();
    const needs = dapTaskNeeds(demo);
    expect(needs.map(n => n.taskId)).toEqual(demo.tasks.map(t => t.id));
    expect(needs.filter(n => n.need).map(n => [n.taskId, n.need, n.hasRecord])).toEqual([['t-review', 'journey', true]]);
    // With the record gone and the journey item unlinked, the task is still needed: the activity is a walkthrough.
    const bare = { ...demo, dap: [], journeys: demo.journeys.map(j => ({ ...j, nodes: j.nodes.map(n => ({ ...n, dapCoverageId: null })) })) };
    expect(dapTaskNeeds(bare).filter(n => n.need).map(n => [n.taskId, n.need, n.hasRecord])).toEqual([['t-review', 'journey', false]]);
    // Chosen as a learning mode only: needed, for the mode.
    const modeOnly = { ...bare, journeys: [] };
    expect(dapTaskNeeds(modeOnly).find(n => n.taskId === 't-review')!.need).toBe(demo.interventions.some(x => x.modality === 'guidedWalkthrough') ? 'mode' : null);
    expect(dapTaskNeeds({ ...modeOnly, interventions: [] }).every(n => n.need === null)).toBe(true);
  });
  it('a record that something depends on cannot be removed, and the design is left as it was', () => {
    const demo = twoRoleDesign();
    const dep = dapDependents(demo, 'd-review');
    expect(dep.nodes).toEqual([{ journeyId: demo.journeys.find(j => j.nodes.some(n => n.id === 'n-walkthrough'))!.id, nodeId: 'n-walkthrough' }]);
    const before = JSON.stringify(demo);
    expect(removeDapRecord(demo, 'd-review')).toBe(false);
    expect(JSON.stringify(demo)).toBe(before);
    // A record added by mistake, with nothing pointing at it, goes; nothing else changes.
    demo.dap.push(coverage('notAssessed', { id: 'd-extra', taskId: demo.tasks[0].id }));
    expect(removeDapRecord(demo, 'd-extra')).toBe(true);
    expect(JSON.stringify(demo)).toBe(before);
    expect(removeDapRecord(demo, 'd-missing')).toBe(false);
    // Once the dependencies are taken off, the record can go and no reference to it is left.
    for (const j of demo.journeys) for (const n of j.nodes) if (n.dapCoverageId === 'd-review') { n.dapCoverageId = null; n.fallbackNodeId = null; }
    for (const x of demo.interventions) if (x.dapCoverageId === 'd-review') x.dapCoverageId = null;
    const unlinked = dapUnlinked(demo, demo.dap.find(d => d.id === 'd-review')!);
    expect(unlinked.nodes.map(n => n.nodeId)).toEqual(['n-walkthrough']);
    expect(unlinked.modeIds.length).toBe(demo.interventions.filter(x => x.modality === 'guidedWalkthrough').length);
    linkDapRecord(demo, 'd-review');
    expect(dapDependents(demo, 'd-review').nodes.map(n => n.nodeId)).toEqual(['n-walkthrough']);
    expect(dapUnlinked(demo, demo.dap.find(d => d.id === 'd-review')!)).toEqual({ nodes: [], modeIds: [] });
    expect(removeDapRecord(demo, 'd-review')).toBe(false);
    for (const j of demo.journeys) for (const n of j.nodes) if (n.dapCoverageId === 'd-review') n.dapCoverageId = null;
    for (const x of demo.interventions) if (x.dapCoverageId === 'd-review') x.dapCoverageId = null;
    confirmBasis(demo);
    demo.journeys.flatMap(j => j.nodes).find(n => n.id === 'n-walkthrough')!.basis!['dap:d-review'] = 'stale';
    expect(removeDapRecord(demo, 'd-review')).toBe(true);
    expect(needsReview(demo)).toEqual([]);
    expect(demo.dap.some(d => d.id === 'd-review')).toBe(false);
    expect(demo.journeys.flatMap(j => j.nodes).some(n => n.dapCoverageId === 'd-review') || demo.interventions.some(x => x.dapCoverageId === 'd-review')).toBe(false);
  });
});

describe('journey graph', () => {
  const officer = () => twoRoleDesign().journeys[0];
  it('the demonstration journeys are valid and the blocked walkthrough has its fallback', () => {
    const i = twoRoleDesign();
    for (const j of i.journeys) expect(validateJourney(j, i.dap)).toEqual([]);
    const walk = i.journeys[0].nodes.find(n => n.id === 'n-walkthrough')!;
    expect(walk.fallbackNodeId).toBe('n-lab');
  });
  it('AT-08: a cycle is a critical finding', () => {
    const i = twoRoleDesign(); const j = i.journeys[0];
    j.edges.push({ id: 'loop', from: 'n-applied', to: 'n-lab', kind: 'prerequisite', condition: { type: 'completed' } });
    const f = validateJourney(j, i.dap);
    expect(f.some(x => x.code === 'cycle' && x.severity === 'critical')).toBe(true);
  });
  it('a blocked DAP item with no alternative is critical, and what waits on it is unreachable', () => {
    const i = twoRoleDesign(); const j = i.journeys[0];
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
  it('V5: a mandatory item that waits on an optional one is a critical finding, reported once', () => {
    const i = twoRoleDesign(); const j = i.journeys[0];
    j.edges.push({ id: 'old', from: 'n-fundamentals', to: 'n-responsible', kind: 'prerequisite', condition: { type: 'completed' } });
    const f = validateJourney(j, i.dap).filter(x => x.code === 'mandatoryAfterOptional');
    expect(f).toHaveLength(1);
    expect(f[0].severity).toBe('critical');
    // The mandatory item first, then every optional item it waits on, in path order.
    expect(f[0].nodeIds).toEqual(['n-responsible', 'n-check', 'n-fundamentals']);
    expect(f[0].message).toMatch(/is mandatory but opens only after the optional items/);
    // The fast-track branch into the item does not excuse it, and items further on are not repeated.
    expect(j.edges.some(e => e.kind === 'branch' && e.to === 'n-responsible')).toBe(true);
    expect(mandatoryAfterOptional(j).map(x => x.nodeId)).toEqual(['n-responsible']);
  });
  it('V5: an optional item may wait on a mandatory one, and making the item mandatory clears the finding', () => {
    const i = twoRoleDesign(); const j = i.journeys[0];
    expect(mandatoryAfterOptional(j)).toEqual([]);
    j.edges.push({ id: 'old', from: 'n-jobaid', to: 'n-ack', kind: 'prerequisite', condition: { type: 'completed' } });
    expect(mandatoryAfterOptional(j)).toEqual([{ nodeId: 'n-ack', optionalIds: ['n-jobaid'] }]);
    j.nodes.find(n => n.id === 'n-jobaid')!.mandatory = true;
    expect(mandatoryAfterOptional(j)).toEqual([]);
  });
  it('reports mandatory and optional time separately', () => {
    expect(journeyDuration(officer())).toEqual({ mandatoryMin: 205, optionalMin: 90 });
  });
});

describe('needs review (REV-01)', () => {
  it('a freshly confirmed design has nothing to review', () => {
    expect(needsReview(twoRoleDesign())).toEqual([]);
  });
  it('AT-02: editing a task flags what depends on it, keeps values, and leaves the rest alone', () => {
    const i = twoRoleDesign();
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
    const i = twoRoleDesign();
    const targets = JSON.stringify(i.targets);
    i.cohorts.find(c => c.id === 'c-officer-pilot')!.segment = 'skeptics';
    const kinds = new Set(needsReview(i).map(f => f.kind));
    expect([...kinds]).toEqual(['reinforcement']);
    expect(JSON.stringify(i.targets)).toBe(targets);
  });
});

// The two-role fixture: an unfinished design. The shipped demonstration is covered in demo.test.ts.
describe('an unfinished design (the two-role fixture)', () => {
  const i = twoRoleDesign();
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
    expect(i.synthetic && TWO_ROLE_SOLUTION.synthetic).toBe(true);
    const p = progress(i, TWO_ROLE_SOLUTION);
    expect(p.completeCount).toBe(12);
    expect(p.current!.step.n).toBe(13);
    expect(p.blockers.some(b => b.kind === 'dap')).toBe(true);
  });
  it('a new initiative starts at step 2 with nothing assumed', () => {
    const blank = { ...twoRoleDesign(), tasks: [], impacts: [], roles: [], targets: [], evidence: [], cohorts: [], objectives: [], interventions: [], activities: [], dap: [], journeys: [], reinforcement: [] };
    const p = progress(blank, TWO_ROLE_SOLUTION);
    expect(p.current!.step.n).toBe(2);
    expect(p.blockers).toEqual([]);
  });
});

// ---- Learner preview and manifest ----
import { simulate, emptySim, splitDesignNotes, samplesFor } from '../shared/rules/preview.ts';
import { permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';
import { journeyManifest } from '../shared/manifest.ts';
import { FIVE_DOMAIN_TAXONOMY as TAX } from '../shared/taxonomy.ts';
import { twoRoleDesign as seedInit } from './fixtures/twoRoleDesign.ts';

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
  it('a fast track marks the optional module as one to skip, never the mandatory one', () => {
    const p = simulate(j, i.dap, { done: ['n-check'], failed: [], meets: ['ai-fundamentals'] });
    expect(p.views.get('n-responsible')!.status).toBe('available');
    expect(p.views.get('n-fundamentals')!.status).toBe('bypassed');
    expect(p.views.get('n-knowledge')!.status).toBe('locked');
  });
  it('without the fast track the optional module is open, and the mandatory item never waits on it', () => {
    const p = simulate(j, i.dap, { done: ['n-check'], failed: [], meets: [] });
    expect(p.views.get('n-fundamentals')!.status).toBe('available');
    expect(p.views.get('n-responsible')!.status).toBe('available');
    expect(simulate(j, i.dap, emptySim()).views.get('n-responsible')!.status).toBe('available');
  });
  it('a branch still opens a locked item early, and a locked item names what it waits on by id', () => {
    const k = seedInit().journeys[0];
    k.edges.push({ id: 'old', from: 'n-fundamentals', to: 'n-responsible', kind: 'prerequisite', condition: { type: 'completed' } });
    const locked = simulate(k, i.dap, { done: ['n-check'], failed: [], meets: [] }).views.get('n-responsible')!;
    expect(locked.status).toBe('locked');
    expect(locked.waitingIds).toEqual(['n-fundamentals']);
    expect(locked.reason).toBe('Opens after: AI fundamentals for permit work.');
    const fast = simulate(k, i.dap, { done: ['n-check'], failed: [], meets: ['ai-fundamentals'] });
    expect(fast.views.get('n-responsible')!.viaBranch).toBe(true);
    expect(fast.views.get('n-fundamentals')!.status).toBe('bypassed');
  });
  it('is complete when every deliverable mandatory item is done', () => {
    const all = j.nodes.filter(n => n.mandatory).map(n => n.id);
    expect(simulate(j, i.dap, { done: all, failed: [], meets: [] }).complete).toBe(true);
    expect(simulate(j, i.dap, { done: all.slice(1), failed: [], meets: [] }).complete).toBe(false);
  });
});

describe('learner preview: designer notes and samples', () => {
  it('V3: an open decision is taken out of learner text and kept as a designer note', () => {
    expect(splitDesignNotes('Pass threshold [to be set with MoMAH]')).toEqual({ text: 'Pass threshold', notes: ['to be set with MoMAH'] });
    expect(splitDesignNotes('Scored out of 10, pass mark [To be set with MoMAH].')).toEqual({ text: 'Scored out of 10, pass mark.', notes: ['To be set with MoMAH'] });
    expect(splitDesignNotes('[TBD]')).toEqual({ text: '', notes: ['TBD'] });
  });
  it('V3: ordinary text, and ordinary square brackets, are left as they are', () => {
    expect(splitDesignNotes('8 of 10 correct')).toEqual({ text: '8 of 10 correct', notes: [] });
    expect(splitDesignNotes('See the checklist [version 2].')).toEqual({ text: 'See the checklist [version 2].', notes: [] });
    expect(splitDesignNotes(undefined)).toEqual({ text: '', notes: [] });
  });
  it('V6: the written practice scenario is the sample on the practice items that build its objective', () => {
    const d = permitLicensingInitiative(); const o = d.journeys.find(x => x.id === 'j-officer')!;
    const ids = o.nodes.filter(n => samplesFor(d, n).some(sc => sc.id === 'sc-verify')).map(n => n.id);
    expect(ids).toEqual(['n-lab', 'n-exercise']);
    expect(samplesFor(d, o.nodes.find(n => n.id === 'n-applied')!)).toEqual([]);
    expect(samplesFor({ activities: d.activities }, o.nodes.find(n => n.id === 'n-lab')!)).toEqual([]);
  });
  it('V5: none of the five demonstration journeys makes a mandatory item wait on an optional one', () => {
    const d = permitLicensingInitiative();
    expect(d.journeys).toHaveLength(5);
    for (const jn of d.journeys) expect(validateJourney(jn, d.dap), jn.id).toEqual([]);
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
    const init = twoRoleDesign();
    const c = packageCaveats(init, TWO_ROLE_SOLUTION);
    expect(c.some(x => x.startsWith('Synthetic'))).toBe(true);
    expect(c.some(x => x.startsWith('Draft'))).toBe(true);
    expect(c.some(x => x.includes('on-screen guidance'))).toBe(true);
  });
  it('drops the draft caveat once the design is approved', () => {
    const init = twoRoleDesign();
    init.decisions.push({ id: 'd1', at: '2026-01-01T00:00:00Z', by: 'Reviewer', kind: 'approved', note: '', snapshotVersion: 3 });
    expect(packageCaveats(init, TWO_ROLE_SOLUTION).some(x => x.startsWith('Draft'))).toBe(false);
  });
  it('holds every part of the design and one manifest per journey, with unknown kept unknown', () => {
    const init = twoRoleDesign();
    const p = handoffPackage(init, TAX, { id: 'p1', at: '2026-01-01T00:00:00Z', snapshotVersion: 4, recipient: 'Delivery team', caveats: ['x'] }, { solution: TWO_ROLE_SOLUTION });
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
  it('points out the next step and the on-screen guidance that is not ready, each with its reason', () => {
    const init = seedInit();
    const o = observations(init, TWO_ROLE_SOLUTION);
    expect(o[0].text).toMatch(/^Next: step 13/);
    expect(o.some(x => /on-screen guidance/.test(x.text))).toBe(true);
    expect(o.every(x => x.why.length > 0)).toBe(true);
  });
});

import { FIVE_DOMAIN_TAXONOMY as BASE_TAX, startingRecord, taxonomyAt, taxonomyChanges, taxonomyNeedsReview, taxonomyProblem } from '../shared/taxonomy.ts';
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
    const demo = twoRoleDesign();
    expect(usesDap(demo)).toBe(true);
    const without = { ...demo, interventions: demo.interventions.filter(x => !['guidedWalkthrough', 'inWorkflowPractice'].includes(x.modality)),
      activities: demo.activities.filter(a => !['guidedWalkthrough', 'inWorkflowPractice'].includes(a.type)),
      journeys: demo.journeys.map(j => ({ ...j, nodes: j.nodes.map(n => ({ ...n, dapCoverageId: null })) })) };
    expect(usesDap(without)).toBe(false);
  });
});

describe('capability framework and architecture', async () => {
  const { DEFAULT_TAXONOMY, FIVE_DOMAIN_TAXONOMY, behaviours, frameworkOf, taxonomyChanges, taxonomyProblem, startingRecord } = await import('../shared/taxonomy.ts');
  const { LEVEL_IDS, newInitiative } = await import('../shared/model.ts');
  const A = await import('../shared/rules/architecture.ts');
  const { handoffPackage } = await import('../shared/package.ts');

  it('gives every domain two or three observable behaviours at every level', () => {
    for (const d of DEFAULT_TAXONOMY.domains) for (const l of LEVEL_IDS) {
      const n = behaviours(DEFAULT_TAXONOMY, d.id, l).length;
      expect(n >= 2 && n <= 3, `${d.id} at ${l}`).toBe(true);
    }
  });
  it('a version saved before behaviours existed still has a meaning for each level', () => {
    const old = { ...DEFAULT_TAXONOMY, indicators: undefined };
    expect(behaviours(old, 'output-verification', 'application').length).toBeGreaterThan(0);
    expect(taxonomyChanges(old, DEFAULT_TAXONOMY)).toEqual([]);
  });
  it('changing a behaviour is a change that makes a new version, and bad shapes are refused', () => {
    const next = { ...DEFAULT_TAXONOMY, version: DEFAULT_TAXONOMY.version + 1, indicators: { ...frameworkOf(DEFAULT_TAXONOMY), 'ai-workflow': { ...frameworkOf(DEFAULT_TAXONOMY)['ai-workflow'], mastery: ['Handles the unusual case.'] } } };
    expect(taxonomyChanges(DEFAULT_TAXONOMY, next)).toEqual(['The behaviours for Prompting & AI Interaction at Mastery changed.']);
    const rec = startingRecord();
    expect(taxonomyProblem({ ...rec, versions: [...rec.versions, next] })).toBeNull();
    expect(taxonomyProblem({ ...rec, versions: [...rec.versions, { ...next, indicators: { nowhere: { mastery: ['x'] } } }] })).toMatch(/does not exist/);
  });

  it('places every role on every domain, and never draws or counts Unknown as zero', () => {
    const init = twoRoleDesign();
    const a = A.architecture(init, FIVE_DOMAIN_TAXONOMY);
    expect(a.rows.every(r => r.cells.length === 5 && r.unset === 0)).toBe(true);
    const officer = a.rows.find(r => r.role.id === 'r-officer')!;
    const s = A.roleSeries(officer), i = a.domains.findIndex(d => d.id === 'responsible-ai');
    expect(officer.cells[i].gap.kind).toBe('unknown');
    expect(s.current[i]).toBeNull();
    expect(s.unknown[i]).toBe(true);
    expect(A.gapWords(officer.cells[i].gap)).toMatch(/^Unknown/);
  });
  it('the architecture step is complete only when no cell is left unset', () => {
    const init = twoRoleDesign();
    const ids = FIVE_DOMAIN_TAXONOMY.domains.map(d => d.id);
    expect(progress(init, TWO_ROLE_SOLUTION, ids).steps[4].state).toBe('complete');
    init.targets = init.targets.filter(t => !(t.roleId === 'r-manager' && t.domainId === 'ai-workflow'));
    const st = progress(init, TWO_ROLE_SOLUTION, ids).steps[4];
    expect(st.state).toBe('draft');
    expect(st.missing.join(' ')).toMatch(/1 cell is not set/);
  });
  it('a user type fills only empty cells, unconfirmed, and says where the level came from', () => {
    const init = newInitiative('x', 'X', TWO_ROLE_SOLUTION.id, 1);
    init.roles.push({ id: 'r1', name: 'Officer', function: '', cohort: '', taskLinks: [], userTypeId: 'ut-operator' });
    init.targets.push({ id: 'own', roleId: 'r1', domainId: 'ai-workflow', level: 'mastery', rationale: 'Decides complex cases', source: 'Workshop', confirmed: true });
    let k = 0;
    const added = A.applyUserType(init, 'r1', TWO_ROLE_SOLUTION.userTypes![0], FIVE_DOMAIN_TAXONOMY, () => `n${++k}`);
    expect(added).toBe(4);
    expect(init.targets.find(t => t.id === 'own')!.level).toBe('mastery');
    expect(init.targets.filter(t => t.id !== 'own').every(t => !t.confirmed && /user type/.test(t.source))).toBe(true);
    expect(A.applyUserType(init, 'r1', TWO_ROLE_SOLUTION.userTypes![0], FIVE_DOMAIN_TAXONOMY, () => `n${++k}`)).toBe(0);
  });
  it('a new design can start from an approved architecture: roles and levels, to confirm, nothing about people', () => {
    const from = twoRoleDesign();
    expect(A.isApproved(from)).toBe(false);
    from.decisions.push({ id: 'd', at: '2026-12-12T00:00:00Z', by: 'Reviewer', kind: 'approved', note: '', snapshotVersion: 3 });
    expect(A.isApproved(from)).toBe(true);
    const into = newInitiative('y', 'Y', TWO_ROLE_SOLUTION.id, 1);
    let k = 0;
    A.startFromArchitecture(into, from, p => `${p}-${++k}`);
    expect(into.roles.map(r => r.name)).toEqual(from.roles.map(r => r.name));
    expect(into.targets).toHaveLength(from.targets.length);
    expect(into.targets.every(t => !t.confirmed && t.source.includes(from.name))).toBe(true);
    expect(into.evidence).toHaveLength(0);
    expect(into.cohorts).toHaveLength(0);
    expect(into.roles.every(r => r.taskLinks.length === 0)).toBe(true);
  });
  it('shows what a journey reaches on its role\'s domains', () => {
    const init = twoRoleDesign();
    const j = init.journeys.find(x => x.id === 'j-officer')!;
    const cov = A.journeyCoverage(init, j);
    expect(cov.size).toBeGreaterThan(0);
    expect(A.journeyCoverage(init, { ...j, nodes: [] }).size).toBe(0);
  });
  it('drafts an objective from the framework, and writes the architecture into the package and a spreadsheet', () => {
    const d = A.draftObjective(DEFAULT_TAXONOMY, 'output-verification', 'application', 'Review a permit application');
    expect(d.action).toBe('check each output against the approved criteria before deciding');
    expect(d.criterion).toMatch(/Review a permit application/);
    const init = twoRoleDesign();
    const pkg = handoffPackage(init, FIVE_DOMAIN_TAXONOMY, { id: 'p', at: '2026-12-12T00:00:00Z', snapshotVersion: 1, recipient: '', caveats: [] }, { solution: TWO_ROLE_SOLUTION });
    expect(pkg.capabilityArchitecture).toHaveLength(2);
    expect(pkg.capabilityArchitecture[0].role.userType).toBe('End User');
    expect(pkg.capabilityArchitecture[0].domains.every(x => x.expectedBehaviours.length > 0)).toBe(true);
    expect(Object.keys(pkg.capabilityFramework)).toHaveLength(5);
    expect(pkg.journeys[0].capabilityArchitecture).toHaveLength(5);
    const csv = A.architectureCsv({ ...init, roles: [{ ...init.roles[0], name: '=cmd()' }, init.roles[1]] }, FIVE_DOMAIN_TAXONOMY, TWO_ROLE_SOLUTION);
    expect(csv.split('\r\n')).toHaveLength(12);
    expect(csv).toContain(`"'=cmd()"`);
  });
});

describe('adoption personas, pulse survey and support tracks', async () => {
  const { DEFAULT_ADOPTION, adoptionProblem, assignmentStatements, mixProblem, largestShare, pulsePersona, roleMix, startingAdoption, unreachablePersonas, usualTrack } = await import('../shared/adoption.ts');
  const { journeyManifest } = await import('../shared/manifest.ts');
  const { handoffPackage } = await import('../shared/package.ts');
  const { FIVE_DOMAIN_TAXONOMY } = await import('../shared/taxonomy.ts');
  const survey = DEFAULT_ADOPTION.survey;
  const answer = (o: number, u: number, a: number) => Object.fromEntries(survey.questions.map(q => [q.id, { openness: o, use: u, advocacy: a }[q.dimension]]));

  it('the rubric gives each persona, and Unassessed when a statement is unanswered', () => {
    expect(pulsePersona(survey, answer(2, 5, 5)).persona).toBe('skeptics');       // not open: use and advocacy do not matter
    expect(pulsePersona(survey, answer(4, 3, 5)).persona).toBe('learners');
    expect(pulsePersona(survey, answer(4, 4, 3)).persona).toBe('practitioners');
    expect(pulsePersona(survey, answer(5, 4, 4)).persona).toBe('roleModels');
    const partial = { ...answer(5, 5, 5), q3: undefined };
    const r = pulsePersona(survey, partial);
    expect(r.persona).toBe('unassessed');
    expect(r.scores.openness).toBeNull();
    expect(r.reason).toMatch(/1 question is unanswered/);
    expect(pulsePersona(survey, {}).persona).toBe('unassessed');
  });
  it('warns when cut-offs make a persona unreachable', () => {
    expect(unreachablePersonas(survey)).toEqual([]);
    expect(unreachablePersonas({ ...survey, cutoffs: { openness: 1, use: 3.5, advocacy: 4 } })).toEqual(['skeptics']);
    expect(unreachablePersonas({ ...survey, cutoffs: { openness: 3, use: 1, advocacy: 1 } })).toEqual(['learners', 'practitioners']);
  });
  it('a persona mix is whole percentages adding up to 100, and empty means not assessed', () => {
    expect(mixProblem(undefined)).toBeNull();
    expect(mixProblem({})).toBeNull();
    expect(mixProblem({ skeptics: 60, learners: 30, roleModels: 10 })).toBeNull();
    expect(mixProblem({ skeptics: 60, learners: 30 })).toMatch(/90%/);
    expect(mixProblem({ skeptics: 50.5, learners: 49.5 })).toMatch(/whole number/);
    expect(largestShare({ skeptics: 60, learners: 30, roleModels: 10 })).toBe('skeptics');
    expect(largestShare({ skeptics: 50, learners: 50 })).toBeNull();
  });
  it('the gate needs evidence behind a mix and a mix that adds up', () => {
    const init = twoRoleDesign();
    expect(progress(init, TWO_ROLE_SOLUTION).steps[6].state).toBe('complete');
    init.cohorts[0].evidence = '';
    expect(progress(init, TWO_ROLE_SOLUTION).steps[6].missing.join(' ')).toMatch(/evidence/);
    init.cohorts[0].evidence = 'Survey'; init.cohorts[0].mix = { skeptics: 10 };
    expect(progress(init, TWO_ROLE_SOLUTION).steps[6].missing.join(' ')).toMatch(/100%/);
  });
  it('a mix never changes a capability target', () => {
    const init = twoRoleDesign(), before = JSON.stringify(init.targets);
    init.cohorts.forEach(c => { c.mix = { skeptics: 100 }; c.segment = 'skeptics'; c.evidence = 'x'; });
    expect(JSON.stringify(init.targets)).toBe(before);
    expect(roleMix(init, init.roles[0].id)).toEqual({ skeptics: 100, learners: 0, practitioners: 0, roleModels: 0 });
  });
  it('the manifest and package carry support tracks, the survey and the placement rule', () => {
    const init = twoRoleDesign(), j = init.journeys[0];
    const core = JSON.stringify(journeyManifest(init, j, FIVE_DOMAIN_TAXONOMY).milestones);
    expect(assignmentStatements(init, DEFAULT_ADOPTION).join(' ')).toMatch(/No support tracks have been designed/);
    let n = 0;
    j.tracks = [usualTrack('skeptics', () => `sp-${n++}`)];
    const m = journeyManifest(init, j, FIVE_DOMAIN_TAXONOMY);
    expect(JSON.stringify(m.milestones)).toBe(core);                                 // a track never changes the core path
    expect(m.supportTracks).toHaveLength(1);
    expect(m.supportTracks[0]).toMatchObject({ persona: 'Skeptics', personaId: 'skeptics' });
    expect(m.supportTracks[0].supports[0].timing).toBe('Before the journey');
    expect(m.pulseSurvey.questions).toHaveLength(8);
    const rule = m.assignmentRule.join(' ');
    expect(rule).toMatch(/by their role/);
    expect(rule).toMatch(/core journey with standard support/);
    expect(rule).toMatch(/never taken from a job title/);
    const pkg = handoffPackage(init, FIVE_DOMAIN_TAXONOMY, { id: 'p', at: '2026-12-12T00:00:00.000Z', snapshotVersion: 1, recipient: '' } as never);
    expect(pkg.adoptionModel.survey.cutoffs).toEqual({ openness: 3, use: 3.5, advocacy: 4 });
    expect(pkg.assignmentRule.statements.length).toBe(6);
  });
  it('the adoption record is validated and versions are numbered', () => {
    const rec = startingAdoption();
    expect(adoptionProblem(rec)).toBeNull();
    expect(adoptionProblem({ ...rec, versions: [{ ...DEFAULT_ADOPTION, version: 2 }] })).toMatch(/numbered/);
    expect(adoptionProblem({ ...rec, versions: [{ ...DEFAULT_ADOPTION, survey: { ...survey, cutoffs: { ...survey.cutoffs, use: 9 } } }] })).toMatch(/1 to 5/);
    expect(adoptionProblem({ ...rec, versions: [{ ...DEFAULT_ADOPTION, survey: { ...survey, questions: survey.questions.filter(q => q.dimension !== 'advocacy') } }] })).toMatch(/Each dimension/);
    expect(adoptionProblem({ id: 'taxonomy', versions: [] })).toMatch(/not an adoption model/);
  });
});
