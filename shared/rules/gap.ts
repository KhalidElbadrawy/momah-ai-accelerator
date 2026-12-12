// CAP-02 and CAP-03: the gap between current and target proficiency for one role and domain.
// Levels are ordered categories, so a gap is a number of levels, never a score.
import { LEVEL_IDS, type CapabilityEvidence, type CapabilityTarget, type LevelId } from '../model.ts';

export type Gap =
  | { kind: 'notRequired' }                              // the domain is excluded for this role
  | { kind: 'unknown'; target: LevelId }                 // no evidence of current level: recommend a diagnostic
  | { kind: 'gap'; target: LevelId; current: LevelId; levels: number }
  | { kind: 'met'; target: LevelId; current: LevelId };  // current meets or exceeds the target

const rank = (l: LevelId) => LEVEL_IDS.indexOf(l);

export function capabilityGap(target: CapabilityTarget, evidence: CapabilityEvidence | undefined): Gap {
  if (target.level === 'excluded') return { kind: 'notRequired' };
  // Missing evidence and an explicit Unknown are the same thing: not known. Never assume Awareness.
  if (!evidence || evidence.current === 'unknown') return { kind: 'unknown', target: target.level };
  const levels = rank(target.level) - rank(evidence.current);
  return levels > 0
    ? { kind: 'gap', target: target.level, current: evidence.current, levels }
    : { kind: 'met', target: target.level, current: evidence.current };
}

// A gap that learning must close, or that must first be diagnosed.
export const needsLearning = (g: Gap) => g.kind === 'gap' || g.kind === 'unknown';
