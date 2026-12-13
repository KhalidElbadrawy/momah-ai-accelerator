// The learner preview: the journey as a learner would meet it. Progress, passes and prior
// proficiency are simulated on this screen only; nothing is recorded and nobody is enrolled.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Missing, useInit } from '../components/InitFrame.tsx';
import { Cover } from '../components/Cover.tsx';
import { Ring } from '../components/Motion.tsx';
import { useApp, useTaxonomy } from '../state.tsx';
import { personaImage } from '../components/Adoption.tsx';
import { SEGMENT_IDS, type Journey, type Modality, type NodeKind, type SegmentId } from '../../shared/model.ts';
import { timingName, trackOf, type AdoptionModel } from '../../shared/adoption.ts';
import { arabicCount, confirmedArabic } from '../../shared/assist.ts';
import { modalityCover, pathFilm } from '../media.ts';
import { KIND_ICON } from './Journeys.tsx';
import { emptySim, samplesFor, simulate, splitDesignNotes, type NodeStatus, type SimState } from '../../shared/rules/preview.ts';
import { journeyDuration, mandatoryAfterOptional } from '../../shared/rules/graph.ts';
import { MODALITY_NAMES, NODE_KIND_NAMES, minutes } from '../../shared/names.ts';
import { domainName } from '../../shared/taxonomy.ts';

const STATUS: Record<NodeStatus, { icon: IconName; word: string; ar: string }> = {
  done: { icon: 'check', word: 'Completed', ar: 'مكتمل' }, available: { icon: 'circle', word: 'Open', ar: 'متاح' }, locked: { icon: 'lock', word: 'Locked', ar: 'مقفل' },
  blocked: { icon: 'lock', word: 'Not available yet', ar: 'غير متاح حاليًا' }, bypassed: { icon: 'branch', word: 'Optional on your fast track', ar: 'اختياري في مسارك السريع' }
};
// The screen's own words in Arabic, used when the Arabic view is on. The journey's text comes from
// the Arabic a person confirmed; design detail with no Arabic (objectives, rubrics) stays in English.
const KIND_AR: Record<NodeKind, string> = { activity: 'نشاط تعليمي', assessment: 'تقييم', practice: 'تدرّب عملي', support: 'دعم' };
const MODALITY_AR: Record<Modality, string> = {
  elearning: 'تعلّم إلكتروني', microlearning: 'تعلّم مصغّر', video: 'فيديو', workshop: 'ورشة عمل', lab: 'مختبر', simulation: 'محاكاة',
  scenarioAssessment: 'تقييم بالحالات', coaching: 'توجيه', peerLearning: 'تعلّم بين الزملاء', jobAid: 'دليل مساند', guidedWalkthrough: 'جولة إرشادية', inWorkflowPractice: 'تدرّب أثناء العمل'
};
const minutesAr = (m: number) => m <= 0 ? 'بدون مدة محددة' : m < 60 ? `${m} دقيقة` : `${Math.floor(m / 60)} س${m % 60 ? ` ${m % 60} د` : ''}`;

type Stage = { type: 'welcome' } | { type: 'milestone'; id: string } | { type: 'node'; id: string } | { type: 'finish' };
type Device = 'desktop' | 'phone';

// A note for the design team that sits beside learner text and is never part of it. In present
// mode an inline note shrinks to a small marker.
function DesignerNote({ children, mini = false, block = false }: { children: ReactNode; mini?: boolean; block?: boolean }) {
  if (mini) return <span className="lp-note mini" dir="ltr" lang="en"><Icon name="edit" /><span className="sr-only">Designer note, not shown to learners: {children}</span></span>;
  return <span className={block ? 'lp-note block' : 'lp-note'} role="note" dir="ltr" lang="en"><Icon name="edit" /><span><b>Designer note</b> {children} <i>Not shown to learners.</i></span></span>;
}

