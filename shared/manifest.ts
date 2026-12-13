// The journey manifest: one versioned JSON document that describes a journey completely enough for
// a delivery team to build it elsewhere. It is a design artefact. It publishes nothing, enrols no
// one and carries no learner data.
import type { Initiative, Journey, Solution, Taxonomy } from './model.ts';
import { dapReadiness, DAP_STATE_NAMES } from './rules/dap.ts';
import { journeyDuration, validateJourney } from './rules/graph.ts';
import { arabicCount, confirmedArabic } from './assist.ts';
import { impactCoverage } from './rules/impacts.ts';
import { domainName, levelName } from './taxonomy.ts';
import { architectureData } from './rules/architecture.ts';
import { DEFAULT_ADOPTION, assignmentStatements, timingName, type AdoptionModel } from './adoption.ts';

import type { StandardsRecord } from './standards.ts';
export const MANIFEST_VERSION = 1;

export function journeyManifest(init: Initiative, journey: Journey, taxonomy: Taxonomy, opts: { solution?: Solution; recordVersion?: number; now?: Date; adoption?: AdoptionModel; standards?: Pick<StandardsRecord, 'version' | 'confirmed'> } = {}) {
  const adoption = opts.adoption ?? DEFAULT_ADOPTION;
  const node = new Map(journey.nodes.map(n => [n.id, n]));
  const findings = validateJourney(journey, init.dap);
  const role = init.roles.find(r => r.id === journey.roleId);
  return {
    kind: 'momah.journey-manifest',
    manifestVersion: MANIFEST_VERSION,
    generatedAt: (opts.now ?? new Date()).toISOString(),
    synthetic: init.synthetic,
    notice: 'Design only. This manifest defines a learning journey and how readiness would be assessed. It does not publish to a learning platform, enrol learners, launch a DAP walkthrough or report that readiness has been achieved.',
    // The delivery standards this journey is to be built to. The standards themselves are in the handoff package.
    deliveryStandards: { version: opts.standards?.version ?? 1, confirmed: opts.standards?.confirmed ?? false },
    initiative: { id: init.id, name: init.name, recordVersion: opts.recordVersion ?? null, taxonomyVersion: init.taxonomyVersion },
    solution: opts.solution ? { id: opts.solution.id, name: opts.solution.name } : { id: init.solutionId, name: null },
    journey: {
      id: journey.id, title: journey.title, version: journey.version, status: journey.status,
      role: { id: journey.roleId, name: role?.name ?? null },
      audience: journey.audience, outcomes: journey.outcomes, language: journey.language,
      cover: journey.cover ?? null, welcomeNarration: journey.welcome ?? null,
      duration: journeyDuration(journey)
    },
    // The capability architecture of the journey's role: what the journey is built to reach.
    capabilityArchitecture: architectureData(init, taxonomy, opts.solution).find(r => r.role.id === journey.roleId)?.domains ?? [],
    milestones: journey.milestones.map((m, mi) => ({
      id: m.id, order: mi + 1, title: m.title, outcome: m.outcome, cover: m.cover ?? null, narration: m.narration ?? null,
      modules: m.modules.map((mod, oi) => ({
        id: mod.id, order: oi + 1, title: mod.title, mandatory: mod.mandatory, objectiveIds: mod.objectiveIds,
        items: mod.nodeIds.filter(id => node.has(id)).map((id, ni) => {
          const n = node.get(id)!;
          const a = init.activities.find(x => x.id === n.activityId);
          const cov = n.dapCoverageId ? init.dap.find(d => d.id === n.dapCoverageId) : undefined;
          const ready = n.dapCoverageId ? dapReadiness(cov) : null;
          return {
            id: n.id, order: ni + 1, kind: n.kind, title: n.title, mandatory: n.mandatory, durationMin: n.durationMin,
            activity: a ? { id: a.id, type: a.type, level: levelName(taxonomy, a.level), language: a.language, status: a.status } : null,
            objectives: (a?.objectiveIds ?? []).map(oid => {
              const o = init.objectives.find(x => x.id === oid);
              return o ? { id: o.id, action: o.action, criterion: o.criterion, priority: o.priority, capabilityDomain: domainName(taxonomy, o.domainId), taskId: o.taskId } : { id: oid };
            }),
            assessment: n.assessment,
            evidence: n.evidence || null,
            dap: ready ? { coverageId: n.dapCoverageId, state: cov ? DAP_STATE_NAMES[cov.state] : 'No coverage record', deliveryReady: ready.deliveryReady, reason: ready.reason, fallbackItemId: n.fallbackNodeId } : null
          };
        })
      }))
    })),
    // Support added for each adoption persona. The core path above is the same for everyone.
    supportTracks: (journey.tracks ?? []).filter(t => t.supports.length > 0).map(t => ({
      persona: adoption.personas[t.segment].name, personaId: t.segment, focus: t.focus,
      supports: t.supports.map(s => ({ id: s.id, title: s.title, format: s.format, timing: timingName(journey, s.timing), note: s.note || null, message: s.message?.trim() || null }))
    })),
    // Arabic for the text a learner reads. Only lines a person confirmed, for the English as it is
    // now. Keys: title, outcomes, welcome; m:<milestone id>:title|outcome|narration; d:<module id>:title;
    // n:<item id>:title; s:<support id>:title|message.
    arabic: (() => { const c = arabicCount(journey); return { confirmed: c.confirmed, of: c.total, complete: c.total > 0 && c.confirmed === c.total, texts: confirmedArabic(journey) }; })(),
    // Practice scenarios for the objectives this journey serves.
    practiceScenarios: (init.scenarios ?? []).filter(s => { const o = init.objectives.find(x => x.id === s.objectiveId); return o?.roleId === journey.roleId; })
      .map(s => ({ id: s.id, objectiveId: s.objectiveId, title: s.title, situation: s.situation, questions: s.questions.map(q => ({ prompt: q.prompt, lookFor: q.lookFor })) })),
    // How the journey answers each change the change assessment rates high severity for this role.
    highSeverityChanges: impactCoverage(init, journey).map(c => ({
      impactId: c.impact.id, task: c.task?.name ?? null, description: c.impact.description, barrier: c.impact.barrier || null,
      answer: c.state === 'practised' ? 'practised in the journey' : c.state === 'waived' ? 'left to reinforcement' : 'not answered',
      practiceItemIds: c.practised.map(n => n.id), reason: c.waiver || null, reinforcement: c.reinforcement.map(r => r.intervention || `Exception: ${r.exception}`)
    })),
    assignmentRule: assignmentStatements(init, adoption),
    pulseSurvey: { version: adoption.version, questions: adoption.survey.questions, cutoffs: adoption.survey.cutoffs },
    links: journey.edges.map(e => ({ id: e.id, from: e.from, to: e.to, kind: e.kind, condition: e.condition })),
    validation: { ok: !findings.some(f => f.severity === 'critical'), findings }
  };
}
export type JourneyManifest = ReturnType<typeof journeyManifest>;
