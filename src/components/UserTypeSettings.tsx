// Settings for the ministry-wide user types. A type's name and meaning are set once here and used
// by every solution; each solution then sets its own levels for the types it uses.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { Select, Text } from './Form.tsx';
import { SaveBar } from './GuideParts.tsx';
type Opt = readonly [string, string];
import { useApp } from '../state.tsx';
import { newId } from '../view.ts';
import { solutionsUsing, userTypesProblem, type StandardUserType } from '../../shared/userTypes.ts';

export function UserTypeSettings({ onPending }: { onPending?: (n: number) => void }) {
  const { userTypes, saveUserTypes, solutions, taxonomy } = useApp();
  const [types, setTypes] = useState(userTypes);
  const [said, setSaid] = useState('');
  const domains = taxonomy.domains.filter(d => !d.retired);
  const levelOpts: Opt[] = [['', 'No starting level'], ...taxonomy.levels.map(l => [l.id, l.name] as Opt), ['excluded', 'Not required']];
  const tidy = useMemo(() => types.map(t => ({ ...t, name: t.name.trim(), description: t.description.trim(), milestones: t.milestones.map(m => m.trim()).filter(Boolean) })), [types]);
  // One line for each type added, removed or changed, so the bar can say what is waiting.
  const changes = useMemo(() => {
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    const out: string[] = [];
    for (const t of tidy) { const was = userTypes.find(u => u.id === t.id); if (!was) out.push(`${t.name || 'A new type'} added.`); else if (!same(was, t)) out.push(was.name !== t.name ? `${was.name} renamed to ${t.name || 'no name'}.` : `${t.name} changed.`); }
    for (const u of userTypes) if (!tidy.some(t => t.id === u.id)) out.push(`${u.name} removed.`);
    return out;
  }, [tidy, userTypes]);
  const dirty = changes.length > 0;
  const problem = dirty ? userTypesProblem({ types: tidy }) : null;
  useEffect(() => { onPending?.(changes.length); }, [changes.length, onPending]);
  const set = (id: string, change: (t: StandardUserType) => void) => { setSaid(''); setTypes(list => list.map(t => { if (t.id !== id) return t; const c = structuredClone(t); change(c); return c; })); };
  const all = solutions.map(s => s.data);
  const save = async () => { if (await saveUserTypes(tidy)) { setTypes(tidy); setSaid('User types saved. Solutions that use a renamed type now show the new name.'); } };

  return (
    <div id="user-types" className="settings-tab">
    <section className="card stack" aria-labelledby="ut-h">
      <div>
        <h2 className="heading-sm" id="ut-h">User types</h2>
        <p className="body-sm muted">The ways people use an AI solution. This one list is used by every solution, so a type means the same thing everywhere. Each solution chooses the types that apply and sets its own levels for them; the levels here are only where a solution starts. Read by everyone in <Link to="/foundations/user-types">Guides</Link>.</p>
      </div>
      {types.map((t, i) => {
        const used = solutionsUsing(t.id, userTypes, all);
        return (
          <details className="ut" key={t.id}>
            <summary><b>{t.name || 'Unnamed type'}</b><small>{used.length ? `Used by ${used.map(s => s.name).join(', ')}` : 'Not used by a solution yet'}</small></summary>
            <div className="stack-sm">
              <Text label={`Type ${i + 1} name`} required value={t.name} onChange={v => set(t.id, x => { x.name = v; })} />
              <Text label="What this type does with a solution" multiline rows={2} value={t.description} onChange={v => set(t.id, x => { x.description = v; })} />
              <div className="ut-levels">
                {domains.map(d => <Select key={d.id} label={`${d.name}: starting level`} value={t.defaults[d.id] ?? ''} options={levelOpts} onChange={v => set(t.id, x => { if (v) x.defaults[d.id] = v as StandardUserType['defaults'][string]; else delete x.defaults[d.id]; })} />)}
              </div>
              <Text label="Starting journey outline" hint="One milestone on each line." multiline rows={3} value={t.milestones.join('\n')} onChange={v => set(t.id, x => { x.milestones = v.split('\n').map(m => m.trimStart()).slice(0, 12); })} />
              <div className="row">
                <button className="btn btn-outline btn-sm" type="button" disabled={used.length > 0} aria-describedby={used.length ? `ut-why-${t.id}` : undefined} onClick={() => { setSaid(''); setTypes(list => list.filter(x => x.id !== t.id)); }}><Icon name="trash" /> Remove {t.name || 'this type'}</button>
                {used.length > 0 && <span className="body-sm faint" id={`ut-why-${t.id}`}>It cannot be removed while a solution uses it.</span>}
              </div>
            </div>
          </details>
        );
      })}
      <div><button className="btn btn-outline btn-sm" type="button" disabled={types.length >= 30} onClick={() => { setSaid(''); setTypes(list => [...list, { id: newId('ut'), name: '', description: '', defaults: {}, milestones: [] }]); }}><Icon name="plus" /> Add a user type</button></div>
    </section>
    <SaveBar changes={changes} problem={problem} said={said} saveLabel="Save user types" onSave={save} onDiscard={() => { setTypes(userTypes); setSaid('Changes discarded.'); }}
      idle="Edit a type above. Solutions keep their own levels; a renamed type shows its new name on every solution that uses it."
      footnote="User types are saved without a version number or a note. The earlier wording is not kept." />
    </div>
  );
}
