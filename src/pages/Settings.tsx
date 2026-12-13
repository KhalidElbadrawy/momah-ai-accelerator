// Settings: the capability framework, user types, delivery standards, adoption personas and what
// this installation has switched on. One tab each, matching the Foundations page.
// The taxonomy is edited as a draft and saved as a new version. Earlier versions are kept, and an
// initiative stays on the version it was built with until someone reviews the change.
import { useMemo, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Text } from '../components/Form.tsx';
import { AdoptionSettings } from '../components/AdoptionSettings.tsx';
import { UserTypeSettings } from '../components/UserTypeSettings.tsx';
import { StandardsSettings } from '../components/Standards.tsx';
import { useApp } from '../state.tsx';
import { formatDate } from '../view.ts';
import { LEVEL_IDS, type DomainDef, type Indicators, type LevelDef, type LevelId } from '../../shared/model.ts';
import { frameworkOf, taxonomyChanges, taxonomyNeedsReview, taxonomyProblem } from '../../shared/taxonomy.ts';

const slug = (name: string, taken: Set<string>) => {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'domain';
  let id = base, i = 2;
  while (taken.has(id)) id = `${base}-${i++}`;
  return id;
};

const TABS = [
  { id: 'framework', label: 'Capability framework', icon: 'layers', reads: '/foundations/framework' },
  { id: 'user-types', label: 'User types', icon: 'people', reads: '/foundations/user-types' },
  { id: 'standards', label: 'Delivery standards', icon: 'check', reads: '/foundations/standards' },
  { id: 'personas', label: 'Adoption personas', icon: 'flag', reads: '/foundations/personas' },
  { id: 'installation', label: 'Installation', icon: 'settings', reads: null }
] as const;

