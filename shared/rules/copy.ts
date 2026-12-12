// Starting a new initiative from an existing design. The design is copied; what was found out
// about people is not. Current capability levels, persona mixes, on-screen guidance validation,
// approvals and packages all belong to the design they were recorded for, so the copy starts
// without them and every copied decision arrives to be confirmed.
import { SCHEMA_VERSION, type Id, type Initiative, type Solution } from '../model.ts';
import { confirmBasis } from './review.ts';

export interface CopySummary { copied: string[]; left: string[] }
const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

// What a copy would bring and what it would leave behind, in words, before anything is created.
export function copySummary(src: Initiative): CopySummary {
  return {
    copied: [
      src.tasks.length && n(src.tasks.length, 'task', 'tasks'), src.impacts.length && n(src.impacts.length, 'change impact', 'change impacts'),
      src.roles.length && n(src.roles.length, 'role', 'roles'), src.targets.length && `${n(src.targets.length, 'target level', 'target levels')}, to confirm`,
      src.cohorts.length && `${n(src.cohorts.length, 'adoption cohort', 'adoption cohorts')}, not assessed`,
      src.objectives.length && n(src.objectives.length, 'objective', 'objectives'), src.interventions.length && n(src.interventions.length, 'learning mode', 'learning modes'),
      src.activities.length && n(src.activities.length, 'activity', 'activities'), src.journeys.length && `${n(src.journeys.length, 'journey', 'journeys')}, as drafts`,
      src.reinforcement.length && n(src.reinforcement.length, 'reinforcement action', 'reinforcement actions'), src.evidenceDesign.length && n(src.evidenceDesign.length, 'readiness evidence design', 'readiness evidence designs')
    ].filter(Boolean) as string[],
    left: ['Current capability levels', 'Persona mixes and adoption evidence', 'On-screen guidance validation', 'Approvals, decisions and handoff packages', 'The Change Management Studio assessment link']
  };
}

export function copyInitiative(src: Initiative, id: Id, name: string, solution: Solution, taxonomyVersion: number, now = new Date()): Initiative {
  const d = structuredClone(src);
  d.id = id; d.name = name; d.schemaVersion = SCHEMA_VERSION; d.createdAt = now.toISOString(); d.owner = '';
  d.solutionId = solution.id; d.taxonomyVersion = taxonomyVersion; delete d.taxonomyReviewed;
  d.copiedFrom = { id: src.id, name: src.name, at: now.toISOString() };
  d.decisions = []; d.packages = []; d.evidence = [];
  delete d.changeSource; delete d.brief;
  const types = new Set((solution.userTypes ?? []).map(u => u.id));
  for (const t of d.tasks) t.provenance = { ...t.provenance, validation: 'provisional' };
  for (const x of d.impacts) x.provenance = { ...x.provenance, validation: 'provisional' };
  for (const r of d.roles) if (r.userTypeId && !types.has(r.userTypeId)) r.userTypeId = null;
  for (const t of d.targets) t.confirmed = false;
  // A cohort keeps its name and role. What the change team found about it stays with the old design.
  for (const c of d.cohorts) { c.segment = 'unassessed'; c.evidence = ''; c.confidence = null; delete c.mix; delete c.mixSource; delete c.assessedOn; delete c.sourceVersion; delete c.origin; }
  for (const x of d.dap) { x.state = 'notAssessed'; x.validationEvidence = ''; x.validationDate = ''; x.revalidationDate = ''; x.accessApproved = false; }
  for (const j of d.journeys) { j.status = 'draft'; j.version = 1; }
  confirmBasis(d);
  return d;
}
