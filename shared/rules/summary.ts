// Small rules behind the initiative summary page: whether the leadership summary still matches the
// design, how its paragraphs are laid out, and what goes in the side column.
import { STEPS, stepPath, type Initiative } from '../model.ts';
import type { Progress } from './gates.ts';
import { fingerprint } from './review.ts';

// A fingerprint of the design content a summary is written from. Decisions, packages and the
// summary itself are left out, so saving, confirming or editing the summary never changes it.
export function designMark(i: Initiative): string {
  const { name, solutionId, tasks, impacts, roles, targets, evidence, cohorts, objectives, interventions, activities, dap, journeys, reinforcement, evidenceDesign, assignment } = i;
  return fingerprint({ name, solutionId, tasks, impacts, roles, targets, evidence, cohorts, objectives, interventions, activities, dap, journeys, reinforcement, evidenceDesign, assignment: assignment ?? null });
}

// Has the design changed since the summary was drafted or confirmed? A summary that carries a
// design mark is compared exactly. An older one has only its date, so it is compared with the time
// the initiative was last saved, with a minute allowed for the save that stored the summary.
export function summaryOutOfDate(brief: NonNullable<Initiative['brief']>, init: Initiative, savedAt?: string): boolean {
  if (brief.design) return brief.design !== designMark(init);
  const drafted = Date.parse(brief.at), saved = savedAt ? Date.parse(savedAt) : NaN;
  if (Number.isNaN(drafted) || Number.isNaN(saved)) return false;
  return saved - drafted > 60_000;
}

// A summary paragraph, with its lead words ("Purpose.", "What changes.") apart from the rest.
export interface BriefPart { lead: string; text: string }
export function briefParts(text: string): BriefPart[] {
  return text.split(/\n{2,}/).map(p => p.trim()).filter(Boolean).map(p => {
    const m = /^([A-Z][A-Za-z ,'-]{1,38})\.\s+(\S[\s\S]*)$/.exec(p);
    return m && m[1].trim().split(/\s+/).length <= 4 ? { lead: m[1].trim(), text: m[2] } : { lead: '', text: p };
  });
}

// The studio's plain words for a blocker message.
export const plainWords = (message: string): string =>
  message.replace(/\ba DAP dependency\b/g, 'on-screen guidance that is not validated').replace(/\bDAP\b/g, 'on-screen guidance');

// What goes in the "Blockers" card: what a step that was started still needs (other than the
// current step, which the "Next action" card covers), then blocked journey items. Items waiting
// for review have their own card and are not repeated here.
export interface Open { key: string; lead: string; message: string; to: string }
export function openBlockers(initId: string, p: Progress): Open[] {
  const out: Open[] = [];
  for (const s of p.steps) {
    if (s.state !== 'draft' || s === p.current) continue;
    s.missing.forEach((m, n) => out.push({ key: `s${s.step.n}-${n}`, lead: s.step.title, message: m, to: stepPath(initId, s.step.n) }));
  }
  p.blockers.filter(b => b.kind !== 'needsReview').forEach((b, n) => {
    const title = STEPS.find(s => s.n === b.step)?.title ?? '';
    out.push({ key: `b${n}`, lead: b.kind === 'dap' ? 'On-screen guidance' : title, message: plainWords(b.message), to: b.kind === 'dap' ? `/i/${initId}/dap` : stepPath(initId, b.step) });
  });
  return out;
}

export const savedTimes = (version: number): string => `Saved ${version} time${version === 1 ? '' : 's'}`;
