// The starting framework: seven capability domains and four proficiency levels. These are proposed
// working definitions, not validated MoMAH standards. Settings edits them, and each change makes
// a new version; earlier versions are kept so an initiative can stay on the one it was built with.
import { LEVEL_IDS, type Indicators, type Initiative, type Taxonomy, type LevelId, type SegmentId } from './model.ts';

// The capability framework: what each level looks like in each domain, as behaviours a manager or
// assessor could observe. Proposed working wording, editable in Settings.
export const DEFAULT_INDICATORS: Indicators = {
  'ai-fundamentals': {
    awareness: ['Describes in plain words what AI, generative AI and large language models are, and what the AI solution does and does not do.', 'Recognises when a piece of work involves the AI solution.'],
    application: ['Explains to a colleague why the solution gave a particular kind of output.', 'Chooses when to use the solution and when the task is outside what it can do.'],
    mastery: ['Anticipates where the solution is likely to be wrong and plans the work around it.', 'Explains the solution\'s limits to non-specialists using examples from real cases.'],
    advocacy: ['Briefs new colleagues on what the solution can and cannot do.', 'Feeds observed limits back to the solution owner with examples.']
  },
  'responsible-ai': {
    awareness: ['Names the policy that governs use of the solution and where to find it.', 'Knows which data must not be entered into the solution.'],
    application: ['Applies the data and privacy rules on every case without prompting.', 'Records the use of AI on the case in the approved way.'],
    mastery: ['Identifies a fairness, privacy or policy risk in an unusual case and acts on it.', 'Decides, and documents, when the solution must not be used.'],
    advocacy: ['Challenges unsafe or out-of-policy use by others.', 'Contributes examples and lessons to the guidance others follow.']
  },
  'ai-workflow': {
    awareness: ['Describes the steps of the task as it is done with the solution.', 'Finds the solution and the approved guidance for the task.'],
    application: ['Completes routine cases with the solution in the approved way, unaided.', 'Gives the solution the inputs it needs to produce a usable output.'],
    mastery: ['Handles non-routine cases, adapting the steps without leaving the approved way.', 'Recovers the work when the solution fails or is unavailable.'],
    advocacy: ['Coaches colleagues through the task on live work.', 'Proposes improvements to the approved way of working, with evidence.']
  },
  'output-verification': {
    awareness: ['States that every AI output must be checked by a person before it is relied on.', 'Knows which criteria an output is checked against.'],
    application: ['Checks each output against the approved criteria before deciding.', 'Corrects or rejects an output that does not meet the criteria and records why.'],
    mastery: ['Spots errors that look plausible, including in complex or contradictory cases.', 'Escalates through the defined route when the output cannot be relied on.'],
    advocacy: ['Samples and reviews the checks made by others.', 'Shares the error patterns found so the team checks for them.']
  },
  'workflow-redesign': {
    awareness: ['Describes how the task changes when the solution is part of it.', 'Names the steps that stay with a person and why.'],
    application: ['Identifies a step in their own work where the solution would help, and one where it would not.', 'Adjusts the order of their own work to fit the solution without dropping a required check.'],
    mastery: ['Redesigns a process end to end around the solution, with the human checkpoints stated.', 'Tests a redesigned process on real cases and measures the effect before it is adopted.'],
    advocacy: ['Leads the redesign of work across teams and shares what was learned.', 'Decides which processes are redesigned next, using evidence of value and risk.']
  },
  'ai-decision-making': {
    awareness: ['States that the decision stays with a person and that the AI output is one input.', 'Knows which decisions the solution may inform and which it may not.'],
    application: ['Weighs the AI output with the other facts of the case before deciding.', 'Records the decision and the reason, including where it departs from the AI output.'],
    mastery: ['Decides complex or contested cases where the AI output and other evidence disagree.', 'Recognises over-reliance on the AI output, in their own decisions and in others\', and corrects it.'],
    advocacy: ['Sets how AI output is to be used in decisions for a team or service.', 'Reviews decisions made with AI support and feeds the lessons back.']
  },
  'ai-leadership': {
    awareness: ['Describes who is accountable for decisions made with the solution.', 'Knows what oversight the team is expected to carry out.'],
    application: ['Carries out the routine oversight the role requires, such as quality sampling.', 'Raises adoption problems in the team with the right owner.'],
    mastery: ['Uses evidence from oversight to change how the team works with the solution.', 'Balances workload, risk and quality when deciding how the solution is used.'],
    advocacy: ['Sets expectations for responsible use and holds the team to them.', 'Develops others to lead AI-supported work.']
  }
};

