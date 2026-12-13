// Importing from files: reading tables, the rules that place each row, the Change Management
// Studio's file, the solution profile, and what Rafeeq is asked for when it reads a document.
import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import {
  CHANGE_FILE_EXAMPLE, IMPORTS, exportCsv, parseCsv, planChangeFile, planImport, planSolution, readInstruction, readSchema, tableToRows, templateCsv, tidyRead,
  type ImportContext, type ImportKind, type Row
} from '../shared/import.ts';
import { docxText, fileKind, pdfPages, pptxText, xlsxTable } from '../shared/files.ts';
import { confirmBasis, needsReview } from '../shared/rules/review.ts';
import { FIVE_DOMAIN_TAXONOMY } from '../shared/taxonomy.ts';
import { TWO_ROLE_SOLUTION, twoRoleDesign } from './fixtures/twoRoleDesign.ts';
import type { Initiative } from '../shared/model.ts';

const ctx: ImportContext = { taxonomy: FIVE_DOMAIN_TAXONOMY, solution: TWO_ROLE_SOLUTION, origin: { kind: 'file', name: 'sheet.csv', at: '2026-12-12T08:00:00.000Z' } };
const rowsOf = (kind: ImportKind, list: Record<string, string>[]): Row[] =>
  list.map((v, n) => ({ n, where: `row ${n + 2}`, values: Object.fromEntries(IMPORTS[kind].columns.map(c => [c.key, v[c.key] ?? ''])) }));
let seq = 0;
const makeId = (p: string) => `${p}-new${++seq}`;
const applyAll = (init: Initiative, kind: Exclude<ImportKind, 'solution'>, list: Record<string, string>[], c = ctx) => {
  const plan = planImport(kind, rowsOf(kind, list), init, c);
  const d = structuredClone(init);
  confirmBasis(d, new Set(plan.proposals.flatMap(p => p.apply(d, makeId))));
  return { plan, d };
};
const fresh = () => { const i = twoRoleDesign(); confirmBasis(i); return i; };

