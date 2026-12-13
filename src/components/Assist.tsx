// Five further things Rafeeq drafts. Each is a proposal: it shows where it came from, a person
// accepts, edits or dismisses it, and the studio's own rules give a version when AI is off.
//   ScenarioTool     practice scenarios and questions for an objective
//   SecondReviewer   a second reading of the design on the review page; it never blocks approval
//   ArabicPanel      Arabic for the text a learner reads, confirmed line by line
//   MessageTool      the wording of a support, for a persona the change team has recorded
//   BriefCard        a one-page summary for leadership
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { Drawer, Text } from './Form.tsx';
import { Provenance, Working } from './Rafeeq.tsx';
import { ApiError, api, errorMessage } from '../api.ts';
import { useApp } from '../state.tsx';
import { newId } from '../view.ts';
import { download } from '../pages/Manifest.tsx';
import { STEPS, stepPath, type Initiative, type Journey, type Scenario, type SegmentId, type Solution, type TrackSupport } from '../../shared/model.ts';
import type { Suggestion } from '../../shared/rafeeq.ts';
import type { AdoptionModel } from '../../shared/adoption.ts';
import {
  arabicCount, arabicSlots, arabicState, messageBlocked, pruneArabic, ruleBrief, ruleCritique, ruleMessage, ruleScenario,
  type ArabicSlot, type ArabicState, type Critique, type CritiqueNote, type ScenarioDraft
} from '../../shared/assist.ts';
import { briefParts, designMark, summaryOutOfDate } from '../../shared/rules/summary.ts';
import { shortDate } from '../../shared/lists.ts';

type Answer<T> = Suggestion<T> & { note?: string };
type Update = (fn: (d: Initiative) => void) => void;
type Action = 'scenario' | 'message' | 'summary';

const AI_FAIL: Record<string, string> = {
  ai_off: 'AI is off: no AI key has been set on the server.',
  ai_declined: 'The AI model declined this request.',
  ai_key_rejected: 'The AI key set on the server was not accepted.',
  ai_busy: 'The AI service is busy. Try again in a minute.',
  ai_unavailable: 'The AI service could not be reached.'
};
const failure = (e: unknown) => e instanceof ApiError && AI_FAIL[e.code] ? AI_FAIL[e.code] : errorMessage(e);

// With AI on the server drafts; with AI off, or when the server has not seen the item yet, the rules here do.
async function draft<T>(ai: boolean, action: Action, body: unknown, local: () => Answer<T> | null): Promise<Answer<T> | null> {
  if (!ai) return local();
  try { return await api.rafeeq<Answer<T>>(action, body); }
  catch (e) { if (e instanceof ApiError && e.status === 404) return local(); throw e; }
}
function useDraft() {
  const { status, save } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (work: () => Promise<void>) => { setBusy(true); setError(''); try { await work(); } catch (e) { setError(failure(e)); } setBusy(false); };
  return { ai: !!status?.rafeeq.ai, saving: save.kind === 'saving', busy, error, run };
}
const Failed = ({ error }: { error: string }) => error ? <div className="alert error" role="alert"><Icon name="error" /><div>{error}</div></div> : null;
const SOURCE: Record<string, string> = { ai: 'Drafted by AI, accepted by a person', rules: 'From the studio\'s rules, accepted by a person', person: 'Written by a person' };

// ---------- 1. Practice scenarios ----------
function ScenarioFields({ value, onChange }: { value: ScenarioDraft; onChange: (v: ScenarioDraft) => void }) {
  const q = (i: number, patch: Partial<ScenarioDraft['questions'][number]>) => onChange({ ...value, questions: value.questions.map((x, k) => k === i ? { ...x, ...patch } : x) });
  return (
    <div className="stack-sm">
      <Text label="Scenario title" value={value.title} onChange={v => onChange({ ...value, title: v })} />
      <Text label="The situation" multiline rows={5} value={value.situation} onChange={v => onChange({ ...value, situation: v })} hint="What the learner is faced with, in the second person." />
      {value.questions.map((x, i) => (
        <fieldset className="field track-support" key={i}>
          <legend>Question {i + 1}</legend>
          <Text label="Question" multiline rows={2} value={x.prompt} onChange={v => q(i, { prompt: v })} />
          <Text label="A good answer shows" multiline rows={2} value={x.lookFor} onChange={v => q(i, { lookFor: v })} hint="What an assessor looks for. No pass mark is set here." />
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => onChange({ ...value, questions: value.questions.filter((_, k) => k !== i) })}><Icon name="trash" /> Remove question {i + 1}</button>
        </fieldset>
      ))}
      <div><button className="btn btn-outline btn-sm" type="button" onClick={() => onChange({ ...value, questions: [...value.questions, { prompt: '', lookFor: '' }] })}><Icon name="plus" /> Add a question</button></div>
    </div>
  );
}

