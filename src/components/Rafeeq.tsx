// Rafeeq, the optional assistant. Three parts:
//   RafeeqRobot      the movable robot on every screen, with what needs attention and why
//   DraftJourney     drafts a journey for a role (Claude when switched on, the studio's rules when not)
//   NarrationTools   writes a narration script and records it (ElevenLabs when switched on)
//   MediaMaker       makes a cover picture or short clip from a described scene, inside the builder
// Rafeeq only proposes. Every suggestion shows where it came from and what it assumed, and
// nothing changes until the person accepts it. The studio works the same with Rafeeq off.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from './Icon.tsx';
import { Cover } from './Cover.tsx';
import { Select, Text } from './Form.tsx';
import { ApiError, api, errorMessage } from '../api.ts';
import { useApp } from '../state.tsx';
import { newId } from '../view.ts';
import { imageUrl, isClip, rafeeqImage } from '../media.ts';
import type { Initiative } from '../../shared/model.ts';
import { taxonomyNeedsReview } from '../../shared/taxonomy.ts';
import { draftToJourney, observations, type JourneyDraft, type Suggestion } from '../../shared/rafeeq.ts';
import { confirmBasis } from '../../shared/rules/review.ts';
import { minutes } from '../../shared/names.ts';

type Answer<T> = Suggestion<T> & { note?: string };
const NOTE: Record<string, string> = {
  ai_declined: 'The AI model declined this request, so this draft comes from the studio\'s rules.',
  ai_key_rejected: 'The AI key set on the server was not accepted, so this draft comes from the studio\'s rules.',
  ai_busy: 'The AI service is busy, so this draft comes from the studio\'s rules. Try again in a minute for an AI draft.',
  ai_unavailable: 'The AI service could not be reached, so this draft comes from the studio\'s rules.'
};

