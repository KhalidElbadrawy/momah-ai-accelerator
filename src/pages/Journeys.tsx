// The Journey Builder: the list of journeys, and the canvas where one journey is designed.
// A journey is a structured pathway: milestones hold modules, modules hold items, and links add
// prerequisites and branches. Everything on the canvas can be done with the keyboard.
import { Tracks } from '../components/Tracks.tsx';
import { roleMix } from '../../shared/adoption.ts';
import { Pentagon } from '../components/Architecture.tsx';
import { architecture, journeyCoverage, rank, roleSeries } from '../../shared/rules/architecture.ts';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DraftJourney, NarrationTools } from '../components/Rafeeq.tsx';
import { Reorder, useDragControls } from 'motion/react';
import { ArabicPanel } from '../components/Assist.tsx';
import { ChangeCover } from '../components/ChangeCover.tsx';
import { changesAnswered, impactCoverage } from '../../shared/rules/impacts.ts';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Crumbs, FlowFoot, InitTabs, Missing, useInit } from '../components/InitFrame.tsx';
import { Check, ConfirmDelete, Drawer, Multi, Num, Select, Text } from '../components/Form.tsx';
import { useApp, useTaxonomy } from '../state.tsx';
import { newId } from '../view.ts';
import { COVERS, imageUrl, isClip, modalityCover } from '../media.ts';
import { Cover } from '../components/Cover.tsx';
import { api, errorMessage } from '../api.ts';
import type { Activity, Edge, Initiative, Journey, JourneyNode, LevelId, Milestone, NodeKind, Taxonomy } from '../../shared/model.ts';
import { DAP_MODALITIES } from '../../shared/model.ts';
import { dapBlocked, journeyDuration, journeyNodeOrder, validateJourney, type GraphFinding } from '../../shared/rules/graph.ts';
import { confirmBasis } from '../../shared/rules/review.ts';
import { JOURNEY_STATUS_NAMES, MODALITY_NAMES, NODE_KIND_NAMES, SEVERITY_NAMES, minutes } from '../../shared/names.ts';
import { domainName, levelName } from '../../shared/taxonomy.ts';

export const KIND_ICON: Record<NodeKind, IconName> = { activity: 'book', assessment: 'target', practice: 'hand', support: 'life' };

