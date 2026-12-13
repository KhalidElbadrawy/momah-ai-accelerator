// Delivery standards on screen: one standard shown read-only, and the editor used in Settings.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { Check, Text } from './Form.tsx';
import { SaveBar } from './GuideParts.tsx';
import { useApp } from '../state.tsx';
import { MODALITIES, SEGMENT_IDS } from '../../shared/model.ts';
import { MODALITY_NAMES } from '../../shared/names.ts';
import { PART_HINTS, PART_NAMES, STANDARD_PARTS, standardsProblem, type Standard, type StandardsRecord } from '../../shared/standards.ts';

export function StandardView({ standard }: { standard: Standard }) {
  return (
    <div className="std-parts">
      {STANDARD_PARTS.map(p => (
        <div key={p}>
          <h4 className="label">{PART_NAMES[p]} <small>{PART_HINTS[p]}</small></h4>
          {standard[p].length ? <ul>{standard[p].map((l, i) => <li key={i}>{l}</li>)}</ul> : <p className="body-sm faint">Nothing set.</p>}
        </div>
      ))}
    </div>
  );
}

export function StandardsStatus({ rec }: { rec: Pick<StandardsRecord, 'version' | 'confirmed'> }) {
  return rec.confirmed
    ? <span className="tag"><Icon name="check" /> Version {rec.version} · confirmed by the ministry</span>
    : <span className="tag warn"><Icon name="warn" /> Version {rec.version} · starter set, not yet confirmed by the ministry</span>;
}

const tidy = (s: Standard): Standard => Object.fromEntries(STANDARD_PARTS.map(p => [p, s[p].map(l => l.trim()).filter(Boolean)])) as Standard;

export function StandardsSettings({ onPending }: { onPending?: (n: number) => void }) {
  const { standards, saveStandards, adoption } = useApp();
  const [modes, setModes] = useState(standards.modes);
  const [tracks, setTracks] = useState(standards.tracks);
  const [confirmed, setConfirmed] = useState(standards.confirmed);
  const [said, setSaid] = useState('');
  const next = useMemo(() => ({
    modes: Object.fromEntries(MODALITIES.map(m => [m, tidy(modes[m])])) as StandardsRecord['modes'],
    tracks: Object.fromEntries(SEGMENT_IDS.map(s => [s, tidy(tracks[s])])) as StandardsRecord['tracks'],
    confirmed
  }), [modes, tracks, confirmed]);
  const changes = useMemo(() => {
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    return [
      ...MODALITIES.filter(m => !same(next.modes[m], standards.modes[m])).map(m => `The standard for ${MODALITY_NAMES[m]} changed.`),
      ...SEGMENT_IDS.filter(s => !same(next.tracks[s], standards.tracks[s])).map(s => `The standard for ${adoption.personas[s].name} support changed.`),
      ...(next.confirmed !== standards.confirmed ? [next.confirmed ? 'Marked as confirmed by the ministry.' : 'No longer marked as confirmed by the ministry.'] : [])
    ];
  }, [next, standards, adoption]);
  const dirty = changes.length > 0;
  useEffect(() => { onPending?.(changes.length); }, [changes.length, onPending]);
  const problem = dirty ? standardsProblem({ ...standards, ...next }) : null;
  const save = async () => { if (await saveStandards(next)) { setModes(next.modes); setTracks(next.tracks); setSaid(`Delivery standards saved as version ${standards.version + 1}.`); } };
  const discard = () => { setModes(standards.modes); setTracks(standards.tracks); setConfirmed(standards.confirmed); setSaid('Changes discarded.'); };
  const editor = (name: string, value: Standard, change: (s: Standard) => void) => (
    <details className="ut" key={name}>
      <summary><b>{name}</b><small>{STANDARD_PARTS.map(p => `${value[p].filter(l => l.trim()).length} ${PART_NAMES[p].toLowerCase()}`).join(' · ')}</small></summary>
      <div className="stack-sm">
        {STANDARD_PARTS.map(p => <Text key={p} label={`${name}: ${PART_NAMES[p].toLowerCase()}`} hint={`${PART_HINTS[p]}. One requirement on each line, at most 12.`} multiline rows={Math.max(3, value[p].length + 1)}
          value={value[p].join('\n')} onChange={v => { setSaid(''); change({ ...value, [p]: v.split('\n') }); }} />)}
      </div>
    </details>
  );
  return (
    <div id="standards" className="settings-tab">
    <section className="card stack" aria-labelledby="std-h">
      <div>
        <h2 className="heading-sm" id="std-h">Delivery standards</h2>
        <p className="body-sm muted">How each learning mode and each persona's support must be developed, implemented and accepted. One set for the whole ministry. A handoff package carries the standards for the modes and support tracks its design uses, with this version number. Read by everyone in <Link to="/foundations/standards">Guides</Link>.</p>
      </div>
      <div className="row"><StandardsStatus rec={standards} /></div>
      <h3 className="label">Learning modes</h3>
      {MODALITIES.map(m => editor(MODALITY_NAMES[m], modes[m], s => setModes(x => ({ ...x, [m]: s }))))}
      <h3 className="label">Support tracks</h3>
      {SEGMENT_IDS.map(s => editor(adoption.personas[s].name, tracks[s], v => setTracks(x => ({ ...x, [s]: v }))))}
      <Check label="The ministry has confirmed these standards" hint="Until this is ticked, every package says the standards are a starter set and not ministry policy." checked={confirmed} onChange={v => { setSaid(''); setConfirmed(v); }} />
    </section>
    <SaveBar changes={changes} problem={problem} said={said} saveLabel={`Save as version ${standards.version + 1}`} onSave={save} onDiscard={discard}
      idle="Edit a standard above, or tick the box once the ministry has confirmed the set."
      footnote={`Saving makes version ${standards.version + 1} of the delivery standards. Packages built from then on carry that number. No note is kept, and the earlier wording is not kept.`} />
    </div>
  );
}
