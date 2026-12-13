// Handoff (step 15): the versioned package, the journey manifests and a printable design document.
// The JSON package is the product; the document is a reading copy of the same snapshot.
import { useState } from 'react';
import { originLabel } from '../../shared/import.ts';
import { changesSince, standingApproval } from '../../shared/rules/changes.ts';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import logo from '../assets/momah-logo.png';
import { Ready } from '../components/Layout.tsx';
import { Drawer, Text } from '../components/Form.tsx';
import { Crumbs, FlowFoot, InitTabs, Missing, useInit } from '../components/InitFrame.tsx';
import { useApp, useTaxonomy } from '../state.tsx';
import { newId } from '../view.ts';
import { download } from './Manifest.tsx';
import type { PackageRecord } from '../../shared/model.ts';
import { handoffPackage, isDraftPackage, packageCaveats, packageFileName } from '../../shared/package.ts';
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
import { packageGroups, packageStatus, withoutPackage } from '../../shared/rules/packages.ts';
import { shortDate } from '../../shared/lists.ts';
import { taxonomyAt } from '../../shared/taxonomy.ts';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'initiative';

// One date format for the review, the handoff and the document: "13 December 2026".
export function longDate(value: string | undefined | null): string {
  if (!value) return 'Not recorded';
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const d = new Date(dayOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', ...(dayOnly ? { timeZone: 'UTC' } : {}) });
}
// Dates written inside a sentence as 2026-12-01 are put in the same form.
const datesIn = (text: string) => text.replace(/\b\d{4}-\d{2}-\d{2}(?:T[\d:.]+(?:Z|[+-]\d{2}:\d{2})?)?/g, m => longDate(m.length > 10 ? m : m.slice(0, 10)));

export function HandoffPage() { return <Ready><Handoff /></Ready>; }
function Handoff() {
  const { view, init, update } = useInit();
  const taxonomy = useTaxonomy(init);
  const [recipient, setRecipient] = useState('');
  const [rule, setRule] = useState(false);
  // Which standards were exceptions when the page opened. Kept still while a reason is typed, so the row does not jump.
  const [pinned, setPinned] = useState<Set<string> | null>(null);
  const { adoption, standards } = useApp();
  if (!view || !init) return <Missing />;
  const caveats = packageCaveats(init, view.solution, taxonomy);
  const used = usedStandards(init);
  const applies = [...used.modes.map(m => ({ key: modeKey(m), name: MODALITY_NAMES[m], kind: 'Learning mode', standard: standards.modes[m] })), ...used.tracks.map(s => ({ key: trackKey(s), name: adoption.personas[s].name, kind: 'Support track', standard: standards.tracks[s] }))];
  const reason = (key: string) => init.standardExceptions?.find(e => e.key === key)?.reason ?? '';
  const excepted = new Set(applies.filter(a => reason(a.key).trim()).map(a => a.key));
  const first = pinned ?? excepted;
  const setReason = (key: string, v: string) => { if (!pinned) setPinned(excepted); update(d => { const rest = (d.standardExceptions ?? []).filter(e => e.key !== key); d.standardExceptions = v.trim() ? [...rest, { key, reason: v }] : rest; }); };
  const standing = standingApproval(init);
  const approved = !!standing;
  const drift = standing?.snapshot ? changesSince(init, standing.snapshot, taxonomy).total : 0;
  const base = slug(init.name), at = `/i/${init.id}`;
  const file = (rec: PackageRecord) => download(packageFileName(base, rec), JSON.stringify(handoffPackage(init, taxonomy, rec, { solution: view.solution, adoption, standards }), null, 2), 'application/json');
  const generate = () => {
    const rec: PackageRecord = { id: newId('pkg'), at: new Date().toISOString(), snapshotVersion: view.row.version + 1, recipient: recipient.trim(), caveats };
    update(d => { d.packages.push(rec); });
    file(rec);
    setRecipient('');
  };
  const step = view.progress.steps.find(x => x.step.n === 15)!.step;
  const statements = assignmentStatements(init, adoption);
  const latest = init.packages.at(-1);
  const std = (a: typeof applies[number]) => (
    <details className="ut std-apply" key={a.key}>
      <summary><b>{a.name}</b><span className="row">{reason(a.key).trim() ? <span className="tag warn"><Icon name="flag" /> Exception recorded</span> : <span className="tag neutral"><Icon name="check" /> Followed as written</span>}<small>{a.kind}</small></span></summary>
      <div className="stack-sm">
        <StandardView standard={a.standard} />
        <Text label={`Exception for ${a.name}`} hint="Leave empty when the design follows the standard. Otherwise say what differs and why. It is printed beside the standard in the package." multiline rows={2} value={reason(a.key)} onChange={v => setReason(a.key, v)} />
      </div>
    </details>
  );
  const firstList = applies.filter(a => first.has(a.key)), restList = applies.filter(a => !first.has(a.key));
  const modeCount = used.modes.length, trackCount = used.tracks.length;
  // Every file a delivery team can take, in one list.
  type Row = { key: string; icon: 'file' | 'grid' | 'target' | 'route' | 'download'; name: string; about: string; type: string; act: React.ReactNode; extra?: React.ReactNode };
  const btn = (label: string, name: string, run: () => void) => <button className="btn btn-outline btn-sm" type="button" onClick={run} aria-label={`${label}: ${name}`}><Icon name="download" /> {label}</button>;
  const page = (to: string, name: string) => <Link className="btn btn-outline btn-sm" to={to} aria-label={`Open the page to print: ${name}`}><Icon name="file" /> Open</Link>;
  const rows: Row[] = [
    ...(latest ? [{ key: 'pkg', icon: 'download' as const, name: `Handoff package, version ${latest.snapshotVersion}${isDraftPackage(latest) ? ' (draft)' : ''}`, about: `The whole design in one file. Generated ${longDate(latest.at)}.`, type: 'JSON', act: btn('Download', 'the handoff package', () => file(latest)) }] : []),
    { key: 'doc', icon: 'file', name: 'Design document', about: 'A reading copy of the same record, with a cover, contents and page numbers.', type: 'Page to print or save as PDF', act: page(`${at}/document`, 'Design document') },
    ...(init.targets.length ? [
      { key: 'arch-csv', icon: 'grid' as const, name: 'Capability architecture, spreadsheet', about: 'Every role on every domain, with the behaviours expected at the target level.', type: 'CSV', act: btn('Download', 'capability architecture spreadsheet', () => download(`${base}-capability-architecture.csv`, '﻿' + architectureCsv(init, taxonomy, view.solution), 'text/csv;charset=utf-8')) },
      { key: 'arch-json', icon: 'grid' as const, name: 'Capability architecture, data', about: 'The same rows for another system to read.', type: 'JSON', act: btn('Download', 'capability architecture data', () => download(`${base}-capability-architecture.json`, JSON.stringify({ kind: 'momah.capability-architecture', synthetic: init.synthetic, initiative: { id: init.id, name: init.name }, taxonomyVersion: init.taxonomyVersion, roles: architectureData(init, taxonomy, view.solution) }, null, 2))) },
      { key: 'arch-page', icon: 'grid' as const, name: 'Capability architecture, charts', about: 'The charts for every role. Pictures of single roles are saved from the “Capability architecture” step.', type: 'Page to print or save as PDF', act: page(`${at}/document#architecture`, 'Capability architecture charts') }
    ] : []),
    { key: 'rule-json', icon: 'target', name: 'Placement rule and pulse survey', about: 'How the learning platform places each learner, with the survey and its scoring.', type: 'JSON', act: btn('Download', 'placement rule and pulse survey', () => download(`${base}-placement-rule.json`, JSON.stringify({ kind: 'momah.placement-rule', synthetic: init.synthetic, initiative: { id: init.id, name: init.name }, statements, ...init.assignment, pulseSurvey: { version: adoption.version, scale: SCALE, ...adoption.survey }, supportTracks: init.journeys.map(j => ({ journey: j.title, tracks: j.tracks ?? [] })) }, null, 2), 'application/json')) },
    { key: 'rule-page', icon: 'target', name: 'Placement rule, support tracks and survey', about: 'The same rule written out for readers.', type: 'Page to print or save as PDF', act: page(`${at}/document#placement`, 'Placement rule') },
    ...init.journeys.map(j => ({ key: `m-${j.id}`, icon: 'route' as const, name: `Journey manifest: ${j.title}`, about: `What carries this journey to a learning platform. Version ${j.version}.`, type: 'JSON',
      act: btn('Download', `the manifest for ${j.title}`, () => download(`${slug(j.title)}-manifest-v${j.version}.json`, JSON.stringify(journeyManifest(init, j, taxonomy, { solution: view.solution, recordVersion: view.row.version, adoption, standards }), null, 2), 'application/json')),
      extra: <Link className="dl-view" to={`${at}/journeys/${j.id}/manifest`}>View the file<span className="sr-only">: manifest for {j.title}</span></Link> }))
  ];
  const tiles: [React.ComponentProps<typeof Icon>['name'], string, number, string][] = [
    ['route', 'Process impact map', init.tasks.length, `${at}/steps/2`], ['warn', 'Change impact register', init.impacts.length, `${at}/steps/3`], ['people', 'Role and task matrix', init.roles.length, `${at}/steps/4`],
    ['layers', 'Capability framework (behaviours)', taxonomy.domains.filter(d => !d.retired).length * taxonomy.levels.length, '/foundations/framework'], ['grid', 'Capability architecture with gaps', init.targets.length, `${at}/steps/5`], ['people', 'Adoption support map', init.cohorts.length, `${at}/steps/7`], ['target', 'Placement rule and pulse survey', adoption.survey.questions.length, `${at}/steps/7`], ['target', 'Objectives', init.objectives.length, `${at}/steps/8`],
    ['layers', 'Learning and assessment modes', init.interventions.length, `${at}/steps/9`], ['book', 'Activity catalogue', init.activities.length, `${at}/steps/10`], ['check', 'Delivery standards that apply', used.modes.length + used.tracks.length, '#standards'], ...(usesDap(init) ? [['shield', 'On-screen guidance readiness register', init.dap.length, `${at}/dap`] as [React.ComponentProps<typeof Icon>['name'], string, number, string]] : []),
    ['route', 'Journey manifests', init.journeys.length, `${at}/journeys`], ['life', 'Reinforcement plan', init.reinforcement.length, `${at}/steps/12`], ['shield', 'Readiness evidence design', init.evidenceDesign.length, `${at}/steps/13`],
    ['check', 'Decision log', init.decisions.length, `${at}/review`]];
  const empty = tiles.filter(t => t[2] === 0).length;
  return (
    <div className="wrap page ho">
      <Crumbs init={init} trail={[{ label: step.stage }, { label: step.title }]} />
      <InitTabs view={view} at={15} />
      <header className="stack-sm ho-head">
        <h1 className="heading-xl">Handoff package</h1>
        <p className="muted">Everything a delivery team needs, taken from one snapshot of the design so that every part agrees with every other part.</p>
      </header>

      <div className="two-col">
        <div className="stack">
          <section className="card stack-sm" aria-labelledby="ho-g">
            <h2 className="heading-sm" id="ho-g">Generate a package</h2>
            <div className={`alert ${approved && !drift ? 'ok' : 'warn'}`} role="status"><Icon name={approved && !drift ? 'check' : 'warn'} /><div><b>{approved ? (drift ? 'The design was approved, and has changed since' : 'The design is approved') : 'The design is not approved yet'}</b>{approved ? drift ? <>{drift} change{drift === 1 ? '' : 's'} since approval {drift === 1 ? 'is' : 'are'} not covered by it. The package says so in its caveats. <Link to={`${at}/review#changes`}>See what changed</Link>.</> : 'The package records the approval in its decision log.' : <>A package can still be generated for discussion. The file is stamped as a draft, in its name and inside it. <Link to={`${at}/review`}>Open the design review</Link>.</>}</div></div>
            <div>
              <h3 className="label">Caveats written into the package</h3>
              {caveats.length === 0 ? <p className="body-sm faint">None.</p> : <ul className="checklist">{caveats.map(c => <li key={c}><Icon name="info" /><span>{c}</span></li>)}</ul>}
              <p className="body-sm faint">Caveats are worked out from the design. They cannot be removed by hand.</p>
            </div>
            <Text label="Recipient" hint="Who the package is for, for example the delivery team." value={recipient} onChange={setRecipient} />
            <div className="row">
              <button className={approved ? 'btn btn-primary' : 'btn btn-outline ho-draft'} type="button" onClick={generate}><Icon name="download" /> {approved ? 'Generate and download the package' : 'Generate a draft package'}</button>
              {!approved && <span className="tag warn"><Icon name="info" /> Draft: the design is not approved</span>}
            </div>
            <div className="ho-made" id="packages">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h3 className="label" id="ho-p">Packages generated ({init.packages.length})</h3>
                <Link className="body-sm" to="/packages">All design packages</Link>
              </div>
              {init.packages.length === 0 ? <p className="body-sm faint">None yet. A generated package is listed here and downloads straight away.</p> : <ol className="ho-pkgs" aria-labelledby="ho-p">{[...init.packages].reverse().map(p => (
                <li key={p.id}>
                  <span><b>Version {p.snapshotVersion}</b> {isDraftPackage(p) ? <span className="tag warn">Draft</span> : <span className="tag"><Icon name="check" /> Approved design</span>}</span>
                  <span className="body-sm muted">{longDate(p.at)}{p.recipient ? ` · for ${p.recipient}` : ''} · {p.caveats.length} caveat{p.caveats.length === 1 ? '' : 's'}</span>
                  <button className="btn btn-outline btn-sm" type="button" onClick={() => file(p)} aria-label={`Download again: version ${p.snapshotVersion}`}><Icon name="download" /> Download again</button>
                  {p.snapshotVersion < view.row.version && <span className="body-sm faint ho-note">Downloaded again, it reflects the design as it is now, with the caveats recorded then.</span>}
                </li>))}</ol>}
            </div>
          </section>

          <section className="card stack-sm" aria-labelledby="ho-dl" id="downloads">
            <h2 className="heading-sm" id="ho-dl">Downloads</h2>
            <p className="body-sm muted">Every file that can be taken from this design, each with its type. {latest ? '' : 'The package itself appears here once it has been generated.'}</p>
            <ul className="dl-list">{rows.map(r => (
              <li key={r.key}>
                <Icon name={r.icon} />
                <div><b>{r.name}</b><span className="body-sm muted">{r.about}</span></div>
                <span className="tag neutral dl-type">{r.type}</span>
                <span className="dl-act">{r.extra}{r.act}</span>
              </li>))}</ul>
            {init.journeys.length === 0 && <p className="body-sm faint">No journey has been built, so there is no manifest yet. <Link to={`${at}/journeys`}>Open the journey builder</Link>.</p>}
            {init.targets.length === 0 && <p className="body-sm faint">No role has been placed on the framework yet, so there is no capability architecture to download. <Link to={`${at}/steps/5`}>Open that step</Link>.</p>}
          </section>

          <section className="card stack-sm" aria-labelledby="ho-s" id="standards">
            <h2 className="heading-sm" id="ho-s">Delivery standards that apply</h2>
            {applies.length === 0 ? <p className="body-sm faint">No learning mode or support track has been chosen yet, so no standard applies.</p> : <>
              <p className="body-sm"><b>{applies.length} standard{applies.length === 1 ? ' applies' : 's apply'}</b>: {modeCount} learning mode{modeCount === 1 ? '' : 's'} and {trackCount} support track{trackCount === 1 ? '' : 's'}. {excepted.size === 0 ? 'The design follows all of them as written.' : `${excepted.size} ${excepted.size === 1 ? 'has' : 'have'} an exception recorded.`} They come from the ministry's <Link to="/foundations/standards">delivery standards</Link> and go into the package.</p>
              <div className="row"><StandardsStatus rec={standards} /></div>
              {firstList.length > 0 && <div className="stack-sm"><h3 className="label">Exceptions in this design ({firstList.length})</h3>{firstList.map(std)}</div>}
              {restList.length > 0 && (
                <details className="std-rest">
                  <summary><Icon name="chevron" /> {firstList.length ? `The other ${restList.length}, followed as written` : `Read the ${restList.length === 1 ? 'standard' : `${restList.length} standards`}`}<span className="body-sm muted">Open one to read it, or to record why this design cannot follow it.</span></summary>
                  <div className="stack-sm">{restList.map(std)}</div>
                </details>)}
            </>}
          </section>

          <section className="card stack-sm" aria-labelledby="ho-c">
            <h2 className="heading-sm" id="ho-c">What the package contains</h2>
            <p className="body-sm muted">Each part opens where it is edited. {empty === 0 ? 'No part is empty.' : `${empty} part${empty === 1 ? ' is' : 's are'} empty and marked.`}</p>
            <ul className="contents ho-tiles">
              {tiles.map(([icon, label, n, to]) => <li key={label} className={n === 0 ? 'zero' : undefined}>
                {to.startsWith('#') ? <a href={to}><Icon name={icon} /><span>{label}</span>{n === 0 ? <span className="tag warn"><Icon name="warn" /> Empty</span> : <b>{n}</b>}</a>
                  : <Link to={to}><Icon name={icon} /><span>{label}</span>{n === 0 ? <span className="tag warn"><Icon name="warn" /> Empty</span> : <b>{n}</b>}</Link>}
              </li>)}
            </ul>
          </section>
        </div>

        <aside className="stack">
          <section className="card stack-sm" aria-labelledby="ho-r">
            <h2 className="heading-sm" id="ho-r">Placement rule and pulse survey</h2>
            <p className="body-sm muted">The learning platform places each learner on a journey by role and on a support track by adoption persona. A learner with no known persona gets the core journey with standard support.</p>
            <div className="row">
              <button className="btn btn-outline btn-sm" type="button" onClick={() => setRule(true)}><Icon name="eye" /> Read the full rule</button>
              <Link className="btn btn-ghost btn-sm" to={`${at}/steps/7`}><Icon name="edit" /> Edit</Link>
            </div>
            <p className="body-sm faint">{statements.length} statement{statements.length === 1 ? '' : 's'}. The rule and the survey are files under <a href="#downloads">Downloads</a>.</p>
          </section>
          <section className="card stack-sm" aria-labelledby="ho-e">
            <h2 className="heading-sm" id="ho-e">Authoring engine</h2>
            <div className="row"><span className="tag warn"><Icon name="info" /> Concept preview · not functional</span></div>
            <p className="body-sm muted">See how a team of agents would build this design's learning assets, and the work plan worked out from it: every asset, who would build it and the standard it must meet.</p>
            <div className="row"><Link className="btn btn-outline btn-sm" to={`${at}/authoring`}><Icon name="sparkle" /> Open the concept and work plan</Link></div>
          </section>
        </aside>
      </div>
      <Drawer open={rule} title="Placement rule" kicker="A requirement for the learning platform" onClose={() => setRule(false)}
        footer={<><Link className="btn btn-outline" to={`${at}/steps/7`}><Icon name="edit" /> Edit the rule</Link><button className="btn btn-primary" type="button" onClick={() => setRule(false)}>Close</button></>}>
        <p className="body-sm muted">How each learner is to be placed: the journey by role, the support track by adoption persona, and what happens when no persona is known. This design places no named person.</p>
        <ol className="assign-rule">{statements.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </Drawer>
      <FlowFoot id={init.id} n={15} />
    </div>
  );
}

// ---- Design packages: a read-only register of every package, grouped by initiative ----
// Generating a package stays in the Handoff tab. From here a package can be downloaded again and
// its design document opened, and each one says whether it still matches the design.
const STATE_ICON = { current: 'check', outdated: 'warn', replaced: 'clock' } as const;
const STATE_TAG = { current: 'tag', outdated: 'tag warn', replaced: 'tag neutral' } as const;
function Caveats({ list, about }: { list: string[]; about: string }) {
  if (list.length === 0) return <span className="faint">None</span>;
  return (
    <div className="pkg-cav">
      <p>{list[0]}</p>
      {list.length > 1 && <details><summary>+{list.length - 1} more<span className="sr-only"> caveat{list.length === 2 ? '' : 's'} for {about}</span></summary><ul>{list.slice(1).map(c => <li key={c}>{c}</li>)}</ul></details>}
    </div>
  );
}
export function PackagesPage() {
  const { initiatives, solutions, taxonomyRecord, adoption, standards } = useApp();
  const sols = solutions.map(s => s.data);
  const groups = packageGroups(initiatives, sols);
  const without = withoutPackage(initiatives, sols);
  const count = groups.reduce((sum, g) => sum + 1 + g.older.length, 0);
  const stale = groups.filter(g => { const r = initiatives.find(x => x.id === g.id)!; return packageStatus(r.data, r.version, g.latest, taxonomyAt(taxonomyRecord, r.data.taxonomyVersion)).state === 'outdated'; }).length;
  const lines = (
    <ul className="pkg-todo">{without.map(w => (
      <li key={w.id}>
        <div><Link className="title" to={`/i/${w.id}`}>{w.name}</Link>{w.solutionName && <span className="caption faint">{w.solutionName}</span>}</div>
        <span className={w.ready ? 'tag' : 'tag neutral'}><Icon name={w.ready ? 'check' : 'progress'} /> {w.ready ? 'Ready to generate' : 'Not ready yet'}</span>
        <p className="body-sm muted">{w.ready ? 'The design is approved.' : w.line}</p>
        <Link className="btn btn-outline btn-sm" to={w.to} aria-label={`${w.linkLabel}: ${w.name}`}>{w.linkLabel} <Icon name="arrow" flip /></Link>
      </li>))}</ul>
  );
  return (
    <Ready>
      <div className="wrap page pkg">
        <div className="page-head"><div><h1 className="heading-xl">Design packages</h1><p className="muted">Every handoff package that has been generated, under its initiative, with the latest version first. A package is generated in an initiative's Handoff tab.</p></div></div>
        {groups.length === 0 ? (
          <section className="stack-sm" aria-labelledby="pkg-none">
            <div className="state"><Icon name="file" /><h2 className="heading-sm" id="pkg-none">No package has been generated</h2>
              <p>A package is generated from an initiative's Handoff tab, once its design has been reviewed.{without.length > 0 ? ' Each initiative below says how far it is from a package.' : ''}</p>
              {initiatives.length === 0 && <Link className="btn btn-primary" to="/solutions">Go to Solutions to start an initiative</Link>}</div>
            {without.length > 0 && <div className="card pkg-card">{lines}</div>}
            {without.length > 0 && <p className="caption faint">A draft package can be generated before approval, for discussion only. It is stamped as a draft.</p>}
          </section>
        ) : (<>
          <p className="body-sm muted pkg-sum" role="status">{count} package{count === 1 ? '' : 's'} across {groups.length} initiative{groups.length === 1 ? '' : 's'}. {stale === 0 ? 'Every latest package matches its design.' : `${stale} latest package${stale === 1 ? ' is' : 's are'} out of date.`}</p>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Design packages by initiative"><table className="list pkg-table">
            <thead><tr><th scope="col">Initiative</th><th scope="col">Latest package</th><th scope="col">Generated</th><th scope="col">Recipient</th><th scope="col">Caveats</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            {groups.map(g => {
              const r = initiatives.find(x => x.id === g.id)!;
              const taxonomy = taxonomyAt(taxonomyRecord, r.data.taxonomyVersion);
              const solution = sols.find(s => s.id === r.data.solutionId);
              const file = (p: PackageRecord) => download(packageFileName(slug(r.data.name), p), JSON.stringify(handoffPackage(r.data, taxonomy, p, { solution, adoption, standards }), null, 2), 'application/json');
              const status = packageStatus(r.data, r.version, g.latest, taxonomy);
              const kind = (p: PackageRecord) => isDraftPackage(p) ? <span className="tag warn"><Icon name="edit" /> Draft</span> : <span className="tag neutral"><Icon name="shield" /> Approved design</span>;
              return (
                <tbody key={g.id}>
                  <tr>
                    <td className="pkg-init"><Link className="title" to={`/i/${g.id}/handoff`}>{g.name}</Link>{g.solutionName && <span className="caption faint">{g.solutionName}</span>}</td>
                    <td className="pkg-state">
                      <span className="row"><b>Version {g.latest.snapshotVersion}</b>{kind(g.latest)}<span className={STATE_TAG[status.state]}><Icon name={STATE_ICON[status.state]} /> {status.label}</span></span>
                      <span className="caption muted">{status.reason}{status.state === 'outdated' && <> <Link to={`/i/${g.id}/handoff`}>Generate a new one in Handoff<span className="sr-only"> for {g.name}</span></Link>.</>}</span>
                    </td>
                    <td data-label="Generated" className="pkg-date">{shortDate(g.latest.at)}</td>
                    <td data-label="Recipient">{g.latest.recipient || <span className="faint">Not recorded</span>}</td>
                    <td data-label="Caveats"><Caveats list={g.latest.caveats} about={`${g.name}, version ${g.latest.snapshotVersion}`} /></td>
                    <td className="pkg-act">
                      <button className="btn btn-outline btn-sm" type="button" onClick={() => file(g.latest)} aria-label={`Download the package as JSON: ${g.name}, version ${g.latest.snapshotVersion}`}><Icon name="download" /> Download JSON</button>
                      <Link className="btn btn-ghost btn-sm" to={`/i/${g.id}/document`} aria-label={`Open the design document: ${g.name}`}><Icon name="file" /> Design document</Link>
                    </td>
                  </tr>
                  {g.older.length > 0 && <tr className="pkg-older"><td colSpan={6}>
                    <details><summary>{g.older.length} older version{g.older.length === 1 ? '' : 's'}<span className="sr-only"> of the package for {g.name}</span></summary>
                      <ul>{g.older.map(p => (
                        <li key={p.id}>
                          <span className="row"><b>Version {p.snapshotVersion}</b>{kind(p)}<span className="tag neutral"><Icon name="clock" /> Replaced</span></span>
                          <span className="body-sm muted">{shortDate(p.at)} · {p.recipient ? `for ${p.recipient}` : 'Recipient not recorded'}</span>
                          <Caveats list={p.caveats} about={`${g.name}, version ${p.snapshotVersion}`} />
                          <button className="btn btn-outline btn-sm" type="button" onClick={() => file(p)} aria-label={`Download the package as JSON: ${g.name}, version ${p.snapshotVersion}`}><Icon name="download" /> Download JSON</button>
                        </li>))}</ul>
                    </details>
                  </td></tr>}
                </tbody>
              );
            })}
          </table></div>
          <p className="caption faint pkg-foot">This page is a register. Downloaded again, a package carries the design as it is now, with the version and caveats recorded when it was generated.</p>
          {without.length > 0 && <section className="stack-sm pkg-without" aria-labelledby="pkg-w">
            <h2 className="heading-sm" id="pkg-w">Initiatives without a package ({without.length})</h2>
            <div className="card pkg-card">{lines}</div>
          </section>}
        </>)}
      </div>
    </Ready>
  );
}

// ---- The design document: a reading copy for print or PDF ----
// A cover, a contents list, numbered sections and an appendix. In print each page carries a footer
// with the initiative, the version, "Draft" where it applies and the page number.
const cssText = (t: string) => t.replace(/[\\"]/g, m => `\\${m}`).replace(/[\n\r]+/g, ' ');
const Blank = () => <span className="doc-none">Not recorded</span>;
const val = (t: string | null | undefined) => t && t.trim() ? datesIn(t) : <Blank />;
const DECISION_NAMES = { approved: 'Approved', returned: 'Returned for changes', exception: 'Exception recorded' } as const;

export function DocumentPage() { return <Ready><Doc /></Ready>; }
function Doc() {
  const { view, init } = useInit();
  const taxonomy = useTaxonomy(init);
  const { adoption, standards } = useApp();
  if (!view || !init) return <Missing />;
  const used = usedStandards(init);
  const applies = [...used.modes.map(m => ({ key: modeKey(m), name: MODALITY_NAMES[m], kind: 'Learning mode', standard: standards.modes[m] })), ...used.tracks.map(s => ({ key: trackKey(s), name: adoption.personas[s].name, kind: 'Support track', standard: standards.tracks[s] }))];
  const exception = (key: string) => init.standardExceptions?.find(e => e.key === key)?.reason.trim() ?? '';
  const role = (id: string | null) => init.roles.find(r => r.id === id)?.name ?? 'Not chosen';
  const task = (id: string) => init.tasks.find(t => t.id === id)?.name ?? 'Not chosen';
  const obj = (id: string) => init.objectives.find(o => o.id === id)?.action ?? 'Not chosen';
  const caveats = packageCaveats(init, view.solution, taxonomy);
  const none = <p className="doc-none">Nothing recorded.</p>;
  const standing = standingApproval(init);
  const drift = standing?.snapshot ? changesSince(init, standing.snapshot, taxonomy).total : 0;
  const status = !standing ? 'Draft' : drift ? `Approved at version ${standing.snapshotVersion}, changed since` : `Approved at version ${standing.snapshotVersion}`;
  const today = longDate(new Date().toISOString());
  const guidance = usesDap(init);
  const scenarios = init.scenarios ?? [];

  // Sections are numbered in the order they appear, so a part that does not apply leaves no hole.
  const parts = [
    { id: 'solution', title: 'AI solution', on: true }, { id: 'process', title: 'Process impact map', on: true }, { id: 'impacts', title: 'Change impact register', on: true },
    { id: 'roles', title: 'Roles and tasks', on: true }, { id: 'architecture', title: 'Capability architecture', on: true }, { id: 'targets', title: 'Capability targets, current levels and gaps', on: true },
    { id: 'adoption', title: 'Adoption support map', on: true }, { id: 'placement', title: 'Placement rule, support tracks and pulse survey', on: true }, { id: 'objectives', title: 'Objectives, learning modes and assessment', on: true },
    { id: 'scenarios', title: 'Practice scenarios', on: scenarios.length > 0 }, { id: 'activities', title: 'Activity catalogue', on: true }, { id: 'guidance', title: 'On-screen guidance readiness register', on: guidance },
    { id: 'standards', title: 'Delivery standards that apply', on: true }, { id: 'journeys', title: 'Learning journeys', on: true }, { id: 'reinforcement', title: 'Reinforcement plan', on: true },
    { id: 'evidence', title: 'Readiness evidence design', on: true }, { id: 'decisions', title: 'Decision log', on: true }
  ].filter(p => p.on).map((p, i) => ({ ...p, n: i + 1 }));
  const H = ({ id }: { id: string }) => { const p = parts.find(x => x.id === id)!; return <h2><span className="doc-num">{p.n}.</span> {p.title}</h2>; };
  const ref = (id: string) => { const p = parts.find(x => x.id === id); return p ? `section ${p.n}` : 'this document'; };
  const front = [{ id: 'first', title: 'Read this first' }, ...(init.brief ? [{ id: 'summary', title: 'Summary for leadership' }] : [])];

  const foot = `${init.name} · version ${view.row.version}${standing ? drift ? ' · Changed since approval' : '' : ' · Draft'}`;
  const pageCss = `@page { size: A4; margin: 18mm 15mm 20mm; @bottom-left { content: "${cssText(foot)}"; font: 400 8pt "IBM Plex Sans Arabic", system-ui, sans-serif; color: #4d5761; } @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 400 8pt "IBM Plex Sans Arabic", system-ui, sans-serif; color: #4d5761; } }
@page :first { margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } }`;

  // Targets by role. A rationale shared by several domains of a role is stated once, above its rows.
  const byRole = init.roles.map(r => {
    const rows = init.targets.filter(t => t.roleId === r.id);
    const count = new Map<string, number>();
    rows.forEach(t => { const k = t.rationale.trim(); if (k) count.set(k, (count.get(k) ?? 0) + 1); });
    const top = [...count].sort((a, b) => b[1] - a[1])[0];
    return { r, rows, shared: top && top[1] > 1 ? top[0] : '', sharedCount: top?.[1] ?? 0 };
  }).filter(g => g.rows.length);

  return (
    <div className="wrap page doc">
      <style>{pageCss}</style>
      <div className="doc-bar no-print">
        <Crumbs init={init} trail={[{ label: 'Handoff', to: `/i/${init.id}/handoff` }, { label: 'Design document' }]} />
        <button className="btn btn-primary" type="button" onClick={() => window.print()}><Icon name="download" /> Print or save as PDF</button>
      </div>
      {/* On a narrow screen a wide table scrolls sideways, so it must be reachable by keyboard. */}
      <article className="doc-page" ref={el => { el?.querySelectorAll('table').forEach(t => { t.tabIndex = 0; }); }}>
        <header className="doc-cover">
          <img className="doc-logo" src={logo} alt="Ministry of Municipalities and Housing" />
          <div className="doc-cover-main">
            <span className="kicker">Capability and adoption design</span>
            <h1>{init.name}</h1>
            <p className="doc-cover-sub">{view.solution?.name ?? 'No solution chosen'}</p>
            <p><span className={standing && !drift ? 'doc-stamp ok' : 'doc-stamp'}>{status}</span></p>
          </div>
          <dl className="doc-facts">
            <div><dt>Record version</dt><dd>{view.row.version}</dd></div>
            <div><dt>Framework version</dt><dd>{init.taxonomyVersion}</dd></div>
            <div><dt>Owner</dt><dd>{val(init.owner)}</dd></div>
            <div><dt>Date</dt><dd>{today}</dd></div>
          </dl>
          {init.synthetic && <p className="doc-flag"><Icon name="info" /> Synthetic demonstration data. Not approved MoMAH content.</p>}
        </header>

        <nav className="doc-toc" aria-labelledby="doc-toc-h">
          <h2 id="doc-toc-h">Contents</h2>
          <ol>
            {front.map(f => <li key={f.id}><a href={`#${f.id}`}><span className="doc-num" />{f.title}</a></li>)}
            {parts.map(p => <li key={p.id}><a href={`#${p.id}`}><span className="doc-num">{p.n}</span>{p.title}</a></li>)}
            <li><a href="#appendix-a"><span className="doc-num">A</span>Appendix: delivery standards in full</a></li>
          </ol>
        </nav>

        <section id="first" className="doc-first"><h2>Read this first</h2>
          <p>This document defines the design and how readiness will be assessed. It contains no learner data and no results, and it does not report that readiness has been achieved. The JSON package generated from the same record is the authoritative version.</p>
          {caveats.length > 0 && <ul>{caveats.map(c => <li key={c}>{c}</li>)}</ul>}
        </section>
        {init.brief && <section id="summary" className="doc-brief"><h2>Summary for leadership{!init.brief.confirmed && ' (draft, not confirmed)'}</h2>
          {init.brief.text.split(/\n{2,}/).map((p, i) => { const m = /^([A-Z][A-Za-z ]{1,28})\.\s+([\s\S]+)$/.exec(p.trim()); return m ? <p key={i}><b>{m[1]}.</b> {datesIn(m[2])}</p> : <p key={i}>{datesIn(p)}</p>; })}
          <p className="doc-source">{init.brief.source === 'ai' ? 'Drafted by AI' : 'Drafted from the studio\'s rules'} on {longDate(init.brief.at)}{init.brief.confirmed ? ' and confirmed by a person' : '. Not yet confirmed by a person'}. It summarises the design and reports no results.</p>
        </section>}

        <section id="solution"><H id="solution" />
          {view.solution ? <dl className="doc-dl"><dt>Name</dt><dd>{val(view.solution.name)}</dd><dt>Sector</dt><dd>{val(view.solution.sector)}</dd><dt>Purpose</dt><dd>{val(view.solution.purpose)}{view.solution.purpose && !view.solution.purposeConfirmed && ' (wording to be confirmed)'}</dd><dt>Status</dt><dd>{val(view.solution.status)}</dd></dl> : none}
        </section>
        <section id="process"><H id="process" />
          {init.tasks.length === 0 ? none : <table><thead><tr><th>Task</th><th>Today</th><th>With the AI solution</th><th>Human checkpoint</th><th>Source</th></tr></thead>
            <tbody>{init.tasks.map(t => <tr key={t.id}><td><b>{val(t.name)}</b><br />{t.process}</td><td>{val(t.currentState)}</td><td>{val(t.futureState)}<br /><i>Where the AI comes in: {val(t.aiTouchpoint)}</i></td><td>{val(t.humanCheckpoint)}<br /><i>Exceptions: {val(t.exception)}</i></td><td>{val(t.provenance.source)} ({t.provenance.validation})</td></tr>)}</tbody></table>}
        </section>
        <section id="impacts"><H id="impacts" />
          {init.changeSource && <p className="faint">Includes the Change Management Studio assessment, version {init.changeSource.version}, assessed {longDate(init.changeSource.assessedOn)} and imported {longDate(init.changeSource.importedAt)}. It is a snapshot of that assessment.</p>}
          {init.impacts.length === 0 ? none : <table><thead><tr><th>Change</th><th>Task</th><th>Role</th><th>Severity</th><th>Barrier</th><th>Source</th></tr></thead>
            <tbody>{init.impacts.map(x => <tr key={x.id}><td>{val(x.description)}</td><td>{task(x.taskId)}</td><td>{x.roleId ? role(x.roleId) : 'All'}</td><td>{SEVERITY_NAMES[x.severity]}</td><td>{val(x.barrier)}</td><td>{x.origin ? datesIn(originLabel(x.origin)) : 'Entered in this studio'}</td></tr>)}</tbody></table>}
        </section>
        <section id="roles"><H id="roles" />
          {init.roles.length === 0 ? none : <table><thead><tr><th>Role</th><th>Function</th><th>Cohort</th><th>Tasks</th></tr></thead>
            <tbody>{init.roles.map(r => <tr key={r.id}><td><b>{val(r.name)}</b></td><td>{val(r.function)}</td><td>{val(r.cohort)}</td><td>{r.taskLinks.length ? r.taskLinks.map(l => `${task(l.taskId)}${l.frequency ? ` (${l.frequency})` : ''}`).join('; ') : <Blank />}</td></tr>)}</tbody></table>}
        </section>
        <section className="doc-arch" id="architecture"><H id="architecture" />
          {(() => { const a = architecture(init, taxonomy); return a.rows.length === 0 || init.targets.length === 0 ? none : <>
            <p>Every role placed on every capability domain. The outline is the target; the fill is the current level where there is evidence. An unknown current level is hatched and is never counted as zero.</p>
            <div className="doc-pentas">{a.rows.map(r => <figure key={r.role.id}><Pentagon taxonomy={taxonomy} domains={a.domains} series={[roleSeries(r)]} size={330} /><figcaption><b>{r.role.name}</b>{view.solution?.userTypes?.find(u => u.id === r.role.userTypeId) ? ` · ${view.solution.userTypes.find(u => u.id === r.role.userTypeId)!.name}` : ''} · {r.gaps} gap{r.gaps === 1 ? '' : 's'}, {r.unknown} unknown</figcaption></figure>)}</div>
            <table><thead><tr><th>Role</th>{a.domains.map(d => <th key={d.id}>{d.name}</th>)}</tr></thead>
              <tbody>{a.rows.map(r => <tr key={r.role.id}><td><b>{r.role.name}</b></td>{r.cells.map(c => <td key={c.domain.id}>{c.target ? levelName(taxonomy, c.target.level) : 'Not set'}{c.target && !c.target.confirmed && ' (to confirm)'}<br /><i>{gapWords(c.gap)}</i></td>)}</tr>)}</tbody></table>
          </>; })()}
        </section>
        <section id="targets"><H id="targets" />
          {byRole.length === 0 ? none : <table className="doc-grouped"><thead><tr><th>Domain</th><th>Target</th><th>Current</th><th>Gap</th><th>Rationale</th></tr></thead>
            {byRole.map(g => <tbody key={g.r.id}>
              <tr className="doc-group"><th colSpan={5} scope="rowgroup"><b>{g.r.name}</b>{g.shared && <span> Rationale shared by {g.sharedCount} domains: {g.shared}</span>}</th></tr>
              {g.rows.map(t => { const e = init.evidence.find(x => x.roleId === t.roleId && x.domainId === t.domainId); const gp = capabilityGap(t, e);
                return <tr key={t.id}><td>{domainName(taxonomy, t.domainId)}</td><td>{levelName(taxonomy, t.level)}{!t.confirmed && ' (to confirm)'}</td><td>{gp.kind === 'notRequired' ? 'Not applicable' : levelName(taxonomy, e?.current ?? 'unknown')}</td>
                  <td>{gp.kind === 'gap' ? `${gp.levels} level${gp.levels === 1 ? '' : 's'}` : gp.kind === 'unknown' ? 'Unknown: diagnostic recommended' : gp.kind === 'met' ? 'Meets target' : 'Not required'}</td><td>{g.shared && t.rationale.trim() === g.shared ? <span className="faint">As above</span> : val(t.rationale)}</td></tr>; })}
            </tbody>)}</table>}
        </section>
        <section id="adoption"><H id="adoption" />
          <p className="faint">Adoption personas describe the support a cohort needs. The mix is the change team's finding about a group; it places no individual and does not change capability targets.</p>
          {init.cohorts.length === 0 ? none : <table><thead><tr><th>Cohort</th><th>Role</th><th>Persona mix</th><th>Source</th><th>Evidence</th><th>Support needed</th></tr></thead>
            <tbody>{init.cohorts.map(c => <tr key={c.id}><td>{val(c.name)}</td><td>{role(c.roleId)}</td><td>{hasMix(c) ? mixWords(c.mix, adoption) : c.segment === 'unassessed' ? 'Not assessed' : `Mostly ${adoption.personas[c.segment].name}`}</td><td>{hasMix(c) ? datesIn(sourceLine(c)) : <Blank />}</td><td>{val(c.evidence)}</td><td>{val(c.supportNeed)}</td></tr>)}</tbody></table>}
        </section>
        <section id="placement"><H id="placement" />
          <p className="faint">A requirement for the learning platform. This design places no named person.</p>
          <ol>{assignmentStatements(init, adoption).map((s, i) => <li key={i}>{s}</li>)}</ol>
          {init.journeys.filter(j => j.tracks?.some(t => t.supports.length)).map(j => (
            <div key={j.id}><h3>Support tracks: {j.title}</h3>
              <table><thead><tr><th>Persona</th><th>Focus</th><th>Support</th><th>Format</th><th>When</th></tr></thead>
                <tbody>{j.tracks!.flatMap(t => t.supports.map(s => <tr key={s.id}><td><b>{adoption.personas[t.segment].name}</b></td><td>{val(t.focus)}</td><td>{s.title}{s.note ? `. ${s.note}` : ''}</td><td>{val(s.format)}</td><td>{timingName(j, s.timing)}</td></tr>))}</tbody></table>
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
        <section id="objectives"><H id="objectives" />
          {init.objectives.length === 0 ? none : <table><thead><tr><th>Objective</th><th>Measured by</th><th>Role and domain</th><th>Priority</th><th>Mode and assessment</th></tr></thead>
            <tbody>{init.objectives.map(o => { const iv = init.interventions.filter(x => x.objectiveId === o.id);
              return <tr key={o.id}><td>{val(o.action)}</td><td>{val(o.criterion)}</td><td>{role(o.roleId)}<br />{domainName(taxonomy, o.domainId)}</td><td>{PRIORITY_NAMES[o.priority]}</td>
                <td>{iv.length === 0 ? <Blank /> : iv.map(x => <div key={x.id}><b>{MODALITY_NAMES[x.modality]}</b>{x.fallbackModality && ` (alternative: ${MODALITY_NAMES[x.fallbackModality]})`}. {val(x.assessment)}</div>)}</td></tr>; })}</tbody></table>}
        </section>
        {scenarios.length > 0 && <section id="scenarios"><H id="scenarios" />
          <p>A situation and questions for an objective, for whoever builds the workshop, lab or assessment. No pass marks are set here.</p>
          {scenarios.map(sc => <div key={sc.id}><h3>{sc.title || 'Untitled scenario'}</h3>
            <p><i>Objective: {init.objectives.find(o => o.id === sc.objectiveId)?.action ?? 'removed'}</i></p><p>{val(sc.situation)}</p>
            <table><thead><tr><th>Question</th><th>A good answer shows</th></tr></thead><tbody>{sc.questions.map(q => <tr key={q.id}><td>{val(q.prompt)}</td><td>{val(q.lookFor)}</td></tr>)}</tbody></table></div>)}
        </section>}
        <section id="activities"><H id="activities" />
          {init.activities.length === 0 ? none : <table><thead><tr><th>Activity</th><th>Type</th><th>Level</th><th>Duration</th><th>Objectives</th><th>Status</th></tr></thead>
            <tbody>{init.activities.map(a => <tr key={a.id}><td><b>{val(a.title)}</b></td><td>{MODALITY_NAMES[a.type]}</td><td>{levelName(taxonomy, a.level)}</td><td>{minutes(a.durationMin)}</td><td>{a.objectiveIds.length}</td><td>{val(a.status)}</td></tr>)}</tbody></table>}
        </section>
        {guidance && <section id="guidance"><H id="guidance" />
          <p className="faint">On-screen guidance is help shown inside the live system by a digital adoption platform. An item that depends on it is delivered through its alternative until the guidance is ready.</p>
          {init.dap.length === 0 ? none : <table><thead><tr><th>Task</th><th>State</th><th>Delivery-ready</th><th>Reason</th><th>Alternative</th></tr></thead>
            <tbody>{init.dap.map(d => { const r = dapReadiness(d); return <tr key={d.id}><td>{task(d.taskId)}</td><td>{DAP_STATE_NAMES[d.state]}</td><td>{r.deliveryReady ? 'Yes' : 'No'}</td><td>{val(r.reason)}</td><td>{val(d.fallback)}</td></tr>; })}</tbody></table>}
        </section>}
        <section id="standards"><H id="standards" />
          <p className="faint">Version {standards.version}. {standards.confirmed ? 'Confirmed by the ministry.' : 'A starter set from common practice, not yet confirmed by the ministry.'} Only the learning modes and support tracks this design uses are listed. The full text of each standard is in Appendix A.</p>
          {applies.length === 0 ? none : <table><thead><tr><th>Standard</th><th>Applies to</th><th>In this design</th></tr></thead>
            <tbody>{[...applies].sort((x, y) => Number(!!exception(y.key)) - Number(!!exception(x.key))).map(a => <tr key={a.key}><td><b>{a.name}</b></td><td>{a.kind}</td><td>{exception(a.key) ? <><b>Exception:</b> {exception(a.key)}</> : 'Followed as written'}</td></tr>)}</tbody></table>}
        </section>
        <section id="journeys"><H id="journeys" />
          {init.journeys.length === 0 ? none : <>
            <p className="doc-key"><span><i className="doc-dot" aria-hidden="true" /> Mandatory item</span><span><i className="doc-dot opt" aria-hidden="true" /> Optional item</span><span><i className="doc-dot wait" aria-hidden="true" /> Waits for on-screen guidance; the alternative is delivered</span></p>
            {init.journeys.map(j => { const d = journeyDuration(j); const itemsOf = (m: typeof j.milestones[number]) => m.modules.flatMap(mod => mod.nodeIds.map(id => j.nodes.find(n => n.id === id)).filter((n): n is NonNullable<typeof n> => !!n)); return (
              <div key={j.id} className="doc-journey"><h3>{j.title}</h3><p>{role(j.roleId)} · {j.milestones.length} milestone{j.milestones.length === 1 ? '' : 's'} · {j.nodes.length} item{j.nodes.length === 1 ? '' : 's'} · {minutes(d.mandatoryMin)} mandatory, {minutes(d.optionalMin)} optional</p>
                {j.milestones.length === 0 ? none : <>
                  <figure className="doc-path">
                    <ol style={{ gridTemplateColumns: `repeat(${j.milestones.length}, minmax(0, 1fr))` }}>
                      {j.milestones.map((m, mi) => <li key={m.id}>
                        <span className="doc-stop" aria-hidden="true">{mi + 1}</span>
                        <b><span className="sr-only">Milestone {mi + 1}: </span>{m.title || 'Untitled milestone'}</b>
                        <ul>{itemsOf(m).map(n => { const b = dapBlocked(n, init.dap); return <li key={n.id}><i className={`doc-dot${b ? ' wait' : n.mandatory ? '' : ' opt'}`} aria-hidden="true" /><span>{n.title}<span className="sr-only"> ({b ? 'waits for on-screen guidance' : n.mandatory ? 'mandatory' : 'optional'})</span></span></li>; })}</ul>
                      </li>)}
                    </ol>
                    <figcaption>The path through “{j.title}”: milestones from left to right, with the items in each.</figcaption>
                  </figure>
                  <table><thead><tr><th>Milestone</th><th>Outcome</th><th>Item</th><th>Duration</th><th>Required</th></tr></thead>
                    <tbody>{j.milestones.flatMap((m, mi) => { const items = itemsOf(m); return items.length === 0 ? [<tr key={m.id}><td><b>{mi + 1}. {m.title}</b></td><td>{val(m.outcome)}</td><td colSpan={3}><Blank /></td></tr>]
                      : items.map((n, ni) => { const b = dapBlocked(n, init.dap); const fb = j.nodes.find(x => x.id === n.fallbackNodeId);
                        return <tr key={n.id}>{ni === 0 ? <><td><b>{mi + 1}. {m.title}</b></td><td>{val(m.outcome)}</td></> : <><td className="doc-same" /><td className="doc-same" /></>}<td>{n.title}{b && <><br /><b>Waits for on-screen guidance.</b> {datesIn(b.reason)} {fb ? `Alternative: ${fb.title}.` : 'No alternative set.'}</>}</td><td>{minutes(n.durationMin)}</td><td>{n.mandatory ? 'Mandatory' : 'Optional'}</td></tr>; }); })}</tbody></table>
                </>}
              </div>); })}
          </>}
        </section>
        <section id="reinforcement"><H id="reinforcement" />
          {init.reinforcement.length === 0 ? none : <table><thead><tr><th>Barrier</th><th>Action</th><th>Owner</th><th>Timing</th><th>Indicator</th></tr></thead>
            <tbody>{init.reinforcement.map(r => { const x = init.impacts.find(i => i.id === r.impactId); return <tr key={r.id}><td>{val(x?.barrier || x?.description)}</td><td>{r.intervention ? r.intervention : r.exception ? `Exception: ${r.exception}` : <Blank />}</td><td>{val(r.owner)}</td><td>{val(r.timing)}</td><td>{val(r.indicator)}</td></tr>; })}</tbody></table>}
        </section>
        <section id="evidence"><H id="evidence" />
          <p className="faint">How readiness will be assessed. Not results.</p>
          {init.evidenceDesign.length === 0 ? none : <table><thead><tr><th>Objective</th><th>Assessment</th><th>Rubric</th><th>Threshold</th><th>Collected by</th></tr></thead>
            <tbody>{init.evidenceDesign.map(e => <tr key={e.id}><td>{obj(e.objectiveId)}</td><td>{val(e.assessment)}</td><td>{val(e.rubric)}</td><td>{val(e.threshold)}</td><td>{val(e.collector)}{e.collector && e.timing && `, ${e.timing}`}</td></tr>)}</tbody></table>}
        </section>
        <section id="decisions"><H id="decisions" />
          {init.decisions.length === 0 ? <p className="doc-none">No decision has been recorded.</p> : <table><thead><tr><th>Date</th><th>Decision</th><th>By</th><th>Version</th><th>Note</th></tr></thead>
            <tbody>{init.decisions.map(d => <tr key={d.id}><td>{longDate(d.at)}</td><td>{DECISION_NAMES[d.kind]}</td><td>{val(d.by)}</td><td>{d.snapshotVersion}</td><td>{val(d.note)}</td></tr>)}</tbody></table>}
        </section>
        <section id="appendix-a" className="doc-appendix"><h2><span className="doc-num">Appendix A.</span> Delivery standards in full</h2>
          <p className="faint">How each learning mode and support track in {ref('standards')} must be developed, implemented and accepted. Version {standards.version}.</p>
          {applies.length === 0 ? none : <table><thead><tr><th>Standard</th><th>Develop</th><th>Implement</th><th>Accept</th></tr></thead>
            <tbody>{applies.map(a => <tr key={a.key}><td><b>{a.name}</b><br />{a.kind}</td>{STANDARD_PARTS.map(p => <td key={p}>{a.standard[p].length ? <ul>{a.standard[p].map((l, i) => <li key={i}>{l}</li>)}</ul> : <Blank />}</td>)}</tr>)}</tbody></table>}
        </section>
      </article>
    </div>
  );
}
