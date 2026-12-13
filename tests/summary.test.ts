// The rules behind the initiative summary page.
import { describe, expect, it } from 'vitest';
import { briefParts, designMark, openBlockers, plainWords, savedTimes, summaryOutOfDate } from '../shared/rules/summary.ts';
import { ruleBrief } from '../shared/assist.ts';
import { progress } from '../shared/rules/gates.ts';
import { confirmBasis } from '../shared/rules/review.ts';
import { PERMIT_SOLUTION, permitLicensingInitiative } from '../shared/seed/permitLicensing.ts';

describe('whether the leadership summary is out of date', () => {
  const marked = () => { const i = permitLicensingInitiative(); i.brief = { ...i.brief!, design: designMark(i) }; return i; };
  it('is current when nothing in the design changed', () => { const i = marked(); expect(summaryOutOfDate(i.brief!, i, '2030-01-01T00:00:00.000Z')).toBe(false); });
  it('is out of date when design content changes', () => { const i = marked(); i.tasks[0].name += ' (revised)'; expect(summaryOutOfDate(i.brief!, i)).toBe(true); });
  it('is out of date when an item is removed', () => { const i = marked(); i.objectives.pop(); expect(summaryOutOfDate(i.brief!, i)).toBe(true); });
  it('is not changed by saving, editing or confirming the summary itself', () => {
    const i = marked(); i.brief!.text += ' More.'; i.brief!.confirmed = false; i.brief!.at = '2031-01-01T00:00:00.000Z';
    expect(summaryOutOfDate(i.brief!, i, '2032-01-01T00:00:00.000Z')).toBe(false);
  });
  it('is not changed by a decision, a package or confirming items', () => {
    const i = marked(); i.decisions.push({ ...i.decisions[0], id: 'dec-x' }); i.packages = []; confirmBasis(i);
    expect(summaryOutOfDate(i.brief!, i)).toBe(false);
  });
  it('falls back to the saved time for a summary with no design mark', () => {
    const i = permitLicensingInitiative(); const b = { ...i.brief!, at: '2026-12-10T10:00:00.000Z' }; delete b.design;
    expect(summaryOutOfDate(b, i, '2026-12-10T10:00:20.000Z')).toBe(false);   // the save that stored it
    expect(summaryOutOfDate(b, i, '2026-12-11T09:00:00.000Z')).toBe(true);
    expect(summaryOutOfDate(b, i)).toBe(false);
    expect(summaryOutOfDate(b, i, 'not a date')).toBe(false);
  });
});

describe('the summary paragraphs', () => {
  it('splits the lead words from each paragraph of the studio\'s own summary', () => {
    const i = permitLicensingInitiative();
    const parts = briefParts(ruleBrief(i, PERMIT_SOLUTION));
    expect(parts.map(p => p.lead)).toEqual(['Purpose', 'What changes', 'Capability', 'Learning', 'Adoption', 'Readiness', 'Status']);
    expect(parts.every(p => p.text.length > 0 && !p.text.startsWith('.'))).toBe(true);
  });
  it('leaves an ordinary paragraph whole', () => {
    expect(briefParts('The programme prepares five roles. It covers three municipalities.\n\n\nSecond paragraph')).toEqual([
      { lead: '', text: 'The programme prepares five roles. It covers three municipalities.' }, { lead: '', text: 'Second paragraph' }]);
    expect(briefParts('')).toEqual([]);
  });
});

describe('the side column', () => {
  it('uses the studio\'s plain words', () => {
    expect(plainWords('J: 1 activity is blocked by a DAP dependency (1 with an alternative in place).')).toBe('J: 1 activity is blocked by on-screen guidance that is not validated (1 with an alternative in place).');
    expect(plainWords('DAP coverage')).toBe('on-screen guidance coverage');
  });
  it('does not repeat items needing review, and links each blocker to where it is fixed', () => {
    const i = permitLicensingInitiative();
    i.tasks[0].name += ' (revised)';
    const p = progress(i, PERMIT_SOLUTION);
    expect(p.blockers.some(b => b.kind === 'needsReview')).toBe(true);
    const open = openBlockers(i.id, p);
    expect(open.some(o => /review after/.test(o.message))).toBe(false);
    expect(open.every(o => o.to.startsWith(`/i/${i.id}/`) && !/DAP/.test(o.message + o.lead))).toBe(true);
    expect(open.find(o => o.lead === 'On-screen guidance')?.to).toBe(`/i/${i.id}/dap`);
  });
  it('lists what a started step still needs, except the current step', () => {
    const i = permitLicensingInitiative();
    i.evidenceDesign = i.evidenceDesign.slice(0, 1); i.reinforcement = i.reinforcement.slice(0, 1);
    const p = progress(i, PERMIT_SOLUTION);
    const open = openBlockers(i.id, p);
    const later = p.steps.filter(s => s.state === 'draft' && s !== p.current);
    expect(open.filter(o => o.key.startsWith('s')).length).toBe(later.reduce((n, s) => n + s.missing.length, 0));
    expect(open.some(o => o.key.startsWith(`s${p.current?.step.n}-`))).toBe(false);
  });
  it('words the number of saves', () => { expect(savedTimes(1)).toBe('Saved 1 time'); expect(savedTimes(22)).toBe('Saved 22 times'); });
});