export function PreviewPage() { return <Ready><Preview /></Ready>; }
function Preview() {
  const { view, init } = useInit();
  const { jid } = useParams();
  const taxonomy = useTaxonomy(init);
  const reduce = useReducedMotion();
  const [sim, setSim] = useState<SimState>(emptySim);
  // ?item=<id> opens the preview on that item, so a link can point at one lesson. ?present=1 opens
  // it full screen. Both are read again whenever the address changes, not only on the first load.
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const item = params.get('item');
  const present = params.get('present') === '1';
  const [stage, setStage] = useState<Stage>(() => item ? { type: 'node', id: item } : { type: 'welcome' });
  const ownMove = useRef(false);
  useEffect(() => {
    if (ownMove.current) { ownMove.current = false; return; }
    if (item) { setStage({ type: 'node', id: item }); setMenu(false); }
  }, [item, location.key]);
  const [menu, setMenu] = useState(false);
  const [device, setDevice] = useState<Device>('desktop');
  // The journey's own text in Arabic, where a person has confirmed it. Anything else stays in English.
  const [arabic, setArabic] = useState(false);
  const jr = init?.journeys.find(j => j.id === jid);
  const ar = useMemo(() => jr ? confirmedArabic(jr) : {}, [jr]);
  const { adoption } = useApp();
  const [persona, setPersona] = useState<SegmentId | ''>('');
  const journey = init?.journeys.find(j => j.id === jid);
  const p = useMemo(() => journey && init ? simulate(journey, init.dap, sim) : null, [journey, init, sim]);
  const waits = useMemo(() => journey ? mandatoryAfterOptional(journey) : [], [journey]);
  const [openMs, setOpenMs] = useState<Record<string, boolean>>({});

  const rootRef = useRef<HTMLDivElement>(null), frameRef = useRef<HTMLDivElement>(null), sideRef = useRef<HTMLElement>(null);
  const presentBtn = useRef<HTMLButtonElement>(null), exitBtn = useRef<HTMLButtonElement>(null);
  const setPresent = useCallback((on: boolean) => {
    ownMove.current = true;
    setParams(prev => { const n = new URLSearchParams(prev); if (on) n.set('present', '1'); else n.delete('present'); return n; }, { replace: true });
  }, [setParams]);

  // Present mode: the page behind is locked and taken out of the tab order, Escape leaves, and focus
  // moves to Exit and back to the Present button. The guided-demo strip stays usable.
  const wasPresent = useRef(false);
  useEffect(() => {
    if (!present) { if (wasPresent.current) presentBtn.current?.focus(); wasPresent.current = false; return; }
    wasPresent.current = true;
    const root = rootRef.current; if (!root) return;
    document.body.classList.add('lp-presenting');
    // Everything outside the overlay is made inert, except the guide strip and what holds it.
    const hidden: Element[] = [];
    const isolate = (parent: Element) => {
      for (const sib of Array.from(parent.children)) {
        if (sib === root || sib.hasAttribute('inert') || sib.matches('.guide-strip, script, style, link')) continue;
        if (sib.querySelector('.guide-strip')) { isolate(sib); continue; }
        sib.setAttribute('inert', ''); hidden.push(sib);
      }
    };
    isolate(document.body);
    exitBtn.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) setPresent(false); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); document.body.classList.remove('lp-presenting'); hidden.forEach(x => x.removeAttribute('inert')); };
  }, [present, setPresent, !!journey]);

  // The path panel says so when there is more below its edge.
  const [more, setMore] = useState(false);
  const measure = useCallback(() => { const el = sideRef.current; if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 12); }, []);
  const stageKey = stage.type === 'node' || stage.type === 'milestone' ? stage.id : stage.type;
  useEffect(() => {
    const el = sideRef.current; if (!el) return;
    // Bring the current item into view inside the panel, without moving the page.
    const on = el.querySelector<HTMLElement>('.lp-path .on');
    if (on && el.scrollHeight > el.clientHeight + 1) {
      const a = on.getBoundingClientRect(), b = el.getBoundingClientRect();
      if (a.top < b.top + 8 || a.bottom > b.bottom - 48) el.scrollTop += a.top - b.top - b.height / 3;
    }
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure); ro.observe(el); if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [stageKey, openMs, device, present, arabic, menu, persona, measure, !!journey]);

  if (!view || !init) return <Missing />;
  if (!journey || !p) return <div className="wrap page"><div className="state" role="alert"><Icon name="search" /><h1 className="heading-sm">This journey could not be found</h1><Link className="btn btn-primary" to={`/i/${init.id}/journeys`}>All journeys</Link></div></div>;

  // Learner text. English keeps any open decision out of the sentence and shows it as a designer
  // note; Arabic is shown where a person confirmed it, and English is marked as such beside it.
  const plain = (s: string | undefined | null): ReactNode => {
    const { text, notes } = splitDesignNotes(s);
    const body = arabic && text ? <span lang="en" dir="ltr" className="lp-en">{text}</span> : text;
    return notes.length ? <>{body}{notes.map((n, k) => <DesignerNote key={k} mini={present}>{n}.</DesignerNote>)}</> : body;
  };
  const tx = (key: string, en: string | undefined): ReactNode => arabic && ar[key] ? <span lang="ar" dir="rtl" className="lp-ar">{ar[key]}</span> : plain(en);
  const u = (en: string, a: string) => arabic ? a : en;
  const mins = (m: number) => arabic ? minutesAr(m) : minutes(m);
  const word = (s: NodeStatus) => arabic ? STATUS[s].ar : STATUS[s].word;
  const kind = (k: NodeKind) => arabic ? KIND_AR[k] : NODE_KIND_NAMES[k];

  const back = `/i/${init.id}/journeys/${journey.id}`;
  const branchDomains = [...new Set(journey.edges.flatMap(e => e.kind === 'branch' && e.condition.type === 'proficiencyMeetsTarget' ? [e.condition.domainId] : []))];
  const d = journeyDuration(journey);
  const open = (s: Stage) => {
    setStage(s); setMenu(false);
    const behavior = reduce ? 'auto' : 'smooth';
    if (device === 'phone' && frameRef.current) frameRef.current.scrollTo({ top: 0, behavior });
    else if (present && rootRef.current) rootRef.current.scrollTo({ top: 0, behavior });
    else window.scrollTo({ top: 0, behavior });
  };
  const complete = (id: string) => {
    const next = { ...sim, done: [...new Set([...sim.done, id])], failed: sim.failed.filter(x => x !== id) };
    setSim(next);
    if (simulate(journey, init.dap, next).complete && !p.complete) open({ type: 'finish' });
  };
  const undo = (id: string) => setSim(s => ({ ...s, done: s.done.filter(x => x !== id) }));
  const fail = (id: string) => setSim(s => ({ ...s, failed: [...new Set([...s.failed, id])] }));
  const reset = () => { setSim(emptySim()); open({ type: 'welcome' }); };
  const idx = stage.type === 'node' ? p.order.indexOf(stage.id) : -1;
  const pct = p.mandatoryTotal ? Math.round(100 * p.mandatoryDone / p.mandatoryTotal) : 0;
  const msOf = (id: string | null) => id ? journey.milestones.find(m => m.modules.some(x => x.nodeIds.includes(id)))?.id : undefined;
  // The milestone the learner is in.
  const currentMs = stage.type === 'milestone' ? stage.id : stage.type === 'node' ? msOf(stage.id) : msOf(p.next) ?? journey.milestones[0]?.id;
  const arLines = Object.keys(ar).length;
  const deviceSwitch = (
    <span className="lp-seg" role="group" aria-label="Preview size">
      {(['desktop', 'phone'] as const).map(dv => <button key={dv} type="button" aria-pressed={device === dv} onClick={() => setDevice(dv)}>{dv === 'desktop' ? 'Desktop' : 'Phone'}</button>)}
    </span>
  );

  const screen = (
    <div className={`lp${present ? ' present' : ''}${device === 'phone' ? ' phone' : ''}`} ref={rootRef}>
      {present ? (
        <div className="lp-banner mini" role="note">
          <div className="wrap">
            <span className="lp-sim"><Icon name="eye" /> <b>Simulated preview</b></span>
            <span className="row">
              {deviceSwitch}
              {arLines > 0 && <button className="btn btn-sm lp-btn" type="button" aria-pressed={arabic} onClick={() => setArabic(a => !a)}>{arabic ? 'English' : 'العربية'}</button>}
              <button className="btn btn-sm lp-btn" type="button" ref={exitBtn} onClick={() => setPresent(false)} title="Leave present mode (Escape)"><Icon name="x" /> Exit</button>
            </span>
          </div>
        </div>
      ) : (
        <div className="lp-banner" role="note">
          <div className="wrap">
            <span className="lp-sim"><Icon name="eye" /> <span><b>Learner preview.</b> Progress, scores and prior proficiency on this screen are simulated. Nothing is recorded and no one is enrolled.</span></span>
            <span className="row">
              {deviceSwitch}
              <button className="btn btn-sm lp-btn" type="button" ref={presentBtn} onClick={() => setPresent(true)} title="Fill the screen with the preview, to show it to someone. Escape leaves."><Icon name="play" /> Present</button>
              {arLines > 0 && <button className="btn btn-sm lp-btn" type="button" aria-pressed={arabic} onClick={() => setArabic(a => !a)} title="Shows the confirmed Arabic for the journey's own text, right to left. Design detail with no Arabic, such as objectives and rubrics, stays in English, and so does recorded narration."><Icon name="book" /> {arabic ? 'Show English' : `Show Arabic (${arLines} of ${arabicCount(journey).total} lines confirmed)`}</button>}
              <button className="btn btn-sm lp-btn" type="button" onClick={reset}><Icon name="refresh" /> Reset</button>
              <Link className="btn btn-sm lp-btn" to={back}><Icon name="back" flip /> Back to the builder</Link>
            </span>
          </div>
        </div>
      )}

      <div className="lp-device">
        <div className="lp-frame" ref={frameRef} dir={arabic ? 'rtl' : 'ltr'} lang={arabic ? 'ar' : undefined} tabIndex={device === 'phone' ? 0 : undefined} role={device === 'phone' ? 'region' : undefined} aria-label={device === 'phone' ? 'Preview at phone size' : undefined}>
          <div className="wrap lp-grid">
            <aside className={menu ? 'lp-side open' : 'lp-side'} aria-label="Your path" ref={sideRef} onScroll={measure}>
              <button className="lp-side-toggle" type="button" aria-expanded={menu} onClick={() => setMenu(m => !m)}><Icon name="route" /> {u('Your path', 'مسارك')} · <span dir="ltr">{pct}%</span> <Icon name="chevron" flip /></button>
              <div className="lp-side-in">
                <div className="lp-progress">
                  <Ring value={p.mandatoryDone} total={p.mandatoryTotal} size={64} />
                  <div><b>{u(`${pct}% of mandatory items`, `${pct}% من العناصر الإلزامية`)}</b><span>{u('Simulated progress', 'تقدّم بالمحاكاة')}</span></div>
                </div>
                {branchDomains.map(dom => (
                  <label className="lp-switch" key={dom} dir="ltr" lang="en">
                    <input type="checkbox" checked={sim.meets.includes(dom)} onChange={e => setSim(s => ({ ...s, meets: e.target.checked ? [...s.meets, dom] : s.meets.filter(x => x !== dom) }))} />
                    <span><b>Simulate a fast track</b>Prior proficiency in {domainName(taxonomy, dom)} already meets the target.</span>
                  </label>
                ))}
                <label className="lp-persona" dir="ltr" lang="en">
                  <span><b>Preview as</b>Simulated. In delivery the platform places each learner from the pulse survey.</span>
                  <select value={persona} onChange={e => setPersona(e.target.value as SegmentId | '')}>
                    <option value="">No persona: core journey, standard support</option>
                    {SEGMENT_IDS.map(s => <option key={s} value={s}>{adoption.personas[s].name}</option>)}
                  </select>
                </label>
                <button className={stage.type === 'welcome' ? 'lp-item on' : 'lp-item'} type="button" onClick={() => open({ type: 'welcome' })}><Icon name="flag" /><span>{u('Welcome', 'الترحيب')}</span></button>
                <ol className="lp-path">
                  {journey.milestones.map((ms, mi) => {
                    const ids = ms.modules.flatMap(m => m.nodeIds).filter(id => p.views.has(id));
                    // Finished: its mandatory items are done, or every item where none is mandatory.
                    const must = ids.filter(id => p.views.get(id)!.node.mandatory);
                    const done = ids.length > 0 && (must.length ? must : ids).every(id => p.views.get(id)!.status === 'done');
                    const nDone = ids.filter(id => p.views.get(id)!.status === 'done').length;
                    // A finished milestone folds to one line, unless the learner is in it. Any milestone can be folded by hand.
                    const shown = openMs[ms.id] ?? !(done && ms.id !== currentMs);
                    return (
                      <li key={ms.id} className={`ms${done ? ' done' : ''}${shown ? '' : ' folded'}`}>
                        <div className="lp-ms-row">
                          <button className={stage.type === 'milestone' && stage.id === ms.id ? 'lp-ms on' : 'lp-ms'} type="button" onClick={() => open({ type: 'milestone', id: ms.id })}>
                            <span className="lp-ms-num" aria-hidden="true">{done ? <Icon name="check" /> : mi + 1}</span>
                            <span className="lp-ms-name">{tx(`m:${ms.id}:title`, ms.title)}<span className="sr-only">{done ? ', completed' : ''}</span></span>
                            <span className="lp-ms-count" dir="ltr"><span aria-hidden="true">{nDone}/{ids.length}</span><span className="sr-only">, {nDone} of {ids.length} items completed</span></span>
                          </button>
                          <button className="lp-ms-fold" type="button" aria-expanded={shown} aria-controls={`lp-ms-${ms.id}`} aria-label={`${shown ? 'Hide' : 'Show'} the items in milestone ${mi + 1}, ${ms.title}`} onClick={() => setOpenMs(o => ({ ...o, [ms.id]: !shown }))}><Icon name="chevron" flip /></button>
                        </div>
                        <ul id={`lp-ms-${ms.id}`} hidden={!shown}>
                          {ids.map(id => { const v = p.views.get(id)!; return (
                            <li key={id}>
                              <button className={`lp-item s-${v.status}${stage.type === 'node' && stage.id === id ? ' on' : ''}`} type="button" onClick={() => open({ type: 'node', id })}>
                                <Icon name={STATUS[v.status].icon} /><span>{tx(`n:${v.node.id}:title`, v.node.title)}<span className="sr-only">, {STATUS[v.status].word}</span></span>
                              </button>
                            </li>
                          ); })}
                        </ul>
                      </li>
                    );
                  })}
                </ol>
              </div>
              {more && <div className="lp-side-more"><button type="button" dir="ltr" onClick={() => sideRef.current?.scrollBy({ top: 220, behavior: reduce ? 'auto' : 'smooth' })}><Icon name="down" /> More below</button></div>}
            </aside>

            <div className="lp-stage">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={stageKey} initial={reduce ? { opacity: 0 } : { opacity: 0, transform: 'translateY(14px)' }} animate={{ opacity: 1, transform: 'translateY(0px)' }} exit={{ opacity: 0 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
                  {stage.type === 'welcome' && (
                    <section className="lp-hero">
                      <div className="lp-film">
                        {reduce ? <img src={pathFilm.poster} alt="" /> : <video src={pathFilm.src} poster={pathFilm.poster} autoPlay muted loop playsInline aria-hidden="true" />}
                        <div className="lp-film-shade" />
                        <div className="lp-film-text">
                          <span className="kicker">{u('Your learning journey', 'رحلتك التعليمية')}</span>
                          <h1>{tx('title', journey.title)}</h1>
                          <p>{tx('outcomes', journey.outcomes)}</p>
                        </div>
                      </div>
                      <dl className="lp-facts">
                        <div><dt>{journey.milestones.length}</dt><dd>{u('milestones', 'المراحل')}</dd></div>
                        <div><dt>{p.order.length}</dt><dd>{u('items', 'العناصر')}</dd></div>
                        <div><dt>{mins(d.mandatoryMin)}</dt><dd>{u('mandatory', 'إلزامي')}</dd></div>
                        <div><dt>{mins(d.optionalMin)}</dt><dd>{u('optional', 'اختياري')}</dd></div>
                      </dl>
                      {journey.welcome && (
                        <div className="lp-narration">
                          <span className="tag neutral"><Icon name="volume" /> {u('Narration script', 'نص التعليق الصوتي')}</span>
                          <p>{tx('welcome', journey.welcome)}</p>
                        </div>
                      )}
                      <div className="lp-milestones">
                        {journey.milestones.map((ms, mi) => (
                          <button key={ms.id} type="button" className="lp-mcard" onClick={() => open({ type: 'milestone', id: ms.id })}>
                            <Cover k={ms.cover} lazy />
                            <span className="lp-mcard-num">{mi + 1}</span><b>{tx(`m:${ms.id}:title`, ms.title)}</b><span>{tx(`m:${ms.id}:outcome`, ms.outcome)}</span>
                          </button>
                        ))}
                      </div>
                      <Support journey={journey} model={adoption} persona={persona} tx={tx} when="all" />
                      <div className="row">{p.next && <button className="btn btn-primary btn-lg" type="button" onClick={() => open({ type: 'node', id: p.next! })}>{sim.done.length ? u('Continue', 'متابعة') : u('Start the journey', 'ابدأ الرحلة')} <Icon name="arrow" flip /></button>}</div>
                    </section>
                  )}

                  {stage.type === 'milestone' && (() => {
                    const ms = journey.milestones.find(m => m.id === stage.id); if (!ms) return null;
                    const mi = journey.milestones.indexOf(ms);
                    return (
                      <section className="lp-card">
                        <div className="lp-cover"><Cover k={ms.cover} /><div className="lp-film-shade" /><div className="lp-film-text"><span className="kicker">{u(`Milestone ${mi + 1} of ${journey.milestones.length}`, `المرحلة ${mi + 1} من ${journey.milestones.length}`)}</span><h1>{tx(`m:${ms.id}:title`, ms.title)}</h1><p>{tx(`m:${ms.id}:outcome`, ms.outcome)}</p></div></div>
                        <div className="lp-body">
                          {ms.narration && (
                            <div className="lp-narration">
                              <span className="tag neutral"><Icon name="volume" /> {u('Narration script', 'نص التعليق الصوتي')}</span>
                              <p>{tx(`m:${ms.id}:narration`, ms.narration)}</p>
                            </div>
                          )}
                          <Support journey={journey} model={adoption} persona={persona} tx={tx} when={ms.id} />
                          {ms.modules.map(mod => (
                            <div key={mod.id} className="lp-module">
                              <h2>{tx(`d:${mod.id}:title`, mod.title)} <span className={mod.mandatory ? 'tag' : 'tag neutral'}>{mod.mandatory ? u('Mandatory', 'إلزامي') : u('Optional', 'اختياري')}</span></h2>
                              <ul>
                                {mod.nodeIds.filter(id => p.views.has(id)).map(id => { const v = p.views.get(id)!; return (
                                  <li key={id}><button type="button" className={`lp-row s-${v.status}`} onClick={() => open({ type: 'node', id })}>
                                    <span className="lp-row-icon"><Icon name={KIND_ICON[v.node.kind]} /></span>
                                    <span className="lp-row-text"><b>{tx(`n:${v.node.id}:title`, v.node.title)}</b><small>{kind(v.node.kind)} · {mins(v.node.durationMin)}</small></span>
                                    <span className="lp-status"><Icon name={STATUS[v.status].icon} /> {word(v.status)}</span>
                                  </button></li>
                                ); })}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  })()}

                  {stage.type === 'node' && (() => {
                    const v = p.views.get(stage.id);
                    if (!v) return (
                      <section className="lp-card"><div className="lp-body"><div className="lp-state s-blocked" role="alert"><Icon name="search" /><div><b>This item is not in the journey</b><span>The link points to an item that has been removed or renamed.</span></div></div>
                        <div className="lp-actions"><button className="btn btn-primary" type="button" onClick={() => open({ type: 'welcome' })}>Go to the welcome screen</button></div></div></section>
                    );
                    const n = v.node, a = init.activities.find(x => x.id === n.activityId);
                    const ms = journey.milestones.find(m => m.modules.some(x => x.nodeIds.includes(n.id)))!;
                    const mod = ms.modules.find(x => x.nodeIds.includes(n.id))!;
                    const fb = v.fallbackId ? p.views.get(v.fallbackId) : undefined;
                    const failed = sim.failed.includes(n.id);
                    const remediation = n.assessment?.remediationNodeId ? p.views.get(n.assessment.remediationNodeId) : undefined;
                    const prev = idx > 0 ? p.order[idx - 1] : null, next = idx < p.order.length - 1 ? p.order[idx + 1] : null;
                    const samples = samplesFor(init, n);
                    const wait = waits.find(w => w.nodeId === n.id);
                    const title = (id: string) => { const t = journey.nodes.find(x => x.id === id); return t ? tx(`n:${id}:title`, t.title) : id; };
                    return (
                      <section className="lp-card">
                        <div className="lp-cover small"><img src={modalityCover(a?.type)} alt="" /><div className="lp-film-shade" />
                          <div className="lp-film-text"><span className="kicker">{tx(`m:${ms.id}:title`, ms.title)} · {tx(`d:${mod.id}:title`, mod.title)}</span><h1>{tx(`n:${n.id}:title`, n.title)}</h1>
                            <div className="row"><span className="lp-pill"><Icon name={KIND_ICON[n.kind]} /> {kind(n.kind)}</span>{a && <span className="lp-pill">{arabic ? MODALITY_AR[a.type] : MODALITY_NAMES[a.type]}</span>}<span className="lp-pill"><Icon name="clock" /> {mins(n.durationMin)}</span><span className="lp-pill">{n.mandatory ? u('Mandatory', 'إلزامي') : u('Optional', 'اختياري')}</span></div>
                          </div>
                        </div>
                        <div className="lp-body">
                          <div className={`lp-state s-${v.status}`} role="status">
                            <Icon name={STATUS[v.status].icon} />
                            <div>
                              <b>{word(v.status)}{v.viaBranch ? u(' on your fast track', ' في مسارك السريع') : ''}</b>
                              {v.status === 'locked' && <span>{u('Opens after:', 'يُفتح بعد:')} {v.waitingIds.map((id, k) => <span key={id}>{k > 0 && u(', ', '، ')}<button type="button" className="lp-link" onClick={() => open({ type: 'node', id })}>{title(id)}</button></span>)}.</span>}
                              {v.status === 'bypassed' && <span>{u(`${v.reason} You can still take it.`, 'اختياري في المسار السريع: مستوى إتقانك السابق يحقق المستهدف. يمكنك أخذه إن رغبت.')}</span>}
                              {v.status === 'blocked' && <span>{u('This guided activity runs inside the live system and is not ready to be delivered.', 'يُنفَّذ هذا النشاط الإرشادي داخل النظام الفعلي، وهو غير جاهز للتقديم بعد.')} {arabic ? <span dir="ltr" lang="en" className="lp-en-block">{v.reason}</span> : v.reason}</span>}
                              {v.status === 'done' && <span>{u('Simulated completion. No real record exists.', 'إكمال بالمحاكاة. لا يوجد سجل فعلي.')}</span>}
                              {v.status === 'available' && v.viaBranch && <span>{u('Opened early because prior proficiency already meets the target.', 'فُتح مبكرًا لأن مستوى الإتقان السابق يحقق المستهدف.')}</span>}
                              {v.status === 'available' && failed && <span>{u(`Simulated result: not yet passed. ${n.assessment ? `${n.assessment.attempts} attempts are allowed.` : ''}`, `نتيجة بالمحاكاة: لم يُجتز بعد.${n.assessment ? ` عدد المحاولات المسموح بها: ${n.assessment.attempts}.` : ''}`)}</span>}
                            </div>
                          </div>
                          {wait && !present && (
                            <DesignerNote block>This item is mandatory but opens only after {wait.optionalIds.length === 1 ? 'an optional item' : 'optional items'} ({wait.optionalIds.map(id => journey.nodes.find(x => x.id === id)?.title ?? id).join(', ')}), so a learner cannot skip {wait.optionalIds.length === 1 ? 'it' : 'them'}. The journey checks list this as a problem to fix in the builder.</DesignerNote>
                          )}

                          {v.status === 'blocked' && (
                            <div className="lp-fallback">
                              <span className="kicker">{u('Your alternative', 'البديل المتاح لك')}</span>
                              {fb ? (
                                <button type="button" className="lp-row" onClick={() => open({ type: 'node', id: fb.node.id })}>
                                  <span className="lp-row-icon"><Icon name={KIND_ICON[fb.node.kind]} /></span>
                                  <span className="lp-row-text"><b>{tx(`n:${fb.node.id}:title`, fb.node.title)}</b><small>{u('Do this instead. It covers the same objective.', 'أنجز هذا العنصر بدلًا منه، فهو يغطي الهدف نفسه.')}</small></span>
                                  <span className="lp-status"><Icon name={STATUS[fb.status].icon} /> {word(fb.status)}</span>
                                </button>
                              ) : <p dir="ltr" lang="en">No alternative has been set for this item. The design cannot be approved until one is.</p>}
                            </div>
                          )}

                          {a && a.objectiveIds.length > 0 && (
                            <div className="lp-block"><h2>{u('What this builds', 'ما الذي يبنيه هذا العنصر')}</h2>
                              <ul className="lp-objectives">{a.objectiveIds.map(oid => { const o = init.objectives.find(x => x.id === oid); return o ? <li key={oid}><Icon name="target" /><span><b>{plain(o.action)}</b><small>{plain(`${domainName(taxonomy, o.domainId)} · You have it when: ${o.criterion}`)}</small></span></li> : null; })}</ul>
                            </div>
                          )}
                          {samples.map(sc => (
                            <div className="lp-block lp-sample" key={sc.id}>
                              <h2>{u('A sample from this activity', 'نموذج من هذا النشاط')} <span className="tag neutral">{u('Written practice scenario', 'حالة تدريبية مكتوبة')}</span></h2>
                              <div className="lp-sample-card" dir="ltr" lang="en">
                                <b>{plain(sc.title)}</b>
                                <p>{plain(sc.situation)}</p>
                                <ol>{sc.questions.map(q => <li key={q.id}><span>{plain(q.prompt)}</span>{!present && q.lookFor.trim() && <DesignerNote>A good answer: {q.lookFor}</DesignerNote>}</li>)}</ol>
                                <span className="caption">A sample only. Answers are not collected or scored on this screen.</span>
                              </div>
                            </div>
                          ))}
                          {n.assessment && (
                            <div className="lp-block"><h2>{u('How it is assessed', 'كيف يُقيَّم')}</h2>
                              <dl className="lp-dl">
                                <div><dt>{u('Rubric', 'معايير التقييم')}</dt><dd>{n.assessment.rubric.trim() ? plain(n.assessment.rubric) : <DesignerNote mini={present}>The rubric is not written yet.</DesignerNote>}</dd></div>
                                <div><dt>{u('Pass threshold', 'حد الاجتياز')}</dt><dd>{n.assessment.passThreshold.trim() ? plain(n.assessment.passThreshold) : <DesignerNote mini={present}>The pass threshold is not set yet.</DesignerNote>}</dd></div>
                                <div><dt>{u('Attempts', 'المحاولات')}</dt><dd>{n.assessment.attempts}</dd></div>
                              </dl>
                            </div>
                          )}
                          {n.evidence && <div className="lp-block"><h2>{u('What you leave behind', 'الدليل الذي تقدّمه')}</h2><p>{plain(n.evidence)}</p></div>}

                          <div className="lp-actions">
                            {(v.status === 'available' || v.status === 'bypassed') && (n.assessment ? (
                              <>
                                <button className="btn btn-primary" type="button" onClick={() => complete(n.id)}><Icon name="check" /> {u('Simulate a pass', 'محاكاة الاجتياز')}</button>
                                <button className="btn lp-btn" type="button" onClick={() => fail(n.id)}>{u('Simulate not yet passed', 'محاكاة عدم الاجتياز')}</button>
                                {failed && remediation && <button className="btn lp-btn" type="button" onClick={() => open({ type: 'node', id: remediation.node.id })}>{u('Go to:', 'انتقل إلى:')} {tx(`n:${remediation.node.id}:title`, remediation.node.title)}</button>}
                              </>
                            ) : <button className="btn btn-primary" type="button" onClick={() => complete(n.id)}><Icon name="check" /> {u('Mark as complete (simulated)', 'تحديد كمكتمل (محاكاة)')}</button>)}
                            {v.status === 'done' && <button className="btn lp-btn" type="button" onClick={() => undo(n.id)}><Icon name="refresh" /> {u('Undo the simulated completion', 'التراجع عن الإكمال بالمحاكاة')}</button>}
                          </div>
                          <div className="lp-nav">
                            {prev ? <button className="btn lp-btn" type="button" onClick={() => open({ type: 'node', id: prev })}><Icon name="back" flip /> {u('Previous', 'السابق')}</button> : <span />}
                            {p.complete ? <button className="btn btn-primary" type="button" onClick={() => open({ type: 'finish' })}>{u('See the finish', 'عرض الختام')} <Icon name="arrow" flip /></button>
                              : next ? <button className="btn lp-btn" type="button" onClick={() => open({ type: 'node', id: next })}>{u('Next', 'التالي')} <Icon name="arrow" flip /></button> : <span />}
                          </div>
                        </div>
                      </section>
                    );
                  })()}

                  {stage.type === 'finish' && (
                    <section className="lp-card lp-finish">
                      <div className="lp-burst" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}</div>
                      <Ring value={p.mandatoryDone} total={p.mandatoryTotal} size={120} />
                      <h1>{u('Journey complete', 'اكتملت الرحلة')}</h1>
                      <p>{u('Every mandatory item in this journey has been completed in the simulation. In delivery, readiness would be judged from the evidence each assessment produces, not from this screen.', 'اكتملت في هذه المحاكاة جميع العناصر الإلزامية في الرحلة. عند التنفيذ الفعلي، يُحكم على الجاهزية من الأدلة التي ينتجها كل تقييم، لا من هذه الشاشة.')}</p>
                      <Support journey={journey} model={adoption} persona={persona} tx={tx} when="end" />
                      <div className="row" style={{ justifyContent: 'center' }}>
                        <button className="btn lp-btn" type="button" onClick={reset}><Icon name="refresh" /> {u('Start again', 'البدء من جديد')}</button>
                        {present ? <button className="btn btn-primary" type="button" onClick={() => setPresent(false)}>{u('Exit present mode', 'الخروج من وضع العرض')}</button> : <Link className="btn btn-primary" to={back}>{u('Back to the builder', 'العودة إلى أداة البناء')}</Link>}
                      </div>
                    </section>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
  // In present mode the screen is drawn on the body, above the studio's own frame.
  return present ? createPortal(screen, document.body) : screen;
}

// The support a learner in the chosen persona would get, beside the core journey. "all" lists the
// whole track; a milestone id lists what follows that milestone; "end" what follows the journey.
function Support({ journey, model, persona, when, tx }: { journey: Journey; model: AdoptionModel; persona: SegmentId | ''; when: string; tx: (key: string, en: string | undefined) => ReactNode }) {
  if (!persona) return null;
  const t = trackOf(journey, persona);
  const list = (t?.supports ?? []).filter(s => when === 'all' || s.timing === when);
  if (when !== 'all' && list.length === 0) return null;
  return (
    <aside dir="ltr" className={`lp-support p-${persona}`} aria-label={`Support for ${model.personas[persona].name}`}>
      <img src={personaImage(persona)} alt="" />
      <div>
        <span className="kicker">{when === 'all' ? 'Your support track' : 'Support at this point'} · simulated persona: {model.personas[persona].name}</span>
        {list.length === 0 ? <p>No extra support has been designed for this persona, so this learner gets the core journey with standard support.</p> : <>
          {when === 'all' && t?.focus && <p>{t.focus}</p>}
          <ul>{list.map(s => <li key={s.id}><b>{s.title ? tx(`s:${s.id}:title`, s.title) : 'Untitled support'}</b><small>{[s.format, timingName(journey, s.timing)].filter(Boolean).join(' · ')}</small>{s.message?.trim() && <span className="lp-msg">{tx(`s:${s.id}:message`, s.message.trim())}</span>}</li>)}</ul>
        </>}
        <span className="caption">The path, the mandatory items and the assessments are the same for every persona.</span>
      </div>
    </aside>
  );
}
