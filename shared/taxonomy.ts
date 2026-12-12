// The starting taxonomy: five capability domains and four proficiency levels. These are proposed
// working definitions, not validated MoMAH standards; Settings will let them be edited, and each
// change makes a new version.
import type { Taxonomy, LevelId, SegmentId } from './model.ts';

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
