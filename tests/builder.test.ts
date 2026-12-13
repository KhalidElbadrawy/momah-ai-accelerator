// Helpers behind the journey builder: links of an item, time per milestone, and moving an item.
import { describe, expect, it } from 'vitest';
import type { Journey } from '../shared/model.ts';
import { itemLinks, journeyNodeOrder, milestoneDuration, placeNode } from '../shared/rules/graph.ts';

const node = (id: string, durationMin: number, mandatory = true) => ({ id, kind: 'activity', title: id, activityId: null, mandatory, durationMin, assessment: null, dapCoverageId: null, fallbackNodeId: null, evidence: '' });
const journey = (): Journey => ({
  id: 'j', title: 'J', roleId: 'r', audience: '', outcomes: '', language: 'English', version: 1, status: 'draft',
  milestones: [
    { id: 'm1', title: 'One', outcome: '', modules: [{ id: 'a', title: 'A', objectiveIds: [], mandatory: true, nodeIds: ['n1', 'n2'] }, { id: 'b', title: 'B', objectiveIds: [], mandatory: true, nodeIds: [] }] },
    { id: 'm2', title: 'Two', outcome: '', modules: [{ id: 'c', title: 'C', objectiveIds: [], mandatory: true, nodeIds: ['n3', 'n4', 'gone'] }] }
  ],
  nodes: [node('n1', 10), node('n2', 5, false), node('n3', 20), node('n4', 7)],
  edges: [
    { id: 'e1', from: 'n1', to: 'n3', kind: 'prerequisite', condition: { type: 'completed' } },
    { id: 'e2', from: 'n1', to: 'n4', kind: 'branch', condition: { type: 'proficiencyMeetsTarget', domainId: 'd' } },
    { id: 'e3', from: 'removed', to: 'n3', kind: 'prerequisite', condition: { type: 'completed' } }
  ]
} as unknown as Journey);

describe('itemLinks', () => {
  it('lists what an item opens after and what it unlocks', () => {
    const j = journey();
    expect(itemLinks(j, 'n3').opensAfter.map(e => e.from)).toEqual(['n1']);
    expect(itemLinks(j, 'n1').unlocks.map(e => e.to)).toEqual(['n3', 'n4']);
    expect(itemLinks(j, 'n2')).toEqual({ opensAfter: [], unlocks: [] });
  });
  it('leaves out a link to an item that no longer exists', () => {
    expect(itemLinks(journey(), 'n3').opensAfter.some(e => e.from === 'removed')).toBe(false);
  });
});

describe('milestoneDuration', () => {
  it('reports mandatory and optional time apart, and ignores ids with no item', () => {
    const j = journey();
    expect(milestoneDuration(j, j.milestones[0])).toEqual({ mandatoryMin: 10, optionalMin: 5, items: 2 });
    expect(milestoneDuration(j, j.milestones[1])).toEqual({ mandatoryMin: 27, optionalMin: 0, items: 2 });
  });
});

describe('placeNode', () => {
  it('moves an item into another milestone at the given position', () => {
    const j = journey();
    expect(placeNode(j, 'n1', 'c', 1)).toBe(true);
    expect(journeyNodeOrder(j)).toEqual(['n2', 'n3', 'n1', 'n4', 'gone']);
  });
  it('moves an item into an empty module', () => {
    const j = journey();
    expect(placeNode(j, 'n4', 'b', 0)).toBe(true);
    expect(j.milestones[0].modules[1].nodeIds).toEqual(['n4']);
    expect(j.milestones[1].modules[0].nodeIds).toEqual(['n3', 'gone']);
  });
  it('reorders inside one module, counting the other items only', () => {
    const j = journey();
    expect(placeNode(j, 'n1', 'a', 1)).toBe(true);
    expect(j.milestones[0].modules[0].nodeIds).toEqual(['n2', 'n1']);
  });
  it('changes nothing when the item is already there, or the target is unknown', () => {
    const j = journey(), before = JSON.stringify(j);
    expect(placeNode(j, 'n1', 'a', 0)).toBe(false);
    expect(placeNode(j, 'n1', 'nowhere', 0)).toBe(false);
    expect(placeNode(j, 'nobody', 'a', 0)).toBe(false);
    expect(JSON.stringify(j)).toBe(before);
  });
  it('keeps the position inside the module when it is out of range', () => {
    const j = journey();
    expect(placeNode(j, 'n3', 'a', 99)).toBe(true);
    expect(j.milestones[0].modules[0].nodeIds).toEqual(['n1', 'n2', 'n3']);
  });
});
