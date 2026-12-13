// Settings for the ministry-wide user types. A type's name and meaning are set once here and used
// by every solution; each solution then sets its own levels for the types it uses.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { Select, Text } from './Form.tsx';
type Opt = readonly [string, string];
import { useApp } from '../state.tsx';
import { newId } from '../view.ts';
import { solutionsUsing, userTypesProblem, type StandardUserType } from '../../shared/userTypes.ts';

export function UserTypeSettings() {
  const { userTypes, saveUserTypes, solutions, taxonomy } = useApp();
  const [types, setTypes] = useState(userTypes);
  const [said, setSaid] = useState('');
  const domains = taxonomy.domains.filter(d => !d.retired);
  const levelOpts: Opt[] = [['', 'No starting level'], ...taxonomy.levels.map(l => [l.id, l.name] as Opt), ['excluded', 'Not required']];
  const tidy = useMemo(() => types.map(t => ({ ...t, name: t.name.trim(), description: t.description.trim(), milestones: t.milestones.map(m => m.trim()).filter(Boolean) })), [types]);
  const dirty = JSON.stringify(tidy) !== JSON.stringify(userTypes);
  const problem = dirty ? userTypesProblem({ types: tidy }) : null;
  const set = (id: string, change: (t: StandardUserType) => void) => { setSaid(''); setTypes(list => list.map(t => { if (t.id !== id) return t; const c = structuredClone(t); change(c); return c; })); };
  const all = solutions.map(s => s.data);
  const save = async () => { if (await saveUserTypes(tidy)) { setTypes(tidy); setSaid('User types saved. Solutions that use a renamed type now show the new name.'); } };

  return (
    <section className="card stack" aria-labelledby="ut-h" id="user-types">
      <div>
        <h2 className="heading-sm" id="ut-h">User types</h2>
        <p className="body-sm muted">The ways people use an AI solution. This one list is used by every solution, so a type means the same thing everywhere. Each solution chooses the types that apply and sets its own levels for them; the levels here are only where a solution starts. Shown on the <Link to="/foundations/user-types">Foundations</Link> page.</p>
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
      {problem && <div className="alert warn" role="alert"><Icon name="warn" /><div><b>Not ready to save</b>{problem}</div></div>}
      <div className="row">
        <button className="btn btn-primary" type="button" disabled={!dirty || !!problem} onClick={save}><Icon name="check" /> Save user types</button>
        {dirty && <button className="btn btn-outline" type="button" onClick={() => { setTypes(userTypes); setSaid('Changes discarded.'); }}>Discard changes to user types</button>}
        {!dirty && !said && <span className="body-sm faint">No unsaved changes.</span>}
        {said && <span className="body-sm" role="status">{said}</span>}
      </div>
    </section>
  );
}
