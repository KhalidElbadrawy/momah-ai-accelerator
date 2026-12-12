// Shared pieces for adoption personas: the mix bar, the mix editor and the persona pictures.
// A mix is the change team's finding about a group. It never places an individual.
import { Link } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { Num, Select, Text } from './Form.tsx';
import { imageUrl } from '../media.ts';
import { SEGMENT_IDS, type AdoptionCohort, type PersonaMix, type SegmentId } from '../../shared/model.ts';
import { MIX_SOURCES, hasMix, largestShare, mixProblem, mixTotal, type AdoptionModel } from '../../shared/adoption.ts';

const ART: Record<SegmentId, string> = { skeptics: 'persona-skeptics', learners: 'persona-learners', practitioners: 'persona-practitioners', roleModels: 'persona-rolemodels' };
export const personaImage = (s: SegmentId): string => imageUrl(ART[s]) ?? '';
export const mixWords = (mix: PersonaMix | undefined, model: AdoptionModel): string =>
  SEGMENT_IDS.filter(s => (mix?.[s] ?? 0) > 0).map(s => `${mix![s]}% ${model.personas[s].name}`).join(', ');

// A stacked bar with the shares written beside it, so the mix never depends on colour.
export function MixBar({ mix, model, compact = false }: { mix: PersonaMix | undefined; model: AdoptionModel; compact?: boolean }) {
  if (!mix || mixTotal(mix) === 0) return <span className="tag neutral">Not assessed</span>;
  const parts = SEGMENT_IDS.filter(s => (mix[s] ?? 0) > 0);
  return (
    <span className={compact ? 'mix compact' : 'mix'}>
      <span className="mix-bar" role="img" aria-label={`Persona mix: ${mixWords(mix, model)}`}>
        {parts.map(s => <span key={s} className={`mix-part p-${s}`} style={{ flexGrow: mix[s] }} />)}
      </span>
      <span className="mix-key" aria-hidden="true">
        {parts.map(s => <span key={s}><i className={`mix-dot p-${s}`} />{mix[s]}% {model.personas[s].name}</span>)}
      </span>
    </span>
  );
}

export function sourceLine(c: AdoptionCohort): string {
  return [MIX_SOURCES[c.mixSource ?? 'studio'], c.sourceVersion ? `version ${c.sourceVersion}` : '', c.assessedOn ? `assessed ${c.assessedOn}` : ''].filter(Boolean).join(' · ');
}

export function MixEditor({ cohort, set, model }: { cohort: AdoptionCohort; set: (change: (c: AdoptionCohort) => void) => void; model: AdoptionModel }) {
  const problem = mixProblem(cohort.mix);
  const total = mixTotal(cohort.mix);
  const put = (s: SegmentId, v: number) => set(c => {
    c.mix = { ...c.mix, [s]: Math.max(0, Math.min(100, Math.round(v) || 0)) };
    if (mixTotal(c.mix) === 0) { c.mix = undefined; c.segment = 'unassessed'; }
    else c.segment = largestShare(c.mix) ?? SEGMENT_IDS.reduce((a, b) => (c.mix![b] ?? 0) > (c.mix![a] ?? 0) ? b : a);
    c.mixSource ??= 'studio';
  });
  return (
    <fieldset className="field mix-edit">
      <legend>Persona mix</legend>
      <span className="hint">The share of this cohort in each adoption persona, from the change team's assessment. Leave it empty when the cohort has not been assessed. <Link to="/personas">What each persona means, and the pulse survey</Link>.</span>
      {!hasMix(cohort) && cohort.segment !== 'unassessed' && <div className="alert info" role="note"><Icon name="info" /><div>Recorded earlier as one segment: <b style={{ display: 'inline' }}>{model.personas[cohort.segment].name}</b>. Enter the mix when the assessment gives one.</div></div>}
      <div className="mix-inputs">
        {SEGMENT_IDS.map(s => <Num key={s} label={model.personas[s].name} value={cohort.mix?.[s] ?? 0} min={0} max={100} suffix="%" onChange={v => put(s, v)} />)}
      </div>
      <MixBar mix={problem ? undefined : cohort.mix} model={model} />
      {problem ? <span className="field-error" role="alert"><Icon name="error" /> {problem}</span>
        : total === 100 && <span className="body-sm faint">Adds up to 100%. This describes the group. It does not place any one person.</span>}
      {hasMix(cohort) && <>
        <div className="mix-source">
          <Select label="Source" value={cohort.mixSource ?? 'studio'} options={Object.entries(MIX_SOURCES) as [NonNullable<AdoptionCohort['mixSource']>, string][]} onChange={v => set(c => { c.mixSource = v; if (v === 'studio') c.sourceVersion = undefined; })} />
          <Text label="Assessed on" type="date" value={cohort.assessedOn ?? ''} onChange={v => set(c => { c.assessedOn = v || undefined; })} />
          {cohort.mixSource === 'changeStudio' && <Text label="Assessment version" value={cohort.sourceVersion ?? ''} onChange={v => set(c => { c.sourceVersion = v || undefined; })} />}
        </div>
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => set(c => { c.mix = undefined; c.segment = 'unassessed'; c.mixSource = undefined; c.assessedOn = undefined; c.sourceVersion = undefined; })}><Icon name="x" /> Clear the mix</button>
      </>}
    </fieldset>
  );
}