const LEVELS: Taxonomy['levels'] = [
  { id: 'awareness', name: 'Awareness', definition: 'Understands fundamental AI concepts and applications.' },
  { id: 'application', name: 'Application', definition: 'Uses AI effectively in defined work scenarios.' },
  { id: 'mastery', name: 'Mastery', definition: 'Handles complex scenarios and applies sound judgement.' },
  { id: 'advocacy', name: 'Advocacy', definition: 'Supports others in applying AI effectively.' }
];
// Version 1: the five domains the studio started with. Kept so a design built on it can still be read.
const FIVE_DOMAINS: Taxonomy['domains'] = [
  { id: 'ai-fundamentals', name: 'AI Fundamentals', description: 'What the AI solution is, what it can and cannot do.' },
  { id: 'responsible-ai', name: 'Responsible AI', description: 'Using AI safely, fairly and within policy.' },
  { id: 'ai-workflow', name: 'AI-Assisted Workflow', description: 'Carrying out the task with the AI solution in the approved way.' },
  { id: 'output-verification', name: 'AI Output Verification', description: 'Checking AI outputs and handling exceptions.' },
  { id: 'ai-leadership', name: 'AI Leadership', description: 'Guiding others and overseeing AI-supported work.' }
];
export const NEW_DOMAIN_IDS = ['workflow-redesign', 'ai-decision-making'] as const;
// Version 2: the seven competencies. The four renamed domains keep their ids, so targets and
// evidence recorded against them still hold.
export const SEVEN_DOMAINS: Taxonomy['domains'] = [
  { id: 'ai-fundamentals', name: 'Foundational AI Literacy', description: 'What AI, generative AI and large language models are, what they can and cannot do, and where they are used.' },
  { id: 'ai-workflow', name: 'Prompting & AI Interaction', description: 'Working with the AI solution day to day: giving it what it needs and using what it returns.' },
  { id: 'output-verification', name: 'Data Judgement', description: 'Judging the data and the AI output: checking it, questioning it and handling exceptions.' },
  { id: 'responsible-ai', name: 'Responsible & Ethical AI', description: 'Using AI safely, fairly and within policy.' },
  { id: 'workflow-redesign', name: 'Workflow Redesign', description: 'Finding where AI fits and redesigning tasks and processes around it.' },
  { id: 'ai-decision-making', name: 'AI-Assisted Decision-Making', description: 'Using AI insights to decide while keeping human oversight.' },
  { id: 'ai-leadership', name: 'AI Leadership', description: 'Guiding others and overseeing AI-supported work.' }
];
const FIVE_INDICATORS: Indicators = Object.fromEntries(FIVE_DOMAINS.map(d => [d.id, DEFAULT_INDICATORS[d.id]]));
export const FIVE_DOMAIN_TAXONOMY: Taxonomy = { version: 1, indicators: FIVE_INDICATORS, levels: LEVELS, domains: FIVE_DOMAINS };
export const SEVEN_NOTE = 'The framework now has the seven competencies: four domains renamed, Workflow Redesign and AI-Assisted Decision-Making added.';
export const DEFAULT_TAXONOMY: Taxonomy = { version: 2, indicators: DEFAULT_INDICATORS, levels: LEVELS, domains: SEVEN_DOMAINS, changedAt: '2026-12-13T00:00:00.000Z', note: SEVEN_NOTE };

export const levelName = (t: Taxonomy, id: LevelId | 'unknown' | 'excluded'): string =>
  id === 'unknown' ? 'Unknown' : id === 'excluded' ? 'Not required' : (t.levels.find(l => l.id === id)?.name ?? id);
export const domainName = (t: Taxonomy, id: string): string => t.domains.find(d => d.id === id)?.name ?? id;

// The behaviours for one cell of the framework. A version saved before behaviours existed falls
// back to the proposed wording, so a level is never left without a meaning.
export const behaviours = (t: Taxonomy, domainId: string, level: LevelId): string[] =>
  t.indicators?.[domainId]?.[level] ?? DEFAULT_INDICATORS[domainId]?.[level] ?? [];
