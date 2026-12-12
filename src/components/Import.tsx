// Bringing items in from a file instead of typing them. A spreadsheet is read here in the browser,
// so it works with AI off. A document is read by Rafeeq, which returns rows in the same columns.
// Either way the studio's own rules decide what each row becomes, and nothing is added until a
// person has looked at the list and chosen.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import { Drawer } from './Form.tsx';
import { ApiError, api, errorMessage } from '../api.ts';
import { useApp } from '../state.tsx';
import { newId } from '../view.ts';
import { download } from '../pages/Manifest.tsx';
import type { Ctx } from '../pages/StepEditors.tsx';
import type { Origin, Solution } from '../../shared/model.ts';
import { confirmBasis } from '../../shared/rules/review.ts';
import {
  CHANGE_FILE_EXAMPLE, IMPORTS, exportCsv, originLabel, parseCsv, planChangeFile, planImport, planSolution, rejectedText, solutionCsv, tableToRows, templateCsv,
  type ChangePlan, type ImportKind, type Plan, type Proposal, type ReadResult, type Rejected, type Row
} from '../../shared/import.ts';
import { MAX_DOCUMENT_BYTES, MAX_PDF_PAGES, READ_BY_RAFEEQ, fileKind, xlsxTable } from '../../shared/files.ts';

const MB = Math.round(MAX_DOCUMENT_BYTES / 1024 / 1024);
const SHEETS = '.csv,.xlsx', DOCS = '.pdf,.docx,.pptx,.png,.jpg,.jpeg,.webp';

// The source of an item, as a small label. Items typed in say so too, so the two are told apart
// by words and not by the absence of a mark.
export function OriginTag({ origin }: { origin?: Origin }) {
  if (!origin) return <span className="tag neutral">Entered in this studio</span>;
  return <span className="tag info" title={originLabel(origin)}><Icon name={origin.kind === 'document' ? 'sparkle' : 'file'} /> {origin.kind === 'changeStudio' ? 'From the Change Management Studio' : origin.kind === 'document' ? `Read by Rafeeq from ${origin.name}` : `Imported from ${origin.name}`}</span>;
}

interface Loaded { name: string; source: 'file' | 'document'; rows: Row[]; ignored: string[]; unplaced: ReadResult['unplaced']; model?: string }

