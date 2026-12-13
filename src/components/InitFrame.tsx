// Shared frame for every screen inside one initiative: finding it, the breadcrumb and the flow bar.
import { useCallback, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation, useParams } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { useApp } from '../state.tsx';
import { viewOf, type InitiativeView } from '../view.ts';
import { STEPS, stepPath, type Initiative } from '../../shared/model.ts';
import { usesDap } from '../../shared/rules/dap.ts';
import { taxonomyAt, taxonomyChanges, taxonomyNeedsReview } from '../../shared/taxonomy.ts';

export function useInit(): { view: InitiativeView | null; init: Initiative | null; update: (change: (draft: Initiative) => void) => void } {
  const { id } = useParams();
  const { initiatives, solutions, updateInitiative, taxonomyRecord } = useApp();
  const row = initiatives.find(i => i.id === id);
  const update = useCallback((change: (draft: Initiative) => void) => { if (id) updateInitiative(id, change); }, [id, updateInitiative]);
  return { view: row ? viewOf(row, solutions, taxonomyRecord) : null, init: row?.data ?? null, update };
}

export function Missing() {
  return (
    <div className="wrap page">
      <div className="state" role="alert">
        <Icon name="search" />
        <h1 className="heading-sm">This initiative could not be found</h1>
        <p>It may have been deleted. Deleted initiatives can be restored from the Initiatives page for 90 days.</p>
        <Link className="btn btn-primary" to="/solutions">Go to Initiatives</Link>
      </div>
    </div>
  );
}

export function Crumbs({ init, trail }: { init: Initiative; trail: { label: string; to?: string }[] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link to="/solutions">Initiatives</Link><span aria-hidden="true">/</span>
      {trail.length ? <Link to={`/i/${init.id}`}>{init.name}</Link> : <span>{init.name}</span>}
      {trail.map(t => <span key={t.label} style={{ display: 'contents' }}><span aria-hidden="true">/</span>{t.to ? <Link to={t.to}>{t.label}</Link> : <span>{t.label}</span>}</span>)}
    </nav>
  );
}

// Shown on every screen of an initiative whose taxonomy has a newer version nobody has decided about.
function TaxonomyNotice({ view }: { view: InitiativeView }) {
  const { taxonomy, taxonomyRecord, updateInitiative } = useApp();
  const init = view.row.data;
  if (!taxonomyNeedsReview(init, taxonomy)) return null;
  const changes = taxonomyChanges(taxonomyAt(taxonomyRecord, init.taxonomyVersion), taxonomy);
  return (
    <div className="alert warn tax-notice" role="status">
      <Icon name="warn" />
      <div>
        <b>Needs review: the capability framework changed</b>
        This initiative was built with version {init.taxonomyVersion}. Version {taxonomy.version} is current. Nothing here has changed; decide whether to move it.
        {changes.length > 0 && <details><summary>What changed ({changes.length})</summary><ul>{changes.map((c, i) => <li key={i}>{c}</li>)}</ul></details>}
        <div className="row">
          <button className="btn btn-primary btn-sm" type="button" onClick={() => updateInitiative(init.id, d => { d.taxonomyVersion = taxonomy.version; d.taxonomyReviewed = taxonomy.version; })}>Move to version {taxonomy.version}</button>
          <button className="btn btn-outline btn-sm" type="button" onClick={() => updateInitiative(init.id, d => { d.taxonomyReviewed = taxonomy.version; })}>Keep version {init.taxonomyVersion}</button>
        </div>
      </div>
    </div>
  );
}

