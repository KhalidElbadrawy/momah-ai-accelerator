// Application state: the solutions library and the initiatives, loaded from the server and saved
// back with version checks.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError, api, errorMessage, type DeletedRow, type Row, type Status } from './api.ts';
import type { Initiative, Solution } from '../shared/model.ts';
import { TAXONOMY_ID, currentTaxonomy, startingRecord, taxonomyAt, type TaxonomyRecord } from '../shared/taxonomy.ts';
import type { Taxonomy } from '../shared/model.ts';
import { STANDARDS_ID, startingStandards, type StandardsRecord } from '../shared/standards.ts';
import { USER_TYPES_ID, alignSolution, startingUserTypes, type StandardUserType, type UserTypesRecord } from '../shared/userTypes.ts';
import { ADOPTION_ID, currentAdoption, startingAdoption, type AdoptionModel, type AdoptionRecord } from '../shared/adoption.ts';

export type SaveState = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved' } | { kind: 'error'; message: string };

interface AppState {
  loading: boolean;
  loadError: string | null;
  status: Status | null;
  solutions: Row<Solution>[];
  initiatives: Row<Initiative>[];
  deleted: DeletedRow[];
  save: SaveState;
  // The current taxonomy, and the record holding every version.
  taxonomy: Taxonomy;
  taxonomyRecord: TaxonomyRecord;
  // Adds a version. Earlier versions are never changed.
  saveTaxonomy: (next: Omit<Taxonomy, 'version' | 'changedAt' | 'note'>, note: string) => Promise<boolean>;
  // The ministry-wide user types. Saving also carries a changed name or meaning to the solutions that use the type.
  userTypes: StandardUserType[];
  saveUserTypes: (types: StandardUserType[]) => Promise<boolean>;
  // The ministry-wide delivery standards. Each save is a new version.
  standards: StandardsRecord;
  saveStandards: (next: Pick<StandardsRecord, 'modes' | 'tracks' | 'confirmed'>) => Promise<boolean>;
  // The adoption personas and the pulse survey: current version, every version, and adding one.
  adoption: AdoptionModel;
  adoptionRecord: AdoptionRecord;
  saveAdoption: (next: Omit<AdoptionModel, 'version' | 'changedAt' | 'note'>, note: string) => Promise<boolean>;
  reload: () => Promise<void>;
  saveInitiative: (data: Initiative, baseVersion: number | null) => Promise<boolean>;
  saveSolution: (data: Solution, baseVersion: number | null) => Promise<boolean>;
  // Change an initiative in place. The screen updates at once; the save follows shortly after and
  // changes made while a save is in flight are sent in the next one.
  updateInitiative: (id: string, change: (draft: Initiative) => void) => void;
  deleteInitiative: (id: string) => Promise<boolean>;
  restoreInitiative: (id: string) => Promise<boolean>;
  // The demonstration set. Hiding is a choice kept in this browser; nothing is deleted.
  hasDemo: boolean;
  hideDemo: boolean;
  setHideDemo: (hide: boolean) => void;
  // Loads the demonstration set, or puts it back as it started. Only records tagged Demo change.
  resetDemo: () => Promise<boolean>;
}

