// The foundations, read without leaving the step: a button that opens the capability framework,
// the adoption personas or the user types in a side panel. Read-only.
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Drawer } from './Form.tsx';
import { Icon } from './Icon.tsx';
import { useApp } from '../state.tsx';
import { SEGMENT_IDS, type SegmentId, type Solution } from '../../shared/model.ts';
import { Framework } from '../pages/Framework.tsx';

type Kind = 'framework' | 'personas' | 'userTypes';
const TITLE: Record<Kind, string> = { framework: 'Capability framework', personas: 'Adoption personas', userTypes: 'User types' };
const PAGE: Record<Kind, string> = { framework: '/foundations/framework', personas: '/foundations/personas', userTypes: '/foundations/user-types' };

export function RefButton({ kind, children, persona, solution, className = 'link-btn' }: { kind: Kind; children: ReactNode; persona?: SegmentId; solution?: Solution | null; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} type="button" onClick={() => setOpen(true)}>{children}</button>
      <Drawer open={open} wide={kind === 'framework'} kicker="Foundations · read only" title={TITLE[kind]} onClose={() => setOpen(false)}
        footer={<Link className="btn btn-outline btn-sm" to={PAGE[kind]} target="_blank" rel="noopener">Open the full page in a new tab <Icon name="arrow" flip /></Link>}>
        {open && (kind === 'framework' ? <Framework embedded /> : kind === 'personas' ? <PersonaList only={persona} /> : <TypeList solution={solution} />)}
      </Drawer>
    </>
  );
}

function PersonaList({ only }: { only?: SegmentId }) {
  const { adoption } = useApp();
  const [all, setAll] = useState(!only);
  return (
    <>
      <p className="body-sm muted">A persona describes the support a person needs to adopt the solution. It comes from evidence or the change team's assessment, never from a job title, and it never changes a capability target.</p>
      {SEGMENT_IDS.filter(s => all || s === only).map(s => { const p = adoption.personas[s]; return (
        <section className="ref-item" key={s} aria-label={p.name}>
          <h3 className="heading-xs">{p.name}</h3>
          <p className="body-sm muted">{p.tagline}</p>
          <p className="body-sm">{p.who}</p>
          <div className="ref-two">
            <div><b className="label">What helps</b><ul>{p.helps.map(x => <li key={x}>{x}</li>)}</ul></div>
            <div><b className="label">What backfires</b><ul>{p.backfires.map(x => <li key={x}>{x}</li>)}</ul></div>
          </div>
        </section>
      ); })}
      {!all && <div><button className="btn btn-outline btn-sm" type="button" onClick={() => setAll(true)}>Show all four personas</button></div>}
    </>
  );
}

function TypeList({ solution }: { solution?: Solution | null }) {
  const { userTypes, taxonomy } = useApp();
  const domains = taxonomy.domains.filter(d => !d.retired);
  const name = (v: string | undefined) => v === 'excluded' ? 'Not required' : v ? taxonomy.levels.find(l => l.id === v)?.name ?? v : 'Not set';
  const mine = solution?.userTypes ?? [];
  const list = mine.length ? mine : userTypes;
  return (
    <>
      <p className="body-sm muted">A user type says what someone does with an AI solution, and means the same on every solution. {mine.length ? `These are the types chosen for ${solution!.name}, with the levels set on it.` : 'These are the ministry\'s starting levels; a solution sets its own.'} The levels are where a role starts: its own tasks decide, and a person confirms each one.</p>
      {list.map(u => (
        <section className="ref-item" key={u.id} aria-label={u.name}>
          <h3 className="heading-xs">{u.name}</h3>
          <p className="body-sm muted">{u.description}</p>
          <dl className="ref-levels">{domains.map(d => <div key={d.id}><dt>{d.name}</dt><dd>{name(u.defaults[d.id])}</dd></div>)}</dl>
        </section>
      ))}
    </>
  );
}
