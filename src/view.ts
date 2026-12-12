// What the screens need to know about an initiative, derived by the shared rules.
import type { Row } from './api.ts';
import { STAGES, type Initiative, type Solution } from '../shared/model.ts';
import { taxonomyAt, type TaxonomyRecord } from '../shared/taxonomy.ts';
import { progress, type Progress, type StepStatus } from '../shared/rules/gates.ts';

export interface InitiativeView {
  row: Row<Initiative>;
  solution: Solution | undefined;
  progress: Progress;
  // For each of the six stages: all steps complete, some, or none.
  stages: { name: string; state: 'done' | 'part' | 'none'; steps: StepStatus[] }[];
  // "5 of 6: Learning journey", or "All six groups complete".
  stageLabel: string;
}

export function viewOf(row: Row<Initiative>, solutions: Row<Solution>[], taxonomies?: TaxonomyRecord): InitiativeView {
  const solution = solutions.find(s => s.id === row.data.solutionId)?.data;
  const p = progress(row.data, solution, taxonomies && taxonomyAt(taxonomies, row.data.taxonomyVersion).domains.filter(d => !d.retired).map(d => d.id));
  const stages = STAGES.map(name => {
    const steps = p.steps.filter(s => s.step.stage === name);
    const done = steps.filter(s => s.state === 'complete').length;
    return { name, steps, state: done === steps.length ? 'done' as const : done > 0 || steps.some(s => s.state === 'draft') ? 'part' as const : 'none' as const };
  });
  const at = p.current ? STAGES.indexOf(p.current.step.stage as (typeof STAGES)[number]) : -1;
  return { row, solution, progress: p, stages, stageLabel: p.current ? `${at + 1} of 6: ${p.current.step.stage}` : 'All six groups complete' };
}

export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
