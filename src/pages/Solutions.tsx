// Solutions: every AI solution with the initiatives designed for it underneath. Initiatives are
// opened, copied, exported, deleted and restored here; a solution is edited or archived here.
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useApp } from '../state.tsx';
import { Drawer } from '../components/Form.tsx';
import { SolutionForm } from './StepEditors.tsx';
import { download } from './Manifest.tsx';
import { newId, viewOf } from '../view.ts';
import { StageBar } from '../components/Progress.tsx';
import { stepPath } from '../../shared/model.ts';
import type { Solution } from '../../shared/model.ts';
import { STATUS_WORDS, shortDate, solutionFacts, solutionMatches, sortSolutions, type SolutionSort } from '../../shared/lists.ts';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'design';

// A small menu behind a "more" button. It is drawn on top of the page, outside the scrolling table,
// and follows the usual menu keys: arrows, Home, End, Escape, and Tab to leave.
interface MenuItem { icon: IconName; text: string; danger?: boolean; run: () => void }
function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const [at, setAt] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const close = (refocus = true) => { setAt(null); if (refocus) btn.current?.focus(); };
  const place = () => {
    const r = btn.current!.getBoundingClientRect();
    const below = window.innerHeight - r.bottom > items.length * 44 + 24;
    setAt({ right: Math.max(8, window.innerWidth - r.right), ...(below ? { top: r.bottom + 4 } : { bottom: window.innerHeight - r.top + 4 }) });
  };
  const open = place;
  const isOpen = !!at;
  useLayoutEffect(() => { if (isOpen) list.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true }); }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const away = (e: Event) => { if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setAt(null); };
    // The menu follows its button when the page or the table scrolls.
    const gone = () => place();
    document.addEventListener('pointerdown', away);
    window.addEventListener('scroll', gone, true);
    window.addEventListener('resize', gone);
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('scroll', gone, true); window.removeEventListener('resize', gone); };
  }, [isOpen]);
  const key = (e: ReactKeyboardEvent) => {
    const all = [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') close(false);
    else if (e.key === 'ArrowDown') { e.preventDefault(); all[(i + 1) % all.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); all[(i - 1 + all.length) % all.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); all[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); all.at(-1)?.focus(); }
  };
  return (
    <>
      <button className="btn btn-outline btn-sm icon-btn row-more" type="button" ref={btn} aria-haspopup="menu" aria-expanded={!!at} aria-label={label} title="More actions" onClick={() => at ? setAt(null) : open()}
        onKeyDown={e => { if (e.key === 'ArrowDown' && !at) { e.preventDefault(); open(); } }}>
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" /></svg>
      </button>
      {at && createPortal(
        <div className="row-menu" role="menu" aria-label={label} ref={list} style={at} onKeyDown={key}>
          {items.map(it => (
            <button key={it.text} className={it.danger ? 'row-menu-item danger' : 'row-menu-item'} type="button" role="menuitem" tabIndex={-1} onClick={() => { close(); it.run(); }}><Icon name={it.icon} /> {it.text}</button>
          ))}
        </div>, document.body)}
    </>
  );
}

const SORTS: [SolutionSort, string][] = [['changed', 'Last changed'], ['name', 'Name'], ['sector', 'Sector']];