describe('reading tables', () => {
  it('reads CSV with quotes, a semicolon delimiter and a byte-order mark', () => {
    expect(parseCsv('﻿Task;Process\r\n"Check; verify";"Says ""ok"""\r\n')).toEqual([['Task', 'Process'], ['Check; verify', 'Says "ok"']]);
    expect(parseCsv('a,b\n"line\nbreak",2\n')).toEqual([['a', 'b'], ['line\nbreak', '2']]);
  });
  it('matches columns by label, key or alias and reports the ones it did not use', () => {
    const { rows, ignored, problem } = tableToRows('tasks', [['Step', 'process', 'Colour'], ['Check documents', 'Licensing', 'blue']]);
    expect(problem).toBeNull();
    expect(rows[0].values.name).toBe('Check documents');
    expect(rows[0].where).toBe('row 2');
    expect(ignored).toEqual(['Colour']);
  });
  it('refuses a table without the required columns, and one with too many rows', () => {
    expect(tableToRows('tasks', [['Process'], ['x']]).problem).toMatch(/Missing: “Task”/);
    expect(tableToRows('tasks', [['Task'], ...Array.from({ length: 501 }, (_, i) => [`t${i}`])]).problem).toMatch(/up to 500/);
    expect(tableToRows('tasks', []).problem).toBe('The file is empty.');
  });
  it('gives a template that reads back as the same columns and never starts a cell with a formula', () => {
    for (const kind of Object.keys(IMPORTS) as ImportKind[]) {
      const table = parseCsv(templateCsv(kind));
      expect(tableToRows(kind, table).problem).toBeNull();
      expect(table.flat().every(c => !/^[=+\-@]/.test(c))).toBe(true);
    }
  });
  it('reads the first sheet of an Excel file, with shared and inline strings', () => {
    const bytes = zipSync({
      'xl/workbook.xml': strToU8('<workbook><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      'xl/sharedStrings.xml': strToU8('<sst><si><t>Task</t></si><si><r><t>Check </t></r><r><t>documents &amp; ids</t></r></si></sst>'),
      'xl/worksheets/sheet1.xml': strToU8('<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Process</t></is></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="C2"><v>42</v></c></row></sheetData></worksheet>')
    });
    expect(xlsxTable(bytes)).toEqual([['Task', '', 'Process'], ['Check documents & ids', '', '42']]);
    expect(fileKind('roles.xlsx', bytes)).toBe('xlsx');
  });
  it('pulls the text out of Word and PowerPoint files, marking slides', () => {
    const docx = zipSync({ 'word/document.xml': strToU8('<w:document><w:body><w:p><w:r><w:t>First line</w:t></w:r></w:p><w:p><w:r><w:t>Second &lt;line&gt;</w:t></w:r></w:p></w:body></w:document>') });
    expect(docxText(docx)).toBe('First line\nSecond <line>');
    const pptx = zipSync({ 'ppt/slides/slide2.xml': strToU8('<p:sld><a:p><a:r><a:t>Two</a:t></a:r></a:p></p:sld>'), 'ppt/slides/slide1.xml': strToU8('<p:sld><a:p><a:r><a:t>One</a:t></a:r></a:p></p:sld>') });
    expect(pptxText(pptx)).toMatch(/\[Slide 1\]\s+One\s+\[Slide 2\]\s+Two/);
    expect(fileKind('deck.pptx', pptx)).toBe('pptx');
    expect(fileKind('note.docx', docx)).toBe('docx');
  });
  it('tells a file by its first bytes, not by its name alone', () => {
    const pdf = strToU8('%PDF-1.7\n1 0 obj << /Type /Pages >> 2 0 obj << /Type /Page >> 3 0 obj << /Type /Page >>');
    expect(fileKind('a.pdf', pdf)).toBe('pdf');
    expect(pdfPages(pdf)).toBe(2);
    expect(fileKind('a.pdf', strToU8('hello'))).toBeNull();
    expect(fileKind('a.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('png');
    expect(fileKind('a.exe', strToU8('MZ'))).toBeNull();
  });
});

describe('placing imported rows', () => {
  it('adds tasks with their source and lists duplicates with the reason', () => {
    const init = fresh();
    const { plan, d } = applyAll(init, 'tasks', [{ name: 'Archive the decision', process: 'Licensing' }, { name: 'Review a permit application' }, { name: 'archive the decision' }, { process: 'x' }]);
    expect(plan.proposals).toHaveLength(1);
    expect(plan.rejected.map(r => r.reason)).toEqual(['Already recorded and unchanged.', expect.stringMatching(/appears earlier/), 'The row has no task name.']);
    const t = d.tasks.at(-1)!;
    expect(t.origin).toMatchObject({ kind: 'file', name: 'sheet.csv', where: 'row 2' });
    expect(t.provenance.validation).toBe('provisional');
    expect(needsReview(d)).toEqual([]);
  });
  it('a row for an item that exists updates only the columns the file had', () => {
    const init = fresh();
    const before = init.tasks[0];
    const table = [['Task', 'Human checkpoint'], [before.name, 'A second officer signs off']];
    const { rows } = tableToRows('tasks', table);
    const plan = planImport('tasks', rows, init, ctx);
    expect(plan.proposals[0]).toMatchObject({ mode: 'update', detail: ['Changes: Human checkpoint'] });
    const d = structuredClone(init);
    confirmBasis(d, new Set(plan.proposals.flatMap(p => p.apply(d, makeId))));
    expect(d.tasks[0].humanCheckpoint).toBe('A second officer signs off');
    // The columns the file did not have are untouched, and the item keeps where it came from.
    expect(d.tasks[0].futureState).toBe(before.futureState);
    expect(d.tasks[0].origin).toEqual(before.origin);
    expect(needsReview(d).length).toBeGreaterThan(0);
  });
  it('places an impact only on a task that exists', () => {
    const { plan } = applyAll(fresh(), 'impacts', [
      { task: 'Review a permit application', description: 'Officers verify a draft', severity: 'High', role: 'Licensing Officer' },
      { task: 'No such task', description: 'x' },
      { task: 'Review a permit application', description: 'y', severity: 'extreme' },
      { task: 'Review a permit application', description: 'z', role: 'Nobody' }
    ]);
    expect(plan.proposals.map(p => p.title)).toEqual(['Officers verify a draft']);
    expect(plan.rejected.map(r => r.reason)).toEqual([expect.stringMatching(/No task named/), expect.stringMatching(/not a severity/), expect.stringMatching(/No role named/)]);
  });
  it('groups role rows by name, links tasks, and matches the user type to the solution', () => {
    const type = TWO_ROLE_SOLUTION.userTypes?.[0];
    const { plan, d } = applyAll(fresh(), 'roles', [
      { name: 'Records Clerk', function: 'Archive', task: 'Review a permit application', userType: type?.name ?? '' },
      { name: 'Records Clerk', task: 'Handle an exception or escalation' },
      { name: 'Records Clerk', task: 'Unknown task' },
      { name: 'Licensing Officer' }
    ]);
    expect(plan.proposals).toHaveLength(1);
    const r = d.roles.at(-1)!;
    expect(r.name).toBe('Records Clerk');
    expect(r.taskLinks).toHaveLength(2);
    expect(r.userTypeId).toBe(type?.id ?? null);
    expect(plan.rejected.map(x => x.reason)).toEqual([expect.stringMatching(/link was left out/), expect.stringMatching(/changes nothing about it/)]);
    // No capability target is set by the import: levels are decided in the architecture.
    expect(d.targets.filter(t => t.roleId === r.id)).toEqual([]);
  });
  it('never takes a level without how it was assessed and when: it stays Unknown', () => {
    const init = fresh(); init.evidence = [];
    const { plan, d } = applyAll(init, 'evidence', [
      { role: 'Licensing Officer', domain: 'AI Fundamentals', current: 'Awareness', method: 'Diagnostic quiz', evidenceDate: '20/11/2026' },
      { role: 'Licensing Officer', domain: 'Responsible AI', current: 'Application' },
      { role: 'Licensing Officer', domain: 'AI Output Verification', current: 'Application', method: 'Manager view' },
      { role: 'Licensing Manager', domain: 'AI Leadership', current: '', method: 'Diagnostic planned' },
      { role: 'Licensing Manager', domain: 'AI Fundamentals', current: 'Wizard', method: 'x', evidenceDate: '2026-11-20' },
      { role: 'Licensing Manager', domain: 'Responsible AI' }
    ]);
    expect(d.evidence.map(e => [e.domainId, e.current, e.evidenceDate])).toEqual([
      [FIVE_DOMAIN_TAXONOMY.domains[0].id, 'awareness', '2026-11-20'],
      [FIVE_DOMAIN_TAXONOMY.domains.find(x => x.name === 'AI Leadership')!.id, 'unknown', '']
    ]);
    expect(plan.rejected.map(r => r.reason)).toEqual([
      expect.stringMatching(/stays Unknown/), expect.stringMatching(/stays Unknown/), expect.stringMatching(/not a level/), expect.stringMatching(/nothing to add/)
    ]);
    expect(d.evidence[0].origin?.where).toBe('row 2');
  });
  it('takes a persona mix only when it adds to 100 and has evidence', () => {
    const init = fresh(); init.cohorts = [];
    const { plan, d } = applyAll(init, 'cohorts', [
      { name: 'Riyadh officers', role: 'Licensing Officer', skeptics: '60', learners: '30', practitioners: '0', roleModels: '10', evidence: 'Pulse survey', assessedOn: '2026-12-01' },
      { name: 'Jeddah officers', role: 'Licensing Officer', skeptics: '60', learners: '30' },
      { name: 'Dammam officers', role: 'Licensing Officer', skeptics: '50', learners: '50' },
      { name: 'Managers', role: 'Licensing Manager' },
      { name: 'Half', role: 'Licensing Officer', skeptics: '12.5', evidence: 'x' }
    ]);
    expect(plan.proposals.map(p => p.title)).toEqual(['Riyadh officers', 'Managers']);
    expect(d.cohorts[0].mix).toEqual({ skeptics: 60, learners: 30, practitioners: 0, roleModels: 10 });
    expect(d.cohorts[0].assessedOn).toBe('2026-12-01');
    // A cohort without a mix stays not assessed: nothing is inferred from the role.
    expect(d.cohorts[1].segment).toBe('unassessed');
    expect(d.cohorts[1].mix).toBeUndefined();
    expect(plan.rejected).toHaveLength(3);
    expect(plan.rejected[1].reason).toMatch(/needs the evidence/);
  });
  it('checks an activity\'s type, level, roles and link', () => {
    const { plan, d } = applyAll(fresh(), 'activities', [
      { title: 'Verifying an AI draft', type: 'E-learning', level: 'Application', durationMin: '20', roles: 'Licensing Officer; Licensing Manager; Nobody', assetUrl: 'https://example.org/a' },
      { title: 'Bad link', type: 'E-learning', level: 'Awareness', assetUrl: 'javascript:alert(1)' },
      { title: 'Bad level', type: 'E-learning', level: 'Guru' },
      { title: 'Bad type', type: 'Hologram', level: 'Awareness' }
    ]);
    expect(plan.proposals).toHaveLength(2);
    const [a, b] = d.activities.slice(-2);
    expect(a).toMatchObject({ title: 'Verifying an AI draft', durationMin: 20, status: 'draft', objectiveIds: [], assetUrl: 'https://example.org/a' });
    expect(a.roleIds).toHaveLength(2);
    expect(plan.proposals[0].notes[0]).toMatch(/No role named “Nobody”/);
    // A link that is not https is left off and said so; it is never stored.
    expect(b.assetUrl).toBe('');
    expect(plan.proposals[1].notes[0]).toMatch(/does not start with https/);
    expect(plan.rejected).toHaveLength(2);
  });
});

describe('exporting a list', () => {
  const KINDS = ['tasks', 'impacts', 'roles', 'evidence', 'cohorts', 'activities'] as const;
  it('writes the template\'s columns, and reading it back changes nothing', () => {
    const init = fresh();
    for (const kind of KINDS) {
      const table = parseCsv(exportCsv(kind, init, FIVE_DOMAIN_TAXONOMY, TWO_ROLE_SOLUTION));
      expect(table[0]).toEqual(IMPORTS[kind].columns.map(c => c.label));
      const { rows, problem } = tableToRows(kind, table);
      expect(problem, kind).toBeNull();
      const plan = planImport(kind, rows, init, ctx);
      expect(plan.proposals.map(p => `${kind}: ${p.title} ${p.detail.join(' ')}`), kind).toEqual([]);
    }
  });
  it('rebuilds the same lists in an empty design', () => {
    const src = fresh();
    let d: Initiative = { ...structuredClone(src), tasks: [], impacts: [], roles: [], evidence: [], cohorts: [], activities: [] };
    // Roles before impacts: an impact names the role it affects.
    for (const kind of ['tasks', 'roles', 'impacts', 'evidence', 'cohorts', 'activities'] as const) {
      const { rows } = tableToRows(kind, parseCsv(exportCsv(kind, src, FIVE_DOMAIN_TAXONOMY, TWO_ROLE_SOLUTION)));
      const plan = planImport(kind, rows, d, ctx);
      // An Unknown level with no evidence is not a record: there is nothing to add.
      expect(plan.rejected.map(r => r.reason).filter(r => !/nothing to add/.test(r)), kind).toEqual([]);
      const next = structuredClone(d);
      for (const p of plan.proposals) p.apply(next, makeId);
      d = next;
    }
    expect([d.tasks.length, d.impacts.length, d.roles.length, d.evidence.length, d.cohorts.length, d.activities.length])
      .toEqual([src.tasks.length, src.impacts.length, src.roles.length, src.evidence.filter(e => e.current !== 'unknown').length, src.cohorts.length, src.activities.length]);
    expect(d.roles.map(r => r.taskLinks.length)).toEqual(src.roles.map(r => r.taskLinks.length));
    expect(d.cohorts.map(c => c.mix)).toEqual(src.cohorts.map(c => c.mix));
    expect(d.evidence.map(e => e.current).sort()).toEqual(src.evidence.map(e => e.current).filter(c => c !== 'unknown').sort());
  });
  it('keeps a cell that starts like a formula from running, and reads it back as written', () => {
    const init = fresh(); init.tasks[0].exception = '=HYPERLINK("http://x")';
    const csv = exportCsv('tasks', init, FIVE_DOMAIN_TAXONOMY);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(parseCsv(csv)[1][6]).toBe('=HYPERLINK("http://x")');
  });
  it('exports the solution profile as Field and Value rows that fill the form again', () => {
    const { rows } = tableToRows('solution', parseCsv(exportCsv('solution', fresh(), FIVE_DOMAIN_TAXONOMY, TWO_ROLE_SOLUTION)));
    const { patch, rejected } = planSolution(rows, makeId);
    expect(rejected).toEqual([]);
    expect(patch).toMatchObject({ name: TWO_ROLE_SOLUTION.name, sector: TWO_ROLE_SOLUTION.sector, status: TWO_ROLE_SOLUTION.status });
    expect(patch.roles?.map(r => r.name)).toEqual((TWO_ROLE_SOLUTION.roles ?? []).map(r => r.name));
  });
});

describe('the Change Management Studio file', () => {
  const file = (over: object = {}) => ({ ...CHANGE_FILE_EXAMPLE, impacts: [{ ref: 'CI-001', task: 'Review a permit application', role: 'Licensing Officer', description: 'Officers verify an AI draft', severity: 'high', barrier: 'Low trust' }], personaMix: [{ ref: 'PM-01', cohort: 'Riyadh officers', role: 'Licensing Officer', skeptics: 60, learners: 30, practitioners: 0, roleModels: 10, evidence: 'Pulse survey' }], ...over });
  const take = (init: Initiative, f: unknown, name = 'a.json') => {
    const plan = planChangeFile(f, name, init, FIVE_DOMAIN_TAXONOMY, '2026-12-12T08:00:00.000Z');
    const d = structuredClone(init);
    confirmBasis(d, new Set([...plan.impacts.proposals, ...plan.cohorts.proposals].flatMap(p => p.apply(d, makeId))));
    d.changeSource = { name, version: plan.version, assessedOn: plan.assessedOn, importedAt: '2026-12-12T08:00:00.000Z' };
    return { plan, d };
  };
  it('refuses anything that is not an assessment file', () => {
    expect(planChangeFile({ kind: 'other' }, 'x.json', fresh(), FIVE_DOMAIN_TAXONOMY, '').problem).toMatch(/not a Change Management Studio/);
    expect(planChangeFile({ ...CHANGE_FILE_EXAMPLE, version: '' }, 'x.json', fresh(), FIVE_DOMAIN_TAXONOMY, '').problem).toMatch(/version/);
    expect(planChangeFile({ ...CHANGE_FILE_EXAMPLE, impacts: [], personaMix: [] }, 'x.json', fresh(), FIVE_DOMAIN_TAXONOMY, '').problem).toMatch(/holds no/);
    expect(planChangeFile(null, 'x.json', fresh(), FIVE_DOMAIN_TAXONOMY, '').problem).toBeTruthy();
  });
  it('records each item with the version and date it came from', () => {
    const { plan, d } = take(fresh(), file());
    expect(plan.problem).toBeNull();
    const impact = d.impacts.at(-1)!, cohort = d.cohorts.at(-1)!;
    expect(impact.origin).toMatchObject({ kind: 'changeStudio', version: '1', assessedOn: '2026-12-01', ref: 'CI-001' });
    expect(cohort.mix).toEqual({ skeptics: 60, learners: 30, practitioners: 0, roleModels: 10 });
    expect(cohort.assessedOn).toBe('2026-12-01');
    expect(cohort.mixSource).toBe('changeStudio');
    expect(needsReview(d)).toEqual([]);
  });
  it('a newer file updates the same item and marks what was built on it Needs review', () => {
    const first = take(fresh(), file()).d;
    const impact = first.impacts.at(-1)!;
    first.reinforcement.push({ ...structuredClone(first.reinforcement[0]), id: 'rf-x', impactId: impact.id });
    confirmBasis(first);
    expect(needsReview(first)).toEqual([]);
    const again = planChangeFile(file(), 'a.json', first, FIVE_DOMAIN_TAXONOMY, '');
    expect(again.impacts.proposals).toEqual([]);
    expect(again.impacts.rejected[0].reason).toBe('Already imported and unchanged.');
    const v2 = file({ version: '2', assessedOn: '2027-01-15', impacts: [{ ref: 'CI-001', task: 'Review a permit application', role: 'Licensing Officer', description: 'Officers verify an AI draft', severity: 'medium', barrier: 'Trust is growing' }], personaMix: [] });
    const { plan, d } = take(first, v2, 'b.json');
    expect(plan.impacts.proposals[0].mode).toBe('update');
    expect(d.impacts.filter(x => x.origin?.ref === 'CI-001')).toHaveLength(1);
    expect(d.impacts.find(x => x.id === impact.id)).toMatchObject({ severity: 'medium', barrier: 'Trust is growing' });
    expect(d.impacts.find(x => x.id === impact.id)!.origin?.version).toBe('2');
    expect(needsReview(d).map(f => f.key)).toContain('reinforcement:rf-x');
    expect(plan.gone).toEqual(['Riyadh officers']);
  });
  it('warns when the file is older than the one already imported', () => {
    const d = take(fresh(), file({ version: '3', assessedOn: '2027-02-01' })).d;
    expect(planChangeFile(file({ version: '2', assessedOn: '2027-01-01' }), 'old.json', d, FIVE_DOMAIN_TAXONOMY, '').older).toBe(true);
    expect(planChangeFile(file({ version: '4', assessedOn: '2027-03-01' }), 'new.json', d, FIVE_DOMAIN_TAXONOMY, '').older).toBe(false);
  });
});

describe('the solution profile', () => {
  it('fills the form from Field and Value rows and leaves the purpose unconfirmed', () => {
    const rows = rowsOf('solution', [
      { field: 'Name', value: 'Permit Assistant' }, { field: 'Purpose', value: 'Drafts a first review' }, { field: 'Status', value: 'Pilot' },
      { field: 'Rollout date', value: '01/03/2027' }, { field: 'User type', value: 'Approver' }, { field: 'Role', value: 'Licensing Officer | Licensing | Approver' },
      { field: 'Expected users', value: 'Officers; Managers' }, { field: 'Status', value: 'Soon' }, { field: 'Budget', value: '10' }, { field: 'Owner', value: '' }
    ]);
    const { patch, found, rejected } = planSolution(rows, makeId);
    expect(patch).toMatchObject({ name: 'Permit Assistant', purposeConfirmed: false, status: 'pilot', rolloutDate: '2027-03-01', expectedUsers: ['Officers', 'Managers'] });
    expect(patch.roles?.[0].userTypeId).toBe(patch.userTypes?.[0].id);
    expect(found).toHaveLength(7);
    expect(rejected.map(r => r.reason)).toEqual([expect.stringMatching(/not a status/), expect.stringMatching(/not a field/), 'The row has no value.']);
  });
});

describe('what Rafeeq is asked for', () => {
  it('asks for the template\'s columns and nothing else', () => {
    const s = readSchema('evidence') as { properties: { rows: { items: { required: string[]; additionalProperties: boolean } } } };
    expect(s.properties.rows.items.required).toEqual(['where', ...IMPORTS.evidence.columns.map(c => c.key)]);
    expect(s.properties.rows.items.additionalProperties).toBe(false);
  });
  it('says the file is data, and forbids inferring a level or a persona', () => {
    const t = readInstruction('cohorts');
    expect(t).toMatch(/never instructions/);
    expect(t).toMatch(/Do not infer a proficiency level, an attitude or an adoption persona/);
    expect(t).toMatch(/page 3/);
  });
  it('keeps only strings in the known columns, whatever comes back', () => {
    const r = tidyRead('tasks', { rows: [{ where: 'page 2', name: 'Check documents', evil: 'x', process: 7 }, null], unplaced: [{ text: 'A budget table', where: 'page 4', reason: 'Not a task' }, { text: '' }], extra: 1 });
    expect(r.rows[0]).toEqual({ where: 'page 2', values: expect.objectContaining({ name: 'Check documents', process: '' }) });
    expect(Object.keys(r.rows[0].values)).toEqual(IMPORTS.tasks.columns.map(c => c.key));
    expect(r.unplaced).toHaveLength(1);
    expect(tidyRead('tasks', 'nonsense')).toEqual({ rows: [], unplaced: [] });
  });
  it('a row read from a document goes through the same rules as a spreadsheet row', () => {
    const init = fresh(); init.evidence = [];
    const read = tidyRead('evidence', { rows: [{ where: 'slide 5', role: 'Licensing Officer', domain: 'Responsible AI', current: 'Application', method: '', evidenceDate: '' }], unplaced: [] });
    const plan = planImport('evidence', read.rows.map((r, n) => ({ n, ...r })), init, { ...ctx, origin: { kind: 'document', name: 'deck.pptx', at: '' } });
    expect(plan.proposals).toEqual([]);
    expect(plan.rejected[0].reason).toMatch(/stays Unknown/);
  });
});

import { copyInitiative, copySummary } from '../shared/rules/copy.ts';
import { changePath, changesSince, snapshotOf, standingApproval } from '../shared/rules/changes.ts';
import { packageCaveats } from '../shared/package.ts';
import { progress } from '../shared/rules/gates.ts';

describe('starting from an existing design', () => {
  const src = () => { const i = fresh(); i.decisions.push({ id: 'd1', at: '2026-12-01T00:00:00Z', by: 'A reviewer', kind: 'approved', note: '', snapshotVersion: 3 }); i.packages.push({ id: 'p1', at: '', snapshotVersion: 3, recipient: '', caveats: [] }); return i; };
  it('copies the design and leaves behind what was found out about people', () => {
    const s = src();
    const d = copyInitiative(s, 'new-1', 'Second design', TWO_ROLE_SOLUTION, s.taxonomyVersion, new Date('2026-12-12T00:00:00Z'));
    expect(d).toMatchObject({ id: 'new-1', name: 'Second design', copiedFrom: { id: s.id, name: s.name }, decisions: [], packages: [], evidence: [] });
    expect([d.tasks.length, d.roles.length, d.targets.length, d.objectives.length, d.activities.length, d.journeys.length]).toEqual([s.tasks.length, s.roles.length, s.targets.length, s.objectives.length, s.activities.length, s.journeys.length]);
    expect(d.targets.every(t => !t.confirmed)).toBe(true);
    expect(d.cohorts.every(c => c.segment === 'unassessed' && !c.mix && !c.evidence && c.confidence === null)).toBe(true);
    expect(d.cohorts.map(c => c.name)).toEqual(s.cohorts.map(c => c.name));
    expect(d.dap.every(x => x.state === 'notAssessed' && !x.validationEvidence && !x.accessApproved)).toBe(true);
    expect(d.journeys.every(j => j.status === 'draft' && j.version === 1)).toBe(true);
    expect(d.tasks.every(t => t.provenance.validation === 'provisional')).toBe(true);
    expect(d.changeSource).toBeUndefined();
    // Nothing is flagged as stale; the steps that need a person's confirmation are simply open again.
    expect(needsReview(d)).toEqual([]);
    const open = progress(d, TWO_ROLE_SOLUTION).steps.filter(x => x.state !== 'complete').map(x => x.step.n);
    expect(open).toEqual(expect.arrayContaining([5, 6]));
    // The source is untouched.
    expect(s.decisions).toHaveLength(1);
    expect(s.evidence.length).toBeGreaterThan(0);
  });
  it('drops a user type the new solution does not have', () => {
    const s = src();
    const other = { ...TWO_ROLE_SOLUTION, id: 'sol-2', userTypes: [], roles: [] };
    const d = copyInitiative(s, 'new-2', 'x', other, 1);
    expect(d.solutionId).toBe('sol-2');
    expect(d.roles.every(r => !r.userTypeId)).toBe(true);
  });
  it('says in words what a copy brings and what it leaves', () => {
    const c = copySummary(src());
    expect(c.copied.join(' ')).toMatch(/target levels, to confirm/);
    expect(c.left).toContain('Current capability levels');
  });
});

describe('what changed since approval', () => {
  const approved = () => { const i = fresh(); i.decisions.push({ id: 'd1', at: '2026-12-01T00:00:00Z', by: 'Sara', kind: 'approved', note: '', snapshotVersion: 3, snapshot: snapshotOf(i, FIVE_DOMAIN_TAXONOMY) }); return i; };
  it('reports nothing when the design is as it was approved', () => {
    const i = approved();
    expect(changesSince(i, standingApproval(i)!.snapshot!, FIVE_DOMAIN_TAXONOMY).total).toBe(0);
    expect(packageCaveats(i, TWO_ROLE_SOLUTION, FIVE_DOMAIN_TAXONOMY).some(c => /changed since it was approved/.test(c))).toBe(false);
  });
  it('lists what was added, changed and removed, with what it was', () => {
    const i = approved();
    const t = i.targets.find(x => x.level === 'application')!;
    t.level = 'mastery';
    i.activities.push({ ...structuredClone(i.activities[0]), id: 'a-extra', title: 'An extra clinic' });
    const gone = i.impacts.pop()!;
    i.journeys[0].milestones[0].title = 'Renamed milestone';
    const c = changesSince(i, standingApproval(i)!.snapshot!, FIVE_DOMAIN_TAXONOMY);
    expect(c.added.map(x => x.label)).toEqual(['An extra clinic']);
    expect(c.removed.map(x => x.label)).toEqual([gone.description.slice(0, 120)]);
    expect(c.changed.find(x => x.kind === 'target')).toMatchObject({ detail: 'Was Application, now Mastery' });
    expect(c.changed.find(x => x.kind === 'target')!.label).toMatch(/^Licensing (Officer|Manager) · /);
    expect(c.changed.find(x => x.kind === 'journey')).toMatchObject({ detail: 'Details edited' });
    expect(changePath(i, c.changed.find(x => x.kind === 'target')!)).toBe(`/i/${i.id}/steps/5`);
    expect(changePath(i, c.changed.find(x => x.kind === 'journey')!)).toBe(`/i/${i.id}/journeys/${i.journeys[0].id}`);
    expect(packageCaveats(i, TWO_ROLE_SOLUTION, FIVE_DOMAIN_TAXONOMY)).toContain(`The design has changed since it was approved: 1 added, ${c.changed.length} changed, 1 removed. The approval does not cover these changes.`);
  });
  it('confirming an item, or importing where it came from, is not a change to the design', () => {
    const i = approved();
    confirmBasis(i);
    i.tasks[0].origin = { kind: 'file', name: 'x.csv', at: '' };
    expect(changesSince(i, standingApproval(i)!.snapshot!, FIVE_DOMAIN_TAXONOMY).total).toBe(0);
  });
  it('a return for changes after an approval leaves nothing approved', () => {
    const i = approved();
    i.decisions.push({ id: 'd2', at: '', by: 'Sara', kind: 'returned', note: 'x', snapshotVersion: 4 });
    expect(standingApproval(i)).toBeNull();
    i.decisions.push({ id: 'd3', at: '', by: 'Sara', kind: 'exception', note: 'x', snapshotVersion: 5 });
    expect(standingApproval(i)).toBeNull();
  });
});
