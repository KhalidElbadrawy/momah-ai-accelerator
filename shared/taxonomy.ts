// The starting taxonomy: five capability domains and four proficiency levels. These are proposed
// working definitions, not validated MoMAH standards. Settings edits them, and each change makes
// a new version; earlier versions are kept so an initiative can stay on the one it was built with.
import { LEVEL_IDS, type Initiative, type Taxonomy, type LevelId, type SegmentId } from './model.ts';

export const DEFAULT_TAXONOMY: Taxonomy = {
  version: 1,
  levels: [
    { id: 'awareness', name: 'Awareness', definition: 'Understands fundamental AI concepts and applications.' },
    { id: 'application', name: 'Application', definition: 'Uses AI effectively in defined work scenarios.' },
    { id: 'mastery', name: 'Mastery', definition: 'Handles complex scenarios and applies sound judgement.' },
    { id: 'advocacy', name: 'Advocacy', definition: 'Supports others in applying AI effectively.' }
  ],
  domains: [
    { id: 'ai-fundamentals', name: 'AI Fundamentals', description: 'What the AI solution is, what it can and cannot do.' },
    { id: 'responsible-ai', name: 'Responsible AI', description: 'Using AI safely, fairly and within policy.' },
    { id: 'ai-workflow', name: 'AI-Assisted Workflow', description: 'Carrying out the task with the AI solution in the approved way.' },
    { id: 'output-verification', name: 'AI Output Verification', description: 'Checking AI outputs and handling exceptions.' },
    { id: 'ai-leadership', name: 'AI Leadership', description: 'Guiding others and overseeing AI-supported work.' }
  ]
};

export const levelName = (t: Taxonomy, id: LevelId | 'unknown' | 'excluded'): string =>
  id === 'unknown' ? 'Unknown' : id === 'excluded' ? 'Not required' : (t.levels.find(l => l.id === id)?.name ?? id);
export const domainName = (t: Taxonomy, id: string): string => t.domains.find(d => d.id === id)?.name ?? id;

export const SEGMENT_NAMES: Record<SegmentId | 'unassessed', string> = {
  skeptics: 'Skeptics', learners: 'Learners', practitioners: 'Practitioners', roleModels: 'Role Models', unassessed: 'Unassessed'
};

// ---- Versions ----
// The stored record: every version, oldest first. The last one is current.
export interface TaxonomyRecord { id: 'taxonomy'; name: string; versions: Taxonomy[] }
export const TAXONOMY_ID = 'taxonomy';
export const startingRecord = (): TaxonomyRecord => ({ id: TAXONOMY_ID, name: 'Capability taxonomy', versions: [DEFAULT_TAXONOMY] });
export const currentTaxonomy = (r: TaxonomyRecord): Taxonomy => r.versions[r.versions.length - 1];
// The version an initiative was built with; the current one if that version is not on record.
export const taxonomyAt = (r: TaxonomyRecord, version: number): Taxonomy => r.versions.find(v => v.version === version) ?? currentTaxonomy(r);

const clean = (s: unknown, max: number) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
// Why a record cannot be saved, or null when it can. The server applies this to every save.
export function taxonomyProblem(data: unknown): string | null {
  const r = data as TaxonomyRecord;
  if (!r || r.id !== TAXONOMY_ID || !Array.isArray(r.versions) || r.versions.length === 0 || r.versions.length > 500) return 'The record is not a taxonomy.';
  let prev: Taxonomy | null = null;
  for (const [i, v] of r.versions.entries()) {
    if (!v || v.version !== i + 1) return 'Versions must be numbered in order from 1.';
    if (!Array.isArray(v.levels) || v.levels.length !== LEVEL_IDS.length || v.levels.some((l, k) => !l || l.id !== LEVEL_IDS[k] || !clean(l.name, 60) || !clean(l.definition, 400))) return 'There are four levels in a fixed order; each needs a name and a definition.';
    if (!Array.isArray(v.domains) || v.domains.length === 0 || v.domains.length > 40) return 'A taxonomy needs between 1 and 40 domains.';
    if (v.domains.some(d => !d || !/^[a-z0-9-]{1,60}$/.test(d.id) || !clean(d.name, 80) || typeof d.description !== 'string' || d.description.length > 400)) return 'Each domain needs a name.';
    if (new Set(v.domains.map(d => d.id)).size !== v.domains.length) return 'Two domains share an identifier.';
    if (new Set(v.domains.filter(d => !d.retired).map(d => d.name.trim().toLowerCase())).size !== v.domains.filter(d => !d.retired).length) return 'Two domains in use share a name.';
    if (!v.domains.some(d => !d.retired)) return 'At least one domain must stay in use.';
    // Domains are retired, never removed, so earlier designs can still name them.
    if (prev && prev.domains.some(d => !v.domains.some(x => x.id === d.id))) return 'A domain cannot be removed, only retired.';
    prev = v;
  }
  return null;
}

// What changed between two versions, in words.
export function taxonomyChanges(from: Taxonomy, to: Taxonomy): string[] {
  const out: string[] = [];
  for (const l of to.levels) {
    const o = from.levels.find(x => x.id === l.id)!;
    if (o.name !== l.name) out.push(`Level "${o.name}" is now called "${l.name}".`);
    if (o.definition !== l.definition) out.push(`The definition of ${l.name} changed.`);
  }
  for (const d of to.domains) {
    const o = from.domains.find(x => x.id === d.id);
    if (!o) { out.push(`Domain "${d.name}" was added.`); continue; }
    if (o.name !== d.name) out.push(`Domain "${o.name}" is now called "${d.name}".`);
    if (o.description !== d.description) out.push(`The description of ${d.name} changed.`);
    if (!o.retired && d.retired) out.push(`Domain "${d.name}" was retired.`);
    if (o.retired && !d.retired) out.push(`Domain "${d.name}" was brought back into use.`);
  }
  return out;
}

// An initiative keeps the version it was built with. It needs a look when a newer version exists
// that nobody has yet decided about for this initiative.
export const taxonomyNeedsReview = (init: Pick<Initiative, 'taxonomyVersion' | 'taxonomyReviewed'>, current: Taxonomy): boolean =>
  current.version > Math.max(init.taxonomyVersion, init.taxonomyReviewed ?? 0);