export function Solutions() {
  const { solutions: allSolutions, initiatives, deleted, deleteInitiative, restoreInitiative, saveSolution, taxonomyRecord } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<SolutionSort>('changed');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [archiving, setArchiving] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const solutions = allSolutions.filter(s => !s.data.archived);
  const archived = allSolutions.filter(s => s.data.archived);
  const views = initiatives.map(r => viewOf(r, allSolutions, taxonomyRecord));
  const needle = q.trim().toLowerCase();
  const orphans = views.filter(v => !allSolutions.some(s => s.id === v.row.data.solutionId));
  const [params, setParams] = useSearchParams();
  // `focus` names the form field to land on, when the form is opened from a tag that asks for it.
  const [edit, setEdit] = useState<{ data: Solution; version: number | null; focus?: string } | null>(null);
  const blank = (): Solution => ({ id: newId('sol'), name: '', sector: '', owner: '', purpose: '', purposeConfirmed: false, status: 'unknown', rolloutDate: '', expectedUsers: [], planningNote: '', synthetic: true, userTypes: [], roles: [] });
  // Arriving with ?add=1 (from an empty dashboard or initiative form) opens the form straight away.
  useEffect(() => { if (params.has('add')) { setEdit({ data: blank(), version: null }); setParams({}, { replace: true }); } }, []);
  // Opening the form at one field: find it by its label, open the section it sits in, and focus it.
  useEffect(() => {
    if (!edit?.focus) return;
    const t = window.setTimeout(() => {
      const label = [...document.querySelectorAll<HTMLLabelElement>('[role="dialog"] label')].find(l => l.textContent?.trim().startsWith(edit.focus!));
      const field = label?.htmlFor ? document.getElementById(label.htmlFor) : null;
      if (!field) return;
      for (let d = field.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: 'center' });
    }, 120);
    return () => window.clearTimeout(t);
  }, [edit]);
  const exportInitiative = (id: string) => {
    const row = initiatives.find(r => r.id === id); if (!row) return;
    download(`${slug(row.data.name)}-design.json`, JSON.stringify(row.data, null, 2));
    setSaid(`“${row.data.name}” downloaded as a data file.`);
  };
  const setArchived = async (row: { data: Solution; version: number }, on: boolean) => {
    const data = { ...row.data }; if (on) data.archived = true; else delete data.archived;
    if (await saveSolution(data, row.version)) setSaid(on ? `“${data.name}” is archived. It can be put back from “Archived solutions” at the end of this page.` : `“${data.name}” is back in the list.`);
    setArchiving(null);
  };
  const total = views.filter(v => solutions.some(s => s.id === v.row.data.solutionId)).length;

  return (
    <Ready>
      <div className="wrap page">
        <div className="page-head">
          <div>
            <h1 className="heading-xl">Initiatives</h1>
            <p className="muted">Each AI solution, with the initiatives designed for it.</p>
          </div>
          <button className="btn btn-outline" type="button" onClick={() => setEdit({ data: blank(), version: null })}><Icon name="plus" /> Add a solution</button>
        </div>
        <p className="quiet-note" role="note"><Icon name="info" /> <span><b>No sign-in yet.</b> Everyone with the link sees and can change the same work.</span></p>
        <p className="sr-only" role="status">{said}</p>
        {said && <p className="alert ok list-said" aria-hidden="true"><Icon name="check" /> <span>{said}</span><button className="btn btn-ghost btn-sm icon-btn" type="button" onClick={() => setSaid('')} aria-label="Dismiss"><Icon name="x" /></button></p>}
        {solutions.length === 0 ? (
          <div className="state"><Icon name="grid" /><h2 className="heading-sm">{archived.length ? 'Every solution is archived' : 'No AI solutions yet'}</h2>
            <p>{archived.length ? 'An initiative cannot be started on an archived solution. Put one back from the list below, or add a new one.' : 'No AI solutions have been added, so an initiative cannot be started yet.'}</p>
            <button className="btn btn-primary" type="button" onClick={() => setEdit({ data: blank(), version: null })}><Icon name="plus" /> Add a solution</button></div>
        ) : (
          <div className="stack">
            {(solutions.length > 1 || views.length > 3) && (
              <div className="list-tools">
                <div className="field list-search">
                  <label htmlFor="q">Search solutions and initiatives</label>
                  <input className="input" id="q" type="search" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} placeholder="Solution, sector, owner or initiative" />
                </div>
                {solutions.length > 1 && (
                  <div className="field">
                    <label htmlFor="sort">Sort solutions by</label>
                    <select className="input" id="sort" value={sort} onChange={e => setSort(e.target.value as SolutionSort)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                  </div>
                )}
                <p className="body-sm muted list-count">{solutions.length} solution{solutions.length === 1 ? '' : 's'} · {total} initiative{total === 1 ? '' : 's'}</p>
              </div>
            )}
            {(() => {
              const groups = sortSolutions([...solutions.map(row => ({ row, mine: views.filter(v => v.row.data.solutionId === row.id) })),
                ...(orphans.length ? [{ row: null, mine: orphans }] : [])]
                .map(g => {
                  const mine = [...g.mine].sort((a, b) => b.row.updatedAt.localeCompare(a.row.updatedAt));
                  const whole = !needle || (!!g.row && solutionMatches(g.row.data, needle));
                  const changedAt = [g.row?.updatedAt ?? '', ...mine.map(v => v.row.updatedAt)].sort().at(-1) ?? '';
                  return { ...g, mine, shown: whole ? mine : mine.filter(v => v.row.data.name.toLowerCase().includes(needle) || v.row.data.owner.toLowerCase().includes(needle)), whole, changedAt, name: g.row?.data.name ?? '￿', sector: g.row?.data.sector ?? '￿' };
                })
                .filter(g => g.whole || g.shown.length > 0), sort);
              if (!groups.length) return <div className="state" role="status"><Icon name="search" /><h2 className="heading-sm">Nothing matches “{q}”</h2><p>The search looks at solution names, sectors, owners and initiative names.</p><button className="btn btn-outline" type="button" onClick={() => setQ('')}>Clear the search</button></div>;
              return groups.map(({ row, mine, shown }) => {
                const s = row?.data ?? null;
                const open = (focus?: string) => row && setEdit({ data: row.data, version: row.version, focus });
                return (
                  <article className="card sol" key={s?.id ?? 'none'} aria-labelledby={`sol-${s?.id ?? 'none'}`}>
                    <header className="sol-head">
                      <div className="stack-sm">
                        {s && <div className="row">
                          <span className="tag neutral">{s.sector || 'No sector'}</span>
                          {s.status === 'unknown'
                            ? <button className="tag warn tag-btn" type="button" onClick={() => open('Status')} aria-label={`Status unknown. Set the status of ${s.name}`}><Icon name="warn" /> Status unknown <Icon name="edit" /></button>
                            : <span className="tag neutral">{STATUS_WORDS[s.status]}</span>}
                          {s.demo && <span className="tag demo"><Icon name="play" /> Demo</span>}
                          {s.synthetic && <span className="tag info"><Icon name="info" /> Synthetic data</span>}
                        </div>}
                        <h2 className="heading-md" id={`sol-${s?.id ?? 'none'}`}>{s ? s.name : 'Solution no longer in the list'}</h2>
                        {s && <ul className="sol-line body-sm" aria-label="Key facts">
                          {solutionFacts(s).map(f => (
                            <li key={f.label}><span className="faint">{f.label}:</span> {f.value
                              ? <span>{f.value}</span>
                              : <button className="link-btn" type="button" onClick={() => open(f.field)} aria-label={`${f.label} not recorded. Add it to ${s.name}`}>not recorded <Icon name="edit" /></button>}</li>
                          ))}
                        </ul>}
                        {s && <p className="body-sm muted">{s.purpose} {!s.purposeConfirmed && <button className="tag warn tag-btn" type="button" onClick={() => open('The purpose wording is confirmed')} aria-label={`Wording to be confirmed. Review the purpose of ${s.name}`}><Icon name="warn" /> Wording to be confirmed <Icon name="edit" /></button>}</p>}
                        {!s && <p className="body-sm muted">These initiatives name a solution that is no longer in the list. They can still be opened.</p>}
                      </div>
                      {row && s && <div className="row sol-actions">
                        <Link className="btn btn-primary" to={`/initiatives/new?solution=${s.id}`}><Icon name="plus" /> Start an initiative</Link>
                        <button className="btn btn-outline" type="button" onClick={() => open()} aria-label={`Edit ${s.name}`}><Icon name="edit" /> Edit</button>
                        <Menu label={`More actions for ${s.name}`} items={[
                          { icon: 'download', text: 'Export profile', run: () => { download(`${slug(s.name)}-profile.json`, JSON.stringify(s, null, 2)); setSaid(`The profile of “${s.name}” downloaded as a data file.`); } },
                          { icon: 'layers', text: 'Archive', run: () => setArchiving(s.id) }
                        ]} />
                      </div>}
                    </header>
                    {row && s && archiving === s.id && (
                      <div className="alert warn archive-ask" role="group" aria-label={`Archive ${s.name}?`}>
                        <Icon name="warn" />
                        <div>
                          <b>Archive “{s.name}”?</b>
                          <p>It leaves this list and “Start an initiative”. {mine.length === 0 ? 'It has no initiatives.' : `Its ${mine.length === 1 ? 'initiative is' : `${mine.length} initiatives are`} kept and can still be opened.`} Nothing is deleted, and the solution can be put back at any time.</p>
                          <div className="row">
                            <button className="btn btn-primary btn-sm" type="button" autoFocus onClick={() => setArchived(row, true)}>Archive</button>
                            <button className="btn btn-outline btn-sm" type="button" onClick={() => setArchiving(null)}>Keep in the list</button>
                          </div>
                        </div>
                      </div>
                    )}
                    {s && (
                      <details className="sol-more">
                        <summary>Solution profile</summary>
                        <dl className="body-sm sol-facts">
                          <div><dt className="label">Expected primary users</dt><dd className="muted">{s.expectedUsers.join(', ') || 'Not recorded'} <span className="faint">(not validated; roles are confirmed in “Affected roles”)</span></dd></div>
                          <div><dt className="label">User types</dt><dd className="muted">{s.userTypes?.length ? s.userTypes.map(u => u.name).join(', ') : 'None defined'}</dd></div>
                          <div><dt className="label">Roles</dt><dd className="muted">{s.roles?.length ? s.roles.map(r => r.name).join(', ') : 'None defined'}</dd></div>
                          <div><dt className="label">Planning note</dt><dd className="muted">{s.planningNote || 'None'}</dd></div>
                        </dl>
                      </details>
                    )}
                    <h3 className="label sol-sub">Initiatives ({mine.length})</h3>
                    {mine.length === 0 ? (
                      <p className="body-sm muted">No initiative has been started for this solution.</p>
                    ) : (
                      <div className="table-scroll" tabIndex={0} role="region" aria-label={`Initiatives for ${s?.name ?? 'a removed solution'}`}>
                        <table className="list init-list">
                          <thead><tr><th>Initiative</th><th>Progress</th><th>Next action</th><th>Last changed</th><th><span className="sr-only">Actions</span></th></tr></thead>
                          <tbody>
                            {shown.map(v => (
                              <tr key={v.row.id}>
                                <td><Link className="title" to={`/i/${v.row.id}`}>{v.row.data.name}</Link>{v.row.data.owner.trim() && <span className="body-sm faint init-owner">Owner: {v.row.data.owner}</span>}</td>
                                <td data-label="Progress"><StageBar view={v} /></td>
                                <td data-label="Next action">{v.progress.current ? <Link to={stepPath(v.row.id, v.progress.current.step.n)}>{v.progress.current.step.title}</Link> : 'Design complete'}</td>
                                <td data-label="Last changed" className="init-when"><time dateTime={v.row.updatedAt} title={new Date(v.row.updatedAt).toLocaleString('en-GB')}>{shortDate(v.row.updatedAt)}</time></td>
                                <td className="init-actions">
                                  {confirm === v.row.id ? (
                                    <div className="row" role="group" aria-label={`Delete ${v.row.data.name}?`}>
                                      <span className="body-sm">Delete this initiative?</span>
                                      <button className="btn btn-danger btn-sm" type="button" onClick={async () => { const name = v.row.data.name; if (await deleteInitiative(v.row.id)) setSaid(`“${name}” was deleted. It is kept for 90 days under “Recently deleted”.`); setConfirm(null); }}>Delete</button>
                                      <button className="btn btn-outline btn-sm" type="button" autoFocus onClick={() => setConfirm(null)}>Keep</button>
                                    </div>
                                  ) : (
                                    <div className="row">
                                      <Link className="btn btn-outline btn-sm" to={`/i/${v.row.id}`} aria-label={`Open ${v.row.data.name}`}>Open</Link>
                                      <Menu label={`More actions for ${v.row.data.name}`} items={[
                                        { icon: 'copy', text: 'Copy', run: () => navigate(`/initiatives/new?from=${v.row.id}`) },
                                        { icon: 'download', text: 'Export', run: () => exportInitiative(v.row.id) },
                                        { icon: 'trash', text: 'Delete', danger: true, run: () => setConfirm(v.row.id) }
                                      ]} />
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {mine.length > shown.length && <p className="body-sm muted">{shown.length} of {mine.length} shown. <button className="link-btn" type="button" onClick={() => setQ('')}>Clear the search</button></p>}
                  </article>
                );
              });
            })()}
          </div>
        )}
        {archived.length > 0 && (
          <details className="fold" id="archived">
            <summary><h2 className="heading-sm">Archived solutions</h2> <span className="tag neutral">{archived.length}</span></summary>
            <p className="body-sm muted">Archived solutions are left out of the list above and of “Start an initiative”. Their initiatives are kept.</p>
            <ul className="fold-list">
              {archived.map(row => {
                const mine = views.filter(v => v.row.data.solutionId === row.id);
                return (
                  <li key={row.id}>
                    <div>
                      <b>{row.data.name}</b> <span className="faint body-sm">{row.data.sector || 'No sector'} · archived {shortDate(row.updatedAt)}</span>
                      {row.data.demo && <> <span className="tag demo"><Icon name="play" /> Demo</span></>}
                      <p className="body-sm muted">{mine.length === 0 ? 'No initiatives.' : <>Initiatives: {mine.map((v, i) => <span key={v.row.id}>{i > 0 && ', '}<Link to={`/i/${v.row.id}`}>{v.row.data.name}</Link></span>)}</>}</p>
                    </div>
                    <button className="btn btn-outline btn-sm" type="button" onClick={() => setArchived(row, false)} aria-label={`Put ${row.data.name} back in the list`}><Icon name="restore" /> Put back</button>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
        {deleted.length > 0 && (
          <details className="fold" aria-labelledby="del-h">
            <summary><h2 className="heading-sm" id="del-h">Recently deleted</h2> <span className="tag neutral">{deleted.length}</span></summary>
            <p className="body-sm muted">Deleted initiatives are kept for 90 days and can be restored.</p>
            <ul className="fold-list">
              {deleted.map(d => (
                <li key={d.id}>
                  <span><b>{d.name || 'Untitled'}</b> <span className="faint body-sm">deleted {shortDate(d.deletedAt)}</span></span>
                  <button className="btn btn-outline btn-sm" type="button" onClick={async () => { if (await restoreInitiative(d.id)) setSaid(`“${d.name || 'Untitled'}” was restored.`); }} aria-label={`Restore ${d.name || 'Untitled'}`}><Icon name="restore" /> Restore</button>
                </li>
              ))}
            </ul>
          </details>
        )}
        <Drawer open={!!edit} kicker="AI solution" title={edit?.version === null ? 'New solution' : edit?.data.name ?? ''} onClose={() => setEdit(null)}>
          {edit && <>
            <p className="body-sm muted">New solutions are labelled as synthetic data until real MoMAH data is approved for this tool.</p>
            <SolutionForm start={edit.data} version={edit.version} onSaved={() => setEdit(null)} />
          </>}
        </Drawer>
      </div>
    </Ready>
  );
}
