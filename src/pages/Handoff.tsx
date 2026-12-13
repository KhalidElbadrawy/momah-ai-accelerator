// Handoff (step 15): the versioned package, the journey manifests and a printable design document.
// The JSON package is the product; the document is a reading copy of the same snapshot.
import { useState } from 'react';
import { originLabel } from '../../shared/import.ts';
import { changesSince, standingApproval } from '../../shared/rules/changes.ts';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Text } from '../components/Form.tsx';
import { Crumbs, FlowFoot, InitTabs, Missing, useInit } from '../components/InitFrame.tsx';
import { useApp, useTaxonomy } from '../state.tsx';
import { newId, formatDate } from '../view.ts';
import { download } from './Manifest.tsx';
import type { PackageRecord } from '../../shared/model.ts';
import { handoffPackage, packageCaveats } from '../../shared/package.ts';
import { journeyManifest } from '../../shared/manifest.ts';
import { MODALITY_NAMES, PRIORITY_NAMES, SEVERITY_NAMES, minutes } from '../../shared/names.ts';
import { domainName, levelName } from '../../shared/taxonomy.ts';
import { SCALE, DIMENSION_NAMES, assignmentStatements, hasMix, timingName } from '../../shared/adoption.ts';
import { mixWords, sourceLine } from '../components/Adoption.tsx';
import { capabilityGap } from '../../shared/rules/gap.ts';
import { Pentagon } from '../components/Architecture.tsx';
import { architecture, architectureCsv, architectureData, gapWords, roleSeries } from '../../shared/rules/architecture.ts';
import { STANDARD_PARTS, modeKey, trackKey, usedStandards } from '../../shared/standards.ts';
import { StandardView, StandardsStatus } from '../components/Standards.tsx';
import { DAP_STATE_NAMES, dapReadiness, usesDap } from '../../shared/rules/dap.ts';
import { journeyDuration, dapBlocked } from '../../shared/rules/graph.ts';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'initiative';

