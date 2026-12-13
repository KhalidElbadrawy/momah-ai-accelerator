// Rafeeq, the optional assistant. Three parts:
//   RafeeqRobot      the movable robot on every screen: what needs attention on this page and
//                    elsewhere, what Rafeeq can do and where, floating or docked to the side
//   DraftJourney     drafts a journey for a role (Claude when switched on, the studio's rules when not)
//   NarrationTools   writes a narration script
// Rafeeq only proposes. Every suggestion shows where it came from and what it assumed, and
// nothing changes until the person accepts it. The studio works the same with Rafeeq off.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from './Icon.tsx';
import { Cover } from './Cover.tsx';
import { Select, Text } from './Form.tsx';
import { api, errorMessage } from '../api.ts';
import { useApp } from '../state.tsx';
import { newId, viewOf } from '../view.ts';
import { imageUrl, rafeeqImage } from '../media.ts';
import type { Initiative } from '../../shared/model.ts';
import { taxonomyNeedsReview } from '../../shared/taxonomy.ts';
import { draftToJourney, observations, type JourneyDraft, type Observation, type Suggestion } from '../../shared/rafeeq.ts';
import { arrange, attentionList, isHere, markNoted, notedStore, pagePoints, parseNoted, pointKey, tools } from '../../shared/rules/rafeeqPanel.ts';
import { attentionOf } from '../../shared/rules/attention.ts';
import { progress } from '../../shared/rules/gates.ts';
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

// ---------- Narration script ----------
export function NarrationTools({ initiativeId, journeyId, milestoneId, script: _script, onScript }: {
  initiativeId: string; journeyId: string; milestoneId: string | null; script: string; onScript: (v: string) => void;
}) {
  const { save } = useApp();
  const [busy, setBusy] = useState<'' | 'script'>('');
  const [error, setError] = useState('');
  const [s, setS] = useState<Answer<string> | null>(null);
  const [text, setText] = useState('');
  const unsaved = save.kind === 'saving';
  const write = async () => {
    setBusy('script'); setError(''); setS(null);
    try { const r = await api.rafeeq<Answer<string>>('narration', { initiativeId, journeyId, milestoneId }); setS(r); setText(r.value); }
    catch (e) { setError(errorMessage(e)); }
    setBusy('');
  };
  return (
    <div className="sg narr">
      <div className="row">
        <button className="btn btn-outline btn-sm" type="button" onClick={write} disabled={!!busy || unsaved} title={unsaved ? 'Wait until the changes are saved' : undefined}><Icon name="sparkle" /> Write script with Rafeeq</button>
      </div>
      {busy === 'script' && <Working label="Rafeeq is writing the script." />}
      {error && <div className="alert error" role="alert"><Icon name="error" /><div>{error}</div></div>}
      {s && (
        <div className="sg-card">
          <Provenance s={s} />
          <Text label="Suggested script" multiline rows={5} value={text} onChange={setText} hint="Edit it here, then accept. Accepting replaces the current script." />
          <div className="row">
            <button className="btn btn-primary btn-sm" type="button" disabled={!text.trim()} onClick={() => { onScript(text.trim()); setS(null); }}><Icon name="check" /> Accept</button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setS(null)}>Dismiss</button>
          </div>
        </div>
      )}
    </div>
  );
}


