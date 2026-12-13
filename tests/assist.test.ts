import { describe, expect, it } from 'vitest';
import { TWO_ROLE_SOLUTION, twoRoleDesign } from './fixtures/twoRoleDesign.ts';
import { FIVE_DOMAIN_TAXONOMY } from '../shared/taxonomy.ts';
import { DEFAULT_ADOPTION } from '../shared/adoption.ts';
import { journeyManifest } from '../shared/manifest.ts';
import { handoffPackage } from '../shared/package.ts';
import {
  arabicCount, arabicSlots, arabicState, briefFacts, confirmedArabic, critiqueBrief, messageBlocked, pruneArabic, ruleBrief, ruleCritique,
  ruleMessage, ruleScenario, scenarioBrief, tidyCritique, tidyScenario
} from '../shared/assist.ts';

const fresh = () => twoRoleDesign();

describe('practice scenarios', () => {
  it('builds a scenario from what the task records, with no pass mark', () => {
    const i = fresh(); const o = i.objectives[0]; const t = i.tasks.find(x => x.id === o.taskId)!;
    const s = ruleScenario(i, o.id)!;
    expect(s.source).toBe('rules');
    expect(s.value.situation).toContain(t.name);
    expect(s.value.questions.length).toBeGreaterThanOrEqual(2);
    expect(s.value.questions.at(-1)!.lookFor).toContain(o.criterion.replace(/\.$/, ''));
    expect(JSON.stringify(s.value)).not.toMatch(/pass mark|\d+\s?%/i);
  });
  it('says what the task does not record instead of inventing it', () => {
    const i = fresh(); const o = i.objectives[0]; const t = i.tasks.find(x => x.id === o.taskId)!;
    t.aiTouchpoint = ''; t.humanCheckpoint = ''; t.exception = '';
    const s = ruleScenario(i, o.id)!;
    expect(s.value.questions).toHaveLength(1);
    expect(s.assumptions[0]).toMatch(/does not record the AI touchpoint, the human checkpoint, the exception/);
  });
  it('gives nothing for an objective that does not exist, and a brief without ids', () => {
    const i = fresh();
    expect(ruleScenario(i, 'nope')).toBeNull();
    expect(scenarioBrief(i, 'nope', FIVE_DOMAIN_TAXONOMY)).toBeNull();
    const b = JSON.stringify(scenarioBrief(i, i.objectives[0].id, FIVE_DOMAIN_TAXONOMY));
    expect(b).not.toContain(i.objectives[0].id);
  });
  it('trims a draft and drops empty questions', () => {
    const v = tidyScenario({ title: ' T ', situation: 'S', questions: [{ prompt: '', lookFor: 'x' }, { prompt: ' Q ', lookFor: ' L ' }] });
    expect(v).toEqual({ title: 'T', situation: 'S', questions: [{ prompt: 'Q', lookFor: 'L' }] });
  });
});

describe('a second reading of the design', () => {
  it('raises a high-severity change that no journey item works on', () => {
    const i = fresh();
    const x = i.impacts.find(m => m.severity === 'high') ?? i.impacts[0]; x.severity = 'high';
    // Take every item on that task out of the journeys.
    const onTask = new Set(i.objectives.filter(o => o.taskId === x.taskId).map(o => o.id));
    const acts = new Set(i.activities.filter(a => a.objectiveIds.some(id => onTask.has(id))).map(a => a.id));
    for (const j of i.journeys) j.nodes = j.nodes.filter(n => !n.activityId || !acts.has(n.activityId));
    const note = ruleCritique(i).find(c => /not practised in a journey/.test(c.title));
    expect(note).toMatchObject({ step: 11 });
    expect(note!.why).toContain(x.description.slice(0, 30));
  });
  it('raises AI output with no human checkpoint and a thin criterion', () => {
    const i = fresh();
    i.tasks[0].humanCheckpoint = ''; i.objectives[0].criterion = 'Done';
    const notes = ruleCritique(i);
    expect(notes.some(c => c.step === 2 && /no human checkpoint/.test(c.title))).toBe(true);
    expect(notes.some(c => c.step === 8 && /thin criterion/.test(c.title))).toBe(true);
  });
  it('keeps only notes that name a design step and say why', () => {
    expect(tidyCritique([{ step: 3, title: 'A', why: 'B', suggestion: 'C' }, { step: 14, title: 'A', why: 'B', suggestion: '' }, { step: 2, title: '', why: 'B', suggestion: '' }] as any)).toEqual([{ step: 3, title: 'A', why: 'B', suggestion: 'C' }]);
  });
  it('tells the model what the studio already flagged', () => {
    const i = fresh(); i.tasks[0].humanCheckpoint = '';
    expect(critiqueBrief(i, FIVE_DOMAIN_TAXONOMY, TWO_ROLE_SOLUTION).alreadyFlaggedByTheStudio.join(' ')).toMatch(/no human checkpoint/);
  });
});