export function HandoffPage() { return <Ready><Handoff /></Ready>; }
function Handoff() {
  const { view, init, update } = useInit();
  const taxonomy = useTaxonomy(init);
  const [recipient, setRecipient] = useState('');
  const { adoption, standards } = useApp();
  if (!view || !init) return <Missing />;
  const caveats = packageCaveats(init, view.solution, taxonomy);
  const used = usedStandards(init);
  const applies = [...used.modes.map(m => ({ key: modeKey(m), name: MODALITY_NAMES[m], kind: 'Learning mode', standard: standards.modes[m] })), ...used.tracks.map(s => ({ key: trackKey(s), name: adoption.personas[s].name, kind: 'Support track', standard: standards.tracks[s] }))];
  const reason = (key: string) => init.standardExceptions?.find(e => e.key === key)?.reason ?? '';
  const setReason = (key: string, v: string) => update(d => { const rest = (d.standardExceptions ?? []).filter(e => e.key !== key); d.standardExceptions = v.trim() ? [...rest, { key, reason: v }] : rest; });
  const standing = standingApproval(init);
  const approved = !!standing;
  const drift = standing?.snapshot ? changesSince(init, standing.snapshot, taxonomy).total : 0;
  const file = (rec: PackageRecord) => download(`${slug(init.name)}-package-v${rec.snapshotVersion}.json`, JSON.stringify(handoffPackage(init, taxonomy, rec, { solution: view.solution, adoption, standards }), null, 2), 'application/json');
  const generate = () => {
    const rec: PackageRecord = { id: newId('pkg'), at: new Date().toISOString(), snapshotVersion: view.row.version + 1, recipient: recipient.trim(), caveats };
    update(d => { d.packages.push(rec); });
    file(rec);
    setRecipient('');
  };
  return (
    <div className="wrap page">
      <Crumbs init={init} trail={[{ label: 'Handoff' }]} />
      <div className="page-head"><div>
        <h1 className="heading-xl">Handoff package</h1>
        <p className="muted">Everything a delivery team needs, taken from one snapshot of the design so that every part agrees with every other part.</p>
      </div></div>
      <InitTabs view={view} at={15} />

      <div className="two-col">
        <div className="stack">
          <section className="card stack-sm" aria-labelledby="ho-g">
            <h2 className="heading-sm" id="ho-g">Generate a package</h2>
            <div className={`alert ${approved && !drift ? 'ok' : 'warn'}`} role="status"><Icon name={approved && !drift ? 'check' : 'warn'} /><div><b>{approved ? (drift ? 'The design was approved, and has changed since' : 'The design is approved') : 'The design is not approved yet'}</b>{approved ? drift ? <>{drift} change{drift === 1 ? '' : 's'} since approval {drift === 1 ? 'is' : 'are'} not covered by it. The package says so in its caveats. <Link to={`/i/${init.id}/review#changes`}>See what changed</Link>.</> : 'The package records the approval in its decision log.' : <>A package can still be generated for discussion. It is labelled as a draft. <Link to={`/i/${init.id}/review`}>Open the design review</Link>.</>}</div></div>
            <div>
              <h3 className="label">Caveats written into the package</h3>
              {caveats.length === 0 ? <p className="body-sm faint">None.</p> : <ul className="checklist">{caveats.map(c => <li key={c}><Icon name="info" /><span>{c}</span></li>)}</ul>}
              <p className="body-sm faint">Caveats are worked out from the design. They cannot be removed by hand.</p>
            </div>
            <Text label="Recipient" hint="Who the package is for, for example the delivery team." value={recipient} onChange={setRecipient} />
            <div className="row">
              <button className="btn btn-primary" type="button" onClick={generate}><Icon name="download" /> Generate and download the package</button>
              <Link className="btn btn-outline" to={`/i/${init.id}/document`}><Icon name="file" /> Open the design document</Link>
            </div>
          </section>

          <section className="card stack-sm" aria-labelledby="ho-s" id="standards">
            <h2 className="heading-sm" id="ho-s">Delivery standards that apply</h2>
            <p className="body-sm muted">How the learning modes and support tracks this design uses must be developed, implemented and accepted. They come from the ministry's <Link to="/foundations/standards">delivery standards</Link> and go into the package. Where this design cannot follow one, record why.</p>
            <div className="row"><StandardsStatus rec={standards} /></div>
            {applies.length === 0 ? <p className="body-sm faint">No learning mode or support track has been chosen yet, so no standard applies.</p> : applies.map(a => (
              <details className="ut std-apply" key={a.key}>
                <summary><b>{a.name}</b><small>{a.kind}{reason(a.key).trim() ? ' · exception recorded' : ''}</small></summary>
                <div className="stack-sm">
                  <StandardView standard={a.standard} />
                  <Text label={`Exception for ${a.name}`} hint="Leave empty when the design follows the standard. Otherwise say what differs and why. It is printed beside the standard in the package." multiline rows={2} value={reason(a.key)} onChange={v => setReason(a.key, v)} />
                </div>
              </details>
            ))}
          </section>
          <section className="card stack-sm" aria-labelledby="ho-c">
            <h2 className="heading-sm" id="ho-c">What the package contains</h2>
            <ul className="contents">
              {([['route', 'Process impact map', init.tasks.length], ['warn', 'Change impact register', init.impacts.length], ['people', 'Role and task matrix', init.roles.length],
                ['layers', 'Capability framework (behaviours)', taxonomy.domains.filter(d => !d.retired).length * taxonomy.levels.length], ['grid', 'Capability architecture with gaps', init.targets.length], ['people', 'Adoption support map', init.cohorts.length], ['target', 'Placement rule and pulse survey', adoption.survey.questions.length], ['target', 'Objectives', init.objectives.length],
                ['layers', 'Learning and assessment modes', init.interventions.length], ['book', 'Activity catalogue', init.activities.length], ['check', 'Delivery standards that apply', used.modes.length + used.tracks.length], ...(usesDap(init) ? [['shield', 'Guidance (DAP) readiness register', init.dap.length] as const] : []),
                ['route', 'Journey manifests', init.journeys.length], ['life', 'Reinforcement plan', init.reinforcement.length], ['shield', 'Readiness evidence design', init.evidenceDesign.length],
                ['check', 'Decision log', init.decisions.length]] as const).map(([icon, label, n]) => <li key={label}><Icon name={icon} /><span>{label}</span><b>{n}</b></li>)}
            </ul>
          </section>
        </div>

        <aside className="stack">
          <section className="card stack-sm" aria-labelledby="ho-a">
            <h2 className="heading-sm" id="ho-a">Capability architecture</h2>
            {init.targets.length === 0 ? <p className="body-sm faint">No role has been placed on the framework yet.</p> : <>
              <p className="body-sm muted">Every role on every domain, with the behaviours expected at the target level. It is part of the package and can be taken on its own.</p>
              <div className="row">
                <button className="btn btn-outline btn-sm" type="button" onClick={() => download(`${slug(init.name)}-capability-architecture.csv`, '\uFEFF' + architectureCsv(init, taxonomy, view.solution), 'text/csv;charset=utf-8')}><Icon name="download" /> Spreadsheet</button>
                <button className="btn btn-outline btn-sm" type="button" onClick={() => download(`${slug(init.name)}-capability-architecture.json`, JSON.stringify({ kind: 'momah.capability-architecture', synthetic: init.synthetic, initiative: { id: init.id, name: init.name }, taxonomyVersion: init.taxonomyVersion, roles: architectureData(init, taxonomy, view.solution) }, null, 2))}><Icon name="file" /> Data</button>
                <Link className="btn btn-outline btn-sm" to={`/i/${init.id}/document#architecture`}><Icon name="image" /> Page for PDF</Link>
              </div>
              <p className="body-sm faint">Pictures of single roles are saved from the “Capability architecture” step.</p>
            </>}
          </section>
          <section className="card stack-sm" aria-labelledby="ho-r">
            <h2 className="heading-sm" id="ho-r">Placement rule and pulse survey</h2>
            <p className="body-sm muted">How the learning platform is to place each learner: the journey by role, the support track by adoption persona, and what happens when no persona is known. The survey and its scoring are included so the platform can run it.</p>
            <ol className="assign-rule">{assignmentStatements(init, adoption).map((s, i) => <li key={i}>{s}</li>)}</ol>
            <div className="row">
              <button className="btn btn-outline btn-sm" type="button" onClick={() => download(`${slug(init.name)}-placement-rule.json`, JSON.stringify({ kind: 'momah.placement-rule', synthetic: init.synthetic, initiative: { id: init.id, name: init.name }, statements: assignmentStatements(init, adoption), ...init.assignment, pulseSurvey: { version: adoption.version, scale: SCALE, ...adoption.survey }, supportTracks: init.journeys.map(j => ({ journey: j.title, tracks: j.tracks ?? [] })) }, null, 2), 'application/json')}><Icon name="download" /> Rule and survey</button>
              <Link className="btn btn-outline btn-sm" to={`/i/${init.id}/document#placement`}><Icon name="file" /> Page for PDF</Link>
              <Link className="btn btn-ghost btn-sm" to={`/i/${init.id}/steps/7`}><Icon name="edit" /> Edit</Link>
            </div>
          </section>
          <section className="card stack-sm" aria-labelledby="ho-e">
            <h2 className="heading-sm" id="ho-e">Authoring engine</h2>
            <div className="row"><span className="tag warn"><Icon name="info" /> Concept preview · not functional</span></div>
            <p className="body-sm muted">See how a team of agents would build this design's learning assets, and the work plan worked out from it: every asset, who would build it and the standard it must meet.</p>
            <div className="row"><Link className="btn btn-outline btn-sm" to={`/i/${init.id}/authoring`}><Icon name="sparkle" /> Open the concept and work plan</Link></div>
          </section>
          <section className="card stack-sm" aria-labelledby="ho-j">
            <h2 className="heading-sm" id="ho-j">Journey manifests</h2>
            {init.journeys.length === 0 ? <p className="body-sm faint">No journey has been built.</p> : <ul className="link-list">{init.journeys.map(j => (
              <li key={j.id}><Icon name="route" /><Link to={`/i/${init.id}/journeys/${j.id}/manifest`}>{j.title}</Link>
                <button className="btn btn-ghost btn-sm icon-btn" type="button" aria-label={`Download the manifest for ${j.title}`} onClick={() => download(`${slug(j.title)}-manifest-v${j.version}.json`, JSON.stringify(journeyManifest(init, j, taxonomy, { solution: view.solution, recordVersion: view.row.version, adoption, standards }), null, 2), 'application/json')}><Icon name="download" /></button></li>))}</ul>}
          </section>
          <section className="card stack-sm" aria-labelledby="ho-p">
            <h2 className="heading-sm" id="ho-p">Packages generated</h2>
            {init.packages.length === 0 ? <p className="body-sm faint">None yet.</p> : <ol className="log">{[...init.packages].reverse().map(p => (
              <li key={p.id}><b>Version {p.snapshotVersion}</b><span className="body-sm muted">{formatDate(p.at)}{p.recipient ? ` · for ${p.recipient}` : ''}</span>
                <span className="body-sm muted">{p.caveats.length} caveat{p.caveats.length === 1 ? '' : 's'}</span>
                <div><button className="btn btn-outline btn-sm" type="button" onClick={() => file(p)}><Icon name="download" /> Download again</button></div>
                {p.snapshotVersion < view.row.version && <span className="body-sm faint">Downloaded again, it reflects the design as it is now, with the caveats recorded then.</span>}</li>))}</ol>}
          </section>
        </aside>
      </div>
      <FlowFoot id={init.id} n={15} />
    </div>
  );
}

