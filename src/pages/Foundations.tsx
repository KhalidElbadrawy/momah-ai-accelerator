// Foundations: the ground a designer needs before designing. The capability framework and its
// proficiency levels, the user types, the adoption personas, and how the studio works. Read-only;
// the three lists are edited in Settings. The delivery standards are read here too.
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { Icon, type IconName } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Stairs } from '../components/Architecture.tsx';
import { useApp } from '../state.tsx';
import { MODALITIES, SEGMENT_IDS } from '../../shared/model.ts';
import { MODALITY_NAMES } from '../../shared/names.ts';
import { StandardView, StandardsStatus } from '../components/Standards.tsx';
import { Framework } from './Framework.tsx';
import { Personas } from './Personas.tsx';
import { HelpPage } from './Help.tsx';

const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'framework', label: 'Capability framework', icon: 'layers' },
  { id: 'user-types', label: 'User types', icon: 'people' },
  { id: 'personas', label: 'Adoption personas', icon: 'life' },
  { id: 'standards', label: 'Delivery standards', icon: 'book' },
  { id: 'studio', label: 'How the studio works', icon: 'help' }
];

// Old addresses keep working, and keep the part after # (the pulse survey, a persona).
export function ToFoundations({ tab }: { tab: string }) {
  const { hash } = useLocation();
  return <Navigate to={`/foundations/${tab}${hash}`} replace />;
}

export function FoundationsPage() {
  const { tab = 'overview' } = useParams();
  if (!TABS.some(t => t.id === tab)) return <Navigate to="/foundations" replace />;
  return (
    <Ready>
      <div className="fd-bar">
        <nav className="wrap" aria-label="Foundations">
          {TABS.map(t => <Link key={t.id} to={t.id === 'overview' ? '/foundations' : `/foundations/${t.id}`} aria-current={t.id === tab ? 'page' : undefined}><Icon name={t.icon} /> {t.label}</Link>)}
        </nav>
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'framework' && <Framework />}
      {tab === 'user-types' && <UserTypes />}
      {tab === 'personas' && <Personas />}
      {tab === 'standards' && <Standards />}
      {tab === 'studio' && <HelpPage />}
    </Ready>
  );
}

function Overview() {
  const { taxonomy, userTypes, adoption } = useApp();
  const domains = taxonomy.domains.filter(d => !d.retired);
  const cards: { to: string; icon: IconName; kicker: string; title: string; text: string; list: string[]; scope: string }[] = [
    { to: '/foundations/framework', icon: 'layers', kicker: 'What people need to be able to do', title: 'Capability framework',
      text: `${domains.length} capability domains, each at ${taxonomy.levels.length} proficiency levels. Every level is written as behaviours you could see at work.`,
      list: taxonomy.levels.map((l, i) => `${i + 1}. ${l.name}`), scope: 'One framework for the whole ministry' },
    { to: '/foundations/user-types', icon: 'people', kicker: 'How a person uses the solution', title: 'User types',
      text: 'A user type says what someone does with an AI solution. It gives a role its starting level on each domain.',
      list: userTypes.map(u => u.name), scope: 'One list for the whole ministry' },
    { to: '/foundations/personas', icon: 'life', kicker: 'How a person is meeting the change', title: 'Adoption personas',
      text: 'A persona says what support someone needs to adopt the solution. It comes from evidence, never from a job title.',
      list: SEGMENT_IDS.map(s => adoption.personas[s].name), scope: 'One set for the whole ministry' }
  ];
  return (
    <div className="wrap page fd">
      <div className="page-head"><div><h1 className="heading-xl">Foundations</h1><p className="muted">Three ideas carry every design in the studio. They answer three different questions about a person and are never worked out from one another.</p></div></div>
      <div className="fd-cards">
        {cards.map((c, i) => (
          <article className="card fd-card" key={c.title} data-reveal style={{ '--i': i } as React.CSSProperties}>
            <span className="help-icon"><Icon name={c.icon} /></span>
            <span className="caption faint">{c.kicker}</span>
            <h2 className="heading-md">{c.title}</h2>
            <p className="body-sm muted">{c.text}</p>
            <ul className="fd-chips">{c.list.map(x => <li key={x}>{x}</li>)}</ul>
            <p className="caption faint">{c.scope}</p>
            <Link className="btn btn-outline btn-sm" to={c.to}>Read about {c.title.toLowerCase()} <Icon name="arrow" flip /></Link>
          </article>
        ))}
      </div>
      <section className="card stack-sm" aria-labelledby="fd-fit">
        <h2 className="heading-md" id="fd-fit">How they fit together in a design</h2>
        <ol className="fd-steps">
          <li><b>The role and its tasks set the target.</b> A role is given a user type, which proposes a level on each capability domain. The role's own tasks decide, and a person confirms every level.</li>
          <li><b>Evidence sets the gap.</b> A current level is recorded only from evidence. With none, it stays Unknown and is never treated as the lowest level.</li>
          <li><b>The gap shapes the journey.</b> One journey per role, built to close the gap between the current and the target level.</li>
          <li><b>Personas shape the support, never the path.</b> Each persona can get its own support beside the journey. It cannot remove a mandatory item, change an assessment or change a target.</li>
        </ol>
        <p className="body-sm muted">Once a design chooses its learning modes and support tracks, the <Link to="/foundations/standards">delivery standards</Link> say how each must be built, delivered and accepted.</p>
        <p className="body-sm muted">All three are edited in <Link to="/settings">Settings</Link>. Inside an initiative, each can be opened in a side panel at the step that uses it.</p>
      </section>
    </div>
  );
}

