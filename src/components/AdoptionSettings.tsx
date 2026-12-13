// Settings for the adoption personas and the pulse survey. Each save adds a version; earlier
// versions are kept. The cut-offs are starting values, so a warning shows when a persona cannot
// be reached with them.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { Select, Text } from './Form.tsx';
import { useApp } from '../state.tsx';
import { formatDate, newId } from '../view.ts';
import { SEGMENT_IDS, type SegmentId } from '../../shared/model.ts';
import { DIMENSIONS, DIMENSION_NAMES, adoptionChanges, adoptionProblem, unreachablePersonas, type Dimension, type PersonaDef, type PulseSurvey } from '../../shared/adoption.ts';

const lines = (s: string, max = 8) => s.split('\n').slice(0, max);
const clean = (xs: string[]) => xs.map(x => x.trim()).filter(Boolean);
const dayText = (d: PersonaDef['day']) => d.map(x => `${x.time} | ${x.text}`).join('\n');
const dayOf = (s: string): PersonaDef['day'] => lines(s).map(l => { const i = l.indexOf('|'); return i < 0 ? { time: '', text: l } : { time: l.slice(0, i).trim(), text: l.slice(i + 1).replace(/^ /, '') }; });

export function AdoptionSettings() {
  const { adoption, adoptionRecord, saveAdoption } = useApp();
  const [personas, setPersonas] = useState(adoption.personas);
  const [survey, setSurvey] = useState<PulseSurvey>(adoption.survey);
  const [who, setWho] = useState<SegmentId>('skeptics');
  const [note, setNote] = useState('');
  const [said, setSaid] = useState('');
  const tidy = () => ({
    personas: Object.fromEntries(SEGMENT_IDS.map(s => { const p = personas[s]; return [s, { ...p, name: p.name.trim(), tagline: p.tagline.trim(), who: p.who.trim(), next: p.next.trim(), says: clean(p.says), signals: clean(p.signals), helps: clean(p.helps), backfires: clean(p.backfires), day: p.day.filter(d => d.time.trim() && d.text.trim()).map(d => ({ time: d.time.trim(), text: d.text.trim() })) }]; })) as Record<SegmentId, PersonaDef>,
    survey: { questions: survey.questions.map(q => ({ ...q, text: q.text.trim() })), cutoffs: survey.cutoffs }
  });
  const draft = useMemo(tidy, [personas, survey]);
  const changes = useMemo(() => adoptionChanges(adoption, { ...draft, version: adoption.version + 1 }), [adoption, draft]);
  const problem = useMemo(() => changes.length ? adoptionProblem({ ...adoptionRecord, versions: [...adoptionRecord.versions, { ...draft, version: adoptionRecord.versions.length + 1 }] }) : null, [changes, adoptionRecord, draft]);
  const unreachable = useMemo(() => unreachablePersonas(survey), [survey]);
  const p = personas[who];
  const setP = (patch: Partial<PersonaDef>) => setPersonas(ps => ({ ...ps, [who]: { ...ps[who], ...patch } }));
  const setQ = (i: number, patch: Partial<PulseSurvey['questions'][number]>) => setSurvey(s => ({ ...s, questions: s.questions.map((q, k) => k === i ? { ...q, ...patch } : q) }));
  const discard = () => { setPersonas(adoption.personas); setSurvey(adoption.survey); setNote(''); setSaid('Changes discarded.'); };
  const save = async () => { if (await saveAdoption(draft, note)) { setPersonas(draft.personas); setSurvey(draft.survey); setNote(''); setSaid(`Saved as version ${adoption.version + 1}.`); } };
  const list = (label: string, key: 'says' | 'signals' | 'helps' | 'backfires') => <Text label={label} hint="One per line, up to eight." multiline rows={4} value={p[key].join('\n')} onChange={v => setP({ [key]: lines(v) })} />;

  return (
    <section className="card stack adopt-set" aria-labelledby="as-h" id="adoption">
      <div className="row between">
        <div>
          <h2 className="heading-sm" id="as-h">Adoption personas and pulse survey</h2>
          <p className="body-sm muted">The wording of the four personas, the survey statements and the cut-offs that turn answers into a persona. Shown on the <Link to="/foundations/personas">Adoption personas</Link> page in Foundations and written into every handoff package.</p>
        </div>
        <span className="tag"><Icon name="layers" /> Version {adoption.version}</span>
      </div>

      <div className="adopt-grid">
        <div className="stack-sm">
          <h3 className="label">Personas</h3>
          <div className="row" role="group" aria-label="Persona to edit">
            {SEGMENT_IDS.map(s => <button key={s} type="button" className={who === s ? 'pick on' : 'pick'} aria-pressed={who === s} onClick={() => setWho(s)}>{personas[s].name || 'Unnamed'}</button>)}
          </div>
          <Text label="Name" value={p.name} onChange={v => setP({ name: v })} />
          <Text label="In one line" value={p.tagline} onChange={v => setP({ tagline: v })} />
          <Text label="Who they are" multiline rows={4} value={p.who} onChange={v => setP({ who: v })} />
          <Text label="A day with the tool" hint="One moment per line, as time | what happens. For example: 08:30 | Opens the case list." multiline rows={4} value={dayText(p.day)} onChange={v => setP({ day: dayOf(v) })} />
          {list('What they say', 'says')}
          {list('Signals to look for', 'signals')}
          {list('What helps', 'helps')}
          {list('What backfires', 'backfires')}
          <Text label="Where they go next" multiline rows={2} value={p.next} onChange={v => setP({ next: v })} />
        </div>

        <div className="stack-sm">
          <h3 className="label">Survey statements</h3>
          <p className="body-sm muted">Each is answered from 1 (strongly disagree) to 5 (strongly agree). Every dimension needs at least one statement.</p>
          <ol className="adopt-qs">
            {survey.questions.map((q, i) => (
              <li key={q.id}>
                <Text label={`Statement ${i + 1}`} value={q.text} onChange={v => setQ(i, { text: v })} />
                <div className="row">
                  <Select label="Dimension" value={q.dimension} options={DIMENSIONS.map(d => [d, DIMENSION_NAMES[d]] as const)} onChange={v => setQ(i, { dimension: v as Dimension })} />
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => setSurvey(s => ({ ...s, questions: s.questions.filter((_, k) => k !== i) }))}><Icon name="trash" /> Remove<span className="sr-only"> statement {i + 1}</span></button>
                </div>
              </li>
            ))}
          </ol>
          <div><button className="btn btn-outline btn-sm" type="button" disabled={survey.questions.length >= 20} onClick={() => setSurvey(s => ({ ...s, questions: [...s.questions, { id: newId('q').toLowerCase().replace(/[^a-z0-9-]/g, '-'), text: '', dimension: 'openness' }] }))}><Icon name="plus" /> Add a statement</button></div>

          <h3 className="label">Cut-offs</h3>
          <p className="body-sm muted">The lowest average on a dimension that counts as a yes. Starting values, to tune once real answers are in.</p>
          <div className="mix-inputs">
            {DIMENSIONS.map(d => (
              <div className="field" key={d}>
                <label htmlFor={`cut-${d}`}>{DIMENSION_NAMES[d]}</label>
                <input id={`cut-${d}`} className="input" type="number" min={1} max={5} step={0.1} value={survey.cutoffs[d]}
                  onChange={e => { const n = Number(e.target.value); setSurvey(s => ({ ...s, cutoffs: { ...s.cutoffs, [d]: Number.isFinite(n) ? Math.round(n * 10) / 10 : s.cutoffs[d] } })); }} />
              </div>
            ))}
          </div>
          {unreachable.length > 0 && <div className="alert warn" role="alert"><Icon name="warn" /><div><b>A persona cannot be reached</b>With these cut-offs no set of answers gives: {unreachable.map(s => personas[s].name).join(', ')}. Use cut-offs above 1 and no higher than 5.</div></div>}
        </div>
      </div>

      <div className="stack-sm">
        {changes.length > 0 && <ul className="change-list" aria-label="Changes not yet saved">{changes.map((c, i) => <li key={i}>{c}</li>)}</ul>}
        {problem && <div className="alert error" role="alert"><Icon name="error" /><div>{problem}</div></div>}
        <Text label="Note for this version" hint="Optional. Why the change was made." value={note} onChange={setNote} />
        <div className="row">
          <button className="btn btn-primary" type="button" disabled={changes.length === 0 || !!problem} onClick={save}><Icon name="check" /> Save personas as version {adoption.version + 1}</button>
          <button className="btn btn-ghost" type="button" disabled={changes.length === 0} onClick={discard}>Discard persona and survey changes</button>
          {changes.length === 0 && <span className="body-sm faint">Nothing has been changed.</span>}
        </div>
        <p className="sr-only" role="status" aria-live="polite">{said}</p>
        {said && <p className="body-sm" aria-hidden="true"><Icon name="check" /> {said}</p>}
        <details>
          <summary>{adoptionRecord.versions.length} version{adoptionRecord.versions.length === 1 ? '' : 's'}</summary>
          <ol className="log">
            {[...adoptionRecord.versions].reverse().map(v => { const prev = adoptionRecord.versions.find(x => x.version === v.version - 1); const diff = prev ? adoptionChanges(prev, v) : []; return (
              <li key={v.version}>
                <div className="row between"><b>Version {v.version}{v.version === adoption.version ? ' · current' : ''}</b><span className="caption faint">{v.changedAt ? formatDate(v.changedAt) : 'Starting version'}</span></div>
                <p className="body-sm">{v.note || (prev ? 'No note.' : 'Four personas and an eight-statement survey proposed as working definitions.')}</p>
                {diff.length > 0 && <ul className="change-list">{diff.map((c, i) => <li key={i}>{c}</li>)}</ul>}
              </li>
            ); })}
          </ol>
        </details>
      </div>
    </section>
  );
}