// ---- Packages room: every package across initiatives ----
export function PackagesPage() {
  const { initiatives } = useApp();
  const rows = initiatives.flatMap(r => r.data.packages.map(p => ({ r, p }))).sort((a, b) => b.p.at.localeCompare(a.p.at));
  return (
    <Ready>
      <div className="wrap page">
        <div className="page-head"><div><h1 className="heading-xl">Design packages</h1><p className="muted">Every handoff package that has been generated, newest first.</p></div></div>
        {rows.length === 0 ? (
          <div className="state"><Icon name="file" /><h2 className="heading-sm">No package has been generated</h2><p>A package is generated from an initiative's Handoff tab, once its design has been reviewed.</p>
            {initiatives[0] && <Link className="btn btn-primary" to={`/i/${initiatives[0].id}/handoff`}>Open the handoff for {initiatives[0].data.name}</Link>}</div>
        ) : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Table"><table className="list">
            <thead><tr><th scope="col">Initiative</th><th scope="col">Version</th><th scope="col">Generated</th><th scope="col">Recipient</th><th scope="col">Caveats</th></tr></thead>
            <tbody>{rows.map(({ r, p }) => <tr key={p.id}><td><Link className="title" to={`/i/${r.id}/handoff`}>{r.data.name}</Link></td><td>{p.snapshotVersion}</td><td>{formatDate(p.at)}</td><td>{p.recipient || <span className="faint">Not recorded</span>}</td><td>{p.caveats.length}</td></tr>)}</tbody>
          </table></div>
        )}
      </div>
    </Ready>
  );
}

