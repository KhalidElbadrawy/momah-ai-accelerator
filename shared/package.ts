// The handoff package: one versioned JSON document holding the whole design from a single snapshot,
// so every part of it agrees with every other part. It is a design artefact. It carries no learner
// data and no results.
import type { Initiative, PackageRecord, Solution, Taxonomy } from './model.ts';
import { journeyManifest } from './manifest.ts';
import { capabilityGap } from './rules/gap.ts';
import { architectureData } from './rules/architecture.ts';
import { frameworkOf } from './taxonomy.ts';
import { DEFAULT_ADOPTION, assignmentStatements, type AdoptionModel } from './adoption.ts';
import { dapReadiness, usesDap } from './rules/dap.ts';
import { dapBlocked } from './rules/graph.ts';
import { needsReview } from './rules/review.ts';
import { changesSince } from './rules/changes.ts';
import { stepStatuses } from './rules/gates.ts';
import { startingStandards, standardsForPackage, type StandardsRecord } from './standards.ts';
import { MODALITY_NAMES } from './names.ts';

export const PACKAGE_VERSION = 1;

// What a reader of the package must know before relying on it. Worked out by rule, never typed in.
export function packageCaveats(init: Initiative, solution: Solution | undefined, taxonomy?: Taxonomy): string[] {
  const out: string[] = [];
  if (init.synthetic) out.push('Synthetic demonstration data. Not approved MoMAH content.');
  const last = init.decisions.filter(d => d.kind !== 'exception').at(-1);
  if (last?.kind !== 'approved') out.push('Draft: the design has not been approved in a design review.');
  if (last?.kind === 'approved' && last.snapshot && taxonomy) {
    const c = changesSince(init, last.snapshot, taxonomy);
    if (c.total) out.push(`The design has changed since it was approved: ${c.added.length} added, ${c.changed.length} changed, ${c.removed.length} removed. The approval does not cover these changes.`);
  }
  const open = stepStatuses(init, solution).filter(s => s.step.n < 14 && s.state !== 'complete');
  if (open.length) out.push(`${open.length} step${open.length === 1 ? ' is' : 's are'} incomplete: ${open.map(s => s.step.n).join(', ')}.`);
  const review = needsReview(init).length;
  if (review) out.push(`${review} item${review === 1 ? ' needs' : 's need'} review after an earlier decision changed.`);
  const blocked = init.journeys.flatMap(j => j.nodes.filter(n => dapBlocked(n, init.dap)));
  if (blocked.length) out.push(`${blocked.length} journey item${blocked.length === 1 ? ' depends' : 's depend'} on on-screen guidance that is not delivery-ready; the alternative is delivered instead.`);
  for (const d of init.decisions.filter(x => x.kind === 'exception')) out.push(`Recorded exception: ${d.note}`);
  return out;
}

// A package generated before the design was approved is a draft. The record keeps the caveats
// worked out at that moment, so the stamp stays true when the file is downloaded again later.
export const isDraftPackage = (record: Pick<PackageRecord, 'caveats'>): boolean => (record.caveats ?? []).some(c => c.startsWith('Draft:'));
export const packageFileName = (slug: string, record: Pick<PackageRecord, 'caveats' | 'snapshotVersion'>): string =>
  `${slug}-package-v${record.snapshotVersion}${isDraftPackage(record) ? '-draft' : ''}.json`;

export function handoffPackage(init: Initiative, taxonomy: Taxonomy, record: PackageRecord, opts: { solution?: Solution; now?: Date; adoption?: AdoptionModel; standards?: StandardsRecord } = {}) {
  const adoption = opts.adoption ?? DEFAULT_ADOPTION;
  const standards = opts.standards ?? startingStandards();
  const now = opts.now ?? new Date(record.at);
  return {
    kind: 'momah.handoff-package',
    packageVersion: PACKAGE_VERSION,
    id: record.id,
    generatedAt: record.at,
    snapshotVersion: record.snapshotVersion,
    // 'draft' until a design review has approved the design. A draft is for discussion only.
    status: isDraftPackage(record) ? 'draft' as const : 'approved' as const,
    recipient: record.recipient,
    synthetic: init.synthetic,
    notice: 'Design only. This package defines the capability and adoption design and how readiness would be assessed. It holds no learner data and no results, and it does not report that readiness has been achieved.',
    caveats: record.caveats,
    initiative: { id: init.id, name: init.name, owner: init.owner, createdAt: init.createdAt, taxonomyVersion: init.taxonomyVersion },
    solution: opts.solution ?? null,
    taxonomy,
    // What each level means in each domain, as observable behaviours.
    capabilityFramework: frameworkOf(taxonomy),
    // Every role on every domain: target, current, gap and the behaviours expected at the target.
    capabilityArchitecture: architectureData(init, taxonomy, opts.solution),
    processImpactMap: init.tasks,
    changeImpactRegister: init.impacts,
    // The Change Management Studio assessment the register was last imported from, if any. A snapshot, not a live link.
    changeAssessmentSource: init.changeSource ?? null,
    roleTaskMatrix: init.roles,
    capabilityMatrix: init.targets.map(t => {
      const e = init.evidence.find(x => x.roleId === t.roleId && x.domainId === t.domainId);
      return { ...t, current: e?.current ?? 'unknown', method: e?.method ?? '', evidenceDate: e?.evidenceDate ?? '', gap: capabilityGap(t, e) };
    }),
    adoptionSupportMap: init.cohorts,
    // The personas, the pulse survey and its scoring rubric, and the rule for placing learners.
    adoptionModel: adoption,
    assignmentRule: { statements: assignmentStatements(init, adoption), ...init.assignment },
    objectives: init.objectives,
    // A situation and questions for an objective. No pass marks.
    practiceScenarios: init.scenarios ?? [],
    // One page for leadership. Present only once written; "confirmed" says whether a person has confirmed it.
    ...(init.brief ? { leadershipSummary: init.brief } : {}),
    learningAndAssessmentModes: init.interventions,
    activityCatalogue: init.activities,
    // How the learning modes and support tracks this design uses must be developed, implemented and
    // accepted, with any departure this design records. Only the ones in use are listed.
    deliveryStandards: standardsForPackage(init, standards, { mode: m => MODALITY_NAMES[m], track: s => adoption.personas[s].name }),
    // Present only when the design uses on-screen guidance.
    ...(usesDap(init) ? { dapRegister: init.dap.map(d => ({ ...d, readiness: dapReadiness(d) })) } : {}),
    journeys: init.journeys.map(j => journeyManifest(init, j, taxonomy, { solution: opts.solution, recordVersion: record.snapshotVersion, now, adoption, standards })),
    reinforcementPlan: init.reinforcement,
    readinessEvidenceDesign: init.evidenceDesign,
    decisionLog: init.decisions.map(({ snapshot: _s, ...d }) => d)
  };
}