// ---------- Where a suggestion came from ----------
export function Provenance({ s }: { s: Answer<unknown> }) {
  return (
    <div className="sg-why">
      <div className="row">
        {s.source === 'ai' ? <span className="tag info"><Icon name="sparkle" /> Drafted by AI{s.model ? ` · ${s.model}` : ''}</span> : <span className="tag neutral"><Icon name="layers" /> Drafted from the studio's rules</span>}
        <span className="tag neutral">Suggestion, not a decision</span>
      </div>
      {s.note && <div className="alert info" role="note"><Icon name="info" /><div>{NOTE[s.note] ?? NOTE.ai_unavailable}</div></div>}
      <dl>
        <div><dt>Why</dt><dd>{s.rationale}</dd></div>
        <div><dt>Based on</dt><dd>{s.basedOn.join(' · ')}</dd></div>
        <div><dt>Assumptions</dt><dd>{s.assumptions.length ? <ul>{s.assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul> : 'None stated.'}</dd></div>
      </dl>
    </div>
  );
}

export function Working({ label }: { label: string }) {
  return <div className="sg-working" role="status"><span className="sg-dots" aria-hidden="true"><i /><i /><i /></span><span>{label}</span></div>;
}

// ---------- Draft a journey ----------
export function DraftJourney({ init, update, startRole, onClose }: { init: Initiative; update: (fn: (d: Initiative) => void) => void; startRole?: string; onClose: () => void }) {
  const { status } = useApp();
  const nav = useNavigate();
  const roles = init.roles.filter(r => init.activities.some(a => a.roleIds.includes(r.id)));
  const [roleId, setRoleId] = useState(roles.some(r => r.id === startRole) ? startRole! : roles[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [s, setS] = useState<Answer<JourneyDraft> | null>(null);
  const [title, setTitle] = useState('');
  const [outcomes, setOutcomes] = useState('');
  const built = useMemo(() => s ? draftToJourney(init, { ...s.value, title, outcomes }, roleId, newId) : null, [s, init, roleId, title, outcomes]);
  const ai = !!status?.rafeeq.ai;

  const draft = async () => {
    setBusy(true); setError(''); setS(null);
    try {
      const r = await api.rafeeq<Answer<JourneyDraft>>('journey', { initiativeId: init.id, roleId });
      setS(r); setTitle(r.value.title); setOutcomes(r.value.outcomes);
    } catch (e) { setError(errorMessage(e)); }
    setBusy(false);
  };
  const accept = () => {
    if (!built) return;
    const j = built.journey;
    update(d => { d.journeys.push(j); confirmBasis(d, new Set(j.nodes.map(n => `node:${n.id}`))); });
    onClose();
    nav(`/i/${init.id}/journeys/${j.id}`);
  };

  if (roles.length === 0) return <div className="alert info" role="note"><Icon name="info" /><div><b>Nothing to draft from yet</b>Rafeeq arranges activities from the catalogue. Add activities for a role in “Activity catalogue” first. <Link to={`/i/${init.id}/steps/10`}>Go to “Activity catalogue”</Link></div></div>;
  return (
    <div className="sg">
      {!s && !busy && (
        <>
          <p className="muted body-sm">Rafeeq arranges this role's catalogue activities into milestones, writes the narration and picks cover pictures. You review the draft before anything is added.</p>
          <Select label="Role" value={roleId} onChange={setRoleId} options={roles.map(r => [r.id, r.name] as const)} />
          <div className="alert info" role="note"><Icon name="info" /><div>{ai ? 'AI drafting is on. The role, its gaps, objectives and catalogue are sent to the AI model. The synthetic demonstration data contains no personal data.' : 'AI drafting is off on this server, so the draft is built from the studio\'s rules: five stages ordered by type of activity.'}</div></div>
          {error && <div className="alert error" role="alert"><Icon name="error" /><div><b>The draft could not be made</b>{error}</div></div>}
          <div className="row"><button className="btn btn-primary" type="button" onClick={draft}><Icon name="sparkle" /> Draft the journey</button><button className="btn btn-outline" type="button" onClick={onClose}>Cancel</button></div>
        </>
      )}
      {busy && <Working label={ai ? 'Rafeeq is drafting the journey. This can take up to a minute.' : 'Rafeeq is drafting the journey.'} />}
      {s && built && (
        <>
          <Provenance s={s} />
          <Text label="Journey title" value={title} onChange={setTitle} />
          <Text label="Outcomes" multiline value={outcomes} onChange={setOutcomes} hint="Edit before accepting if you want. Everything else can be changed in the builder." />
          <h3 className="heading-xs">The proposed journey</h3>
          <ol className="sg-path">
            {built.journey.milestones.map((m, i) => {
              const items = m.modules.flatMap(x => x.nodeIds).map(id => built.journey.nodes.find(n => n.id === id)!);
              return (
                <li key={m.id} style={{ '--i': i } as React.CSSProperties}>
                  <span className="sg-thumb">{imageUrl(m.cover) ? <Cover k={m.cover} /> : <Icon name="flag" />}</span>
                  <div>
                    <b>{i + 1}. {m.title}</b>
                    <span className="body-sm muted">{m.outcome}</span>
                    <ul>{items.map(n => <li key={n.id}>{n.title} <span className="faint">· {minutes(n.durationMin)}{n.mandatory ? '' : ' · optional'}{n.dapCoverageId ? ' · needs on-screen guidance' : ''}</span></li>)}</ul>
                    {m.narration && <p className="sg-quote"><Icon name="volume" /> {m.narration}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
          {built.dropped.length > 0 && <div className="alert warn" role="note"><Icon name="warn" /><div><b>{built.dropped.length} item{built.dropped.length === 1 ? ' was' : 's were'} left out</b>Not in the catalogue, or used twice: {built.dropped.join(', ')}.</div></div>}
          {built.journey.nodes.length === 0 && <div className="alert warn" role="alert"><Icon name="warn" /><div>The draft has no usable items. Draft again or build the journey by hand.</div></div>}
          <div className="row sg-actions">
            <button className="btn btn-primary" type="button" onClick={accept} disabled={built.journey.nodes.length === 0}><Icon name="check" /> Accept and open</button>
            <button className="btn btn-outline" type="button" onClick={draft}><Icon name="refresh" /> Draft again</button>
            <button className="btn btn-ghost" type="button" onClick={onClose}>Dismiss</button>
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Narration: script and recording ----------
export function NarrationTools({ initiativeId, journeyId, milestoneId, script, hasAudio, onScript, onAudio }: {
  initiativeId: string; journeyId: string; milestoneId: string | null; script: string; hasAudio: boolean; onScript: (v: string) => void; onAudio: (key: string) => void;
}) {
  const { status, save } = useApp();
  const [busy, setBusy] = useState<'' | 'script' | 'voice'>('');
  const [error, setError] = useState('');
  const [s, setS] = useState<Answer<string> | null>(null);
  const [text, setText] = useState('');
  const voice = !!status?.rafeeq.voice;
  const unsaved = save.kind === 'saving';
  const write = async () => {
    setBusy('script'); setError(''); setS(null);
    try { const r = await api.rafeeq<Answer<string>>('narration', { initiativeId, journeyId, milestoneId }); setS(r); setText(r.value); }
    catch (e) { setError(errorMessage(e)); }
    setBusy('');
  };
  const record = async () => {
    setBusy('voice'); setError('');
    try { onAudio((await api.rafeeq<{ key: string }>('voice', { text: script.trim() })).key); }
    catch (e) { setError(errorMessage(e)); }
    setBusy('');
  };
  const why = !voice ? 'Voice recording is off: no ElevenLabs key is set on the server.' : !script.trim() ? 'Write a script first.' : script.length > 1200 ? 'The script is over 1,200 characters.' : undefined;
  return (
    <div className="sg narr">
      <div className="row">
        <button className="btn btn-outline btn-sm" type="button" onClick={write} disabled={!!busy || unsaved} title={unsaved ? 'Wait until the changes are saved' : undefined}><Icon name="sparkle" /> Write script with Rafeeq</button>
        <button className="btn btn-outline btn-sm" type="button" onClick={record} disabled={!!busy || !!why} aria-describedby={why ? 'narr-why' : undefined}><Icon name="volume" /> {hasAudio ? 'Record again' : 'Record voice'}</button>
      </div>
      {why && <p className="caption faint" id="narr-why">{why}</p>}
      {busy === 'script' && <Working label="Rafeeq is writing the script." />}
      {busy === 'voice' && <Working label="Recording the narration. This takes a few seconds." />}
      {error && <div className="alert error" role="alert"><Icon name="error" /><div>{error}</div></div>}
      {s && (
        <div className="sg-card">
          <Provenance s={s} />
          <Text label="Suggested script" multiline rows={5} value={text} onChange={setText} hint="Edit it here, then accept. Accepting replaces the current script and removes its recording." />
          <div className="row">
            <button className="btn btn-primary btn-sm" type="button" disabled={!text.trim()} onClick={() => { onScript(text.trim()); setS(null); }}><Icon name="check" /> Accept</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setS(null)}>Dismiss</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Pictures and clips, made in the builder ----------
// A job survives closing the drawer: reopening the same cover picks it up again.
type MediaJob = { job: string; kind: 'picture' | 'clip'; scene: string };
type JobState = { status: 'working' } | { status: 'done'; key: string } | { status: 'failed'; reason: string };
const running = new Map<string, MediaJob>();
const FAILED: Record<string, string> = {
  moderated: 'ElevenLabs declined this scene. Describe it differently and try again. Nothing was charged.',
  timeout: 'This took too long and was stopped. Try again.',
  failed: 'The picture could not be made this time. Nothing was charged. Try again.'
};

export function MediaMaker({ initiativeId, journeyId, milestoneId, current, onUse }: {
  initiativeId: string; journeyId: string; milestoneId: string | null; current: string | undefined; onUse: (key: string) => void;
}) {
  const { status, save } = useApp();
  const slot = `${journeyId}:${milestoneId ?? ''}`;
  const [scene, setScene] = useState(() => running.get(slot)?.scene ?? '');
  const [job, setJob] = useState<MediaJob | null>(() => running.get(slot) ?? null);
  const [made, setMade] = useState<string | null>(null);
  const [s, setS] = useState<Answer<string> | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const on = !!status?.rafeeq.media;
  const unsaved = save.kind === 'saving';

  useEffect(() => {
    if (!job) return;
    let stop = false, timer = 0;
    const look = async () => {
      try {
        const r = await api.mediaJob<JobState>(job.job);
        if (stop) return;
        if (r.status === 'working') { timer = window.setTimeout(look, job.kind === 'clip' ? 5000 : 3000); return; }
        running.delete(slot); setJob(null);
        if (r.status === 'done') setMade(r.key); else setError(FAILED[r.reason] ?? FAILED.failed);
      } catch (e) {
        if (stop) return;
        if (e instanceof ApiError && e.status === 404) { running.delete(slot); setJob(null); setError('The server restarted while this was being made. Try again.'); }
        else timer = window.setTimeout(look, 6000);
      }
    };
    timer = window.setTimeout(look, 2500);
    return () => { stop = true; window.clearTimeout(timer); };
  }, [job, slot]);

  const suggest = async () => {
    setAsking(true); setError(''); setS(null);
    try { const r = await api.rafeeq<Answer<string>>('scene', { initiativeId, journeyId, milestoneId }); setS(r); if (!scene.trim()) setScene(r.value); }
    catch (e) { setError(errorMessage(e)); }
    setAsking(false);
  };
  const make = async (kind: 'picture' | 'clip', from?: string) => {
    setError(''); setMade(null);
    const text = scene.trim();
    try {
      const r = await api.rafeeq<{ job: string }>(kind, { scene: text, ...(from ? { from } : {}) });
      const j = { job: r.job, kind, scene: text };
      running.set(slot, j); setJob(j);
    } catch (e) { setError(errorMessage(e)); }
  };
  // A clip starts from a picture when there is one to start from: the one just made, or the cover in use.
  const frame = made && !isClip(made) ? made : current && /^media:i/.test(current) ? current : undefined;
  const why = !on ? 'Making pictures and clips is off: no ElevenLabs key is set on this server. Uploading still works.'
    : scene.trim().length < 3 ? 'Describe the scene first, or ask Rafeeq to suggest one.' : scene.length > 400 ? 'Keep the scene under 400 characters.' : undefined;
  const busy = !!job || asking;
  return (
    <div className="sg maker">
      <div className="maker-head">
        <b><Icon name="sparkle" /> Make a new one here</b>
        <span className="body-sm muted">Describe what the picture should show. It is drawn in the journey's house style and stays in this studio.</span>
      </div>
      <Text label="Scene" multiline rows={4} value={scene} onChange={setScene} hint={`What is in the picture, in plain words. Style and colours are added for you. ${scene.length}/400`} />
      <div className="row">
        <button className="btn btn-outline btn-sm" type="button" onClick={suggest} disabled={busy || unsaved} title={unsaved ? 'Wait until the changes are saved' : undefined}><Icon name="sparkle" /> Suggest a scene</button>
        <button className="btn btn-primary btn-sm" type="button" onClick={() => make('picture')} disabled={busy || !!why} aria-describedby={why ? 'maker-why' : undefined}><Icon name="image" /> Make picture</button>
        <button className="btn btn-outline btn-sm" type="button" onClick={() => make('clip', frame)} disabled={busy || !!why} aria-describedby={why ? 'maker-why' : undefined}><Icon name="play" /> {frame ? 'Animate the picture' : 'Make 5-second clip'}</button>
      </div>
      {why && <p className="caption faint" id="maker-why">{why}</p>}
      {asking && <Working label="Rafeeq is thinking of a scene." />}
      {s && !asking && (
        <div className="sg-card">
          <Provenance s={s} />
          {scene.trim() !== s.value && <div className="row"><button className="btn btn-outline btn-sm" type="button" onClick={() => setScene(s.value)}>Use this scene</button><span className="body-sm muted">{s.value}</span></div>}
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => setS(null)} style={{ alignSelf: 'start' }}>Dismiss</button>
        </div>
      )}
      {job && (
        <div className="maker-wait" role="status">
          <span className="maker-shimmer" aria-hidden="true" />
          <span><b>{job.kind === 'clip' ? 'Making the clip.' : 'Drawing the picture.'}</b> {job.kind === 'clip' ? 'This usually takes one to three minutes.' : 'This usually takes under a minute.'} You can keep working; it will be waiting here.</span>
        </div>
      )}
      {error && <div className="alert error" role="alert"><Icon name="error" /><div>{error}</div></div>}
      {made && (
        <div className="sg-card maker-made">
          <div className="maker-preview"><Cover k={made} /></div>
          <div className="row">
            <span className="tag info"><Icon name="sparkle" /> Made by AI · illustrative</span>
            <span className="tag neutral">Not in use until you accept</span>
          </div>
          <div className="row">
            <button className="btn btn-primary btn-sm" type="button" onClick={() => { onUse(made); setMade(null); }}><Icon name="check" /> Use as cover</button>
            <button className="btn btn-outline btn-sm" type="button" disabled={busy || !!why} onClick={() => make(isClip(made) ? 'clip' : 'picture')}>Make another</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setMade(null)}>Dismiss</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- The robot ----------
const POS_KEY = 'momah.rafeeq.pos';
const readPos = () => { try { const p = JSON.parse(localStorage.getItem(POS_KEY) || ''); if (Number.isFinite(p.x) && Number.isFinite(p.y)) return p as { x: number; y: number }; } catch { /* first visit */ } return { x: 0, y: 0 }; };
// Keeps the robot on screen. x and y are offsets from its home in the bottom corner.
const clamp = (p: { x: number; y: number }) => ({ x: Math.max(-(window.innerWidth - 96), Math.min(0, p.x)), y: Math.max(-(window.innerHeight - 96), Math.min(0, p.y)) });

export function RafeeqRobot() {
  const { status, initiatives, solutions, loading, taxonomy } = useApp();
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(() => clamp(readPos()));
  const dragged = useRef(false);
  const btn = useRef<HTMLButtonElement>(null);
  const place = (p: { x: number; y: number }) => { const c = clamp(p); setPos(c); try { localStorage.setItem(POS_KEY, JSON.stringify(c)); } catch { /* private mode */ } };
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => { const f = () => setPos(p => clamp(p)); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  useEffect(() => {
    if (!open) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, [open]);

  const id = /^\/i\/([^/]+)/.exec(pathname)?.[1];
  const row = initiatives.find(i => i.id === id);
  const obs = useMemo(() => {
    if (!row) return [];
    const list = observations(row.data, solutions.find(s => s.id === row.data.solutionId)?.data);
    if (!taxonomyNeedsReview(row.data, taxonomy)) return list;
    return [{ tone: 'warn' as const, text: `The capability taxonomy moved to version ${taxonomy.version}. This initiative still uses version ${row.data.taxonomyVersion}.`, why: 'An initiative keeps the taxonomy it was built with until someone decides.', to: `/i/${row.data.id}`, action: 'Review the change' }, ...list.filter(o => o.tone !== 'ok')];
  }, [row, solutions, taxonomy]);
  const attention = obs.filter(o => o.tone !== 'ok').length;
  // The learner preview and the printable document show the design, not the designer's tools.
  if (loading || /\/preview$|\/document$/.test(pathname)) return null;
  const ai = !!status?.rafeeq.ai, voice = !!status?.rafeeq.voice;
  const left = pos.x < -(window.innerWidth / 2 - 48), top = pos.y < -(window.innerHeight / 2 - 48);
  const onKey = (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: [-32, 0], ArrowRight: [32, 0], ArrowUp: [0, -32], ArrowDown: [0, 32] }[e.key];
    if (d && e.shiftKey) { e.preventDefault(); place({ x: pos.x + d[0], y: pos.y + d[1] }); }
  };
  return (
    <div className="rafeeq">
      <motion.div className="rafeeq-anchor" drag={!reduce} dragMomentum={false} dragElastic={0} animate={{ x: pos.x, y: pos.y }} transition={{ type: 'spring', duration: .35, bounce: 0 }}
        onDragStart={() => { dragged.current = true; }}
        onDragEnd={(_, info) => { place({ x: pos.x + info.offset.x, y: pos.y + info.offset.y }); setTimeout(() => { dragged.current = false; }, 0); }}>
        <AnimatePresence>
          {open && (
            <motion.section className={`rafeeq-panel${left ? ' left' : ''}${top ? ' below' : ''}`} role="dialog" aria-label="Rafeeq, design assistant"
              initial={{ opacity: 0, transform: 'scale(.96)' }} animate={{ opacity: 1, transform: 'scale(1)' }} exit={{ opacity: 0, transform: 'scale(.97)' }} transition={{ duration: .18, ease: [0.23, 1, 0.32, 1] }}
              onPointerDownCapture={e => e.stopPropagation()}>
              <header>
                <img src={rafeeqImage} alt="" />
                <div><b>Rafeeq</b><span>Design assistant · suggests, never decides</span></div>
                <button className="btn btn-ghost btn-sm" type="button" aria-label="Close Rafeeq" onClick={() => { setOpen(false); btn.current?.focus(); }}><Icon name="x" /></button>
              </header>
              <div className="rafeeq-body">
                <div className="row">
                  <span className={ai ? 'tag' : 'tag neutral'}><Icon name={ai ? 'check' : 'circle'} /> AI drafting {ai ? 'on' : 'off'}</span>
                  <span className={voice ? 'tag' : 'tag neutral'}><Icon name={voice ? 'check' : 'circle'} /> Voice {voice ? 'on' : 'off'}</span>
                  <span className={status?.rafeeq.media ? 'tag' : 'tag neutral'}><Icon name={status?.rafeeq.media ? 'check' : 'circle'} /> Pictures and clips {status?.rafeeq.media ? 'on' : 'off'}</span>
                </div>
                {(!ai || !voice) && <p className="caption faint">{!ai && 'With AI drafting off, my suggestions come from the studio\'s rules. '}{!voice && 'With voice off, narration scripts can be written but not recorded. '}An administrator switches these on with keys set on the server.</p>}
                {row ? (
                  <>
                    <h3>{attention ? `${attention} thing${attention === 1 ? '' : 's'} to look at` : 'All clear'} <span className="faint">· {row.data.name}</span></h3>
                    <ul className="rafeeq-obs">
                      {obs.map((o, i) => (
                        <li key={i} className={o.tone} style={{ '--i': i } as React.CSSProperties}>
                          <Icon name={o.tone === 'warn' ? 'warn' : o.tone === 'ok' ? 'check' : 'info'} />
                          <div><p>{o.text}</p><p className="caption faint">Why I say this: {o.why}</p><Link to={o.to} onClick={() => setOpen(false)}>{o.action} <Icon name="arrow" flip /></Link></div>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <div className="rafeeq-idle"><p>Open an initiative and I will point out what needs attention, and why. In the journey builder I can draft a journey, write narration, and make its pictures and clips.</p><Link className="btn btn-outline btn-sm" to="/solutions" onClick={() => setOpen(false)}>Open an initiative</Link></div>
                )}
              </div>
              <footer><span>Hold Shift and press an arrow key on the robot to move it.</span>{(pos.x !== 0 || pos.y !== 0) && <button type="button" className="linkish" onClick={() => place({ x: 0, y: 0 })}>Put it back</button>}</footer>
            </motion.section>
          )}
        </AnimatePresence>
        <button ref={btn} type="button" className="rafeeq-btn" aria-expanded={open} aria-label={`Rafeeq, design assistant${attention ? `: ${attention} thing${attention === 1 ? '' : 's'} to look at` : ''}. Drag to move.`}
          onClick={() => { if (!dragged.current) setOpen(o => !o); }} onKeyDown={onKey}>
          <img src={rafeeqImage} alt="" draggable={false} />
          {attention > 0 && <span className="rafeeq-count" aria-hidden="true">{attention}</span>}
        </button>
      </motion.div>
    </div>
  );
}