// ---- The design document: a reading copy for print or PDF ----
export function DocumentPage() { return <Ready><Doc /></Ready>; }
function Doc() {
  const { view, init } = useInit();
  const taxonomy = useTaxonomy(init);
  const { adoption, standards } = useApp();
  if (!view || !init) return <Missing />;
  const used = usedStandards(init);
  const applies = [...used.modes.map(m => ({ key: modeKey(m), name: MODALITY_NAMES[m], kind: 'Learning mode', standard: standards.modes[m] })), ...used.tracks.map(s => ({ key: trackKey(s), name: adoption.personas[s].name, kind: 'Support track', standard: standards.tracks[s] }))];
  const role = (id: string | null) => init.roles.find(r => r.id === id)?.name ?? 'Not chosen';
  const task = (id: string) => init.tasks.find(t => t.id === id)?.name ?? 'Not chosen';
  const obj = (id: string) => init.objectives.find(o => o.id === id)?.action ?? 'Not chosen';
  const caveats = packageCaveats(init, view.solution, taxonomy);
  const none = <p className="faint">Nothing recorded.</p>;
  return (
    <div className="wrap page doc">
      <div className="doc-bar no-print">
        <Crumbs init={init} trail={[{ label: 'Handoff', to: `/i/${init.id}/handoff` }, { label: 'Design document' }]} />
        <button className="btn btn-primary" type="button" onClick={() => window.print()}><Icon name="download" /> Print or save as PDF</button>
      </div>
      {/* On a narrow screen a wide table scrolls sideways, so it must be reachable by keyboard. */}
      <article className="doc-page" ref={el => { el?.querySelectorAll('table').forEach(t => { t.tabIndex = 0; }); }}>
        <header className="doc-cover">
          <span className="kicker">Capability and adoption design</span>
          <h1>{init.name}</h1>
          <p>{view.solution?.name ?? 'No solution chosen'} · record version {view.row.version} · taxonomy version {init.taxonomyVersion} · {formatDate(new Date().toISOString())}</p>
          {init.synthetic && <p className="doc-flag"><Icon name="info" /> Synthetic demonstration data. Not approved MoMAH content.</p>}
        </header>
        <section><h2>Read this first</h2>
          <p>This document defines the design and how readiness will be assessed. It contains no learner data and no results, and it does not report that readiness has been achieved. The JSON package generated from the same record is the authoritative version.</p>
          {caveats.length > 0 && <ul>{caveats.map(c => <li key={c}>{c}</li>)}</ul>}
        </section>
        {init.brief && <section><h2>Summary for leadership{!init.brief.confirmed && ' (draft, not confirmed)'}</h2>
          {init.brief.text.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
          <p><i>{init.brief.source === 'ai' ? 'Drafted by AI' : 'Drafted from the studio\'s rules'} on {init.brief.at.slice(0, 10)}{init.brief.confirmed ? ' and confirmed by a person' : '. Not yet confirmed by a person'}. It summarises the design and reports no results.</i></p>
        </section>}
        <section><h2>1. AI solution</h2>
          {view.solution ? <dl className="doc-dl"><dt>Name</dt><dd>{view.solution.name}</dd><dt>Sector</dt><dd>{view.solution.sector}</dd><dt>Purpose</dt><dd>{view.solution.purpose}{!view.solution.purposeConfirmed && ' (wording to be confirmed)'}</dd><dt>Status</dt><dd>{view.solution.status}</dd></dl> : none}
        </section>
        <section><h2>2. Process impact map</h2>
          {init.tasks.length === 0 ? none : <table><thead><tr><th>Task</th><th>Today</th><th>With the AI solution</th><th>Human checkpoint</th><th>Source</th></tr></thead>
            <tbody>{init.tasks.map(t => <tr key={t.id}><td><b>{t.name}</b><br />{t.process}</td><td>{t.currentState}</td><td>{t.futureState}<br /><i>AI: {t.aiTouchpoint}</i></td><td>{t.humanCheckpoint}<br /><i>Exceptions: {t.exception}</i></td><td>{t.provenance.source} ({t.provenance.validation})</td></tr>)}</tbody></table>}
        </section>
        <section><h2>3. Change impact register</h2>
          {init.changeSource && <p className="faint">Includes the Change Management Studio assessment, version {init.changeSource.version}, assessed {init.changeSource.assessedOn} and imported {init.changeSource.importedAt.slice(0, 10)}. It is a snapshot of that assessment.</p>}
          {init.impacts.length === 0 ? none : <table><thead><tr><th>Change</th><th>Task</th><th>Role</th><th>Severity</th><th>Barrier</th><th>Source</th></tr></thead>
            <tbody>{init.impacts.map(x => <tr key={x.id}><td>{x.description}</td><td>{task(x.taskId)}</td><td>{x.roleId ? role(x.roleId) : 'All'}</td><td>{SEVERITY_NAMES[x.severity]}</td><td>{x.barrier}</td><td>{x.origin ? originLabel(x.origin) : 'Entered in this studio'}</td></tr>)}</tbody></table>}
        </section>
        <section><h2>4. Roles and tasks</h2>
          {init.roles.length === 0 ? none : <table><thead><tr><th>Role</th><th>Function</th><th>Cohort</th><th>Tasks</th></tr></thead>
            <tbody>{init.roles.map(r => <tr key={r.id}><td><b>{r.name}</b></td><td>{r.function}</td><td>{r.cohort}</td><td>{r.taskLinks.map(l => `${task(l.taskId)}${l.frequency ? ` (${l.frequency})` : ''}`).join('; ')}</td></tr>)}</tbody></table>}
        </section>
        <section className="doc-arch" id="architecture"><h2>5. Capability architecture</h2>
          {(() => { const a = architecture(init, taxonomy); return a.rows.length === 0 || init.targets.length === 0 ? none : <>
            <p>Every role placed on every capability domain. The outline is the target; the fill is the current level where there is evidence. An unknown current level is hatched and is never counted as zero.</p>
            <div className="doc-pentas">{a.rows.map(r => <figure key={r.role.id}><Pentagon taxonomy={taxonomy} domains={a.domains} series={[roleSeries(r)]} size={330} /><figcaption><b>{r.role.name}</b>{view.solution?.userTypes?.find(u => u.id === r.role.userTypeId) ? ` · ${view.solution.userTypes.find(u => u.id === r.role.userTypeId)!.name}` : ''} · {r.gaps} gap{r.gaps === 1 ? '' : 's'}, {r.unknown} unknown</figcaption></figure>)}</div>
            <table><thead><tr><th>Role</th>{a.domains.map(d => <th key={d.id}>{d.name}</th>)}</tr></thead>
              <tbody>{a.rows.map(r => <tr key={r.role.id}><td><b>{r.role.name}</b></td>{r.cells.map(c => <td key={c.domain.id}>{c.target ? levelName(taxonomy, c.target.level) : 'Not set'}{c.target && !c.target.confirmed && ' (to confirm)'}<br /><i>{gapWords(c.gap)}</i></td>)}</tr>)}</tbody></table>
          </>; })()}
        </section>
        <section><h2>5–6. Capability targets, current levels and gaps</h2>
          {init.targets.length === 0 ? none : <table><thead><tr><th>Role</th><th>Domain</th><th>Target</th><th>Current</th><th>Gap</th><th>Rationale</th></tr></thead>
            <tbody>{init.targets.map(t => { const e = init.evidence.find(x => x.roleId === t.roleId && x.domainId === t.domainId); const g = capabilityGap(t, e);
              return <tr key={t.id}><td>{role(t.roleId)}</td><td>{domainName(taxonomy, t.domainId)}</td><td>{levelName(taxonomy, t.level)}{!t.confirmed && ' (to confirm)'}</td><td>{g.kind === 'notRequired' ? '–' : levelName(taxonomy, e?.current ?? 'unknown')}</td>
                <td>{g.kind === 'gap' ? `${g.levels} level${g.levels === 1 ? '' : 's'}` : g.kind === 'unknown' ? 'Unknown: diagnostic recommended' : g.kind === 'met' ? 'Meets target' : 'Not required'}</td><td>{t.rationale}</td></tr>; })}</tbody></table>}
        </section>
        <section><h2>7. Adoption support map</h2>
          <p className="faint">Adoption personas describe the support a cohort needs. The mix is the change team's finding about a group; it places no individual and does not change capability targets.</p>
          {init.cohorts.length === 0 ? none : <table><thead><tr><th>Cohort</th><th>Role</th><th>Persona mix</th><th>Source</th><th>Evidence</th><th>Support needed</th></tr></thead>
            <tbody>{init.cohorts.map(c => <tr key={c.id}><td>{c.name}</td><td>{role(c.roleId)}</td><td>{hasMix(c) ? mixWords(c.mix, adoption) : c.segment === 'unassessed' ? 'Not assessed' : `Mostly ${adoption.personas[c.segment].name}`}</td><td>{hasMix(c) ? sourceLine(c) : '–'}</td><td>{c.evidence || '–'}</td><td>{c.supportNeed}</td></tr>)}</tbody></table>}
        </section>
        <section id="placement"><h2>7a. Placement rule, support tracks and pulse survey</h2>
          <p className="faint">A requirement for the learning platform. This design places no named person.</p>
          <ol>{assignmentStatements(init, adoption).map((s, i) => <li key={i}>{s}</li>)}</ol>
          {init.journeys.filter(j => j.tracks?.some(t => t.supports.length)).map(j => (
            <div key={j.id}><h3>Support tracks · {j.title}</h3>
              <table><thead><tr><th>Persona</th><th>Focus</th><th>Support</th><th>Format</th><th>When</th></tr></thead>
                <tbody>{j.tracks!.flatMap(t => t.supports.map((s, i) => <tr key={s.id}>{i === 0 && <><td rowSpan={t.supports.length}><b>{adoption.personas[t.segment].name}</b></td><td rowSpan={t.supports.length}>{t.focus}</td></>}<td>{s.title}{s.note ? `. ${s.note}` : ''}</td><td>{s.format}</td><td>{timingName(j, s.timing)}</td></tr>))}</tbody></table>
            </div>))}
          <h3>Adoption pulse survey, version {adoption.version}</h3>
          <p className="faint">Each statement is answered from 1 (strongly disagree) to 5 (strongly agree). The cut-offs are starting values, to be tuned once real answers are in.</p>
          <table><thead><tr><th>#</th><th>Statement</th><th>Dimension</th></tr></thead>
            <tbody>{adoption.survey.questions.map((q, i) => <tr key={q.id}><td>{i + 1}</td><td>{q.text}</td><td>{DIMENSION_NAMES[q.dimension]}</td></tr>)}</tbody></table>
          <ul>
            <li>Any statement unanswered: no persona is assigned. The learner gets the core journey with standard support.</li>
            <li>Openness averages below {adoption.survey.cutoffs.openness}: {adoption.personas.skeptics.name}.</li>
            <li>Otherwise, use and confidence averages below {adoption.survey.cutoffs.use}: {adoption.personas.learners.name}.</li>
            <li>Otherwise, advocacy averages {adoption.survey.cutoffs.advocacy} or more: {adoption.personas.roleModels.name}.</li>
            <li>Otherwise: {adoption.personas.practitioners.name}.</li>
          </ul>
        </section>
        <section><h2>8–9. Objectives, learning modes and assessment</h2>
          {init.objectives.length === 0 ? none : <table><thead><tr><th>Objective</th><th>Measured by</th><th>Role · Domain</th><th>Priority</th><th>Mode and assessment</th></tr></thead>
            <tbody>{init.objectives.map(o => { const iv = init.interventions.filter(x => x.objectiveId === o.id);
              return <tr key={o.id}><td>{o.action}</td><td>{o.criterion}</td><td>{role(o.roleId)} · {domainName(taxonomy, o.domainId)}</td><td>{PRIORITY_NAMES[o.priority]}</td>
                <td>{iv.length === 0 ? '–' : iv.map(x => <div key={x.id}><b>{MODALITY_NAMES[x.modality]}</b>{x.fallbackModality && ` (alternative: ${MODALITY_NAMES[x.fallbackModality]})`}. {x.assessment}</div>)}</td></tr>; })}</tbody></table>}
        </section>
        {(init.scenarios ?? []).length > 0 && <section><h2>Practice scenarios</h2>
          <p>A situation and questions for an objective, for whoever builds the workshop, lab or assessment. No pass marks are set here.</p>
          {(init.scenarios ?? []).map(sc => <div key={sc.id}><h3>{sc.title || 'Untitled scenario'}</h3>
            <p><i>Objective: {init.objectives.find(o => o.id === sc.objectiveId)?.action ?? 'removed'}</i></p><p>{sc.situation}</p>
            <table><thead><tr><th>Question</th><th>A good answer shows</th></tr></thead><tbody>{sc.questions.map(q => <tr key={q.id}><td>{q.prompt}</td><td>{q.lookFor}</td></tr>)}</tbody></table></div>)}
        </section>}
        <section><h2>10. Activity catalogue</h2>
          {init.activities.length === 0 ? none : <table><thead><tr><th>Activity</th><th>Type</th><th>Level</th><th>Duration</th><th>Objectives</th><th>Status</th></tr></thead>
            <tbody>{init.activities.map(a => <tr key={a.id}><td><b>{a.title}</b></td><td>{MODALITY_NAMES[a.type]}</td><td>{levelName(taxonomy, a.level)}</td><td>{minutes(a.durationMin)}</td><td>{a.objectiveIds.length}</td><td>{a.status}</td></tr>)}</tbody></table>}
        </section>
        {usesDap(init) && <section><h2>Guidance (DAP) readiness register</h2>
          {init.dap.length === 0 ? none : <table><thead><tr><th>Task</th><th>State</th><th>Delivery-ready</th><th>Reason</th><th>Alternative</th></tr></thead>
            <tbody>{init.dap.map(d => { const r = dapReadiness(d); return <tr key={d.id}><td>{task(d.taskId)}</td><td>{DAP_STATE_NAMES[d.state]}</td><td>{r.deliveryReady ? 'Yes' : 'No'}</td><td>{r.reason}</td><td>{d.fallback}</td></tr>; })}</tbody></table>}
        </section>}
        <section id="standards"><h2>Delivery standards that apply</h2>
          <p className="faint">Version {standards.version}. {standards.confirmed ? 'Confirmed by the ministry.' : 'A starter set from common practice, not yet confirmed by the ministry.'} Only the learning modes and support tracks this design uses are listed.</p>
          {applies.length === 0 ? none : <table><thead><tr><th>Standard</th><th>Develop</th><th>Implement</th><th>Accept</th><th>Exception in this design</th></tr></thead>
            <tbody>{applies.map(a => <tr key={a.key}><td><b>{a.name}</b><br />{a.kind}</td>{STANDARD_PARTS.map(p => <td key={p}><ul>{a.standard[p].map((l, i) => <li key={i}>{l}</li>)}</ul></td>)}<td>{init.standardExceptions?.find(e => e.key === a.key)?.reason || 'None'}</td></tr>)}</tbody></table>}
        </section>
        <section><h2>11. Learning journeys</h2>
          {init.journeys.length === 0 ? none : init.journeys.map(j => { const d = journeyDuration(j); return (
            <div key={j.id} className="doc-journey"><h3>{j.title}</h3><p>{role(j.roleId)} · {j.milestones.length} milestones · {j.nodes.length} items · {minutes(d.mandatoryMin)} mandatory, {minutes(d.optionalMin)} optional</p>
              {j.milestones.map((m, mi) => <div key={m.id}><h4>{mi + 1}. {m.title}</h4><p>{m.outcome}</p>
                <ul>{m.modules.flatMap(mod => mod.nodeIds.map(id => j.nodes.find(n => n.id === id)).filter(Boolean).map(n => { const b = dapBlocked(n!, init.dap); const fb = j.nodes.find(x => x.id === n!.fallbackNodeId);
                  return <li key={n!.id}>{n!.title} ({minutes(n!.durationMin)}, {n!.mandatory ? 'mandatory' : 'optional'}){b && <b> Blocked by DAP: {b.reason} {fb ? `Alternative: ${fb.title}.` : 'No alternative set.'}</b>}</li>; }))}</ul></div>)}
            </div>); })}
        </section>
        <section><h2>12. Reinforcement plan</h2>
          {init.reinforcement.length === 0 ? none : <table><thead><tr><th>Barrier</th><th>Action</th><th>Owner</th><th>Timing</th><th>Indicator</th></tr></thead>
            <tbody>{init.reinforcement.map(r => { const x = init.impacts.find(i => i.id === r.impactId); return <tr key={r.id}><td>{x?.barrier || x?.description}</td><td>{r.intervention || `Exception: ${r.exception}`}</td><td>{r.owner}</td><td>{r.timing}</td><td>{r.indicator}</td></tr>; })}</tbody></table>}
        </section>
        <section><h2>13. Readiness evidence design</h2>
          <p className="faint">How readiness will be assessed. Not results.</p>
          {init.evidenceDesign.length === 0 ? none : <table><thead><tr><th>Objective</th><th>Assessment</th><th>Rubric</th><th>Threshold</th><th>Collected by</th></tr></thead>
            <tbody>{init.evidenceDesign.map(e => <tr key={e.id}><td>{obj(e.objectiveId)}</td><td>{e.assessment}</td><td>{e.rubric}</td><td>{e.threshold}</td><td>{e.collector}{e.timing && `, ${e.timing}`}</td></tr>)}</tbody></table>}
        </section>
        <section><h2>14. Decision log</h2>
          {init.decisions.length === 0 ? <p className="faint">No decision has been recorded.</p> : <table><thead><tr><th>Date</th><th>Decision</th><th>By</th><th>Version</th><th>Note</th></tr></thead>
            <tbody>{init.decisions.map(d => <tr key={d.id}><td>{formatDate(d.at)}</td><td>{d.kind}</td><td>{d.by}</td><td>{d.snapshotVersion}</td><td>{d.note}</td></tr>)}</tbody></table>}
        </section>
      </article>
    </div>
  );
}
