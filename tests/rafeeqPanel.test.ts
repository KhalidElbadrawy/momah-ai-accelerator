import { describe, expect, it } from 'vitest';
import { arrange, attentionList, concerns, isHere, markNoted, pagePoints, parseNoted, pointKey, tools } from '../shared/rules/rafeeqPanel.ts';
import { observations, type Observation } from '../shared/rafeeq.ts';
import { attentionOf } from '../shared/rules/attention.ts';
import { progress } from '../shared/rules/gates.ts';
import { demoInitiatives, demoSolutions } from '../shared/seed/demo.ts';

const find = (id: string) => demoInitiatives().find(i => i.id === id)!;
const solutionOf = (id: string) => demoSolutions().find(s => s.id === find(id).solutionId);
const P = 'demo-permit-licensing', base = `/i/${P}`;
const points = (id = P) => observations(find(id), solutionOf(id));

describe('Rafeeq panel: the page that is open comes first', () => {
  it('puts the points about the open page under "here" and the rest elsewhere', () => {
    const all = points();
    const guidance = all.find(o => o.id.startsWith('guidance:'))!;
    const builder = guidance.pages![0];
    const a = arrange(all, builder, []);
    expect(a.here.map(o => o.id)).toContain(guidance.id);
    expect(a.elsewhere.map(o => o.id)).not.toContain(guidance.id);
    expect(a.here.length + a.elsewhere.length).toBe(all.filter(o => o.tone !== 'ok').length);
    expect(arrange(all, '/somewhere/else', []).here).toEqual([]);
  });
  it('never links to the page already open, but a link that opens something on the page stays', () => {
    expect(isHere(`${base}/steps/12`, `${base}/steps/12`)).toBe(true);
    expect(isHere(`${base}/steps/12`, `${base}/steps/6`)).toBe(false);
    expect(isHere(`${base}/journeys?draft=r1`, `${base}/journeys`, '')).toBe(false);
    expect(isHere(`${base}/journeys?draft=r1`, `${base}/journeys`, '?draft=r1')).toBe(true);
    const o: Observation = { id: 'x', text: 't', why: 'w', to: `${base}/dap`, action: 'a', tone: 'warn', pages: [`${base}/journeys/j-officer`] };
    expect(concerns(o, `${base}/journeys/j-officer`)).toBe(true);
    expect(isHere(o.to, `${base}/journeys/j-officer`)).toBe(false);
  });
  it('says so on the page of a step that is still open and is not the next step', () => {
    const i = find('demo-inspection-triage'), p = progress(i, solutionOf(i.id));
    const later = p.steps.find(s => s.state !== 'complete' && s.step.n !== p.current!.step.n && s.step.n < 11)!;
    const got = pagePoints(i.id, p, `/i/${i.id}/steps/${later.step.n}`);
    expect(got).toHaveLength(1);
    expect(got[0].text).toContain(later.missing[0]);
    expect(isHere(got[0].to, `/i/${i.id}/steps/${later.step.n}`)).toBe(true);
    expect(pagePoints(i.id, p, `/i/${i.id}/steps/${p.current!.step.n}`)).toEqual([]);
    expect(pagePoints(i.id, p, '/dashboard')).toEqual([]);
  });
});

describe('Rafeeq panel: noted points', () => {
  it('a noted point leaves the count and comes back when its words change', () => {
    const all = points();
    const first = all.find(o => o.tone !== 'ok')!;
    const before = arrange(all, '/x', []).count;
    const noted = markNoted([], pointKey(first), true);
    const a = arrange(all, '/x', noted);
    expect(a.count).toBe(before - 1);
    expect(a.noted.map(o => o.id)).toEqual([first.id]);
    const changed = all.map(o => o === first ? { ...o, text: `${o.text} More.` } : o);
    expect(arrange(changed, '/x', noted).count).toBe(before);
    expect(arrange(all, '/x', markNoted(noted, pointKey(first), false)).count).toBe(before);
  });
  it('reads what was stored and survives a broken value', () => {
    expect(parseNoted(JSON.stringify(['a|b', 3, null]))).toEqual(['a|b']);
    expect(parseNoted('{oops')).toEqual([]);
    expect(parseNoted(null)).toEqual([]);
    expect(markNoted(['a', 'b'], 'a', true)).toEqual(['b', 'a']);
  });
  it('"nothing needs attention" is not counted and cannot be noted away', () => {
    const ok: Observation = { id: 'ok', text: 'Nothing needs attention on this initiative.', why: 'w', to: base, action: 'a', tone: 'ok' };
    const a = arrange([ok], base, [pointKey(ok)]);
    expect(a.count).toBe(0);
    expect(a.clear).toBe(ok);
    expect(a.noted).toEqual([]);
  });
});