// The flow bar: six groups, and the steps of the group being worked on. It is the only way around
// an initiative, so it sits on every one of its screens.
//   at   the step this screen belongs to; omitted on the summary
export function InitTabs({ view, at }: { view: InitiativeView; at?: number }) {
  const id = view.row.id, init = view.row.data;
  const cur = view.progress.current?.step.n ?? null;
  const here = at ?? cur ?? 15;
  const review = view.progress.blockers.filter(b => b.kind === 'needsReview').length;
  const open = view.stages.findIndex(g => g.steps.some(s => s.step.n === here));
  const group = view.stages[open];
  const guidance = usesDap(init) && group?.name === 'Learning journey';
  // The guidance register sits in the Learning journey group but is not one of its steps. On it,
  // no step is the current one, so only the register is shown as selected.
  const onRegister = useLocation().pathname.replace(/\/$/, '').endsWith('/dap');
  const active = (n: number) => n === at && !onRegister;
  // On a narrow screen the groups scroll sideways; keep the open one in view.
  const bar = useRef<HTMLOListElement>(null);
  useEffect(() => { const el = bar.current?.children[open] as HTMLElement | undefined, box = bar.current; if (el && box && box.scrollWidth > box.clientWidth) box.scrollLeft = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2; }, [open]);
  // The same for the step tabs, which scroll sideways beside the Summary link.
  const tabs = useRef<HTMLUListElement>(null);
  useEffect(() => { const box = tabs.current, el = box?.querySelector<HTMLElement>('a.active')?.parentElement; if (el && box && box.scrollWidth > box.clientWidth) box.scrollLeft = el.offsetLeft - box.offsetLeft - 8; }, [here, onRegister]);
  return (<>
    <TaxonomyNotice view={view} />
    <nav className="flow" aria-label="Design flow">
      <ol className="flow-groups" ref={bar}>
        {view.stages.map((g, gi) => {
          const done = g.steps.filter(s => s.state === 'complete').length;
          const first = (g.steps.find(s => s.state !== 'complete') ?? g.steps[0]).step.n;
          const state = g.state === 'done' ? 'Complete' : g.state === 'part' ? 'In progress' : 'Not started';
          return (
            <li key={g.name} className={`${g.state}${gi === open ? ' open' : ''}`}>
              <Link to={stepPath(id, first)} aria-current={gi === open && at !== undefined ? 'true' : undefined}>
                <span className="flow-num" aria-hidden="true">{g.state === 'done' ? <Icon name="check" /> : gi + 1}</span>
                <span className="flow-name">{g.name}</span>
                <span className="flow-count">{done} of {g.steps.length}<span className="sr-only"> steps complete. {state}.</span></span>
                <span className="flow-fill" aria-hidden="true"><i style={{ transform: `scaleX(${done / g.steps.length})` }} /></span>
              </Link>
            </li>
          );
        })}
      </ol>
      <div className="flow-steps">
        <ul ref={tabs}>
          {group?.steps.map(s => (
            <li key={s.step.n}>
              <NavLink to={stepPath(id, s.step.n)} className={() => active(s.step.n) ? 'active' : ''} aria-current={active(s.step.n) ? 'step' : undefined}>
                <Icon name={s.state === 'complete' ? 'check' : s.state === 'draft' ? 'progress' : 'circle'} />
                <span>{s.step.title}<span className="sr-only">, {s.state === 'complete' ? 'complete' : s.state === 'draft' ? 'in progress' : 'not started'}</span></span>
                {s.step.n === cur && s.step.n !== at && <span className="tag info">Next</span>}
                {s.step.n === 14 && review > 0 && <span className="badge" aria-label={`${review} to review`}>{review}</span>}
              </NavLink>
            </li>
          ))}
          {guidance && (
            <li className="flow-extra"><NavLink to={`/i/${id}/dap`} title="A register that goes with this group. It is not one of its steps." className={({ isActive }) => isActive ? 'active' : ''}><Icon name="shield" /><span>Guidance readiness<span className="sr-only">, a register, not a step</span></span></NavLink></li>
          )}
        </ul>
        <NavLink to={`/i/${id}/summary`} className={({ isActive }) => isActive ? 'flow-summary active' : 'flow-summary'}><Icon name="grid" /> Summary</NavLink>
      </div>
    </nav>
  </>);
}

// Back and Next, in flow order, at the foot of every step.
export function FlowFoot({ id, n }: { id: string; n: number }) {
  const prev = STEPS[n - 2], next = STEPS[n];
  return (
    <div className="step-foot">
      {prev ? <Link className="btn btn-outline" to={stepPath(id, prev.n)}><Icon name="back" flip /> <span><small>Back</small>{prev.title}</span></Link> : <span />}
      {next ? <Link className="btn btn-primary" to={stepPath(id, next.n)}><span><small>Next</small>{next.title}</span> <Icon name="arrow" flip /></Link> : <span />}
    </div>
  );
}