export function ScenarioTool({ init, update, objectiveId }: { init: Initiative; update: Update; objectiveId: string }) {
  const d = useDraft();
  const [s, setS] = useState<Answer<ScenarioDraft> | null>(null);
  const [value, setValue] = useState<ScenarioDraft | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const mine = (init.scenarios ?? []).filter(x => x.objectiveId === objectiveId);
  const ask = () => d.run(async () => {
    setS(null);
    const r = await draft<ScenarioDraft>(d.ai, 'scenario', { initiativeId: init.id, objectiveId }, () => ruleScenario(init, objectiveId));
    if (r) { setS(r); setValue(r.value); }
  });
  const add = (v: ScenarioDraft, source: Scenario['source']) => {
    const id = newId('sc');
    update(x => { (x.scenarios ??= []).push({ id, objectiveId, title: v.title.trim(), situation: v.situation.trim(), questions: v.questions.filter(q => q.prompt.trim()).map(q => ({ id: newId('q'), prompt: q.prompt.trim(), lookFor: q.lookFor.trim() })), source }); });
    return id;
  };
  const edit = (id: string, v: ScenarioDraft) => update(x => { const sc = x.scenarios?.find(y => y.id === id); if (sc) { sc.title = v.title; sc.situation = v.situation; sc.questions = v.questions.map((q, i) => ({ id: sc.questions[i]?.id ?? newId('q'), ...q })); } });
  return (
    <div className="editor-section sg">
      <h3 className="label">Practice scenarios</h3>
      <p className="body-sm muted">A situation and questions that press on this objective: where the AI acts, where a person checks, and the exception. They travel with the design for whoever builds the workshop, lab or assessment.</p>
      {mine.length > 0 && (
        <ul className="assist-list">
          {mine.map(sc => (
            <li key={sc.id}>
              <div className="assist-head">
                <div><b>{sc.title || 'Untitled scenario'}</b><small>{sc.questions.length} question{sc.questions.length === 1 ? '' : 's'} · {SOURCE[sc.source]}</small></div>
                <div className="row">
                  <button className="btn btn-ghost btn-sm" type="button" aria-expanded={open === sc.id} onClick={() => setOpen(open === sc.id ? null : sc.id)}><Icon name="edit" /> {open === sc.id ? 'Close' : 'Edit'}<span className="sr-only">: {sc.title}</span></button>
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => update(x => { x.scenarios = (x.scenarios ?? []).filter(y => y.id !== sc.id); })}><Icon name="trash" /> Remove<span className="sr-only">: {sc.title}</span></button>
                </div>
              </div>
              {open === sc.id ? <ScenarioFields value={sc} onChange={v => edit(sc.id, v)} /> : <p className="body-sm">{sc.situation}</p>}
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <button className="btn btn-outline btn-sm" type="button" onClick={ask} disabled={d.busy || d.saving} title={d.saving ? 'Wait until the changes are saved' : undefined}><Icon name="sparkle" /> Draft a scenario with Rafeeq</button>
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => setOpen(add({ title: '', situation: '', questions: [{ prompt: '', lookFor: '' }] }, 'person'))}><Icon name="plus" /> Write my own</button>
      </div>
      {!d.ai && <p className="caption faint">AI is off, so Rafeeq drafts from the studio's rules: a standard scenario built from what the task records.</p>}
      {d.busy && <Working label="Rafeeq is drafting a scenario." />}
      <Failed error={d.error} />
      {s && value && (
        <div className="sg-card">
          <Provenance s={s} />
          <ScenarioFields value={value} onChange={setValue} />
          <div className="row">
            <button className="btn btn-primary btn-sm" type="button" disabled={!value.situation.trim() || !value.questions.some(q => q.prompt.trim())} onClick={() => { add(value, s.source); setS(null); }}><Icon name="check" /> Accept and add</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setS(null)}>Dismiss</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- 2. A second reading of the design ----------
const noteText = (x: CritiqueNote) => `${STEPS.find(s => s.n === x.step)?.title ?? `Step ${x.step}`}: ${x.title}. ${x.why} Suggested: ${x.suggestion}`;
export function SecondReviewer({ init, onAdd }: { init: Initiative; onAdd: (text: string) => void }) {
  const d = useDraft();
  const rules = useMemo(() => ruleCritique(init), [init]);
  const [res, setRes] = useState<(Critique & { rules: CritiqueNote[] }) | null>(null);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<Set<string>>(new Set());
  const ask = () => d.run(async () => { setRes(await api.rafeeq<Critique & { rules: CritiqueNote[] }>('critique', { initiativeId: init.id })); setGone(new Set()); });
  const item = (x: CritiqueNote, from: 'ai' | 'rules') => {
    const key = `${from}:${x.step}:${x.title}`;
    if (gone.has(key)) return null;
    return (
      <li key={key}>
        <div className="row"><Link className="tag neutral" to={stepPath(init.id, x.step)}>{STEPS.find(s => s.n === x.step)?.title ?? `Step ${x.step}`}</Link><b>{x.title}</b></div>
        <p className="body-sm">{x.why}</p>
        <p className="body-sm muted"><b>Suggested:</b> {x.suggestion}</p>
        <div className="row">
          <button className="btn btn-outline btn-sm" type="button" disabled={added.has(key)} onClick={() => { onAdd(noteText(x)); setAdded(new Set(added).add(key)); }}><Icon name="plus" /> {added.has(key) ? 'Added to the note' : 'Add to the decision note'}<span className="sr-only">: {x.title}</span></button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => setGone(new Set(gone).add(key))}>Dismiss<span className="sr-only">: {x.title}</span></button>
          <Link className="btn btn-ghost btn-sm assist-open" to={stepPath(init.id, x.step)}>Fix it in {STEPS.find(s => s.n === x.step)?.title ?? `step ${x.step}`} <Icon name="arrow" flip /><span className="sr-only">: {x.title}</span></Link>
        </div>
      </li>
    );
  };
  const shownRules = rules.filter(x => !gone.has(`rules:${x.step}:${x.title}`));
  return (
    <section className="card stack-sm" aria-labelledby="rv-second">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 className="heading-sm" id="rv-second">A second reading</h2>
        <span className="tag neutral">Advice only: it never blocks approval</span>
      </div>
      <p className="body-sm muted">Places where a complete design may still be thin. Each note says what in the design shows it. Add a note to the decision, or dismiss it.</p>
      <h3 className="label"><Icon name="layers" /> From the studio's rules ({shownRules.length})</h3>
      {shownRules.length ? <ul className="assist-list">{rules.map(x => item(x, 'rules'))}</ul> : <p className="body-sm faint">{rules.length ? 'All dismissed.' : 'The rules found nothing to raise.'}</p>}
      <h3 className="label"><Icon name="sparkle" /> From Rafeeq</h3>
      {!d.ai ? <p className="body-sm faint">AI is off: no AI key has been set on the server, so only the studio's rules have read the design.</p> : <>
        <div><button className="btn btn-outline btn-sm" type="button" onClick={ask} disabled={d.busy || d.saving} title={d.saving ? 'Wait until the changes are saved' : undefined}><Icon name="sparkle" /> {res ? 'Read the design again' : 'Ask Rafeeq to read the design'}</button></div>
        {d.busy && <Working label="Rafeeq is reading the design. This can take a minute." />}
        <Failed error={d.error} />
        {res && res.note && <div className="alert info" role="note"><Icon name="info" /><div>{AI_FAIL[res.note] ?? AI_FAIL.ai_unavailable} Only the studio's rules have read the design.</div></div>}
        {res && res.source === 'ai' && (res.notes.length
          ? <><p className="caption faint">Drafted by AI{res.model ? ` · ${res.model}` : ''}. Check each note against the design before relying on it.</p><ul className="assist-list">{res.notes.map(x => item(x, 'ai'))}</ul></>
          : <p className="body-sm"><span className="tag"><Icon name="check" /> Nothing further</span> Rafeeq read the design and raised nothing beyond the notes above.</p>)}
      </>}
    </section>
  );
}

// ---------- 3. Arabic for the text a learner reads ----------
const A_STATE: Record<ArabicState, { cls: string; icon: 'check' | 'edit' | 'warn' | 'plus'; word: string }> = {
  confirmed: { cls: 'tag', icon: 'check', word: 'Confirmed' }, draft: { cls: 'tag info', icon: 'edit', word: 'Draft, not confirmed' },
  stale: { cls: 'tag warn', icon: 'warn', word: 'English changed' }, missing: { cls: 'tag neutral', icon: 'plus', word: 'No Arabic' }
};
export function ArabicPanel({ init, journey, change }: { init: Initiative; journey: Journey; change: (fn: (j: Journey) => void) => void }) {
  const d = useDraft();
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState('');
  const slots = useMemo(() => arabicSlots(journey), [journey]);
  const c = arabicCount(journey);
  const todo = c.missing + c.stale;
  const set = (slot: ArabicSlot, ar: string, source: 'ai' | 'person') => change(j => { (j.arabic ??= {})[slot.key] = { ar, en: slot.en, confirmed: false, source }; });
  const ask = () => d.run(async () => {
    setSaid('');
    const r = await api.rafeeq<{ items: { key: string; ar: string; en: string }[]; model: string }>('arabic', { initiativeId: init.id, journeyId: journey.id });
    change(j => { j.arabic ??= {}; for (const i of r.items) j.arabic[i.key] = { ar: i.ar, en: i.en, confirmed: false, source: 'ai' }; pruneArabic(j); });
    setSaid(r.items.length ? `Rafeeq drafted ${r.items.length} line${r.items.length === 1 ? '' : 's'}${r.model ? ` (${r.model})` : ''}. Each stays a draft until someone who reads Arabic confirms it.` : 'There was nothing left to draft.');
  });
  const groups = [...new Set(slots.map(s => s.group))];
  return (
    <>
      <button className="btn btn-outline" type="button" onClick={() => setOpen(true)}><Icon name="book" /> Arabic<span className="sr-only"> for learner text</span> · {c.confirmed} of {c.total}</button>
      <Drawer open={open} kicker="Learner text" title="Arabic beside the English" onClose={() => setOpen(false)}>
        <div className="alert info" role="note"><Icon name="info" /><div><b>A person confirms every line</b>Only confirmed Arabic goes into the manifest and the learner preview. If the English changes later, the line is flagged and leaves the manifest until it is confirmed again. Recorded narration stays in the language it was recorded in.</div></div>
        <div className="arabic-count" role="status">
          <span className="tag"><Icon name="check" /> {c.confirmed} confirmed</span><span className="tag info">{c.draft} draft</span>{c.stale > 0 && <span className="tag warn"><Icon name="warn" /> {c.stale} to re-check</span>}<span className="tag neutral">{c.missing} without Arabic</span>
        </div>
        <div className="row">
          <button className="btn btn-outline btn-sm" type="button" onClick={ask} disabled={!d.ai || d.busy || d.saving || todo === 0} aria-describedby="ar-why"><Icon name="sparkle" /> Draft {todo || 'the'} line{todo === 1 ? '' : 's'} with Rafeeq</button>
        </div>
        <p className="caption faint" id="ar-why">{!d.ai ? 'AI is off: no AI key has been set on the server. Arabic can still be typed in below.' : d.saving ? 'Wait until the changes are saved.' : todo === 0 ? 'Every line has Arabic for the English as it is now.' : 'Rafeeq drafts the lines with no Arabic and the ones whose English changed. Nothing is confirmed for you.'}</p>
        {d.busy && <Working label="Rafeeq is drafting the Arabic. This can take a minute." />}
        <Failed error={d.error} />
        {said && <p className="body-sm imp-done" role="status"><Icon name="check" /> {said}</p>}
        {slots.length === 0 && <div className="state"><Icon name="file" /><h3 className="heading-sm">No learner text yet</h3><p>Give the journey a title, milestones and items first.</p></div>}
        {groups.map(g => (
          <section key={g} className="stack-sm" aria-label={g}>
            <h3 className="label">{g}</h3>
            {slots.filter(s => s.group === g).map(s => {
              const st = arabicState(journey, s), a = journey.arabic?.[s.key], id = `ar-${s.key.replace(/[^a-z0-9]/gi, '-')}`;
              return (
                <div className={`arabic-row is-${st}`} key={s.key}>
                  <div className="arabic-en"><span className="caption faint">{s.label}</span><p>{s.en}</p></div>
                  <div className="arabic-ar">
                    <label className="sr-only" htmlFor={id}>Arabic for {g} {s.label.toLowerCase()}: {s.en.slice(0, 60)}</label>
                    {s.long
                      ? <textarea className="input" id={id} dir="rtl" lang="ar" rows={4} value={a?.ar ?? ''} onChange={e => set(s, e.target.value, 'person')} />
                      : <input className="input" id={id} dir="rtl" lang="ar" value={a?.ar ?? ''} onChange={e => set(s, e.target.value, 'person')} />}
                    {st === 'stale' && a && <p className="caption imp-note"><Icon name="warn" /> The English was “{a.en.length > 140 ? `${a.en.slice(0, 140)}…` : a.en}” when this was written. Edit the Arabic, or confirm it still fits.</p>}
                    <div className="row">
                      <span className={A_STATE[st].cls}><Icon name={A_STATE[st].icon} /> {A_STATE[st].word}{st !== 'missing' && a?.source === 'ai' ? ' · drafted by AI' : ''}</span>
                      {st !== 'missing' && (st === 'confirmed'
                        ? <button className="btn btn-ghost btn-sm" type="button" onClick={() => change(j => { j.arabic![s.key].confirmed = false; })}>Withdraw<span className="sr-only"> confirmation: {s.en.slice(0, 40)}</span></button>
                        : <button className="btn btn-primary btn-sm" type="button" onClick={() => change(j => { const x = j.arabic![s.key]; x.en = s.en; x.confirmed = true; })}><Icon name="check" /> Confirm<span className="sr-only">: {s.en.slice(0, 40)}</span></button>)}
                      {st !== 'missing' && <button className="btn btn-ghost btn-sm" type="button" onClick={() => change(j => { delete j.arabic![s.key]; })}>Clear<span className="sr-only">: {s.en.slice(0, 40)}</span></button>}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </Drawer>
    </>
  );
}

// ---------- 4. The wording of a support, for a recorded persona ----------
export function MessageTool({ init, journey, segment, support, model, onAccept }: { init: Initiative; journey: Journey; segment: SegmentId; support: TrackSupport; model: AdoptionModel; onAccept: (text: string) => void }) {
  const d = useDraft();
  const [s, setS] = useState<Answer<string> | null>(null);
  const [text, setText] = useState('');
  const blocked = messageBlocked(init, journey, segment, model);
  const ask = () => d.run(async () => {
    setS(null);
    const local = (): Answer<string> => ({ source: 'rules', value: ruleMessage(journey, support), rationale: 'A plain notice built from what the support is and when it happens.', assumptions: [], basedOn: ['The support, its format and timing'] });
    const r = await draft<string>(d.ai, 'message', { initiativeId: init.id, journeyId: journey.id, segment, supportId: support.id }, local);
    if (r && !('blocked' in r)) { setS(r); setText(r.value); }
  });
  return (
    <div className="sg">
      <div><button className="btn btn-outline btn-sm" type="button" onClick={ask} disabled={!!blocked || d.busy || d.saving || !support.title.trim()} title={d.saving ? 'Wait until the changes are saved' : undefined}><Icon name="sparkle" /> Draft the wording with Rafeeq</button></div>
      {blocked ? <p className="caption faint">{blocked}</p> : !support.title.trim() ? <p className="caption faint">Say what the support is first.</p> : !d.ai ? <p className="caption faint">AI is off, so Rafeeq drafts a plain notice from the studio's rules.</p> : null}
      {d.busy && <Working label="Rafeeq is drafting the wording." />}
      <Failed error={d.error} />
      {s && (
        <div className="sg-card">
          <Provenance s={s} />
          <Text label="Suggested wording" multiline rows={4} value={text} onChange={setText} hint="Edit it here, then accept. It never tells a learner which group they were placed in." />
          <div className="row">
            <button className="btn btn-primary btn-sm" type="button" disabled={!text.trim()} onClick={() => { onAccept(text.trim()); setS(null); }}><Icon name="check" /> Accept</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setS(null)}>Dismiss</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- 5. A one-page summary for leadership ----------
// `savedAt` is when the initiative was last saved; it dates a summary drafted before design marks were kept.
export function BriefCard({ init, update, solution, savedAt }: { init: Initiative; update: Update; solution?: Solution; savedAt?: string }) {
  const d = useDraft();
  const [s, setS] = useState<Answer<string> | null>(null);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const b = init.brief;
  const stale = !!b && summaryOutOfDate(b, init, savedAt);
  const ask = () => d.run(async () => {
    setS(null);
    const local = (): Answer<string> => ({ source: 'rules', value: ruleBrief(init, solution), rationale: 'A standard summary assembled from the counts and names in the design.', assumptions: [], basedOn: ['The solution, roles, tasks and change impacts', 'Capability targets and current levels', 'Objectives, journeys, reinforcement and readiness evidence', 'Step progress and the approval'] });
    const r = await draft<string>(d.ai, 'summary', { initiativeId: init.id }, local);
    if (r) { setS(r); setText(r.value); }
  });
  const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
  return (
    <section className="card stack-sm brief" aria-labelledby="brief-h">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 className="heading-sm" id="brief-h">Summary for leadership</h2>
        {b && <span className="row brief-tags">
          {stale && <span className="tag warn"><Icon name="warn" /> Out of date</span>}
          <span className={b.confirmed ? 'tag' : 'tag warn'}><Icon name={b.confirmed ? 'check' : 'edit'} /> {b.confirmed ? 'Confirmed by a person' : 'Draft, not confirmed'}</span>
        </span>}
      </div>
      {b && stale && <div className="alert warn" role="note"><Icon name="warn" /><div><b>The design has changed since this summary was {b.confirmed ? 'confirmed' : 'drafted'}</b>It may no longer describe the design. Draft it again, or read it and confirm it still holds.</div></div>}
      {!b && !s && <p className="body-sm muted">One page in plain language: what the programme prepares people for, what changes, where capability stands, what is planned and what is still open. It uses only what is in the design and never reports results.</p>}
      {b && !editing && <div className="brief-text">{briefParts(b.text).map((p, i) => <p key={i} className={p.lead ? 'has-lead' : undefined}>{p.lead && <b>{p.lead}. </b>}<span>{p.text}</span></p>)}</div>}
      {b && editing && <Text label="Summary" multiline rows={14} value={b.text} onChange={v => update(x => { if (x.brief) { x.brief.text = v; x.brief.confirmed = false; } })} hint={`${words(b.text)} words. Editing returns it to a draft.`} />}
      {b && <p className="caption faint">{b.source === 'ai' ? 'Drafted by AI' : 'Drafted from the studio\'s rules'} (<time dateTime={b.at}>{shortDate(b.at)}</time>), from the design as it was then.{stale ? '' : ' The design has not changed since it was last drafted or confirmed.'}</p>}
      <div className="row">
        {b && (!b.confirmed || stale) && <button className="btn btn-primary btn-sm" type="button" disabled={!b.text.trim()} onClick={() => { update(x => { if (x.brief) { x.brief.confirmed = true; x.brief.design = designMark(x); } }); setEditing(false); }}><Icon name="check" /> {b.confirmed ? 'Confirm it still holds' : 'Confirm the summary'}</button>}
        {b && <button className="btn btn-outline btn-sm" type="button" aria-expanded={editing} onClick={() => setEditing(e => !e)}><Icon name="edit" /> {editing ? 'Done editing' : 'Edit'}</button>}
        <button className="btn btn-outline btn-sm" type="button" onClick={ask} disabled={d.busy || d.saving} title={d.saving ? 'Wait until the changes are saved' : undefined}><Icon name="sparkle" /> {b ? 'Draft it again' : 'Draft the summary with Rafeeq'}</button>
        {b && <button className="btn btn-ghost btn-sm" type="button" onClick={() => download(`${init.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'design'}-summary.txt`, `${init.name}\nSummary for leadership${b.confirmed ? '' : ' (draft, not confirmed)'}\n\n${b.text}\n`, 'text/plain')}><Icon name="download" /> Download</button>}
        {b && <button className="btn btn-ghost btn-sm" type="button" onClick={() => { update(x => { delete x.brief; }); setEditing(false); }}><Icon name="trash" /> Remove</button>}
      </div>
      {!d.ai && !b && <p className="caption faint">AI is off, so Rafeeq assembles the summary from the studio's rules.</p>}
      {d.busy && <Working label="Rafeeq is writing the summary." />}
      <Failed error={d.error} />
      {s && (
        <div className="sg-card">
          <Provenance s={s} />
          <Text label="Suggested summary" multiline rows={14} value={text} onChange={setText} hint={`${words(text)} words. Edit it here, then accept. ${b ? 'Accepting replaces the current summary.' : ''}`} />
          <div className="row">
            <button className="btn btn-primary btn-sm" type="button" disabled={!text.trim()} onClick={() => { update(x => { x.brief = { text: text.trim(), source: s.source, at: new Date().toISOString(), confirmed: false, design: designMark(x) }; }); setS(null); setEditing(false); }}><Icon name="check" /> Accept as a draft</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setS(null)}>Dismiss</button>
          </div>
        </div>
      )}
    </section>
  );
}