describe('Arabic for learner text', () => {
  const j = () => fresh().journeys[0];
  it('lists every piece of learner text with a stable key', () => {
    const x = j(); const slots = arabicSlots(x);
    expect(slots[0]).toMatchObject({ key: 'title', en: x.title });
    expect(slots.some(s => s.key === `m:${x.milestones[0].id}:title`)).toBe(true);
    expect(new Set(slots.map(s => s.key)).size).toBe(slots.length);
    expect(arabicCount(x)).toMatchObject({ total: slots.length, missing: slots.length, confirmed: 0 });
  });
  it('carries only confirmed Arabic, and drops a line when its English changes', () => {
    const i = fresh(); const x = i.journeys[0];
    x.arabic = { title: { ar: 'عنوان', en: x.title, confirmed: true, source: 'ai' }, outcomes: { ar: 'نتائج', en: x.outcomes, confirmed: false, source: 'ai' } };
    expect(confirmedArabic(x)).toEqual({ title: 'عنوان' });
    const m = journeyManifest(i, x, FIVE_DOMAIN_TAXONOMY);
    expect(m.arabic).toMatchObject({ confirmed: 1, complete: false, texts: { title: 'عنوان' } });
    x.title = `${x.title} (revised)`;
    expect(arabicState(x, arabicSlots(x)[0])).toBe('stale');
    expect(confirmedArabic(x)).toEqual({});
    expect(journeyManifest(i, x, FIVE_DOMAIN_TAXONOMY).arabic.texts).toEqual({});
  });
  it('forgets Arabic for text that no longer exists', () => {
    const x = j(); x.arabic = { 'm:gone:title': { ar: 'x', en: 'y', confirmed: true, source: 'person' }, title: { ar: 'ع', en: x.title, confirmed: true, source: 'person' } };
    pruneArabic(x);
    expect(Object.keys(x.arabic)).toEqual(['title']);
  });
});

describe('support wording for a persona', () => {
  it('is not drafted for a persona the change team has not recorded', () => {
    const i = fresh(); const x = i.journeys[0];
    for (const c of i.cohorts) { delete c.mix; }
    expect(messageBlocked(i, x, 'skeptics', DEFAULT_ADOPTION)).toMatch(/No persona mix is recorded/);
    const c = i.cohorts.find(k => k.roleId === x.roleId)!;
    c.mix = { roleModels: 100, practitioners: 0, learners: 0, skeptics: 0 };
    expect(messageBlocked(i, x, 'skeptics', DEFAULT_ADOPTION)).toMatch(/has no /);
    expect(messageBlocked(i, x, 'roleModels', DEFAULT_ADOPTION)).toBeNull();
  });
  it('writes a plain notice that never names the persona', () => {
    const x = fresh().journeys[0];
    const m = ruleMessage(x, { id: 's1', title: 'Peer clinic', format: 'Clinic', timing: 'during', note: 'Bring one real case' });
    expect(m).toBe('Peer clinic (clinic) is available to you during the journey. Bring one real case. It is optional and sits beside your journey. It does not change what you need to complete.');
    for (const p of Object.values(DEFAULT_ADOPTION.personas)) expect(m).not.toContain(p.name);
  });
});

describe('a summary for leadership', () => {
  it('uses only numbers that are in the design and reports no results', () => {
    const i = fresh();
    const f = briefFacts(i, TWO_ROLE_SOLUTION);
    const t = ruleBrief(i, TWO_ROLE_SOLUTION);
    expect(t).toContain(i.name);
    expect(t).toContain(`${i.tasks.length} tasks`);
    expect(t).toContain(`${f.capability.currentUnknown}`);
    expect(t).toMatch(/does not report that anyone is ready/);
    expect(t).toMatch(/The design has not been approved\./);
    expect(t).not.toMatch(/\bundefined\b|NaN/);
  });
  it('travels in the package once written, marked as confirmed or not', () => {
    const i = fresh();
    const rec = { id: 'p', at: '2026-12-12T00:00:00Z', snapshotVersion: 1, recipient: '', caveats: [] };
    expect('leadershipSummary' in handoffPackage(i, FIVE_DOMAIN_TAXONOMY, rec, { solution: TWO_ROLE_SOLUTION })).toBe(false);
    i.brief = { text: 'x', source: 'rules', at: '2026-12-12T00:00:00Z', confirmed: false };
    i.scenarios = [{ id: 's', objectiveId: i.objectives[0].id, title: 't', situation: 's', questions: [], source: 'person' }];
    const p = handoffPackage(i, FIVE_DOMAIN_TAXONOMY, rec, { solution: TWO_ROLE_SOLUTION }) as any;
    expect(p.leadershipSummary.confirmed).toBe(false);
    expect(p.practiceScenarios).toHaveLength(1);
  });
});