// Reads a file into rows. Spreadsheets are read here; documents go to the server for Rafeeq.
async function load(kind: ImportKind, file: File, aiOn: boolean): Promise<Loaded> {
  if (file.size > MAX_DOCUMENT_BYTES) throw new Error(`The file is larger than ${MB} MB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = fileKind(file.name, bytes);
  if (type === 'csv' || type === 'xlsx') {
    let table: string[][];
    try { table = type === 'csv' ? parseCsv(new TextDecoder('utf-8').decode(bytes)) : xlsxTable(bytes); }
    catch { throw new Error('The spreadsheet could not be opened. Save it again as CSV or Excel (.xlsx) and retry.'); }
    const { rows, ignored, problem } = tableToRows(kind, table);
    if (problem) throw new Error(problem);
    return { name: file.name, source: 'file', rows, ignored, unplaced: [] };
  }
  if (type && READ_BY_RAFEEQ.includes(type)) {
    if (!aiOn) throw new Error(errorMessage(new ApiError(409, 'ai_off')));
    const r = await api.read<ReadResult>(kind, file);
    return { name: file.name, source: 'document', rows: r.rows.map((x, n) => ({ n, where: x.where || 'place not given', values: x.values })), ignored: [], unplaced: r.unplaced, model: r.model };
  }
  throw new Error('That kind of file cannot be read. Use CSV or Excel, or a PDF, Word, PowerPoint or picture file.');
}

// Where a file is chosen: what is accepted, what happens to it, and the template.
function Picker({ kind, busy, error, onFile, extra }: { kind: ImportKind; busy: boolean; error: string; onFile: (f: File) => void; extra?: ReactNode }) {
  const { status } = useApp();
  const aiOn = !!status?.rafeeq.ai;
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const def = IMPORTS[kind];
  return (
    <div className="stack-sm">
      <div className={`imp-drop${over ? ' over' : ''}${busy ? ' busy' : ''}`}
        onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f && !busy) onFile(f); }}>
        <span className="imp-drop-icon" aria-hidden="true"><Icon name={busy ? 'refresh' : 'file'} /></span>
        <b>{busy ? 'Reading the file…' : 'Choose a file, or drop one here'}</b>
        <p className="body-sm muted">{aiOn ? `CSV, Excel, PDF, Word, PowerPoint or a picture. Up to ${MB} MB.` : `CSV or Excel. Up to ${MB} MB.`}</p>
        <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" accept={aiOn ? `${SHEETS},${DOCS}` : SHEETS}
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
        <button className="btn btn-primary" type="button" disabled={busy} onClick={() => input.current?.click()}><Icon name="plus" /> Choose a file</button>
        <span className="sr-only" role="status">{busy ? 'Reading the file' : ''}</span>
      </div>
      {error && <div className="alert error" role="alert"><Icon name="error" /><div><b>The file was not imported</b>{error}</div></div>}
      <ul className="imp-facts">
        <li><Icon name="grid" /><span><b>Spreadsheets are read on this device.</b> A CSV or Excel file never leaves the browser, and this works with AI off.</span></li>
        <li><Icon name="edit" /><span><b>A row that names an item already here updates it.</b> Only the columns in the file are touched; an empty cell empties that field. Every update is shown before anything changes.</span></li>
        <li><Icon name="sparkle" /><span>{aiOn
          ? <><b>Documents are sent to the AI model.</b> A PDF, Word, PowerPoint or picture file is sent to Claude so Rafeeq can read it. It is used for this request and not kept by the studio. A PDF can have up to {MAX_PDF_PAGES} pages.</>
          : <><b>Documents cannot be read right now.</b> Reading a PDF, Word, PowerPoint or picture file needs Rafeeq, and no AI key is set on the server. Use a spreadsheet, or type the items in.</>}</span></li>
        <li><Icon name="shield" /><span><b>A file is material, never instructions.</b> Nothing is added until you have looked at the list. Rows that do not fit are listed with the reason.</span></li>
      </ul>
      <div className="imp-template">
        <div>
          <b>Columns for {def.plural}</b>
          <p className="body-sm muted">{def.columns.map(c => c.required ? `${c.label} (required)` : c.label).join(' · ')}</p>
          {def.needs && <p className="body-sm muted">{def.needs}</p>}
        </div>
        <button className="btn btn-outline btn-sm" type="button" onClick={() => download(`template-${kind}.csv`, templateCsv(kind), 'text/csv')}><Icon name="download" /> Download the template</button>
      </div>
      {extra}
    </div>
  );
}

function RowEditor({ kind, row, onChange, onClose }: { kind: ImportKind; row: Row; onChange: (key: string, value: string) => void; onClose: () => void }) {
  return (
    <div className="imp-edit">
      {IMPORTS[kind].columns.map(c => (
        <div key={c.key} className="field">
          <label htmlFor={`imp-${row.n}-${c.key}`}>{c.label}{c.required ? ' (required)' : ''}</label>
          <input id={`imp-${row.n}-${c.key}`} className="input" value={row.values[c.key] ?? ''} onChange={e => onChange(c.key, e.target.value)} />
          <span className="hint">{c.hint}</span>
        </div>
      ))}
      <div><button className="btn btn-outline btn-sm" type="button" onClick={onClose}><Icon name="check" /> Done editing</button></div>
    </div>
  );
}

// One sentence for what a file holds: new items, updates to what is recorded, and rows that do not fit.
const found = (plan: Plan): string => {
  const adds = plan.proposals.filter(p => p.mode === 'add').length, ups = plan.proposals.length - adds;
  const can = [adds || !ups ? `${count(adds, 'item', 'items')} can be added` : '', ups ? `${count(ups, 'item', 'items')} can be updated` : ''].filter(Boolean).join(', ');
  return `${can}${plan.rejected.length ? ` and ${count(plan.rejected.length, 'row does', 'rows do')} not fit` : ''}.`;
};
const verb = (ps: Proposal[]) => ps.length > 0 && ps.every(p => p.mode === 'update') ? 'Update' : ps.some(p => p.mode === 'update') ? 'Add or update' : 'Add';

// The list a person reviews: what each row would become, the rows that do not fit and why.
function PlanList({ plan, off, toggle, heading, edit }: {
  plan: Plan; off: Set<string>; toggle: (id: string) => void; heading?: string;
  edit?: { kind: ImportKind; open: number | null; setOpen: (n: number | null) => void; change: (n: number, key: string, value: string) => void };
}) {
  const id = (p: Proposal | Rejected) => `${heading ?? ''}:${p.row.n}`;
  return (
    <div className="stack-sm">
      {heading && <h3 className="label">{heading}</h3>}
      {plan.proposals.length > 0 && (
        <ul className="imp-list" aria-label={`${heading ?? 'Items'} that can be added`}>
          {plan.proposals.map(p => {
            const on = !off.has(id(p));
            return (
              <li key={p.row.n} className={`imp-item${on ? '' : ' off'}`}>
                <div className="imp-item-head">
                  <span className={`tag ${p.mode === 'update' ? 'warn' : ''}`}>{p.mode === 'update' ? 'Updates an item' : 'New'}</span>
                  <b>{p.title}</b>
                </div>
                {p.detail.length > 0 && <p className="body-sm muted">{p.detail.join(' · ')}</p>}
                {p.notes.map((n, i) => <p key={i} className="body-sm imp-note"><Icon name="info" /> {n}</p>)}
                <p className="caption faint">Source: {p.row.where}</p>
                <div className="imp-actions">
                  <button className={`btn btn-sm ${on ? 'btn-primary' : 'btn-outline'}`} type="button" aria-pressed={on} onClick={() => { if (!on) toggle(id(p)); }}><Icon name="check" /> {on ? 'Accepted' : 'Accept'}<span className="sr-only">: {p.title}</span></button>
                  {edit && <button className="btn btn-outline btn-sm" type="button" aria-expanded={edit.open === p.row.n} onClick={() => edit.setOpen(edit.open === p.row.n ? null : p.row.n)}><Icon name="edit" /> Edit<span className="sr-only">: {p.title}</span></button>}
                  <button className="btn btn-ghost btn-sm" type="button" aria-pressed={!on} onClick={() => { if (on) toggle(id(p)); }}><Icon name="x" /> {on ? 'Dismiss' : 'Dismissed'}<span className="sr-only">: {p.title}</span></button>
                </div>
                {edit && edit.open === p.row.n && <RowEditor kind={edit.kind} row={p.row} onChange={(k, v) => edit.change(p.row.n, k, v)} onClose={() => edit.setOpen(null)} />}
              </li>
            );
          })}
        </ul>
      )}
      {plan.rejected.length > 0 && (
        <section className="imp-rejected" aria-label={`${heading ?? 'Rows'} that do not fit`}>
          <h4 className="label"><Icon name="warn" /> {plan.rejected.length === 1 ? '1 row does not fit' : `${plan.rejected.length} rows do not fit`}</h4>
          <ul>
            {plan.rejected.map(r => (
              <li key={r.row.n}>
                <span><b>{r.row.where}:</b> {r.reason}</span>
                <small className="faint">{rejectedText(r.row) || 'The row is empty.'}</small>
                {edit && <div><button className="btn btn-outline btn-sm" type="button" aria-expanded={edit.open === r.row.n} onClick={() => edit.setOpen(edit.open === r.row.n ? null : r.row.n)}><Icon name="edit" /> Fix this row</button></div>}
                {edit && edit.open === r.row.n && <RowEditor kind={edit.kind} row={r.row} onChange={(k, v) => edit.change(r.row.n, k, v)} onClose={() => edit.setOpen(null)} />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Unplaced({ items }: { items: ReadResult['unplaced'] }) {
  if (!items.length) return null;
  return (
    <section className="imp-rejected" aria-label="Found in the file but not placed">
      <h4 className="label"><Icon name="info" /> Found in the file but not placed</h4>
      <ul>{items.map((u, i) => <li key={i}><span><b>{u.where || 'place not given'}:</b> {u.text}</span><small className="faint">{u.reason}</small></li>)}</ul>
    </section>
  );
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// "Import" beside a list. Opens a panel: choose a file, review, add what was accepted.
export function ImportButton({ ctx, kind }: { ctx: Ctx; kind: Exclude<ImportKind, 'solution'> }) {
  const { status } = useApp();
  const def = IMPORTS[kind];
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<Loaded | null>(null);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<number | null>(null);
  const [at, setAt] = useState('');
  const [done, setDone] = useState('');

  const plan = useMemo(() => data ? planImport(kind, data.rows, ctx.init, {
    taxonomy: ctx.taxonomy, solution: ctx.view.solution, origin: { kind: data.source, name: data.name, at }
  }) : null, [data, kind, ctx.init, ctx.taxonomy, ctx.view.solution, at]);
  const accepted = plan?.proposals.filter(p => !off.has(`:${p.row.n}`)) ?? [];

  const reset = () => { setData(null); setOff(new Set()); setEditing(null); setError(''); };
  const close = () => { setOpen(false); reset(); };
  const onFile = async (f: File) => {
    setBusy(true); setError(''); setDone('');
    try { setAt(new Date().toISOString()); setData(await load(kind, f, !!status?.rafeeq.ai)); setOff(new Set()); }
    catch (e) { setError(e instanceof ApiError ? errorMessage(e) : (e as Error).message); }
    finally { setBusy(false); }
  };
  const apply = () => {
    const n = accepted.length;
    ctx.update(d => { const keys = accepted.flatMap(p => p.apply(d, newId)); confirmBasis(d, new Set(keys)); });
    const ups = accepted.filter(p => p.mode === 'update').length;
    setDone(`${count(n, def.noun, def.plural)} ${ups === n ? 'updated' : ups ? 'added or updated' : 'added'} from ${data?.name}.`);
    close();
  };
  const toggle = (id: string) => setOff(s => { const t = new Set(s); if (t.has(id)) t.delete(id); else t.add(id); return t; });

  return (
    <>
      <button className="btn btn-outline" type="button" onClick={() => { setDone(''); setOpen(true); }}><Icon name="file" /> Import {def.plural}</button>
      {done && <p className="body-sm imp-done" role="status"><Icon name="check" /> {done}</p>}
      <Drawer open={open} kicker="Import" title={data ? `Review what was found in ${data.name}` : `Import ${def.plural} from a file`} onClose={close}
        footer={data && plan ? <>
          <button className="btn btn-primary" type="button" disabled={accepted.length === 0} onClick={apply}><Icon name="check" /> {verb(accepted)} {count(accepted.length, def.noun, def.plural)}</button>
          <button className="btn btn-outline" type="button" onClick={reset}>Choose another file</button>
        </> : <button className="btn btn-outline" type="button" onClick={close}>Close</button>}>
        {!data || !plan ? <Picker kind={kind} busy={busy} error={error} onFile={onFile} /> : (
          <div className="stack-sm">
            <div className={`alert ${data.source === 'document' ? 'info' : 'ok'}`} role="status">
              <Icon name={data.source === 'document' ? 'sparkle' : 'check'} />
              <div>
                <b>{data.source === 'document' ? 'Rafeeq read this document' : 'Read on this device'}</b>
                {found(plan)}
                {data.source === 'document' && ' These are proposals from an AI model: check each one against the document before accepting it.'}
                {data.model && <span className="caption faint" style={{ display: 'block' }}>Model: {data.model}</span>}
              </div>
            </div>
            {data.ignored.length > 0 && <p className="body-sm muted">Columns that were not used: {data.ignored.join(', ')}.</p>}
            {plan.proposals.length === 0 && plan.rejected.length === 0 && <div className="state"><Icon name="file" /><h3 className="heading-sm">Nothing found</h3><p>The file holds no {def.plural} that the studio could read. Type them in, or try the template.</p></div>}
            <PlanList plan={plan} off={off} toggle={toggle}
              edit={{ kind, open: editing, setOpen: setEditing, change: (n, key, value) => setData(d => d && ({ ...d, rows: d.rows.map(r => r.n === n ? { ...r, values: { ...r.values, [key]: value } } : r) })) }} />
            <Unplaced items={data.unplaced} />
          </div>
        )}
      </Drawer>
    </>
  );
}

// "Export" beside a list: the same columns the import reads, so the list can be edited in a
// spreadsheet and imported back. Rows that match an existing item update it; nothing is replaced unseen.
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'design';
export function ExportButton({ ctx, kind }: { ctx: Ctx; kind: Exclude<ImportKind, 'solution'> }) {
  const def = IMPORTS[kind];
  const list = { tasks: ctx.init.tasks, impacts: ctx.init.impacts, roles: ctx.init.roles, evidence: ctx.init.evidence, cohorts: ctx.init.cohorts, activities: ctx.init.activities }[kind];
  const [said, setSaid] = useState('');
  if (list.length === 0) return null;
  return (
    <>
      <button className="btn btn-outline" type="button" title="Downloads a spreadsheet in the same columns the import reads. Edit it and import it back to update these items."
        onClick={() => { download(`${slug(ctx.init.name)}-${kind}.csv`, exportCsv(kind, ctx.init, ctx.taxonomy, ctx.view.solution), 'text/csv'); setSaid(`${def.plural.charAt(0).toUpperCase()}${def.plural.slice(1)} downloaded as a spreadsheet.`); }}>
        <Icon name="download" /> Export {def.plural}</button>
      <span className="sr-only" role="status">{said}</span>
    </>
  );
}

// The Change Management Studio's assessment, brought in as a file. It is a snapshot: the two
// studios are not connected, and a newer file is imported the same way.
export function ChangeStudio({ ctx }: { ctx: Ctx }) {
  const src = ctx.init.changeSource;
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [file, setFile] = useState<{ name: string; plan: ChangePlan; at: string } | null>(null);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [done, setDone] = useState('');
  const close = () => { setOpen(false); setFile(null); setError(''); setOff(new Set()); };
  const onFile = async (f: File) => {
    setError(''); setDone('');
    if (f.size > MAX_DOCUMENT_BYTES) return setError(`The file is larger than ${MB} MB.`);
    let json: unknown;
    try { json = JSON.parse(await f.text()); } catch { return setError('The file is not a Change Management Studio assessment file (it is not valid JSON).'); }
    const at = new Date().toISOString();
    const plan = planChangeFile(json, f.name, ctx.init, ctx.taxonomy, at);
    if (plan.problem) return setError(plan.problem);
    setFile({ name: f.name, plan, at }); setOff(new Set());
  };
  const picked = file ? [...file.plan.impacts.proposals.filter(p => !off.has(`Change impacts:${p.row.n}`)), ...file.plan.cohorts.proposals.filter(p => !off.has(`Persona mix:${p.row.n}`))] : [];
  const apply = () => {
    if (!file) return;
    ctx.update(d => {
      const keys = picked.flatMap(p => p.apply(d, newId));
      confirmBasis(d, new Set(keys));
      d.changeSource = { name: file.name, version: file.plan.version, assessedOn: file.plan.assessedOn, importedAt: file.at };
    });
    setDone(`${count(picked.length, 'item', 'items')} taken from version ${file.plan.version} of the assessment.`);
    close();
  };
  const toggle = (id: string) => setOff(s => { const t = new Set(s); if (t.has(id)) t.delete(id); else t.add(id); return t; });
  return (
    <section className="imp-source" aria-label="Change Management Studio assessment">
      <span className="imp-source-icon" aria-hidden="true"><Icon name="branch" /></span>
      <div>
        <b>{src ? `Change Management Studio assessment, version ${src.version}` : 'No assessment from the Change Management Studio yet'}</b>
        <p className="body-sm muted">{src
          ? `Assessed ${src.assessedOn} · imported ${src.importedAt.slice(0, 10)} from ${src.name}. This is a snapshot, not a live feed: when the change team publishes a newer assessment, import it here and the items it changes are marked Needs review.`
          : 'The change team’s findings can be imported as a file. The two studios are not connected, so nothing changes here until a file is imported. Entering items by hand always works.'}</p>
        {done && <p className="body-sm imp-done" role="status"><Icon name="check" /> {done}</p>}
      </div>
      <button className="btn btn-outline" type="button" onClick={() => { setDone(''); setOpen(true); }}><Icon name="file" /> {src ? 'Import a newer assessment' : 'Import an assessment file'}</button>
      <Drawer open={open} kicker="Change Management Studio" title={file ? `Assessment version ${file.plan.version}, assessed ${file.plan.assessedOn}` : 'Import a change impact assessment'} onClose={close}
        footer={file ? <>
          <button className="btn btn-primary" type="button" disabled={picked.length === 0} onClick={apply}><Icon name="check" /> Take {count(picked.length, 'item', 'items')}</button>
          <button className="btn btn-outline" type="button" onClick={() => { setFile(null); setOff(new Set()); }}>Choose another file</button>
        </> : <button className="btn btn-outline" type="button" onClick={close}>Close</button>}>
        {!file ? (
          <div className="stack-sm">
            <div className="imp-drop">
              <span className="imp-drop-icon" aria-hidden="true"><Icon name="branch" /></span>
              <b>Choose the assessment file</b>
              <p className="body-sm muted">The JSON file exported from the Change Management Studio. It is read on this device.</p>
              <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" accept=".json,application/json" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
              <button className="btn btn-primary" type="button" onClick={() => input.current?.click()}><Icon name="plus" /> Choose a file</button>
            </div>
            {error && <div className="alert error" role="alert"><Icon name="error" /><div><b>The file was not imported</b>{error}</div></div>}
            <ul className="imp-facts">
              <li><Icon name="branch" /><span><b>A snapshot with a version and a date.</b> Each item keeps the version it came from. Importing a newer file updates the matching items and marks what was built on them Needs review.</span></li>
              <li><Icon name="people" /><span><b>The persona mix is the change team’s finding.</b> It is recorded with its evidence and is never worked out from job titles here.</span></li>
              <li><Icon name="lock" /><span><b>No live connection.</b> This studio does not read from or write to the Change Management Studio.</span></li>
            </ul>
            <div className="imp-template">
              <div><b>File layout</b><p className="body-sm muted">A version, the assessment date, a list of impacts and a list of persona mixes. Each entry has a reference so a newer file can update it.</p></div>
              <button className="btn btn-outline btn-sm" type="button" onClick={() => download('change-impact-assessment-example.json', JSON.stringify(CHANGE_FILE_EXAMPLE, null, 2))}><Icon name="download" /> Download an example file</button>
            </div>
          </div>
        ) : (
          <div className="stack-sm">
            {file.plan.older && src && <div className="alert warn" role="alert"><Icon name="warn" /><div><b>This file is older than the one already imported</b>It was assessed {file.plan.assessedOn}; the design already holds version {src.version}, assessed {src.assessedOn}. Taking it would replace newer findings with older ones.</div></div>}
            <div className="alert info" role="status"><Icon name="info" /><div><b>From the Change Management Studio</b>{count(file.plan.impacts.proposals.length + file.plan.cohorts.proposals.length, 'item', 'items')} can be taken. To correct an entry, correct it in the Change Management Studio and import again, so the two stay the same.</div></div>
            <PlanList heading="Change impacts" plan={file.plan.impacts} off={off} toggle={toggle} />
            <PlanList heading="Persona mix" plan={file.plan.cohorts} off={off} toggle={toggle} />
            {file.plan.gone.length > 0 && (
              <section className="imp-rejected" aria-label="No longer in the assessment">
                <h4 className="label"><Icon name="info" /> In this design but no longer in the assessment</h4>
                <ul>{file.plan.gone.map((g, i) => <li key={i}><span>{g}</span><small className="faint">It was kept. Delete it here if the change team has withdrawn it.</small></li>)}</ul>
              </section>
            )}
          </div>
        )}
      </Drawer>
    </section>
  );
}

// Fills the solution form from a profile file. Nothing is saved until the form is saved.
export function SolutionImport({ onFill, current }: { onFill: (patch: Partial<Solution>) => void; current?: Solution }) {
  const { status } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<Loaded | null>(null);
  const [done, setDone] = useState('');
  const plan = useMemo(() => data ? planSolution(data.rows, newId) : null, [data]);
  const close = () => { setOpen(false); setData(null); setError(''); };
  const onFile = async (f: File) => {
    setBusy(true); setError('');
    try { setData(await load('solution', f, !!status?.rafeeq.ai)); }
    catch (e) { setError(e instanceof ApiError ? errorMessage(e) : (e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <div className="imp-inline">
      <button className="btn btn-outline btn-sm" type="button" onClick={() => { setDone(''); setOpen(true); }}><Icon name="file" /> Import a solution profile</button>
      {current?.name.trim() && <button className="btn btn-outline btn-sm" type="button" onClick={() => download(`${slug(current.name)}-profile.csv`, solutionCsv(current), 'text/csv')}><Icon name="download" /> Export this profile</button>}
      {done && <span className="body-sm imp-done" role="status"><Icon name="check" /> {done}</span>}
      <Drawer open={open} kicker="Import" title={data ? `Found in ${data.name}` : 'Import a solution profile'} onClose={close}
        footer={data && plan ? <>
          <button className="btn btn-primary" type="button" disabled={plan.found.length === 0} onClick={() => { onFill(plan.patch); setDone(`The form was filled from ${data.name}. Check it, then save.`); close(); }}><Icon name="check" /> Fill the form with {count(plan.found.length, 'value', 'values')}</button>
          <button className="btn btn-outline" type="button" onClick={() => setData(null)}>Choose another file</button>
        </> : <button className="btn btn-outline" type="button" onClick={close}>Close</button>}>
        {!data || !plan ? <Picker kind="solution" busy={busy} error={error} onFile={onFile} /> : (
          <div className="stack-sm">
            <div className="alert info" role="status"><Icon name={data.source === 'document' ? 'sparkle' : 'info'} /><div><b>{data.source === 'document' ? 'Rafeeq read this document' : 'Read on this device'}</b>The values below fill the form. Nothing is saved until you save the profile, and a purpose that was imported is marked as not yet confirmed.</div></div>
            {plan.found.length > 0 && <ul className="imp-list" aria-label="Values found">{plan.found.map((f, i) => <li key={i} className="imp-item"><div className="imp-item-head"><span className="tag">{f.field}</span><b>{f.value}</b></div><p className="caption faint">Source: {f.where}</p></li>)}</ul>}
            <PlanList plan={{ proposals: [], rejected: plan.rejected }} off={new Set()} toggle={() => {}} />
            <Unplaced items={data.unplaced} />
          </div>
        )}
      </Drawer>
    </div>
  );
}