const Ctx = createContext<AppState | null>(null);
export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside provider');
  return v;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [solutions, setSolutions] = useState<Row<Solution>[]>([]);
  const [initiatives, setInitiativesState] = useState<Row<Initiative>[]>([]);
  // A mirror of the list that is current the moment it changes, so queued saves read the latest data.
  const rows = useRef<Row<Initiative>[]>([]);
  const setInitiatives = useCallback((next: Row<Initiative>[] | ((list: Row<Initiative>[]) => Row<Initiative>[])) => {
    rows.current = typeof next === 'function' ? next(rows.current) : next;
    setInitiativesState(rows.current);
  }, []);
  const flushing = useRef(new Set<string>());
  const timers = useRef(new Map<string, number>());
  const [deleted, setDeleted] = useState<DeletedRow[]>([]);
  const [tax, setTax] = useState<{ version: number | null; data: TaxonomyRecord }>({ version: null, data: startingRecord() });
  const [ado, setAdo] = useState<{ version: number | null; data: AdoptionRecord }>({ version: null, data: startingAdoption() });
  const [uts, setUts] = useState<{ version: number | null; data: UserTypesRecord }>({ version: null, data: startingUserTypes() });
  const [std, setStd] = useState<{ version: number | null; data: StandardsRecord }>({ version: null, data: startingStandards() });
  const [save, setSave] = useState<SaveState>({ kind: 'idle' });
  const savedTimer = useRef<number | undefined>(undefined);
  const [hideDemo, setHide] = useState(() => { try { return localStorage.getItem('momah-hide-demo') === '1'; } catch { return false; } });
  const setHideDemo = useCallback((hide: boolean) => { setHide(hide); try { localStorage.setItem('momah-hide-demo', hide ? '1' : '0'); } catch { /* the choice lasts for this visit only */ } }, []);

  const reload = useCallback(async () => {
    setLoadError(null);
    try {
      const [st, sols, inits, del, settings] = await Promise.all([api.status(), api.list<Solution>('solutions'), api.list<Initiative>('initiatives'), api.deleted('initiatives'), api.list<TaxonomyRecord>('settings')]);
      const t = settings.find(r => r.id === TAXONOMY_ID);
      setTax(t ? { version: t.version, data: t.data } : { version: null, data: startingRecord() });
      const a = (settings as unknown as Row<AdoptionRecord>[]).find(r => r.id === ADOPTION_ID);
      setAdo(a ? { version: a.version, data: a.data } : { version: null, data: startingAdoption() });
      const u = (settings as unknown as Row<UserTypesRecord>[]).find(r => r.id === USER_TYPES_ID);
      const types = (u?.data ?? startingUserTypes()).types;
      const sd = (settings as unknown as Row<StandardsRecord>[]).find(r => r.id === STANDARDS_ID);
      setStd(sd ? { version: sd.version, data: sd.data } : { version: null, data: startingStandards() });
      setUts(u ? { version: u.version, data: u.data } : { version: null, data: startingUserTypes() });
      // A solution saved before a type was renamed is shown with the current name; it is stored that way at its next save.
      setStatus(st); setSolutions(sols.map(r => ({ ...r, data: alignSolution(r.data, types) ?? r.data }))); setInitiatives(inits); setDeleted(del);
    } catch (e) {
      setLoadError(errorMessage(e));
    } finally { setLoading(false); }
  }, [setInitiatives]);
  useEffect(() => { reload(); }, [reload]);

  // Every write goes through here so the header can show Saving, Saved or Not saved.
  const run = useCallback(async (work: () => Promise<void>): Promise<boolean> => {
    window.clearTimeout(savedTimer.current);
    setSave({ kind: 'saving' });
    try {
      await work();
      setSave({ kind: 'saved' });
      savedTimer.current = window.setTimeout(() => setSave({ kind: 'idle' }), 4000);
      return true;
    } catch (e) {
      // A stale save: someone else saved first. Show their version instead of overwriting it.
      if (e instanceof ApiError && e.code === 'conflict') await reload();
      setSave({ kind: 'error', message: errorMessage(e) });
      return false;
    }
  }, [reload]);

  const saveInitiative = useCallback((data: Initiative, baseVersion: number | null) => run(async () => {
    const { version } = await api.save('initiatives', data.id, data, baseVersion);
    const row: Row<Initiative> = { id: data.id, version, data, updatedAt: new Date().toISOString() };
    setInitiatives(list => [row, ...list.filter(x => x.id !== data.id)]);
  }), [run, setInitiatives]);

  const saveSolution = useCallback((data: Solution, baseVersion: number | null) => run(async () => {
    const { version } = await api.save('solutions', data.id, data, baseVersion);
    setSolutions(list => [{ id: data.id, version, data, updatedAt: new Date().toISOString() }, ...list.filter(x => x.id !== data.id)]);
  }), [run]);

  const saveTaxonomy = useCallback((next: Omit<Taxonomy, 'version' | 'changedAt' | 'note'>, note: string) => run(async () => {
    const data: TaxonomyRecord = { ...tax.data, versions: [...tax.data.versions, { ...next, version: tax.data.versions.length + 1, changedAt: new Date().toISOString(), note: note.trim() }] };
    const { version } = await api.save('settings', TAXONOMY_ID, data, tax.version);
    setTax({ version, data });
  }), [run, tax]);

  const saveAdoption = useCallback((next: Omit<AdoptionModel, 'version' | 'changedAt' | 'note'>, note: string) => run(async () => {
    const data: AdoptionRecord = { ...ado.data, versions: [...ado.data.versions, { ...next, version: ado.data.versions.length + 1, changedAt: new Date().toISOString(), note: note.trim() }] };
    const { version } = await api.save('settings', ADOPTION_ID, data, ado.version);
    setAdo({ version, data });
  }), [run, ado]);

  const saveUserTypes = useCallback((types: StandardUserType[]) => run(async () => {
    const data: UserTypesRecord = { id: USER_TYPES_ID, name: 'User types', types, changedAt: new Date().toISOString() };
    const { version } = await api.save('settings', USER_TYPES_ID, data, uts.version);
    setUts({ version, data });
    for (const row of solutions) {
      const next = alignSolution(row.data, types, uts.data.types);
      if (!next) continue;
      const saved = await api.save('solutions', next.id, next, row.version);
      setSolutions(list => list.map(x => x.id === next.id ? { ...x, version: saved.version, data: next, updatedAt: new Date().toISOString() } : x));
    }
  }), [run, uts, solutions]);

  const saveStandards = useCallback((next: Pick<StandardsRecord, 'modes' | 'tracks' | 'confirmed'>) => run(async () => {
    const data: StandardsRecord = { ...std.data, ...next, version: std.data.version + 1, changedAt: new Date().toISOString() };
    const { version } = await api.save('settings', STANDARDS_ID, data, std.version);
    setStd({ version, data });
  }), [run, std]);

  const flush = useCallback(async (id: string) => {
    timers.current.delete(id);
    if (flushing.current.has(id)) return;
    flushing.current.add(id);
    window.clearTimeout(savedTimer.current);
    setSave({ kind: 'saving' });
    try {
      for (;;) {
        const row = rows.current.find(r => r.id === id);
        if (!row) break;
        const sent = row.data;
        const { version } = await api.save('initiatives', id, sent, row.version);
        setInitiatives(list => list.map(r => r.id === id ? { ...r, version, updatedAt: new Date().toISOString() } : r));
        if (rows.current.find(r => r.id === id)?.data === sent) break;
      }
      setSave({ kind: 'saved' });
      savedTimer.current = window.setTimeout(() => setSave({ kind: 'idle' }), 4000);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'conflict') await reload();
      setSave({ kind: 'error', message: errorMessage(e) });
    } finally { flushing.current.delete(id); }
  }, [reload, setInitiatives]);

  const updateInitiative = useCallback((id: string, change: (draft: Initiative) => void) => {
    const row = rows.current.find(r => r.id === id);
    if (!row) return;
    const draft = structuredClone(row.data);
    change(draft);
    setInitiatives(list => list.map(r => r.id === id ? { ...r, data: draft } : r));
    window.clearTimeout(timers.current.get(id));
    timers.current.set(id, window.setTimeout(() => flush(id), 500));
  }, [flush, setInitiatives]);

  // Leaving while an edit is still on its way to the server: send it now, and ask the browser to
  // confirm leaving, so half a second of typing is never lost silently.
  useEffect(() => {
    const leaving = (e: BeforeUnloadEvent) => {
      if (timers.current.size === 0 && flushing.current.size === 0) return;
      for (const [id, t] of [...timers.current]) { window.clearTimeout(t); flush(id); }
      e.preventDefault();
    };
    window.addEventListener('beforeunload', leaving);
    return () => window.removeEventListener('beforeunload', leaving);
  }, [flush]);

  const deleteInitiative = useCallback((id: string) => run(async () => {
    await api.remove('initiatives', id);
    setInitiatives(list => list.filter(x => x.id !== id));
    setDeleted(await api.deleted('initiatives'));
  }), [run, setInitiatives]);

  const restoreInitiative = useCallback((id: string) => run(async () => {
    const item = await api.restore<Initiative>('initiatives', id);
    setInitiatives(list => [item, ...list.filter(x => x.id !== id)]);
    setDeleted(list => list.filter(x => x.id !== id));
  }), [run, setInitiatives]);

  const resetDemo = useCallback(() => run(async () => {
    // Edits to a demonstration record that are still on their way are dropped: the reset replaces them.
    for (const [id, t] of [...timers.current]) if (rows.current.find(r => r.id === id)?.data.demo) { window.clearTimeout(t); timers.current.delete(id); }
    await api.resetDemo();
    await reload();
  }), [run, reload]);

  const hasDemo = useMemo(() => solutions.some(s => s.data.demo) || initiatives.some(i => i.data.demo), [solutions, initiatives]);
  const shownSolutions = useMemo(() => hideDemo ? solutions.filter(s => !s.data.demo) : solutions, [solutions, hideDemo]);
  const shownInitiatives = useMemo(() => hideDemo ? initiatives.filter(i => !i.data.demo) : initiatives, [initiatives, hideDemo]);
  const value = useMemo<AppState>(() => ({
    loading, loadError, status, solutions: shownSolutions, initiatives: shownInitiatives, hasDemo, hideDemo, setHideDemo, resetDemo, deleted, save, taxonomy: currentTaxonomy(tax.data), taxonomyRecord: tax.data, saveTaxonomy, adoption: currentAdoption(ado.data), adoptionRecord: ado.data, saveAdoption, userTypes: uts.data.types, saveUserTypes, standards: std.data, saveStandards,
    reload, saveInitiative, saveSolution, updateInitiative, deleteInitiative, restoreInitiative
  }), [tax, saveTaxonomy, ado, saveAdoption, uts, saveUserTypes, std, saveStandards, saveSolution, updateInitiative, loading, loadError, status, shownSolutions, shownInitiatives, hasDemo, hideDemo, setHideDemo, resetDemo, deleted, save, reload, saveInitiative, deleteInitiative, restoreInitiative]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// The taxonomy an initiative was built with. An initiative keeps its version until someone moves it.
export function useTaxonomy(init: Initiative | null | undefined): Taxonomy {
  const { taxonomyRecord } = useApp();
  return useMemo(() => init ? taxonomyAt(taxonomyRecord, init.taxonomyVersion) : currentTaxonomy(taxonomyRecord), [taxonomyRecord, init?.taxonomyVersion]);
}