function UserTypes() {
  const { userTypes, taxonomy } = useApp();
  const domains = taxonomy.domains.filter(d => !d.retired);
  const levelOf = (v: string | undefined) => v === 'excluded' ? { name: 'Not required', n: 0 } : v ? { name: taxonomy.levels.find(l => l.id === v)?.name ?? v, n: taxonomy.levels.findIndex(l => l.id === v) + 1 } : { name: 'Not set', n: 0 };
  return (
    <div className="wrap page fd">
      <div className="page-head">
        <div><h1 className="heading-xl">User types</h1><p className="muted">The ways people use an AI solution. A type means the same thing on every solution. The levels below are what the ministry expects of each type in general.</p></div>
        <Link className="btn btn-outline" to="/settings#user-types"><Icon name="settings" /> Edit in Settings</Link>
      </div>
      {userTypes.length === 0 ? (
        <div className="state"><Icon name="people" /><h2 className="heading-sm">No user types yet</h2><p>The list is empty. Add user types in Settings.</p><Link className="btn btn-primary" to="/settings#user-types">Open Settings</Link></div>
      ) : (
        <div className="stack">
          {userTypes.map(t => {
            return (
              <article className="card stack-sm" key={t.id} aria-labelledby={`fdu-${t.id}`}>
                <div><h2 className="heading-md" id={`fdu-${t.id}`}>{t.name}</h2><p className="muted">{t.description || 'No description yet.'}</p></div>
                <div className="table-scroll" tabIndex={0} role="region" aria-label={`Levels for ${t.name}`}>
                  <table className="list fd-levels">
                    <thead><tr><th scope="col"><span className="sr-only">Row</span></th>{domains.map(d => <th scope="col" key={d.id}>{d.name}</th>)}</tr></thead>
                    <tbody>
                      <tr><th scope="row">Level expected</th>{domains.map(d => { const l = levelOf(t.defaults[d.id]); return <td key={d.id}>{l.n > 0 && <Stairs value={l.n} />}<span>{l.name}</span></td>; })}</tr>
                    </tbody>
                  </table>
                </div>
                {t.milestones.length > 0 && <p className="body-sm muted"><b>Starting journey outline:</b> {t.milestones.join(' → ')}</p>}
              </article>
            );
          })}
          <div className="alert info" role="note"><Icon name="info" /><div><b>A user type proposes, the tasks decide</b>These levels are where a role starts. A solution can adjust them on its own profile. In “Capability architecture” every level arrives to confirm, and the role's own tasks can raise or lower it.</div></div>
        </div>
      )}
    </div>
  );
}

function Standards() {
  const { standards, adoption } = useApp();
  const group = (title: string, lead: string, items: { key: string; name: string; standard: Parameters<typeof StandardView>[0]['standard'] }[]) => (
    <section className="stack" aria-label={title}>
      <div><h2 className="heading-md">{title}</h2><p className="muted body-sm">{lead}</p></div>
      {items.map(x => (
        <details className="card std" key={x.key}>
          <summary><h3 className="heading-sm">{x.name}</h3><Icon name="chevron" /></summary>
          <StandardView standard={x.standard} />
        </details>
      ))}
    </section>
  );
  return (
    <div className="wrap page fd">
      <div className="page-head">
        <div><h1 className="heading-xl">Delivery standards</h1><p className="muted">How each learning mode and each persona's support must be developed, implemented and accepted. They apply to every initiative. A handoff package carries the ones its design uses.</p></div>
        <Link className="btn btn-outline" to="/settings#standards"><Icon name="settings" /> Edit in Settings</Link>
      </div>
      <div className="stack">
      <div className="row"><StandardsStatus rec={standards} /></div>
      {!standards.confirmed && <div className="alert info" role="note"><Icon name="info" /><div><b>A starter set</b>These standards are drawn from common practice in learning design, to give the ministry something to react to. They are not ministry policy until they are confirmed in Settings.</div></div>}
        {group('Learning modes', 'One standard for each way of learning a design can choose.', MODALITIES.map(m => ({ key: m, name: MODALITY_NAMES[m], standard: standards.modes[m] })))}
        {group('Support tracks', 'One standard for the support given to each adoption persona.', SEGMENT_IDS.map(x => ({ key: x, name: adoption.personas[x].name, standard: standards.tracks[x] })))}
      <div className="alert info" role="note"><Icon name="info" /><div><b>When a design cannot follow a standard</b>The initiative records the exception and the reason on its Handoff page, and the package carries it beside the standard.</div></div>
      </div>
    </div>
  );
}
