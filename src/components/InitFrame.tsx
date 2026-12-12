// Shared frame for every screen inside one initiative: finding it, the breadcrumb and the tabs.
import { useCallback } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { useApp } from '../state.tsx';
import { viewOf, type InitiativeView } from '../view.ts';
import type { Initiative } from '../../shared/model.ts';
import { taxonomyAt, taxonomyChanges, taxonomyNeedsReview } from '../../shared/taxonomy.ts';

export function useInit(): { view: InitiativeView | null; init: Initiative | null; update: (change: (draft: Initiative) => void) => void } {
  const { id } = useParams();
  const { initiatives, solutions, updateInitiative } = useApp();
  const row = initiatives.find(i => i.id === id);
  const update = useCallback((change: (draft: Initiative) => void) => { if (id) updateInitiative(id, change); }, [id, updateInitiative]);
  return { view: row ? viewOf(row, solutions) : null, init: row?.data ?? null, update };
}

export function Missing() {
  return (
    <div className="wrap page">
      <div className="state" role="alert">
        <Icon name="search" />
        <h1 className="heading-sm">This initiative could not be found</h1>
        <p>It may have been deleted. Deleted initiatives can be restored from the Initiatives screen for 90 days.</p>
        <Link className="btn btn-primary" to="/initiatives">Go to Initiatives</Link>
      </div>
    </div>
  );
}

export function Crumbs({ init, trail }: { init: Initiative; trail: { label: string; to?: string }[] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link to="/initiatives">Initiatives</Link><span aria-hidden="true">/</span>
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
        <b>Needs review: the capability taxonomy changed</b>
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

export function InitTabs({ view }: { view: InitiativeView }) {
  const id = view.row.id, cur = view.progress.current?.step.n ?? 15;
  const review = view.progress.blockers.filter(b => b.kind === 'needsReview').length;
  const tabs = [
    { to: `/i/${id}`, label: 'Overview', icon: 'grid' as const, end: true },
    { to: `/i/${id}/steps/${cur}`, label: 'Guided steps', icon: 'layers' as const, match: `/i/${id}/steps` },
    { to: `/i/${id}/journeys`, label: 'Journeys', icon: 'route' as const },
    { to: `/i/${id}/dap`, label: 'DAP register', icon: 'shield' as const },
    { to: `/i/${id}/review`, label: 'Review', icon: 'check' as const, badge: review },
    { to: `/i/${id}/handoff`, label: 'Handoff', icon: 'file' as const }
  ];
  return (<>
    <TaxonomyNotice view={view} />
    <nav className="tabs" aria-label="Initiative sections">
      {tabs.map(t => (
        <NavLink key={t.label} to={t.to} end={t.end} className={({ isActive }) => isActive || (t.match && location.pathname.startsWith(t.match)) ? 'active' : ''}>
          <Icon name={t.icon} /> {t.label}{t.badge ? <span className="badge" aria-label={`${t.badge} to review`}>{t.badge}</span> : null}
        </NavLink>
      ))}
    </nav>
  </>);
}