// The whole grid, resolved: every domain in the taxonomy, every level.
export const frameworkOf = (t: Taxonomy): Indicators =>
  Object.fromEntries(t.domains.map(d => [d.id, Object.fromEntries(LEVEL_IDS.map(l => [l, behaviours(t, d.id, l)]))]));

export const SEGMENT_NAMES: Record<SegmentId | 'unassessed', string> = {
  skeptics: 'Skeptics', learners: 'Learners', practitioners: 'Practitioners', roleModels: 'Role Models', unassessed: 'Unassessed'
};

// ---- Versions ----
// The stored record: every version, oldest first. The last one is current.
export interface TaxonomyRecord { id: 'taxonomy'; name: string; versions: Taxonomy[] }
export const TAXONOMY_ID = 'taxonomy';
export const startingRecord = (): TaxonomyRecord => ({ id: TAXONOMY_ID, name: 'Capability taxonomy', versions: [FIVE_DOMAIN_TAXONOMY, DEFAULT_TAXONOMY] });
// Brings a saved record up to the seven competencies by adding one version. A domain someone has
// renamed keeps their name; behaviours someone has written are kept. Returns null when the record
// already has the two new domains.
export function withSevenDomains(r: TaxonomyRecord, now = new Date()): TaxonomyRecord | null {
  const cur = currentTaxonomy(r);
  if (NEW_DOMAIN_IDS.every(id => cur.domains.some(d => d.id === id))) return null;
  const was = new Map(FIVE_DOMAINS.map(d => [d.id, d]));
  const known = SEVEN_DOMAINS.map(d => {
    const have = cur.domains.find(x => x.id === d.id);
    if (!have) return d;
    const old = was.get(d.id);
    return { ...have, name: old && have.name === old.name ? d.name : have.name, description: old && have.description === old.description ? d.description : have.description };
  });
  const names = new Set(known.filter(d => !d.retired).map(d => d.name.trim().toLowerCase()));
  const extra = cur.domains.filter(d => !SEVEN_DOMAINS.some(x => x.id === d.id)).map(d => !d.retired && names.has(d.name.trim().toLowerCase()) ? { ...d, retired: true } : d);
  const indicators: Indicators = { ...(cur.indicators ?? {}) };
  for (const d of SEVEN_DOMAINS) if (!indicators[d.id] || JSON.stringify(indicators[d.id]) === JSON.stringify(FIVE_INDICATORS[d.id])) indicators[d.id] = DEFAULT_INDICATORS[d.id];
  return { ...r, versions: [...r.versions, { ...cur, version: cur.version + 1, domains: [...known, ...extra], indicators, changedAt: now.toISOString(), note: SEVEN_NOTE }] };
}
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
    if (v.indicators !== undefined) {
      if (!v.indicators || typeof v.indicators !== 'object' || Array.isArray(v.indicators)) return 'The behaviours are not in the expected shape.';
      for (const [d, byLevel] of Object.entries(v.indicators)) {
        if (!v.domains.some(x => x.id === d) || !byLevel || typeof byLevel !== 'object') return 'Behaviours were given for a domain that does not exist.';
        for (const [l, list] of Object.entries(byLevel)) {
          if (!(LEVEL_IDS as readonly string[]).includes(l) || !Array.isArray(list) || list.length > 6 || list.some(b => !clean(b, 300))) return 'Each level of a domain takes up to six behaviours, each a short sentence.';
        }
      }
    }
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
  for (const d of to.domains) for (const l of to.levels) {
    if (!from.domains.some(x => x.id === d.id)) continue;
    if (JSON.stringify(behaviours(from, d.id, l.id)) !== JSON.stringify(behaviours(to, d.id, l.id))) out.push(`The behaviours for ${d.name} at ${l.name} changed.`);
  }
  return out;
}

// An initiative keeps the version it was built with. It needs a look when a newer version exists
// that nobody has yet decided about for this initiative.
export const taxonomyNeedsReview = (init: Pick<Initiative, 'taxonomyVersion' | 'taxonomyReviewed'>, current: Taxonomy): boolean =>
  current.version > Math.max(init.taxonomyVersion, init.taxonomyReviewed ?? 0);