export function SettingsPage() { return <Ready><Settings /></Ready>; }
function Settings() {
  const { taxonomy, taxonomyRecord, saveTaxonomy, initiatives, status } = useApp();
  const { tab: param } = useParams();
  const tab = TABS.some(t => t.id === param) ? param! : 'framework';
  const [levels, setLevels] = useState<LevelDef[]>(taxonomy.levels);
  const [domains, setDomains] = useState<DomainDef[]>(taxonomy.domains);
  const [indicators, setIndicators] = useState<Indicators>(() => frameworkOf(taxonomy));
  const [fwDomain, setFwDomain] = useState(taxonomy.domains.find(d => !d.retired)?.id ?? '');
  const [note, setNote] = useState('');
  const [newName, setNewName] = useState('');
  const [said, setSaid] = useState('');
  // Only domains that still exist carry behaviours; empty lines are dropped when saving.
  const tidy = (ind: Indicators): Indicators => Object.fromEntries(domains.map(d => [d.id, Object.fromEntries(LEVEL_IDS.map(l => [l, (ind[d.id]?.[l] ?? []).map(b => b.trim()).filter(Boolean)]))]));
  const draft = { levels, domains, indicators: tidy(indicators) };
  const setCell = (d: string, l: LevelId, text: string) => setIndicators(ind => ({ ...ind, [d]: { ...ind[d], [l]: text.split('\n').slice(0, 6) } }));
  const changes = useMemo(() => taxonomyChanges(taxonomy, { ...draft, version: taxonomy.version + 1 }), [taxonomy, levels, domains, indicators]);
  const problem = useMemo(() => changes.length ? taxonomyProblem({ ...taxonomyRecord, versions: [...taxonomyRecord.versions, { ...draft, version: taxonomyRecord.versions.length + 1 }] }) : null, [changes, taxonomyRecord, levels, domains, indicators]);
  const behind = initiatives.filter(i => i.data.taxonomyVersion < taxonomy.version);
  const waiting = initiatives.filter(i => taxonomyNeedsReview(i.data, taxonomy));
  const usedBy = (id: string) => initiatives.filter(i => i.data.targets.some(t => t.domainId === id) || i.data.objectives.some(o => o.domainId === id)).length;
  const setLevel = (i: number, patch: Partial<LevelDef>) => setLevels(ls => ls.map((l, k) => k === i ? { ...l, ...patch } : l));
  const setDomain = (id: string, patch: Partial<DomainDef>) => setDomains(ds => ds.map(d => d.id === id ? { ...d, ...patch } : d));
  const isNew = (id: string) => !taxonomy.domains.some(d => d.id === id);
  const add = () => {
    const name = newName.trim(); if (!name) return;
    setDomains(ds => [...ds, { id: slug(name, new Set(ds.map(d => d.id))), name, description: '' }]);
    setNewName(''); setSaid(`${name} added to the draft.`);
  };
  const discard = () => { setLevels(taxonomy.levels); setDomains(taxonomy.domains); setIndicators(frameworkOf(taxonomy)); setNote(''); setSaid('Changes discarded.'); };
  const save = async () => {
    const next = { levels: levels.map(l => ({ ...l, name: l.name.trim(), definition: l.definition.trim() })), domains: domains.map(d => ({ ...d, name: d.name.trim(), description: d.description.trim() })), indicators: tidy(indicators) };
    if (await saveTaxonomy(next, note)) { setLevels(next.levels); setDomains(next.domains); setIndicators(next.indicators); setNote(''); setSaid(`Saved as version ${taxonomy.version + 1}.`); }
  };
  const history = [...taxonomyRecord.versions].reverse();

  return (
    <div className="wrap page settings">
      <div className="page-head">
        <div><h1 className="heading-xl">Settings</h1><p className="muted">Where the shared definitions are edited: the capability framework, user types, delivery standards and adoption personas. Each has a tab, and reads the same way in Foundations.</p></div>
        <span className="tag"><Icon name="layers" /> Framework version {taxonomy.version}</span>
      </div>
      <p className="sr-only" role="status">{said}</p>
      <nav className="tabs" aria-label="Settings sections">
        {TABS.map(t => <NavLink key={t.id} to={`/settings/${t.id}`} className={() => tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined}><Icon name={t.icon} /> {t.label}{t.id === 'framework' && changes.length > 0 && <span className="tab-dot" title="Changes not saved yet"><span className="sr-only"> (changes not saved yet)</span></span>}</NavLink>)}
      </nav>
      {TABS.filter(t => t.id === tab && t.reads).map(t => <p key={t.id} className="body-sm muted settings-reads"><Link to={t.reads!}><Icon name="eye" /> See how this reads in Foundations</Link></p>)}

      <div hidden={tab !== 'framework'}>
      <div className="alert info" role="note" style={{ marginBlockEnd: 24 }}><Icon name="info" /><div><b>Working definitions</b>These levels and domains are proposed working definitions, not validated MoMAH standards. Saving a change makes a new version. Initiatives keep the version they were built with and are marked Needs review.</div></div>

      <div className="settings-grid">
        <section className="card" aria-labelledby="lv-h">
          <h2 className="heading-sm" id="lv-h">Proficiency levels</h2>
          <p className="body-sm muted">Four levels in a fixed order. Their names and definitions can change; their number and order cannot.</p>
          <ol className="level-list">
            {levels.map((l, i) => (
              <li key={l.id}>
                <span className="level-n" aria-hidden="true">{i + 1}</span>
                <div className="stack">
                  <Text label={`Level ${i + 1} name`} value={l.name} onChange={v => setLevel(i, { name: v })} required />
                  <Text label="Definition" multiline rows={2} value={l.definition} onChange={v => setLevel(i, { definition: v })} required />
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="card" aria-labelledby="dm-h">
          <h2 className="heading-sm" id="dm-h">Capability domains</h2>
          <p className="body-sm muted">Add, rename or retire a domain. A retired domain is no longer offered for new targets, and stays readable wherever it is already used.</p>
          <ul className="domain-list">
            {domains.map(d => {
              const n = usedBy(d.id);
              return (
                <li key={d.id} className={d.retired ? 'retired' : ''}>
                  <div className="row between">
                    <span className={d.retired ? 'tag neutral' : isNew(d.id) ? 'tag info' : 'tag'}><Icon name={d.retired ? 'lock' : isNew(d.id) ? 'plus' : 'check'} /> {d.retired ? 'Retired' : isNew(d.id) ? 'New in this draft' : 'In use'}</span>
                    <span className="caption faint">{n ? `Used by ${n} initiative${n === 1 ? '' : 's'}` : 'Not used yet'}</span>
                  </div>
                  <Text label="Domain name" value={d.name} onChange={v => setDomain(d.id, { name: v })} required />
                  <Text label="Description" multiline rows={2} value={d.description} onChange={v => setDomain(d.id, { description: v })} />
                  <div className="row">
                    {isNew(d.id)
                      ? <button className="btn btn-outline btn-sm" type="button" onClick={() => setDomains(ds => ds.filter(x => x.id !== d.id))}><Icon name="x" /> Remove from draft</button>
                      : d.retired
                        ? <button className="btn btn-outline btn-sm" type="button" onClick={() => setDomain(d.id, { retired: false })}><Icon name="restore" /> Bring back into use</button>
                        : <button className="btn btn-outline btn-sm" type="button" onClick={() => setDomain(d.id, { retired: true })} disabled={domains.filter(x => !x.retired).length <= 1} title={domains.filter(x => !x.retired).length <= 1 ? 'At least one domain must stay in use' : undefined}><Icon name="lock" /> Retire</button>}
                  </div>
                </li>
              );
            })}
          </ul>
          <form className="add-domain" onSubmit={e => { e.preventDefault(); add(); }}>
            <Text label="New domain" value={newName} onChange={setNewName} placeholder="For example: Data Stewardship" />
            <button className="btn btn-outline" type="submit" disabled={!newName.trim() || domains.length >= 40}><Icon name="plus" /> Add domain</button>
          </form>
        </section>
      </div>

      <section className="card fw-edit" aria-labelledby="fw-h">
        <div className="row between">
          <div><h2 className="heading-sm" id="fw-h">Capability framework: behaviours</h2>
            <p className="body-sm muted">What a person at each level can be seen doing, for each domain. Two or three short sentences, one on each line. They feed targets, objectives, rubrics and readiness evidence.</p></div>
          <Link className="btn btn-outline btn-sm" to="/foundations/framework"><Icon name="eye" /> Read the whole framework</Link>
        </div>
        <div className="role-chips" role="group" aria-label="Domain to edit">
          {domains.filter(d => !d.retired).map(d => <button key={d.id} type="button" className={fwDomain === d.id ? 'pick on' : 'pick'} aria-pressed={fwDomain === d.id} onClick={() => setFwDomain(d.id)}>{d.name || 'Unnamed domain'}</button>)}
        </div>
        {domains.some(d => d.id === fwDomain && !d.retired) && (
          <div className="fw-edit-grid">
            {levels.map((l, i) => (
              <Text key={`${fwDomain}-${l.id}`} label={`${i + 1}. ${l.name}`} multiline rows={5} value={(indicators[fwDomain]?.[l.id] ?? []).join('\n')} onChange={v => setCell(fwDomain, l.id, v)}
                hint={(indicators[fwDomain]?.[l.id] ?? []).filter(b => b.trim()).length === 0 ? 'No behaviour written: this level has no observable meaning in this domain yet.' : undefined} />
            ))}
          </div>
        )}
      </section>

      <section className={changes.length ? 'card save-bar pending' : 'card save-bar'} aria-labelledby="sv-h">
        <h2 className="heading-sm" id="sv-h">{changes.length ? `${changes.length} change${changes.length === 1 ? '' : 's'} not saved yet` : 'No changes to save'}</h2>
        {changes.length === 0 ? <p className="body-sm muted">Edit a level or a domain above. Nothing changes for any initiative until you save a new version.</p> : (
          <>
            <ul className="change-list">{changes.map((c, i) => <li key={i}><Icon name="edit" /> {c}</li>)}</ul>
            {problem && <div className="alert error" role="alert"><Icon name="error" /><div><b>This cannot be saved yet</b>{problem}</div></div>}
            <Text label="What changed, and why" multiline rows={2} value={note} onChange={setNote} required hint={`Kept with version ${taxonomy.version + 1}. ${initiatives.length ? `${initiatives.length} initiative${initiatives.length === 1 ? '' : 's'} will be marked Needs review and keep version ${initiatives.length === 1 ? initiatives[0].data.taxonomyVersion : 'they were built with'} until someone decides.` : ''}`} />
            <div className="row">
              <button className="btn btn-primary" type="button" onClick={save} disabled={!!problem || !note.trim()} title={!note.trim() ? 'Say what changed and why' : undefined}><Icon name="check" /> Save as version {taxonomy.version + 1}</button>
              <button className="btn btn-outline" type="button" onClick={discard}>Discard changes</button>
            </div>
          </>
        )}
      </section>

      <div className="settings-grid">
        <section className="card" aria-labelledby="vh-h">
          <h2 className="heading-sm" id="vh-h">Version history</h2>
          <ol className="log">
            {history.map(v => {
              const prev = taxonomyRecord.versions.find(x => x.version === v.version - 1);
              const diff = prev ? taxonomyChanges(prev, v) : [];
              const on = initiatives.filter(i => i.data.taxonomyVersion === v.version).length;
              return (
                <li key={v.version}>
                  <div className="row between"><b>Version {v.version}{v.version === taxonomy.version ? ' · current' : ''}</b><span className="caption faint">{v.changedAt ? formatDate(v.changedAt) : 'Starting version'}</span></div>
                  <p className="body-sm">{v.note || (prev ? 'No note.' : 'Five domains and four levels proposed as working definitions.')}</p>
                  {diff.length > 0 && <details><summary>{diff.length} change{diff.length === 1 ? '' : 's'}</summary><ul className="change-list">{diff.map((c, i) => <li key={i}>{c}</li>)}</ul></details>}
                  <span className="caption faint">{on} initiative{on === 1 ? '' : 's'} on this version</span>
                </li>
              );
            })}
          </ol>
        </section>

        <div className="stack">
          <section className="card" aria-labelledby="im-h">
            <h2 className="heading-sm" id="im-h">Initiatives and the framework</h2>
            {initiatives.length === 0 ? <p className="body-sm muted">No initiatives yet.</p> : waiting.length === 0 && behind.length === 0 ? <p className="body-sm muted"><Icon name="check" /> Every initiative is on version {taxonomy.version}.</p> : (
              <ul className="plain-list">
                {initiatives.filter(i => i.data.taxonomyVersion < taxonomy.version).map(i => (
                  <li key={i.id}><Link to={`/i/${i.id}`}>{i.data.name}</Link> <span className={taxonomyNeedsReview(i.data, taxonomy) ? 'tag warn' : 'tag neutral'}>{taxonomyNeedsReview(i.data, taxonomy) ? <><Icon name="warn" /> Needs review</> : 'Kept'} · version {i.data.taxonomyVersion}</span></li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      </div>
      <div hidden={tab !== 'user-types'}><UserTypeSettings /></div>
      <div hidden={tab !== 'standards'}><StandardsSettings /></div>
      <div hidden={tab !== 'personas'}><AdoptionSettings /></div>
      <div hidden={tab !== 'installation'} className="settings-grid">
          <section className="card" aria-labelledby="in-h">
          <h2 className="heading-sm" id="in-h">This installation</h2>
          <dl className="kv">
            <div><dt>Storage</dt><dd>{status?.storage === 'postgres' ? 'PostgreSQL database' : 'Server memory (lost on restart)'}</dd></div>
            <div><dt>Rafeeq AI drafting</dt><dd>{status?.rafeeq.ai ? 'On' : 'Off: no AI key set on the server'}</dd></div>
            <div><dt>Sign-in</dt><dd>Off: not part of this build</dd></div>
            <div><dt>Data</dt><dd>Synthetic demonstration data only</dd></div>
          </dl>
          <p className="caption faint">Keys are set by an administrator in the hosting environment. They are never entered or shown here.</p>
        </section>
        <DemoData />
      </div>
    </div>
  );
}

// The demonstration set: load it, put it back, or hide it in this browser.
function DemoData() {
  const { hasDemo, hideDemo, setHideDemo, resetDemo, save } = useApp();
  const [said, setSaid] = useState('');
  const [sure, setSure] = useState(false);
  const run = async () => { setSure(false); setSaid(''); if (await resetDemo()) setSaid(hasDemo ? 'The demonstration is back as it started.' : 'The demonstration is loaded.'); };
  return (
    <section className="card" aria-labelledby="dd-h">
      <h2 className="heading-sm" id="dd-h">Demonstration data</h2>
      <p className="body-sm muted">A complete synthetic example, tagged <span className="tag demo"><Icon name="play" /> Demo</span>: the Permit &amp; Licensing Agent designed end to end. It is there to present the studio and to try things on.</p>
      <dl className="kv"><div><dt>Status</dt><dd>{hasDemo ? (hideDemo ? 'Loaded, hidden in this browser' : 'Loaded') : 'Not loaded'}</dd></div></dl>
      <div className="row">
        {!hasDemo ? <button className="btn btn-primary" type="button" onClick={run} disabled={save.kind === 'saving'}><Icon name="plus" /> Load demo data</button>
          : sure ? <><button className="btn btn-primary" type="button" onClick={run} disabled={save.kind === 'saving'}><Icon name="restore" /> Yes, reset it</button><button className="btn btn-outline" type="button" onClick={() => setSure(false)}>Cancel</button></>
          : <button className="btn btn-outline" type="button" onClick={() => setSure(true)}><Icon name="restore" /> Reset demo data</button>}
      </div>
      {sure && <p className="body-sm" role="alert">Every change made to the demonstration will be undone, and designs started on a demonstration solution will be removed. Nothing without the Demo tag is touched.</p>}
      <div className="check" style={{ marginBlockStart: 16 }}><input id="hide-demo" type="checkbox" checked={hideDemo} onChange={e => setHideDemo(e.target.checked)} /><div><label htmlFor="hide-demo">Hide demo</label><p className="body-sm muted">Leaves the demonstration out of every list in this browser. Nothing is deleted.</p></div></div>
      <p className="body-sm" role="status">{said}</p>
    </section>
  );
}