describe('Rafeeq panel: wording and tools', () => {
  it('uses no internal terms in what a person reads', () => {
    for (const id of ['demo-permit-licensing', 'demo-citizen-enquiry', 'demo-inspection-triage']) {
      const i = find(id);
      const said = [...points(id).flatMap(o => [o.text, o.why, o.action]), ...tools(i, `/i/${id}`).flatMap(t => [t.title, t.where, t.withoutAi, t.withAi])];
      for (const s of said) expect(s).not.toMatch(/\bgates?\b|\bDAP\b|dependenc/i);
    }
  });
  it('every point has a stable id, and ids are not repeated', () => {
    const ids = points().map(o => o.id);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('lists seven tools, each with an address inside the initiative and both AI lines', () => {
    const t = tools(find(P), `${base}/steps/12`);
    expect(t.map(x => x.id)).toEqual(['journey', 'narration', 'scenario', 'arabic', 'reading', 'summary', 'messages']);
    expect(t.every(x => x.to.startsWith(base) && x.withoutAi && x.withAi && x.where)).toBe(true);
    expect(t.find(x => x.id === 'journey')!.to).toBe(`${base}/journeys?draft=1`);
    expect(t.find(x => x.id === 'summary')!.to).toBe(`${base}/summary`);
  });
  it('builder tools point at the journey that is open, else the first, else the list of journeys', () => {
    const i = find(P), other = i.journeys[1];
    expect(tools(i, `${base}/journeys/${other.id}`).find(x => x.id === 'arabic')!.to).toBe(`${base}/journeys/${other.id}`);
    expect(tools(i, base).find(x => x.id === 'arabic')!.to).toBe(`${base}/journeys/${i.journeys[0].id}`);
    i.journeys = [];
    const none = tools(i, base).find(x => x.id === 'narration')!;
    expect(none.to).toBe(`${base}/journeys`);
    expect(none.where).toMatch(/Needs a journey first/);
  });
});

describe('Rafeeq panel: outside an initiative', () => {
  const rows = () => demoInitiatives().map(i => {
    const p = progress(i, demoSolutions().find(s => s.id === i.solutionId));
    return { id: i.id, name: i.name, attention: attentionOf(i, p), taxonomyPending: false, next: p.current ? { n: p.current.step.n, title: p.current.step.title } : null };
  });
  it('names each initiative that needs someone, with a reason and a link', () => {
    const list = attentionList(rows());
    expect(list.length).toBeGreaterThan(0);
    for (const x of list) { expect(x.reasons.length).toBeGreaterThan(0); expect(x.to.startsWith(`/i/${x.id}`)).toBe(true); expect(x.action).toBeTruthy(); }
    expect(list.map(x => x.id)).toContain('demo-inspection-triage');
  });
  it('leaves out a design with nothing open and puts blockers first', () => {
    const quiet = { inProgress: false, blockers: 0, review: 0, awaitingApproval: false };
    const list = attentionList([
      { id: 'a', name: 'A', attention: quiet, taxonomyPending: false, next: null },
      { id: 'b', name: 'B', attention: { ...quiet, inProgress: true }, taxonomyPending: false, next: { n: 3, title: 'Change assessment' } },
      { id: 'c', name: 'C', attention: { ...quiet, blockers: 2, inProgress: true }, taxonomyPending: false, next: { n: 11, title: 'Journey builder' } },
      { id: 'd', name: 'D', attention: { ...quiet, awaitingApproval: true, inProgress: true }, taxonomyPending: false, next: { n: 14, title: 'Design review' } }
    ]);
    expect(list.map(x => x.id)).toEqual(['c', 'd', 'b']);
    expect(list[0].reasons).toEqual(['2 open blockers', 'Next: step 11, Journey builder']);
    expect(list[1].reasons).toEqual(['Ready for a decision, not yet approved']);
    expect(list[2].to).toBe('/i/b/steps/3');
  });
});