import { changesAnswered, impactCoverage, openImpacts } from '../shared/rules/impacts.ts';
import { observations } from '../shared/rafeeq.ts';

describe('how a journey answers a high-severity change', () => {
  // A design with one high-severity change on a task, for the journey's own role.
  const setup = () => {
    const i = fresh(); const j = i.journeys[0];
    const o = i.objectives.find(x => x.roleId === j.roleId)!;
    for (const x of i.impacts) x.severity = 'low';
    const impact = i.impacts[0]; impact.severity = 'high'; impact.taskId = o.taskId; impact.roleId = j.roleId; impact.barrier = 'Low trust';
    const onTask = new Set(i.objectives.filter(x => x.taskId === o.taskId).map(x => x.id));
    const acts = i.activities.filter(a => a.objectiveIds.some(id => onTask.has(id)));
    return { i, j, impact, acts, nodes: () => j.nodes.filter(n => acts.some(a => a.id === n.activityId)) };
  };
  it('is open when the task is only explained, and names what explains it', () => {
    const { i, j, impact, nodes } = setup();
    for (const n of nodes()) n.kind = 'activity';
    const [c] = impactCoverage(i, j);
    expect(c).toMatchObject({ state: 'open', impact: { id: impact.id } });
    expect(c.explained.length).toBe(nodes().length);
    expect(openImpacts(i, j)).toHaveLength(1);
    expect(ruleCritique(i).some(n => /not practised in a journey/.test(n.title))).toBe(true);
    expect(observations(i, TWO_ROLE_SOLUTION).some(o => /high-severity change is not practised/.test(o.text))).toBe(true);
    expect(journeyManifest(i, j, FIVE_DOMAIN_TAXONOMY).highSeverityChanges[0]).toMatchObject({ answer: 'not answered' });
  });
  it('is answered by a practice or assessment item on the task, and the item says so', () => {
    const { i, j, nodes } = setup();
    for (const n of nodes()) n.kind = 'activity';
    const n = nodes()[0]; n.kind = 'practice';
    expect(impactCoverage(i, j)[0]).toMatchObject({ state: 'practised', practised: [{ id: n.id }] });
    expect(changesAnswered(i, j, n)).toHaveLength(1);
    expect(changesAnswered(i, j, nodes().find(x => x.kind === 'activity') ?? { ...n, kind: 'activity' })).toHaveLength(0);
    expect(ruleCritique(i).some(c => /not practised in a journey/.test(c.title))).toBe(false);
  });
  it('offers catalogue activities on the task that are not in the journey, hands-on first', () => {
    const { i, j, acts } = setup();
    j.nodes = j.nodes.filter(n => !acts.some(a => a.id === n.activityId));
    acts[0].type = 'video'; if (acts[1]) acts[1].type = 'lab';
    const c = impactCoverage(i, j)[0];
    expect(c.state).toBe('open');
    expect(c.candidates.length).toBeGreaterThan(0);
    if (acts[1]) expect(c.candidates[0].type).toBe('lab');
  });
  it('can be left to reinforcement with a reason, which travels in the manifest', () => {
    const { i, j, impact, nodes } = setup();
    for (const n of nodes()) n.kind = 'activity';
    j.changeWaivers = { [impact.id]: 'Supervisors coach this on the job.' };
    expect(impactCoverage(i, j)[0].state).toBe('waived');
    expect(openImpacts(i, j)).toHaveLength(0);
    expect(journeyManifest(i, j, FIVE_DOMAIN_TAXONOMY).highSeverityChanges[0]).toMatchObject({ answer: 'left to reinforcement', reason: 'Supervisors coach this on the job.' });
  });
  it('ignores a change that belongs to another role, or is not high', () => {
    const { i, j, impact } = setup();
    impact.roleId = i.roles.find(r => r.id !== j.roleId)!.id;
    expect(impactCoverage(i, j)).toHaveLength(0);
    impact.roleId = j.roleId; impact.severity = 'medium';
    expect(impactCoverage(i, j)).toHaveLength(0);
  });
});