// ---------- The robot ----------
const POS_KEY = 'momah.rafeeq.pos', DOCK_KEY = 'momah.rafeeq.dock', OPEN_KEY = 'momah.rafeeq.open';
// Docking needs room for the page beside the panel.
const WIDE = '(min-width: 1100px)';
const stored = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const store = (key: string, value: string | null) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* private mode */ } };
const readPos = () => { try { const p = JSON.parse(stored(POS_KEY) || ''); if (Number.isFinite(p.x) && Number.isFinite(p.y)) return p as { x: number; y: number }; } catch { /* first visit */ } return { x: 0, y: 0 }; };
// Keeps the robot on screen. x and y are offsets from its home in the bottom corner; home is where
// the style sheet puts it, which is higher while the guided-demo strip is showing.
const clamp = (p: { x: number; y: number }, home = { right: 8, bottom: 20, size: 48 }) => ({
  x: Math.max(-(window.innerWidth - home.size - home.right - 8), Math.min(0, p.x)),
  y: Math.max(-Math.max(0, window.innerHeight - home.size - home.bottom - 8), Math.min(0, p.y))
});
const AI_OFF = 'With AI drafting off, my suggestions come from the studio\'s rules. An administrator switches it on with a key set on the server.';
const AI_ON = 'AI drafting is on. Drafts come from the AI model and are always shown as suggestions for a person to accept.';
const MOVE_HINT = 'Drag to move, or hold Shift and press an arrow key.';
const things = (n: number) => `${n} thing${n === 1 ? '' : 's'} to look at`;

