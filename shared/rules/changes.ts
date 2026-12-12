// What changed since a design was approved. When a design is approved, a small record of every
// item is kept with the decision: its name, a fingerprint of its content, and one line of facts.
// Comparing that record with the design as it is now gives what was added, changed and removed.
import type { Initiative, Journey, Snapshot, Taxonomy } from '../model.ts';
import { MODALITY_NAMES, SEVERITY_NAMES } from '../names.ts';
import { domainName, levelName } from '../taxonomy.ts';
import { mixTotal } from '../adoption.ts';
import { KIND_NAMES, entries, fingerprint, type Kind } from './review.ts';

export type ChangeKind = Kind | 'journey' | 'placement';
export const CHANGE_KIND_NAMES: Record<ChangeKind, string> = { ...KIND_NAMES, journey: 'Journey structure', placement: 'Placement rule' };

interface Line { label: string; fp: string; facts: string }
// A journey's own shape, without its items (they are listed one by one).
const journeyShape = (j: Journey) => ({ title: j.title, audience: j.audience, outcomes: j.outcomes, welcome: j.welcome, milestones: j.milestones.map(m => ({ ...m, audio: undefined })), edges: j.edges, tracks: j.tracks, arabic: j.arabic });

function lines(init: Initiative, tax: Taxonomy): Map<string, Line> {
  const role = (id: string) => init.roles.find(r => r.id === id)?.name || 'A role';
  const out = new Map<string, Line>();
  for (const [k, e] of entries(init)) {
    const x = e.item as never as Record<string, any>;
    let label = e.label || 'Unnamed', facts = '';
    switch (e.kind) {
      case 'target': label = `${role(x.roleId)} · ${domainName(tax, x.domainId)}`; facts = x.level === 'excluded' ? 'Not required' : levelName(tax, x.level); break;
      case 'evidence': label = `${role(x.roleId)} · ${domainName(tax, x.domainId)}`; facts = x.current === 'unknown' ? 'Unknown' : levelName(tax, x.current); break;
      case 'impact': facts = `${SEVERITY_NAMES[x.severity as keyof typeof SEVERITY_NAMES]} severity`; break;
      case 'cohort': facts = mixTotal(x.mix) > 0 ? Object.entries(x.mix).filter(([, v]) => Number(v) > 0).map(([s, v]) => `${v}% ${s === 'roleModels' ? 'role models' : s}`).join(', ') : 'Not assessed'; break;
      case 'objective': facts = `${x.priority}${x.mandatory ? ', mandatory' : ''}`; break;
      case 'intervention': label = init.objectives.find(o => o.id === x.objectiveId)?.action || 'An objective'; facts = MODALITY_NAMES[x.modality as keyof typeof MODALITY_NAMES]; break;
      case 'activity': facts = `${MODALITY_NAMES[x.type as keyof typeof MODALITY_NAMES]}, ${x.durationMin} min`; break;
      case 'node': facts = x.mandatory ? 'Mandatory' : 'Optional'; break;
      case 'dap': facts = String(x.state); break;
    }
    out.set(k, { label: label.slice(0, 120), fp: fingerprint(e.item), facts });
  }
  for (const j of init.journeys) out.set(`journey:${j.id}`, { label: j.title || 'Untitled journey', fp: fingerprint(journeyShape(j)), facts: `${j.milestones.length} milestone${j.milestones.length === 1 ? '' : 's'}` });
  if (init.assignment) out.set('placement:rule', { label: 'How each learner is placed', fp: fingerprint(init.assignment), facts: '' });
  return out;
}

export function snapshotOf(init: Initiative, tax: Taxonomy): Snapshot {
  return Object.fromEntries([...lines(init, tax)].map(([k, l]) => [k, [l.label, l.fp, l.facts]]));
}

export interface Change { key: string; kind: ChangeKind; id: string; label: string; detail: string }
export interface Changes { added: Change[]; changed: Change[]; removed: Change[]; total: number }
export function changesSince(init: Initiative, snap: Snapshot, tax: Taxonomy): Changes {
  const now = lines(init, tax);
  const part = (k: string) => { const i = k.indexOf(':'); return { kind: k.slice(0, i) as ChangeKind, id: k.slice(i + 1) }; };
  const added: Change[] = [], changed: Change[] = [], removed: Change[] = [];
  for (const [k, l] of now) {
    const was = snap[k];
    if (!was) added.push({ key: k, ...part(k), label: l.label, detail: l.facts });
    else if (was[1] !== l.fp) changed.push({ key: k, ...part(k), label: l.label,
      detail: was[2] !== l.facts ? `Was ${was[2] || 'empty'}, now ${l.facts || 'empty'}` : was[0] !== l.label ? `Was “${was[0]}”` : 'Details edited' });
  }
  for (const [k, was] of Object.entries(snap)) if (!now.has(k)) removed.push({ key: k, ...part(k), label: was[0], detail: was[2] });
  return { added, changed, removed, total: added.length + changed.length + removed.length };
}

// The approval the design currently rests on: the last decision that was not an exception, if it
// was an approval. A return for changes after an approval means there is nothing approved.
export function standingApproval(init: Initiative) {
  const last = init.decisions.filter(d => d.kind !== 'exception').at(-1);
  return last?.kind === 'approved' ? last : null;
}
// Where an item is edited.
const STEP: Partial<Record<ChangeKind, number>> = { task: 2, impact: 3, role: 4, target: 5, evidence: 6, cohort: 7, placement: 7, objective: 8, intervention: 9, activity: 10, reinforcement: 12, evidenceDesign: 13 };
export function changePath(init: Initiative, c: Change): string {
  const base = `/i/${init.id}`;
  if (c.kind === 'dap') return `${base}/dap`;
  if (c.kind === 'journey') return init.journeys.some(j => j.id === c.id) ? `${base}/journeys/${c.id}` : `${base}/journeys`;
  if (c.kind === 'node') { const j = init.journeys.find(x => x.nodes.some(n => n.id === c.id)); return j ? `${base}/journeys/${j.id}` : `${base}/journeys`; }
  return `${base}/steps/${STEP[c.kind] ?? 1}`;
}