// ---------- List ----------
export function JourneysPage() { return <Ready><JourneyList /></Ready>; }
function JourneyList() {
  const { view, init, update } = useInit();
  const nav = useNavigate();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [roleId, setRoleId] = useState('');
  const [params, setParams] = useSearchParams();
  const [drafting, setDrafting] = useState(() => params.has('draft'));
  const closeDraft = () => { setDrafting(false); if (params.has('draft')) setParams({}, { replace: true }); };
  if (!view || !init) return <Missing />;
  const role = roleId || init.roles[0]?.id || '';
  const create = () => {
    const id = newId('j');
    // A role with a user type starts from that type's journey outline; otherwise from one milestone.
    const outline = view.solution?.userTypes?.find(u => u.id === init.roles.find(r => r.id === role)?.userTypeId)?.milestones.filter(m => m.trim()) ?? [];
    update(d => {
      d.journeys.push({ id, title: title.trim(), roleId: role, audience: d.roles.find(r => r.id === role)?.name ?? '', outcomes: '', language: 'English', version: 1, status: 'draft',
        milestones: (outline.length ? outline : ['First milestone']).map((t, k) => ({ id: newId('ms'), title: t, outcome: '', modules: [{ id: newId('mod'), title: k === 0 && !outline.length ? 'First module' : 'Module 1', objectiveIds: [], mandatory: true, nodeIds: [] }] })), nodes: [], edges: [] });
    });
    nav(`/i/${init.id}/journeys/${id}`);
  };
  return (
    <div className="wrap page">
      <Crumbs init={init} trail={[{ label: 'Journeys' }]} />
      <div className="page-head">
        <div><h1 className="heading-xl">Journeys</h1><p className="muted">One learning journey for each role. Open a journey to design it, or preview it as a learner would see it.</p></div>
        <div className="row">
          <button className="btn btn-outline rafeeq-cta" type="button" onClick={() => setDrafting(true)} disabled={init.roles.length === 0} title={init.roles.length === 0 ? 'Add an affected role in “Affected roles” first' : undefined}><Icon name="sparkle" /> Draft with Rafeeq</button>
          <button className="btn btn-primary" type="button" onClick={() => setAdding(true)} disabled={init.roles.length === 0} title={init.roles.length === 0 ? 'Add an affected role in “Affected roles” first' : undefined}><Icon name="plus" /> New journey</button>
        </div>
      </div>
      <InitTabs view={view} at={11} />
      {init.roles.length === 0 && <div className="alert info" role="note" style={{ marginBlockEnd: 24 }}><Icon name="info" /><div><b>A journey belongs to a role</b>Add the affected roles in “Affected roles” before building a journey. <Link to={`/i/${init.id}/steps/4`}>Go to “Affected roles”</Link></div></div>}
      {init.journeys.length === 0 ? (
        <div className="state"><Icon name="route" /><h2 className="heading-sm">No journeys yet</h2><p>A journey arranges the activities from the catalogue into milestones a learner can follow.</p></div>
      ) : (
        <div className="journey-cards">
          {init.journeys.map((j, i) => {
            const d = journeyDuration(j), crit = validateJourney(j, init.dap).filter(f => f.severity === 'critical').length;
            const blocked = j.nodes.filter(n => dapBlocked(n, init.dap)).length;
            return (
              <article className="journey-card" key={j.id} data-reveal style={{ '--i': i } as React.CSSProperties}>
                <div className="jc-cover"><Cover k={j.cover} lazy /><span className="tag neutral">{JOURNEY_STATUS_NAMES[j.status]} · v{j.version}</span></div>
                <div className="jc-body">
                  <span className="caption faint">{init.roles.find(r => r.id === j.roleId)?.name ?? 'Role removed'}</span>
                  <h2 className="heading-sm">{j.title}</h2>
                  <p className="body-sm muted">{j.outcomes || 'No outcomes written yet.'}</p>
                  <dl className="jc-stats">
                    <div><dt>{j.milestones.length}</dt><dd>milestones</dd></div>
                    <div><dt>{journeyNodeOrder(j).length}</dt><dd>items</dd></div>
                    <div><dt>{minutes(d.mandatoryMin)}</dt><dd>mandatory</dd></div>
                  </dl>
                  <div className="row">
                    {crit ? <span className="tag warn"><Icon name="warn" /> {crit} problem{crit === 1 ? '' : 's'} to fix</span> : <span className="tag"><Icon name="check" /> Checks pass</span>}
                    {blocked > 0 && <span className="tag warn"><Icon name="lock" /> {blocked} DAP-blocked</span>}
                  </div>
                  <div className="row jc-actions">
                    <Link className="btn btn-primary" to={`/i/${init.id}/journeys/${j.id}`}>Open builder <Icon name="arrow" flip /></Link>
                    <Link className="btn btn-outline" to={`/i/${init.id}/journeys/${j.id}/preview`}><Icon name="eye" /> Preview as learner</Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <FlowFoot id={init.id} n={11} />
      <Drawer open={drafting} kicker="Rafeeq" title="Draft a journey" onClose={closeDraft}>
        {drafting && <DraftJourney init={init} update={update} startRole={params.get('draft') ?? undefined} onClose={closeDraft} />}
      </Drawer>
      <Drawer open={adding} title="New journey" onClose={() => setAdding(false)}
        footer={<><button className="btn btn-primary" type="button" disabled={!title.trim() || !role} onClick={create}>Create journey</button><button className="btn btn-outline" type="button" onClick={() => setAdding(false)}>Cancel</button></>}>
        <Text label="Journey title" value={title} onChange={setTitle} required hint="For example: Licensing Officer: working with the Permit & Licensing Agent" />
        <Select label="Role" value={role} onChange={setRoleId} options={init.roles.map(r => [r.id, r.name] as const)} hint="The role decides which activities and objectives apply." />
      </Drawer>
    </div>
  );
}

// ---------- Changes to a journey ----------
const modulesOf = (j: Journey) => j.milestones.flatMap(m => m.modules);
const moduleOf = (j: Journey, nodeId: string) => modulesOf(j).find(m => m.nodeIds.includes(nodeId));
function moveNode(j: Journey, nodeId: string, dir: -1 | 1): string {
  const mods = modulesOf(j), mi = mods.findIndex(m => m.nodeIds.includes(nodeId));
  if (mi < 0) return '';
  const mod = mods[mi], i = mod.nodeIds.indexOf(nodeId), t = i + dir;
  if (t >= 0 && t < mod.nodeIds.length) { [mod.nodeIds[i], mod.nodeIds[t]] = [mod.nodeIds[t], mod.nodeIds[i]]; return `position ${t + 1} of ${mod.nodeIds.length} in ${mod.title}`; }
  const dest = mods[mi + dir];
  if (!dest) return '';
  mod.nodeIds.splice(i, 1);
  if (dir === 1) dest.nodeIds.unshift(nodeId); else dest.nodeIds.push(nodeId);
  return `${dir === 1 ? 'the start' : 'the end'} of ${dest.title}`;
}
function removeNode(j: Journey, id: string) {
  j.nodes = j.nodes.filter(n => n.id !== id);
  modulesOf(j).forEach(m => { m.nodeIds = m.nodeIds.filter(x => x !== id); });
  j.edges = j.edges.filter(e => e.from !== id && e.to !== id);
  j.nodes.forEach(n => { if (n.fallbackNodeId === id) n.fallbackNodeId = null; if (n.assessment?.remediationNodeId === id) n.assessment.remediationNodeId = null; });
}

type Sel = { type: 'node' | 'milestone' | 'module' | 'journey' | 'add'; id: string } | null;

// What the journey reaches on its role's capability architecture, as designed so far. The shape
// fills as activities that serve the role's objectives are placed in the journey.
function Coverage({ init, journey, taxonomy }: { init: Initiative; journey: Journey; taxonomy: Taxonomy }) {
  const [open, setOpen] = useState(false);
  const a = architecture(init, taxonomy), row = a.rows.find(r => r.role.id === journey.roleId);
  if (!row || !row.cells.some(c => c.target && c.target.level !== 'excluded')) return null;
  const cov = journeyCoverage(init, journey);
  const need = row.cells.filter(c => c.target && c.target.level !== 'excluded');
  const reached = need.filter(c => { const l = cov.get(c.domain.id); return l && rank(l) >= rank(c.target!.level as LevelId); }).length;
  return (
    <section className={open ? 'coverage open' : 'coverage'} aria-labelledby="cov-h">
      <div className="coverage-head">
        <Icon name="target" />
        <h2 className="label" id="cov-h">Capability coverage · {row.role.name}</h2>
        <span className="body-sm muted">{reached} of {need.length} required domains reached at their target level</span>
        <button className="link-btn" type="button" aria-expanded={open} aria-controls="cov-body" onClick={() => setOpen(o => !o)}>{open ? 'Hide' : 'Show'} the detail</button>
      </div>
      {open && <div className="coverage-body" id="cov-body">
      <Pentagon taxonomy={taxonomy} domains={a.domains} series={[roleSeries(row)]} coverage={a.domains.map(d => { const l = cov.get(d.id); return l ? rank(l) : null; })} size={128} compact />
      <div>
        <p className="body-sm muted">Reached by the activities placed so far. This is the design, not a learner's progress.</p>
        <ul>
          {need.map(c => {
            const l = cov.get(c.domain.id), ok = !!l && rank(l) >= rank(c.target!.level as LevelId);
            return <li key={c.domain.id} className={ok ? 'ok' : ''}><Icon name={ok ? 'check' : 'progress'} /><span>{c.domain.name}</span><small>{l ? `${levelName(taxonomy, l)} of ${levelName(taxonomy, c.target!.level)}` : `Nothing yet · target ${levelName(taxonomy, c.target!.level)}`}</small></li>;
          })}
        </ul>
      </div>
      </div>}
    </section>
  );
}

// ---------- Builder ----------
export function JourneyBuilderPage() { return <Ready><Builder /></Ready>; }
function Builder() {
  const { view, init, update } = useInit();
  const { jid } = useParams();
  const taxonomy = useTaxonomy(init);
  const { adoption } = useApp();
  const [linked] = useSearchParams();
  // ?item=<id> opens the builder with that item's panel showing.
  const [sel, setSel] = useState<Sel>(() => linked.get('item') ? { type: 'node', id: linked.get('item')! } : null);
  const [said, setSaid] = useState('');
  // A link to one item is a question about why it is there, so its panel opens on that part.
  useEffect(() => { if (!linked.get('item')) return; const t = window.setTimeout(() => document.getElementById('why-here')?.scrollIntoView({ block: 'start' }), 350); return () => window.clearTimeout(t); }, [linked]);
  // Folded while everything passes, so the canvas comes first; open when something needs attention.
  const [showChecksSet, setShowChecks] = useState<boolean | null>(null);
  const journey = init?.journeys.find(j => j.id === jid);
  const findings = useMemo(() => journey && init ? validateJourney(journey, init.dap) : [], [journey, init]);
  const cover = useMemo(() => journey && init ? impactCoverage(init, journey) : [], [journey, init]);
  const needsLook = findings.some(f => f.severity === 'critical') || cover.some(c => c.state === 'open');
  // Once open it stays open, so answering the last point does not fold the panel under the cursor.
  useEffect(() => { if (showChecksSet === null && needsLook) setShowChecks(true); }, [needsLook, showChecksSet]);
  if (!view || !init) return <Missing />;
  if (!journey) return <div className="wrap page"><div className="state" role="alert"><Icon name="search" /><h1 className="heading-sm">This journey could not be found</h1><Link className="btn btn-primary" to={`/i/${init.id}/journeys`}>All journeys</Link></div></div>;

  const change = (fn: (j: Journey, d: Initiative) => void) => update(d => { const j = d.journeys.find(x => x.id === jid); if (j) fn(j, d); });
  const byId = new Map(journey.nodes.map(n => [n.id, n]));
  const d = journeyDuration(journey);
  const critical = findings.filter(f => f.severity === 'critical');
  const flagged = new Set(findings.flatMap(f => f.nodeIds));
  const openCover = cover.filter(c => c.state === 'open').length;
  const showChecks = showChecksSet ?? needsLook;
  // A hands-on catalogue activity goes in as a practice item at the end of the journey, for the designer to place.
  const addPractice = (a: Activity) => {
    const id = newId('n');
    update(dr => {
      const j = dr.journeys.find(x => x.id === jid); const mod = j && modulesOf(j).at(-1); if (!j || !mod) return;
      const cov = a.type === 'guidedWalkthrough' || a.type === 'inWorkflowPractice' ? dr.interventions.find(x => x.modality === a.type && a.objectiveIds.includes(x.objectiveId))?.dapCoverageId ?? null : null;
      j.nodes.push({ id, kind: 'practice', title: a.title, activityId: a.id, mandatory: true, durationMin: a.durationMin, assessment: null, dapCoverageId: cov, fallbackNodeId: null, evidence: '' });
      mod.nodeIds.push(id);
      confirmBasis(dr, new Set([`node:${id}`]));
    });
    setSaid(`${a.title} added as a practice item at the end of the journey.`);
    setSel({ type: 'node', id });
  };
  const move = (id: string, dir: -1 | 1) => {
    let where = '';
    change(j => { where = moveNode(j, id, dir); });
    setSaid(where ? `${byId.get(id)?.title} moved to ${where}.` : `${byId.get(id)?.title} is already at the ${dir === 1 ? 'end' : 'start'} of the journey.`);
  };
  const addMilestone = () => {
    const id = newId('ms');
    change(j => { j.milestones.push({ id, title: 'New milestone', outcome: '', modules: [{ id: newId('mod'), title: 'New module', objectiveIds: [], mandatory: true, nodeIds: [] }] }); });
    setSel({ type: 'milestone', id });
  };
  const selNode = sel?.type === 'node' ? byId.get(sel.id) : undefined;
  const selMs = sel?.type === 'milestone' ? journey.milestones.find(m => m.id === sel.id) : undefined;
  const selMod = sel?.type === 'module' ? modulesOf(journey).find(m => m.id === sel.id) : undefined;
  const role = init.roles.find(r => r.id === journey.roleId);

  return (
    <div className="jb">
      <div className="wrap jb-top">
        <Crumbs init={init} trail={[{ label: 'Journeys', to: `/i/${init.id}/journeys` }, { label: journey.title }]} />
        <div className="jb-head">
          <div className="jb-title">
            <span className="caption faint">Journey Builder · {role?.name ?? 'Role removed'}</span>
            <h1 className="heading-lg">{journey.title}</h1>
            <div className="row">
              <span className="tag neutral">{JOURNEY_STATUS_NAMES[journey.status]} · v{journey.version}</span>
              <span className="chip"><Icon name="layers" /> {journey.milestones.length} milestones · {journeyNodeOrder(journey).length} items</span>
              <span className="chip"><Icon name="clock" /> {minutes(d.mandatoryMin)} mandatory{d.optionalMin ? ` · ${minutes(d.optionalMin)} optional` : ''}</span>
              {init.synthetic && <span className="tag info"><Icon name="info" /> Synthetic data</span>}
            </div>
          </div>
          <div className="row">
            <button className="btn btn-outline" type="button" onClick={() => setSel({ type: 'journey', id: journey.id })}><Icon name="settings" /> Journey settings</button>
            <ArabicPanel init={init} journey={journey} change={fn => change(j => fn(j))} />
            <Link className="btn btn-outline" to={`/i/${init.id}/journeys/${journey.id}/manifest`}><Icon name="file" /> Manifest</Link>
            <Link className="btn btn-primary" to={`/i/${init.id}/journeys/${journey.id}/preview`}><Icon name="eye" /> Preview as learner</Link>
          </div>
        </div>

        <section className={`checks ${critical.length ? 'bad' : 'good'}`} aria-labelledby="checks-h">
          <button className="checks-head" type="button" aria-expanded={showChecks} onClick={() => setShowChecks(!showChecks)}>
            <Icon name={critical.length ? 'warn' : 'check'} />
            <b id="checks-h">{critical.length ? `${critical.length} problem${critical.length === 1 ? '' : 's'} to fix before this journey can be approved` : 'Journey checks pass'}</b>
            {openCover > 0 && <span className="tag warn"><Icon name="flag" /> {openCover} high-severity change{openCover === 1 ? '' : 's'} not practised</span>}
            <span className="body-sm muted">{critical.length ? '' : 'No loops, no broken links, every mandatory item can be reached, every assessment has a rubric.'}</span>
            <Icon name="chevron" />
          </button>
          {showChecks && findings.length > 0 && (
            <ul>{findings.map((f, i) => <li key={i}><Finding f={f} onOpen={id => setSel({ type: 'node', id })} /></li>)}</ul>
          )}
          {showChecks && <ChangeCover init={init} journey={journey} cover={cover} change={fn => change(j => fn(j))} onOpen={id => setSel({ type: 'node', id })} onAdd={addPractice} />}
        </section>
        <Coverage init={init} journey={journey} taxonomy={taxonomy} />
        <Tracks init={init} journey={journey} model={adoption} share={s => roleMix(init, journey.roleId)?.[s] ?? null} change={fn => change(j => fn(j))} />
      </div>

      <p className="sr-only" role="status" aria-live="polite">{said}</p>
      <div className="jb-canvas" tabIndex={0} role="region" aria-label="Journey canvas: milestones side by side">
        {journey.milestones.map((ms, mi) => (
          <section className="lane" key={ms.id} aria-label={`Milestone ${mi + 1}: ${ms.title}`}>
            <header className="lane-head">
              {imageUrl(ms.cover) ? <Cover k={ms.cover} lazy /> : <div className="lane-nocover" />}
              <div className="lane-shade" />
              <span className="lane-num" aria-hidden="true">{mi + 1}</span>
              <div className="lane-text"><h2>{ms.title}</h2><p>{ms.outcome || 'No outcome written yet.'}</p></div>
              <button className="lane-edit" type="button" onClick={() => setSel({ type: 'milestone', id: ms.id })}><Icon name="edit" /> <span>Edit milestone</span></button>
            </header>
            <div className="lane-body">
              {ms.modules.map(mod => (
                <div className="module" key={mod.id}>
                  <div className="module-head">
                    <h3>{mod.title}</h3>
                    <span className={mod.mandatory ? 'tag' : 'tag neutral'}>{mod.mandatory ? 'Mandatory' : 'Optional'}</span>
                    <button className="btn btn-ghost btn-sm icon-btn" type="button" onClick={() => setSel({ type: 'module', id: mod.id })} aria-label={`Edit module ${mod.title}`}><Icon name="edit" /></button>
                  </div>
                  <Reorder.Group as="ol" axis="y" className="nodes" values={mod.nodeIds} onReorder={ids => change(j => { const m = modulesOf(j).find(x => x.id === mod.id); if (m) m.nodeIds = ids as string[]; })}>
                    {mod.nodeIds.map(id => byId.get(id)).filter((n): n is JourneyNode => !!n).map(n => (
                      <NodeCard key={n.id} node={n} init={init} journey={journey} flagged={flagged.has(n.id)} selected={sel?.type === 'node' && sel.id === n.id}
                        onOpen={() => setSel({ type: 'node', id: n.id })} onMove={dir => move(n.id, dir)} />
                    ))}
                  </Reorder.Group>
                  {mod.nodeIds.length === 0 && <p className="module-empty">No items yet.</p>}
                  <button className="add-item" type="button" onClick={() => setSel({ type: 'add', id: mod.id })}><Icon name="plus" /> Add item</button>
                </div>
              ))}
              <button className="add-module" type="button" onClick={() => { const id = newId('mod'); change(j => { j.milestones.find(m => m.id === ms.id)?.modules.push({ id, title: 'New module', objectiveIds: [], mandatory: true, nodeIds: [] }); }); setSel({ type: 'module', id }); }}><Icon name="plus" /> Add module</button>
            </div>
          </section>
        ))}
        <button className="lane lane-add" type="button" onClick={addMilestone}><span><Icon name="plus" /></span>Add milestone</button>
      </div>
      <p className="wrap jb-hint body-sm faint"><Icon name="info" /> Drag an item by its handle to reorder it inside a module. The arrow buttons on each item do the same from the keyboard and also carry it into the next or previous module.</p>

      <Drawer open={!!selNode} kicker="Journey item" title={selNode?.title ?? ''} onClose={() => setSel(null)}>
        {selNode && <NodeEditor node={selNode} journey={journey} init={init} change={change} onDelete={() => { change(j => removeNode(j, selNode.id)); setSel(null); }} taxonomy={taxonomy} />}
      </Drawer>
      <Drawer open={!!selMs} kicker="Milestone" title={selMs?.title ?? ''} onClose={() => setSel(null)}>
        {selMs && <MilestoneEditor initiativeId={init.id} ms={selMs} journey={journey} change={change} onDelete={() => { change(j => { const m = j.milestones.find(x => x.id === selMs.id); m?.modules.flatMap(x => x.nodeIds).forEach(id => removeNode(j, id)); j.milestones = j.milestones.filter(x => x.id !== selMs.id); }); setSel(null); }} />}
      </Drawer>
      <Drawer open={!!selMod} kicker="Module" title={selMod?.title ?? ''} onClose={() => setSel(null)}>
        {selMod && (
          <>
            <Text label="Module title" value={selMod.title} onChange={v => change(j => { modulesOf(j).find(m => m.id === selMod.id)!.title = v; })} />
            <Check label="Mandatory module" checked={selMod.mandatory} onChange={v => change(j => { modulesOf(j).find(m => m.id === selMod.id)!.mandatory = v; })} hint="Shown to the learner as required." />
            <Multi label="Objectives this module serves" values={selMod.objectiveIds} onChange={v => change(j => { modulesOf(j).find(m => m.id === selMod.id)!.objectiveIds = v; })}
              options={init.objectives.filter(o => o.roleId === journey.roleId).map(o => [o.id, o.action] as const)} />
            <ConfirmDelete label="Delete module" what={selMod.nodeIds.length ? `This also removes its ${selMod.nodeIds.length} item${selMod.nodeIds.length === 1 ? '' : 's'} from the journey. The activities stay in the catalogue.` : 'The module is empty.'}
              onConfirm={() => { change(j => { selMod.nodeIds.forEach(id => removeNode(j, id)); j.milestones.forEach(m => { m.modules = m.modules.filter(x => x.id !== selMod.id); }); }); setSel(null); }} />
          </>
        )}
      </Drawer>
      <Drawer open={sel?.type === 'journey'} kicker="Journey" title="Journey settings" onClose={() => setSel(null)}>
        <Text label="Title" value={journey.title} onChange={v => change(j => { j.title = v; })} />
        <Text label="Audience" value={journey.audience} onChange={v => change(j => { j.audience = v; })} />
        <Text label="Outcomes" multiline value={journey.outcomes} onChange={v => change(j => { j.outcomes = v; })} hint="What a learner can do at the end." />
        <Text label="Language" value={journey.language} onChange={v => change(j => { j.language = v; })} />
        <Select label="Status" value={journey.status === 'approved' ? 'inReview' : journey.status} onChange={v => change(j => { j.status = v; })} options={[['draft', 'Draft'], ['inReview', 'In review']]} hint="Approval is given in the design review, not here." />
        <CoverPicker label="Cover picture" value={journey.cover} onChange={v => change(j => { j.cover = v; })} />
        <Text label="Welcome narration" multiline rows={5} value={journey.welcome ?? ''} onChange={v => change(j => { j.welcome = v; })} hint="Read to the learner when the journey opens. Changing the script removes its recording." />
        <NarrationTools initiativeId={init.id} journeyId={journey.id} milestoneId={null} script={journey.welcome ?? ''}
          onScript={v => change(j => { j.welcome = v; })} />
        <ConfirmDelete label="Delete journey" what="The journey and its links are removed. Activities stay in the catalogue."
          onConfirm={() => update(dr => { dr.journeys = dr.journeys.filter(x => x.id !== journey.id); })} />
      </Drawer>
      <Drawer open={sel?.type === 'add'} kicker="Add to module" title="Add an item" onClose={() => setSel(null)}>
        {sel?.type === 'add' && <AddItem init={init} journey={journey} onAdd={(activityId, kind, title) => {
          const id = newId('n');
          update(dr => {
            const j = dr.journeys.find(x => x.id === jid); if (!j) return;
            const a = dr.activities.find(x => x.id === activityId);
            const cov = a && (a.type === 'guidedWalkthrough' || a.type === 'inWorkflowPractice') ? dr.interventions.find(x => x.modality === a.type && a.objectiveIds.includes(x.objectiveId))?.dapCoverageId ?? null : null;
            j.nodes.push({ id, kind, title: a?.title ?? title, activityId: a?.id ?? null, mandatory: kind !== 'support', durationMin: a?.durationMin ?? 0,
              assessment: kind === 'assessment' ? { rubric: '', passThreshold: '', attempts: 2, remediationNodeId: null } : null, dapCoverageId: cov, fallbackNodeId: null, evidence: '' });
            modulesOf(j).find(m => m.id === sel.id)?.nodeIds.push(id);
            confirmBasis(dr, new Set([`node:${id}`]));
          });
          setSel({ type: 'node', id });
        }} />}
      </Drawer>
    </div>
  );
}

function Finding({ f, onOpen }: { f: GraphFinding; onOpen: (id: string) => void }) {
  return (
    <span className="finding"><Icon name="warn" /><span>{f.message}</span>
      {f.nodeIds[0] && <button className="btn btn-ghost btn-sm" type="button" onClick={() => onOpen(f.nodeIds[0])}>Open item</button>}
    </span>
  );
}

function NodeCard({ node, init, journey, flagged, selected, onOpen, onMove }: { node: JourneyNode; init: Initiative; journey: Journey; flagged: boolean; selected: boolean; onOpen: () => void; onMove: (dir: -1 | 1) => void }) {
  const controls = useDragControls();
  const a = init.activities.find(x => x.id === node.activityId);
  const blocked = dapBlocked(node, init.dap);
  const answers = changesAnswered(init, journey, node);
  const fallback = node.fallbackNodeId ? journey.nodes.find(n => n.id === node.fallbackNodeId) : undefined;
  const after = journey.edges.filter(e => e.to === node.id && e.kind === 'prerequisite').map(e => journey.nodes.find(n => n.id === e.from)?.title).filter(Boolean);
  const branch = journey.edges.find(e => e.to === node.id && e.kind === 'branch');
  return (
    <Reorder.Item as="li" value={node.id} dragListener={false} dragControls={controls} className={`node k-${node.kind}${selected ? ' selected' : ''}${blocked ? ' is-blocked' : ''}`}
      whileDrag={{ scale: 1.03, boxShadow: '0 18px 36px -12px rgba(1,43,42,.35)', zIndex: 5 }} transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}>
      <span className="node-grip" onPointerDown={e => controls.start(e)} aria-hidden="true" title="Drag to reorder"><Icon name="grip" /></span>
      <button className="node-main" type="button" onClick={onOpen}><span className="sr-only">Edit </span>
        <span className="node-icon" aria-hidden="true"><Icon name={KIND_ICON[node.kind]} /></span>
        <span className="node-text">
          <b>{node.title}</b>
          <span className="node-meta">{NODE_KIND_NAMES[node.kind]}{a ? ` · ${MODALITY_NAMES[a.type]}` : ''} · {minutes(node.durationMin)}</span>
          <span className="node-tags">
            <span className={node.mandatory ? 'tag' : 'tag neutral'}>{node.mandatory ? 'Mandatory' : 'Optional'}</span>
            {node.assessment && <span className="tag info"><Icon name="target" /> Rubric</span>}
            {branch && <span className="tag info"><Icon name="branch" /> Fast track</span>}
            {flagged && !blocked && <span className="tag warn"><Icon name="warn" /> Needs fixing</span>}
            {answers.length > 0 && <span className="tag neutral" title={answers.map(x => x.description).join(' · ')}><Icon name="flag" /> Answers a high-severity change</span>}
          </span>
          {blocked && (
            <span className="node-blocked"><Icon name="lock" /><span><b>Blocked by DAP.</b> {blocked.reason} {fallback ? <>Alternative: <b>{fallback.title}</b>.</> : <b>No alternative set.</b>}</span></span>
          )}
          {after.length > 0 && <span className="node-after">Opens after: {after.join(', ')}</span>}
        </span>
      </button>
      <span className="node-moves">
        <button type="button" onClick={() => onMove(-1)} aria-label={`Move ${node.title} up`}><Icon name="up" /></button>
        <button type="button" onClick={() => onMove(1)} aria-label={`Move ${node.title} down`}><Icon name="down" /></button>
      </span>
    </Reorder.Item>
  );
}

function CoverPicker({ label, value, onChange }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const own = !!value && !COVERS.some(c => c.key === value) && !!imageUrl(value);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    const clip = file.type === 'video/mp4';
    if (!['image/png', 'image/jpeg', 'image/webp', 'video/mp4'].includes(file.type)) return setError('Upload a PNG, JPEG or WebP picture, or an MP4 clip.');
    if (file.size > (clip ? 16e6 : 4e6)) return setError(clip ? 'The clip is larger than 16 MB.' : 'The picture is larger than 4 MB.');
    setBusy(true);
    try { onChange(await api.upload(file)); } catch (e) { setError(errorMessage(e)); }
    setBusy(false);
  };
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <span className="hint">Choose from the library, make a new one here, or upload your own. All of these are illustrative.</span>
      <div className="covers">
        {own && <div className="cover on"><Cover k={value} /><span>{isClip(value) ? 'Your clip' : 'Your picture'}</span></div>}
        {COVERS.map(c => (
          <label key={c.key} className={value === c.key ? 'cover on' : 'cover'}>
            <input type="radio" name={label} className="sr-only" checked={value === c.key} onChange={() => onChange(c.key)} />
            <img src={imageUrl(c.key)!} alt="" loading="lazy" /><span>{c.label}</span>
          </label>
        ))}
      </div>
      <div className="row">
        <label className={busy ? 'btn btn-ghost btn-sm disabled' : 'btn btn-ghost btn-sm'}>
          <Icon name="up" /> {busy ? 'Uploading…' : 'Upload a picture or clip instead'}
          <input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp,video/mp4" disabled={busy} onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {value && <button className="btn btn-ghost btn-sm" type="button" onClick={() => onChange(undefined)}>Remove {isClip(value) ? 'clip' : 'picture'}</button>}
      </div>
      {error && <div className="alert error" role="alert"><Icon name="error" /><div>{error}</div></div>}
    </fieldset>
  );
}

function MilestoneEditor({ ms, journey, initiativeId, change, onDelete }: { ms: Milestone; journey: Journey; initiativeId: string; change: (fn: (j: Journey, d: Initiative) => void) => void; onDelete: () => void }) {
  const set = (fn: (m: Milestone) => void) => change(j => { const m = j.milestones.find(x => x.id === ms.id); if (m) fn(m); });
  const i = journey.milestones.findIndex(m => m.id === ms.id);
  const shift = (dir: -1 | 1) => change(j => { const t = i + dir; if (t >= 0 && t < j.milestones.length) [j.milestones[i], j.milestones[t]] = [j.milestones[t], j.milestones[i]]; });
  const count = ms.modules.flatMap(m => m.nodeIds).length;
  return (
    <>
      <Text label="Milestone title" value={ms.title} onChange={v => set(m => { m.title = v; })} />
      <Text label="Outcome" multiline value={ms.outcome} onChange={v => set(m => { m.outcome = v; })} hint="What the learner can do once this milestone is reached." />
      <div className="row">
        <button className="btn btn-outline btn-sm" type="button" disabled={i === 0} onClick={() => shift(-1)}><Icon name="back" flip /> Move earlier</button>
        <button className="btn btn-outline btn-sm" type="button" disabled={i === journey.milestones.length - 1} onClick={() => shift(1)}>Move later <Icon name="arrow" flip /></button>
      </div>
      <CoverPicker label="Cover picture" value={ms.cover} onChange={v => set(m => { m.cover = v; })} />
      <Text label="Narration script" multiline rows={4} value={ms.narration ?? ''} onChange={v => set(m => { m.narration = v; })} hint="Read to the learner when the milestone opens. Changing the script removes its recording; Rafeeq can record it again." />
      <NarrationTools initiativeId={initiativeId} journeyId={journey.id} milestoneId={ms.id} script={ms.narration ?? ''}
        onScript={v => set(m => { m.narration = v; })} />
      <ConfirmDelete label="Delete milestone" what={count ? `This also removes its ${count} item${count === 1 ? '' : 's'} from the journey. The activities stay in the catalogue.` : 'The milestone has no items.'} onConfirm={onDelete} />
    </>
  );
}

function AddItem({ init, journey, onAdd }: { init: Initiative; journey: Journey; onAdd: (activityId: string | null, kind: NodeKind, title: string) => void }) {
  const used = new Set(journey.nodes.map(n => n.activityId));
  const acts = init.activities.filter(a => a.roleIds.includes(journey.roleId));
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<NodeKind>('activity');
  const kindFor = (type: string): NodeKind => type === 'scenarioAssessment' ? 'assessment' : ['lab', 'simulation', 'guidedWalkthrough', 'inWorkflowPractice'].includes(type) ? 'practice' : ['coaching', 'peerLearning', 'jobAid'].includes(type) ? 'support' : 'activity';
  return (
    <>
      <h3 className="label">From the activity catalogue</h3>
      {acts.length === 0 && <p className="body-sm faint">The catalogue has no activities for this role yet. Add them in “Activity catalogue”.</p>}
      <ul className="pick-list">
        {acts.map(a => (
          <li key={a.id}>
            <img src={modalityCover(a.type)} alt="" loading="lazy" />
            <span><b>{a.title}</b><small>{MODALITY_NAMES[a.type]} · {minutes(a.durationMin)}{used.has(a.id) ? ' · already in this journey' : ''}</small></span>
            <button className="btn btn-outline btn-sm" type="button" onClick={() => onAdd(a.id, kindFor(a.type), a.title)} aria-label={`Add ${a.title}`}><Icon name="plus" /> Add</button>
          </li>
        ))}
      </ul>
      <h3 className="label" style={{ marginBlockStart: 8 }}>Or a new item that is not in the catalogue</h3>
      <Text label="Item title" value={title} onChange={setTitle} />
      <Select label="Kind" value={kind} onChange={setKind} options={(Object.keys(NODE_KIND_NAMES) as NodeKind[]).map(k => [k, NODE_KIND_NAMES[k]] as const)} />
      <button className="btn btn-primary" type="button" disabled={!title.trim()} onClick={() => onAdd(null, kind, title.trim())} style={{ justifySelf: 'start' }}>Add item</button>
    </>
  );
}

function NodeEditor({ node, journey, init, change, onDelete, taxonomy }: { node: JourneyNode; journey: Journey; init: Initiative; change: (fn: (j: Journey, d: Initiative) => void) => void; onDelete: () => void; taxonomy: ReturnType<typeof useApp>['taxonomy'] }) {
  const set = (fn: (n: JourneyNode) => void) => change(j => { const n = j.nodes.find(x => x.id === node.id); if (n) fn(n); });
  const others = journey.nodes.filter(n => n.id !== node.id);
  const a = init.activities.find(x => x.id === node.activityId);
  const blocked = dapBlocked(node, init.dap);
  const incoming = journey.edges.filter(e => e.to === node.id);
  const [from, setFrom] = useState('');
  const [cond, setCond] = useState<'completed' | 'passed' | 'fast'>('completed');
  const [domain, setDomain] = useState(taxonomy.domains[0]?.id ?? '');
  const addLink = () => {
    if (!from) return;
    const edge: Edge = cond === 'fast'
      ? { id: newId('e'), from, to: node.id, kind: 'branch', condition: { type: 'proficiencyMeetsTarget', domainId: domain } }
      : { id: newId('e'), from, to: node.id, kind: 'prerequisite', condition: { type: cond } };
    change(j => { j.edges.push(edge); });
    setFrom('');
  };
  const mod = moduleOf(journey, node.id);
  return (
    <>
      <div className="editor-cover"><img src={modalityCover(a?.type)} alt="" /></div>
      <Text label="Title" value={node.title} onChange={v => set(n => { n.title = v; })} />
      <div className="grid-2">
        <Select label="Kind" value={node.kind} onChange={v => set(n => { n.kind = v; if (v === 'assessment' && !n.assessment) n.assessment = { rubric: '', passThreshold: '', attempts: 2, remediationNodeId: null }; if (v !== 'assessment') n.assessment = null; })}
          options={(Object.keys(NODE_KIND_NAMES) as NodeKind[]).map(k => [k, NODE_KIND_NAMES[k]] as const)} />
        <Num label="Duration" value={node.durationMin} onChange={v => set(n => { n.durationMin = v; })} suffix="minutes" />
      </div>
      <Check label="Mandatory" checked={node.mandatory} onChange={v => set(n => { n.mandatory = v; })} hint="A branch can never skip a mandatory item." />
      <Select label="Activity from the catalogue" value={node.activityId ?? ''} onChange={v => set(n => { n.activityId = v || null; })}
        options={[['', 'Not linked to an activity'], ...init.activities.filter(x => x.roleIds.includes(journey.roleId)).map(x => [x.id, x.title] as const)]} />
      <Select label="Module" value={mod?.id ?? ''} onChange={v => change(j => { modulesOf(j).forEach(m => { m.nodeIds = m.nodeIds.filter(x => x !== node.id); }); modulesOf(j).find(m => m.id === v)?.nodeIds.push(node.id); })}
        options={journey.milestones.flatMap(m => m.modules.map(x => [x.id, `${m.title} › ${x.title}`] as const))} hint="Moves the item to the end of the chosen module." />

      <section className="editor-section">
        <h3 className="label">When it opens</h3>
        {incoming.length === 0 && <p className="body-sm faint">Open from the start. Add a link to make it wait for another item.</p>}
        <ul className="link-list">
          {incoming.map(e => (
            <li key={e.id}>
              <Icon name={e.kind === 'branch' ? 'branch' : 'link'} />
              <span>{e.kind === 'branch'
                ? <>Fast track from <b>{journey.nodes.find(n => n.id === e.from)?.title}</b> when prior proficiency in <b>{e.condition.type === 'proficiencyMeetsTarget' ? domainName(taxonomy, e.condition.domainId) : ''}</b> already meets the target</>
                : <>After <b>{journey.nodes.find(n => n.id === e.from)?.title ?? 'a removed item'}</b> is {e.condition.type === 'passed' ? 'passed' : 'completed'}</>}</span>
              <button className="btn btn-ghost btn-sm icon-btn" type="button" aria-label="Remove this link" onClick={() => change(j => { j.edges = j.edges.filter(x => x.id !== e.id); })}><Icon name="x" /></button>
            </li>
          ))}
        </ul>
        <div className="grid-2">
          <Select label="Add a link from" value={from} onChange={setFrom} options={[['', 'Choose an item'], ...others.map(n => [n.id, n.title] as const)]} />
          <Select label="Condition" value={cond} onChange={setCond} options={[['completed', 'After it is completed'], ['passed', 'After it is passed'], ['fast', 'Fast track (branch)']]} />
        </div>
        {cond === 'fast' && <Select label="Fast track when prior proficiency meets the target in" value={domain} onChange={setDomain} options={taxonomy.domains.filter(x => !x.retired).map(x => [x.id, x.name] as const)} hint="A fast track opens this item early. Optional items in between become skippable; mandatory items and assessments are always kept." />}
        <button className="btn btn-outline btn-sm" type="button" disabled={!from} onClick={addLink} style={{ justifySelf: 'start' }}><Icon name="plus" /> Add link</button>
      </section>

      {node.assessment && (
        <section className="editor-section">
          <h3 className="label">Assessment</h3>
          <Text label="Rubric" multiline value={node.assessment.rubric} onChange={v => set(n => { n.assessment!.rubric = v; })} error={node.assessment.rubric.trim() ? undefined : 'An assessment needs a rubric.'} />
          <div className="grid-2">
            <Text label="Pass threshold" value={node.assessment.passThreshold} onChange={v => set(n => { n.assessment!.passThreshold = v; })} error={node.assessment.passThreshold.trim() ? undefined : 'A pass threshold is needed.'} />
            <Num label="Attempts allowed" value={node.assessment.attempts} min={1} max={10} onChange={v => set(n => { n.assessment!.attempts = v; })} />
          </div>
          <Select label="If not passed, send the learner to" value={node.assessment.remediationNodeId ?? ''} onChange={v => set(n => { n.assessment!.remediationNodeId = v || null; })} options={[['', 'Nothing set'], ...others.map(n => [n.id, n.title] as const)]} />
        </section>
      )}

      {(node.dapCoverageId || (a && DAP_MODALITIES.includes(a.type))) && (
      <section className="editor-section">
        <h3 className="label">On-screen guidance (DAP)</h3>
        <Select label="Needs a DAP overlay on" value={node.dapCoverageId ?? ''} onChange={v => set(n => { n.dapCoverageId = v || null; if (!v) n.fallbackNodeId = null; })}
          options={[['', 'No DAP dependency'], ...init.dap.map(c => [c.id, init.tasks.find(t => t.id === c.taskId)?.name ?? c.taskId] as const)]}
          hint="Guided walkthroughs and in-workflow practice depend on an overlay being validated for the exact task." />
        {node.dapCoverageId && (
          <>
            <div className={`alert ${blocked ? 'warn' : 'ok'}`} role="status"><Icon name={blocked ? 'lock' : 'check'} /><div><b>{blocked ? 'Not delivery-ready' : 'Delivery-ready'}</b>{blocked ? blocked.reason : 'The overlay is validated for this task, with launch address and access approved.'} <Link to={`/i/${init.id}/dap`}>Open the DAP register</Link></div></div>
            <Select label="Alternative shown to the learner while blocked" value={node.fallbackNodeId ?? ''} onChange={v => set(n => { n.fallbackNodeId = v || null; })} options={[['', 'No alternative'], ...others.filter(n => !n.dapCoverageId).map(n => [n.id, n.title] as const)]}
              error={blocked && !node.fallbackNodeId ? 'A blocked item needs an alternative.' : undefined} />
          </>
        )}
      </section>
      )}

      <Text label="Evidence produced" value={node.evidence} onChange={v => set(n => { n.evidence = v; })} hint="What this item leaves behind that could show capability, for example a practice artifact." />

      <section className="editor-section">
        <h3 className="label" id="why-here">Why this item is here</h3>
        {a && a.objectiveIds.length ? (
          <ul className="trace">
            {a.objectiveIds.map(oid => { const o = init.objectives.find(x => x.id === oid); if (!o) return null; return (
              <li key={oid}>
                <b>{o.action}</b><span>{domainName(taxonomy, o.domainId)} · task: {init.tasks.find(t => t.id === o.taskId)?.name ?? 'removed'}</span>
                <dl className="trace-why">
                  {init.impacts.filter(c => c.taskId === o.taskId && (!c.roleId || c.roleId === journey.roleId)).map(c => (
                    <div key={c.id}><dt>The change</dt><dd>{c.description} <span className="tag neutral">Rated {SEVERITY_NAMES[c.severity]}</span></dd></div>
                  ))}
                  {(() => { const g = architecture(init, taxonomy).rows.find(r => r.role.id === journey.roleId)?.cells.find(c => c.domain.id === o.domainId)?.gap; if (!g || g.kind === 'unset' || g.kind === 'notRequired') return null; return (
                    <div><dt>The gap</dt><dd>{domainName(taxonomy, o.domainId)}: target {levelName(taxonomy, g.target)}, {g.kind === 'unknown' ? 'current level Unknown, so a diagnostic comes first' : `current ${levelName(taxonomy, g.current)}${g.kind === 'gap' ? `, ${g.levels} ${g.levels === 1 ? 'level' : 'levels'} to close` : ', target already met on the evidence'}`}</dd></div>
                  ); })()}
                  <div><dt>The objective</dt><dd>{o.action}</dd></div>
                </dl>
              </li>
            ); })}
          </ul>
        ) : <p className="body-sm faint">Not linked to an objective. Link it to a catalogue activity to trace it back to a capability and a task.</p>}
      </section>
      <ConfirmDelete label="Remove from journey" what="The item and its links are removed from this journey. The activity stays in the catalogue." onConfirm={onDelete} />
    </>
  );
}
