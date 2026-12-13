// Support tracks: what each adoption persona gets beside the core journey. A track only adds
// support. The path, the mandatory items and the assessments are the same for every learner.
import { RefButton } from './Reference.tsx';
import { useState } from 'react';
import { Icon } from './Icon.tsx';
import { ConfirmDelete, Drawer, Select, Text } from './Form.tsx';
import { personaImage } from './Adoption.tsx';
import { newId } from '../view.ts';
import { MessageTool } from './Assist.tsx';
import { SEGMENT_IDS, type Initiative, type Journey, type SegmentId, type SupportTrack } from '../../shared/model.ts';
import { TIMING_NAMES, timingName, trackOf, usualTrack, type AdoptionModel } from '../../shared/adoption.ts';

// How many supports the tracks add, and for how many personas. The builder's status row shows it.
export function supportCount(journey: Journey): { supports: number; personas: number } {
  const used = (journey.tracks ?? []).filter(t => t.supports.length > 0);
  return { supports: used.reduce((n, t) => n + t.supports.length, 0), personas: used.length };
}

// The builder's status row holds the button that folds this open; `show` is its state.
export function Tracks({ init, journey, model, share, change, show, id }: {
  init: Initiative; journey: Journey; model: AdoptionModel; share: (s: SegmentId) => number | null;
  change: (fn: (j: Journey) => void) => void; show: boolean; id?: string;
}) {
  const [open, setOpen] = useState<SegmentId | null>(null);
  const cur = open ? trackOf(journey, open) : undefined;
  const edit = (s: SegmentId, fn: (t: SupportTrack) => void) => change(j => {
    j.tracks ??= [];
    let t = j.tracks.find(x => x.segment === s);
    if (!t) { t = { segment: s, focus: '', supports: [] }; j.tracks.push(t); }
    fn(t);
  });
  const timings: [string, string][] = [...Object.entries(TIMING_NAMES), ...journey.milestones.map(m => [m.id, `After “${m.title}”`] as [string, string])];
  return (
    <>
      {show && (
        <section className="tracks" id={id} aria-label="Support tracks by adoption persona">
        <p className="body-sm muted tracks-note">One journey for the role. A track adds support and never changes the core path or an assessment.</p>
        <div className="tracks-grid">
          {SEGMENT_IDS.map(s => {
            const t = trackOf(journey, s), pct = share(s);
            return (
              <article key={s} className={`track p-${s}`}>
                <header>
                  <img src={personaImage(s)} alt="" loading="lazy" />
                  <div><h3>{model.personas[s].name}</h3><span className="caption">{pct === null ? 'Share not assessed' : `${pct}% of the role's assessed cohorts`}</span></div>
                </header>
                {t && t.supports.length > 0 ? (
                  <>
                    {t.focus && <p className="body-sm">{t.focus}</p>}
                    <ul>{t.supports.map(x => <li key={x.id}><b>{x.title || 'Untitled support'}</b><small>{[x.format, timingName(journey, x.timing)].filter(Boolean).join(' · ')}</small></li>)}</ul>
                    <button className="btn btn-ghost btn-sm" type="button" onClick={() => setOpen(s)}><Icon name="edit" /> Edit track<span className="sr-only"> for {model.personas[s].name}</span></button>
                  </>
                ) : (
                  <>
                    <p className="body-sm faint">No extra support yet. These learners get the core journey with standard support.</p>
                    <div className="row">
                      <button className="btn btn-outline btn-sm" type="button" onClick={() => change(j => { j.tracks = [...(j.tracks ?? []).filter(x => x.segment !== s), usualTrack(s, () => newId('sp'))]; })}><Icon name="sparkle" /> Start from the usual support<span className="sr-only"> for {model.personas[s].name}</span></button>
                      <button className="btn btn-ghost btn-sm" type="button" onClick={() => { edit(s, () => {}); setOpen(s); }}>Write my own<span className="sr-only"> for {model.personas[s].name}</span></button>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
        </section>
      )}
      <Drawer open={!!open} kicker="Support track" title={open ? model.personas[open].name : ''} onClose={() => setOpen(null)}>
        {open && (
          <>
            <div className="alert info" role="note"><Icon name="info" /><div><b>Support only</b>Everything here is added beside the journey for learners in this persona. It cannot remove a mandatory item or change an assessment. <RefButton kind="personas" persona={open}>About {model.personas[open].name}</RefButton></div></div>
            <Text label="Focus of this track" multiline rows={2} value={cur?.focus ?? ''} onChange={v => edit(open, t => { t.focus = v; })} hint={`What helps: ${model.personas[open].helps.slice(0, 2).join('; ')}.`} />
            {(cur?.supports ?? []).map((x, i) => (
              <fieldset className="field track-support" key={x.id}>
                <legend>Support {i + 1}</legend>
                <Text label="What it is" value={x.title} onChange={v => edit(open, t => { t.supports[i].title = v; })} />
                <Text label="Format" value={x.format} onChange={v => edit(open, t => { t.supports[i].format = v; })} hint="For example: peer session, clinic, buddy, briefing." />
                <Select label="When" value={timings.some(o => o[0] === x.timing) ? x.timing : 'during'} options={timings} onChange={v => edit(open, t => { t.supports[i].timing = v; })} />
                <Text label="Note" value={x.note} onChange={v => edit(open, t => { t.supports[i].note = v; })} />
                <Text label="Message to the learner" multiline rows={3} value={x.message ?? ''} onChange={v => edit(open, t => { t.supports[i].message = v; })} hint="The wording a learner sees when this support is offered. It never says which group they were placed in." />
                <MessageTool init={init} journey={journey} segment={open} support={x} model={model} onAccept={v => edit(open, t => { t.supports[i].message = v; })} />
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => edit(open, t => { t.supports.splice(i, 1); })}><Icon name="trash" /> Remove support {i + 1}</button>
              </fieldset>
            ))}
            <button className="btn btn-outline btn-sm" type="button" onClick={() => edit(open, t => { t.supports.push({ id: newId('sp'), title: '', format: '', timing: 'during', note: '' }); })}><Icon name="plus" /> Add a support</button>
            {cur && cur.supports.length > 0 && <ConfirmDelete label="Clear this track" what="These learners go back to the core journey with standard support." onConfirm={() => { change(j => { j.tracks = (j.tracks ?? []).filter(x => x.segment !== open); }); setOpen(null); }} />}
          </>
        )}
      </Drawer>
    </>
  );
}