export function RafeeqRobot() {
  const { status, initiatives, solutions, loading, taxonomy, taxonomyRecord } = useApp();
  const { pathname, search } = useLocation();
  const reduce = useReducedMotion();
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  const [docked, setDocked] = useState(() => stored(DOCK_KEY) === '1');
  // A docked panel stays open from page to page and across a reload; a floating one closes.
  const [open, setOpen] = useState(() => stored(DOCK_KEY) === '1' && stored(OPEN_KEY) === '1' && window.matchMedia(WIDE).matches);
  const [pos, setPos] = useState(() => clamp(readPos()));
  const [aiNote, setAiNote] = useState(false);
  const [showNoted, setShowNoted] = useState(false);
  const [notedAt, setNotedAt] = useState(0);
  const [said, setSaid] = useState('');
  const dragged = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const notedBtn = useRef<HTMLButtonElement>(null);
  const dockBtn = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const home = () => {
    const el = root.current, b = btn.current;
    if (!el) return undefined;
    const cs = getComputedStyle(el);
    return { right: parseFloat(cs.right) || 8, bottom: parseFloat(cs.bottom) || 20, size: b?.offsetWidth || 48 };
  };
  const place = (p: { x: number; y: number }) => { const c = clamp(p, home()); setPos(c); store(POS_KEY, JSON.stringify(c)); };
  const side = docked && wide;
  const sideNow = useRef(side); sideNow.current = side;
  useEffect(() => { if (!sideNow.current) setOpen(false); setSaid(''); }, [pathname]);
  useEffect(() => {
    const f = () => setPos(p => clamp(p, home()));
    const mq = window.matchMedia(WIDE), g = () => setWide(mq.matches);
    window.addEventListener('resize', f); mq.addEventListener('change', g);
    return () => { window.removeEventListener('resize', f); mq.removeEventListener('change', g); };
  }, []);
  useEffect(() => {
    if (!open || side) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, [open, side]);
  useEffect(() => { store(OPEN_KEY, open && docked ? '1' : null); }, [open, docked]);
  // The learner preview and the printable document show the design, not the designer's tools.
  const hidden = loading || /\/preview$|\/document$/.test(pathname);
  const sideOpen = side && open && !hidden;
  // While the panel is docked the page gives up a column for it, so nothing is covered.
  useEffect(() => {
    document.body.classList.toggle('rafeeq-docked', sideOpen);
    return () => { document.body.classList.remove('rafeeq-docked'); };
  }, [sideOpen]);
  // After the docked panel closes, the robot is back on the page: return the focus to it.
  useEffect(() => { if (!open && refocus.current) { refocus.current = false; btn.current?.focus(); } }, [open]);

  const id = /^\/i\/([^/]+)/.exec(pathname)?.[1];
  const row = initiatives.find(i => i.id === id);
  const points = useMemo(() => {
    if (!row) return [];
    const solution = solutions.find(s => s.id === row.data.solutionId)?.data;
    const list = [...pagePoints(row.data.id, progress(row.data, solution), pathname), ...observations(row.data, solution)];
    if (!taxonomyNeedsReview(row.data, taxonomy)) return list;
    return [{ id: 'taxonomy', tone: 'warn' as const, text: `The capability taxonomy moved to version ${taxonomy.version}. This initiative still uses version ${row.data.taxonomyVersion}.`, why: 'An initiative keeps the taxonomy it was built with until someone decides.', to: `/i/${row.data.id}/summary`, action: 'Review the change' }, ...list.filter(o => o.tone !== 'ok')];
  }, [row, solutions, taxonomy, pathname]);
  const noted = useMemo(() => row ? parseNoted(stored(notedStore(row.id))) : [], [row?.id, notedAt]);
  const lists = useMemo(() => arrange(points, pathname, noted), [points, pathname, noted]);
  const kit = useMemo(() => row ? tools(row.data, pathname) : [], [row, pathname]);
  // With no initiative open: the initiatives that need someone, as the dashboard counts them.
  const waiting = useMemo(() => row ? [] : attentionList(initiatives.map(r => {
    const v = viewOf(r, solutions, taxonomyRecord), pending = taxonomyNeedsReview(r.data, taxonomy);
    return { id: r.id, name: r.data.name, attention: attentionOf(r.data, v.progress, pending), taxonomyPending: pending, next: v.progress.current ? { n: v.progress.current.step.n, title: v.progress.current.step.title } : null };
  })), [row, initiatives, solutions, taxonomy, taxonomyRecord]);

  if (hidden) return null;
  const ai = !!status?.rafeeq.ai;
  const attention = lists.count;
  const left = pos.x < -(window.innerWidth / 2 - 48), top = pos.y < -(window.innerHeight / 2 - 48);
  const onKey = (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: [-32, 0], ArrowRight: [32, 0], ArrowUp: [0, -32], ArrowDown: [0, 32] }[e.key];
    if (d && e.shiftKey) { e.preventDefault(); place({ x: pos.x + d[0], y: pos.y + d[1] }); }
  };
  const close = () => { if (side) refocus.current = true; setOpen(false); if (!side) btn.current?.focus(); };
  // The panel is drawn again in its new place, so the focus is put back on the switch.
  const dock = (on: boolean) => { setDocked(on); store(DOCK_KEY, on ? '1' : null); setTimeout(() => dockBtn.current?.focus(), 60); };
  // A floating panel covers the page, so following a link closes it. A docked one stays.
  const follow = () => { if (!side) setOpen(false); };
  const note = (o: Observation, on: boolean) => {
    if (!row) return;
    const next = markNoted(noted, pointKey(o), on);
    store(notedStore(row.id), next.length ? JSON.stringify(next) : null);
    setNotedAt(n => n + 1);
    const left = lists.count + (on ? -1 : 1);
    setSaid(on ? `Noted. ${left ? things(left) : 'Nothing new to look at'}.` : `Back on the list. ${things(left)}.`);
    if (on) { setTimeout(() => notedBtn.current?.focus(), 0); } else if (next.length === 0) setShowNoted(false);
  };
  const point = (o: Observation, i: number, isNoted = false) => (
    <li key={pointKey(o)} className={`${o.tone}${isNoted ? ' noted' : ''}`} style={{ '--i': i } as React.CSSProperties}>
      <Icon name={o.tone === 'warn' ? 'warn' : o.tone === 'ok' ? 'check' : 'info'} />
      <div>
        <p>{o.text}</p>
        <p className="caption faint">Why I say this: {o.why}</p>
        <div className="rq-acts">
          {isHere(o.to, pathname, search) ? <span className="rq-here"><Icon name="flag" /> You are here</span> : <Link to={o.to} onClick={follow}>{o.action} <Icon name="arrow" flip /></Link>}
          {o.tone !== 'ok' && (isNoted
            ? <button type="button" className="rq-note" onClick={() => note(o, false)} aria-label={`Undo noted: ${o.text}`}><Icon name="restore" /> Undo</button>
            : <button type="button" className="rq-note" onClick={() => note(o, true)} aria-label={`Noted: ${o.text}`}><Icon name="check" /> Noted</button>)}
        </div>
      </div>
    </li>
  );
  const body = (
    <>
      <header>
        <img src={rafeeqImage} alt="" />
        <div><b>Rafeeq</b><span>Design assistant · suggests, never decides</span></div>
        <button className="btn btn-ghost btn-sm" type="button" aria-label="Close Rafeeq" onClick={close}><Icon name="x" /></button>
      </header>
      <div className="rafeeq-body">
        <div className="rq-bar">
          <button type="button" className={`${ai ? 'tag' : 'tag neutral'} rq-ai`} aria-expanded={aiNote} aria-controls="rq-ai-note" title={ai ? AI_ON : AI_OFF} onClick={() => setAiNote(v => !v)}>
            <Icon name={ai ? 'check' : 'circle'} /> AI drafting {ai ? 'on' : 'off'} <Icon name="info" />
          </button>
          {wide && <button type="button" ref={dockBtn} className="btn btn-ghost btn-sm rq-dock" aria-pressed={docked} onClick={() => dock(!docked)}><Icon name={docked ? 'copy' : 'layers'} /> {docked ? 'Float' : 'Dock to the side'}</button>}
        </div>
        {aiNote && <p className="caption faint" id="rq-ai-note">{ai ? AI_ON : AI_OFF}</p>}
        <p className="sr-only" role="status">{said}</p>
        {row ? (
          <>
            <p className="rq-sum"><b>{attention ? things(attention) : lists.noted.length ? 'Nothing new to look at' : 'All clear'}</b> <span className="faint">· {row.data.name}</span></p>
            <section aria-labelledby="rq-here-h">
              <h3 id="rq-here-h">On this page</h3>
              {lists.here.length ? <ul className="rafeeq-obs">{lists.here.map((o, i) => point(o, i))}</ul> : <p className="caption faint rq-none">Nothing to point out on this page.</p>}
            </section>
            {(lists.elsewhere.length > 0 || lists.clear) && (
              <section aria-labelledby="rq-else-h">
                <h3 id="rq-else-h">Elsewhere in this initiative</h3>
                <ul className="rafeeq-obs">{lists.clear ? point(lists.clear, 0) : lists.elsewhere.map((o, i) => point(o, lists.here.length + i))}</ul>
              </section>
            )}
            {lists.noted.length > 0 && (
              <section aria-label="Noted points">
                <button type="button" ref={notedBtn} className="rq-toggle" aria-expanded={showNoted} aria-controls="rq-noted" onClick={() => setShowNoted(v => !v)}>
                  <Icon name={showNoted ? 'up' : 'down'} /> {showNoted ? 'Hide' : 'Show'} noted ({lists.noted.length})
                </button>
                {showNoted && <ul className="rafeeq-obs" id="rq-noted">{lists.noted.map((o, i) => point(o, i, true))}</ul>}
              </section>
            )}
            <section aria-labelledby="rq-can-h">
              <h3 id="rq-can-h">What Rafeeq can do</h3>
              <ul className="rq-tools">
                {kit.map(t => (
                  <li key={t.id}>
                    <Icon name="sparkle" />
                    <div>
                      {isHere(t.to, pathname, search)
                        ? <p className="rq-tool"><b>{t.title}</b> <span className="rq-here"><Icon name="flag" /> You are here</span></p>
                        : <p className="rq-tool"><Link to={t.to} onClick={follow}>{t.title} <Icon name="arrow" flip /></Link></p>}
                      <p className="caption faint">{t.where}</p>
                      {ai ? <p className="caption">{t.withoutAi} With AI: {t.withAi}</p>
                        : <><p className="caption"><b>Works without AI:</b> {t.withoutAi}</p><p className="caption faint"><b>Needs AI:</b> {t.withAi}</p></>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <>
            <section aria-labelledby="rq-wait-h">
              <h3 id="rq-wait-h">Initiatives that need attention</h3>
              {waiting.length ? (
                <>
                  <ul className="rafeeq-obs">
                    {waiting.slice(0, 5).map((w, i) => (
                      <li key={w.id} className="info" style={{ '--i': i } as React.CSSProperties}>
                        <Icon name="route" />
                        <div><p><b>{w.name}</b></p><p className="caption">{w.reasons.join('. ')}.</p><div className="rq-acts"><Link to={w.to} onClick={follow} aria-label={`${w.action}: ${w.name}`}>{w.action} <Icon name="arrow" flip /></Link></div></div>
                      </li>
                    ))}
                  </ul>
                  {waiting.length > 5 && <p className="caption faint rq-none">And {waiting.length - 5} more. {pathname === '/dashboard' ? 'They are in the list on this page.' : <Link to="/dashboard" onClick={follow}>Open the dashboard</Link>}</p>}
                </>
              ) : initiatives.length ? <p className="caption faint rq-none">No initiative needs attention. Every design is complete and approved.</p>
                : <div className="rafeeq-idle"><p>There is no initiative yet. Open one and I will point out what needs attention, and why.</p><Link className="btn btn-outline btn-sm" to="/solutions" onClick={follow}>Open an initiative</Link></div>}
            </section>
            <section aria-labelledby="rq-can-h">
              <h3 id="rq-can-h">What Rafeeq can do</h3>
              <p className="caption rq-none">Inside an initiative I can draft a journey, a narration script, a practice scenario, Arabic for learner text, a second reading of the design, the leadership summary and support messages. Open an initiative and this list links to each one.</p>
              {initiatives.length > 0 && pathname !== '/solutions' && <Link className="btn btn-outline btn-sm" to="/solutions" onClick={follow}>Open an initiative</Link>}
            </section>
          </>
        )}
      </div>
      {!side && (pos.x !== 0 || pos.y !== 0) && <footer><span>{MOVE_HINT}</span><button type="button" className="linkish" onClick={() => place({ x: 0, y: 0 })}>Put it back</button></footer>}
    </>
  );
  return (
    <>
      {sideOpen && <aside className="rafeeq-panel rafeeq-dock" aria-label="Rafeeq, design assistant">{body}</aside>}
      {!sideOpen && (
        <div className="rafeeq" ref={root}>
          <motion.div className="rafeeq-anchor" drag={!reduce} dragMomentum={false} dragElastic={0} animate={{ x: pos.x, y: pos.y }} transition={{ type: 'spring', duration: .35, bounce: 0 }}
            onDragStart={() => { dragged.current = true; }}
            onDragEnd={(_, info) => { place({ x: pos.x + info.offset.x, y: pos.y + info.offset.y }); setTimeout(() => { dragged.current = false; }, 0); }}>
            <AnimatePresence>
              {open && !side && (
                <motion.section className={`rafeeq-panel${left ? ' left' : ''}${top ? ' below' : ''}`} role="dialog" aria-label="Rafeeq, design assistant"
                  initial={{ opacity: 0, transform: 'scale(.96)' }} animate={{ opacity: 1, transform: 'scale(1)' }} exit={{ opacity: 0, transform: 'scale(.97)' }} transition={{ duration: .18, ease: [0.23, 1, 0.32, 1] }}
                  onPointerDownCapture={e => e.stopPropagation()}>
                  {body}
                </motion.section>
              )}
            </AnimatePresence>
            <button ref={btn} type="button" className="rafeeq-btn" aria-expanded={open} data-hint={open ? undefined : MOVE_HINT}
              aria-label={`Rafeeq, design assistant${attention ? `: ${things(attention)}` : ''}. ${MOVE_HINT}`}
              onClick={() => { if (!dragged.current) setOpen(o => !o); }} onKeyDown={onKey}>
              <img src={rafeeqImage} alt="" draggable={false} />
              {attention > 0 && <span className="rafeeq-count" aria-hidden="true">{attention}</span>}
            </button>
          </motion.div>
        </div>
      )}
    </>
  );
}
