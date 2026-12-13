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
import { StandardView } from '../components/Standards.tsx';
import { GuideHead, GuideStatus, OnThisPage, ScrollTabs, useHashTarget } from '../components/GuideParts.tsx';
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
        <div className="wrap">
          <ScrollTabs label="Guides" className="fd-tabs" active={tab}>
            {TABS.map(t => <Link key={t.id} to={t.id === 'overview' ? '/foundations' : `/foundations/${t.id}`} aria-current={t.id === tab ? 'page' : undefined}><Icon name={t.icon} /> {t.label}</Link>)}
          </ScrollTabs>
        </div>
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

type Chip = { label: string; to: string };
type Card = { to: string; icon: IconName; kicker: string; title: string; text: string; chips: Chip[]; chipsLabel: string; scope: string; cta: string };

function Overview() {
  const { taxonomy, userTypes, adoption, standards } = useApp();
  const domains = taxonomy.domains.filter(d => !d.retired);
  const ideas: Card[] = [
    { to: '/foundations/framework', icon: 'layers', kicker: 'What people need to be able to do', title: 'Capability framework',
      text: `${domains.length} capability domains, each at ${taxonomy.levels.length} proficiency levels. Every level is written as behaviours you could see at work.`,
      chips: taxonomy.levels.map((l, i) => ({ label: `${i + 1}. ${l.name}`, to: `/foundations/framework#level-${l.id}` })), chipsLabel: 'Levels',
      scope: `Version ${taxonomy.version} · one framework for the whole ministry`, cta: 'Read about the capability framework' },
    { to: '/foundations/user-types', icon: 'people', kicker: 'How a person uses the solution', title: 'User types',
      text: 'A user type says what someone does with an AI solution. It gives a role its starting level on each domain.',
      chips: userTypes.map(u => ({ label: u.name, to: `/foundations/user-types#type-${u.id}` })), chipsLabel: 'User types',
      scope: 'One list for the whole ministry', cta: 'Read about user types' },
    { to: '/foundations/personas', icon: 'life', kicker: 'How a person is meeting the change', title: 'Adoption personas',
      text: 'A persona says what support someone needs to adopt the solution. It comes from evidence, never from a job title.',
      chips: SEGMENT_IDS.map(s => ({ label: adoption.personas[s].name, to: `/foundations/personas#persona-${s}` })), chipsLabel: 'Personas',
      scope: `Version ${adoption.version} · one set for the whole ministry`, cta: 'Read about adoption personas' }
  ];
  const more: Card[] = [
    { to: '/foundations/standards', icon: 'book', kicker: 'How each part must be built', title: 'Delivery standards',
      text: 'How each learning mode and each persona\'s support must be developed, implemented and accepted. A handoff package carries the ones its design uses.',
      chips: [{ label: `${MODALITIES.length} learning modes`, to: '/foundations/standards#std-modes' }, { label: `${SEGMENT_IDS.length} support tracks`, to: '/foundations/standards#std-tracks' }], chipsLabel: 'Standards',
      scope: `Version ${standards.version} · ${standards.confirmed ? 'confirmed by the ministry' : 'starter set, not yet confirmed'}`, cta: 'Read the delivery standards' },
    { to: '/foundations/studio', icon: 'help', kicker: 'How to use the tool', title: 'How the studio works',
      text: 'The ideas the studio is built on, the flow of an initiative from the AI solution to the handoff, and how to use it with a keyboard.',
      chips: [{ label: 'The ideas', to: '/foundations/studio#h-ideas' }, { label: 'The flow', to: '/foundations/studio#h-steps' }, { label: 'Using the keyboard', to: '/foundations/studio#h-keys' }], chipsLabel: 'Sections',
      scope: 'A guide to this build', cta: 'Read how the studio works' }
  ];
  const card = (c: Card, i: number) => (
    <article className="card fd-card" key={c.title} data-reveal style={{ '--i': i } as React.CSSProperties}>
      <span className="help-icon"><Icon name={c.icon} /></span>
      <span className="caption faint">{c.kicker}</span>
      <h2 className="heading-md">{c.title}</h2>
      <p className="body-sm muted">{c.text}</p>
      <ul className="fd-chips" aria-label={`${c.chipsLabel}: open one on its page`}>{c.chips.map(x => <li key={x.to}><Link to={x.to}>{x.label}</Link></li>)}</ul>
      <p className="caption faint">{c.scope}</p>
      <Link className="btn btn-outline btn-sm" to={c.to}>{c.cta} <Icon name="arrow" flip /></Link>
    </article>
  );
  return (
    <div className="wrap page fd">
      <div className="page-head"><div><h1 className="heading-xl">Guides</h1><p className="muted">Three ideas carry every design in the studio. They answer three different questions about a person and are never worked out from one another. Two more guides cover how a design must be delivered and how the studio works.</p></div></div>
      <div className="fd-cards three">{ideas.map(card)}</div>
      <div className="fd-cards two">{more.map((c, i) => card(c, i + 3))}</div>
      <section className="card stack-sm" aria-labelledby="fd-fit">
        <h2 className="heading-md" id="fd-fit">How they fit together in a design</h2>
        <ol className="fd-steps">
          <li><b>The role and its tasks set the target.</b> A role is given a user type, which proposes a level on each capability domain. The role's own tasks decide, and a person confirms every level.</li>
          <li><b>Evidence sets the gap.</b> A current level is recorded only from evidence. With none, it stays Unknown and is never treated as the lowest level.</li>
          <li><b>The gap shapes the journey.</b> One journey per role, built to close the gap between the current and the target level.</li>
          <li><b>Personas shape the support, never the path.</b> Each persona can get its own support beside the journey. It cannot remove a mandatory item, change an assessment or change a target.</li>
        </ol>
        <p className="body-sm muted">Once a design chooses its learning modes and support tracks, the <Link to="/foundations/standards">delivery standards</Link> say how each must be built, delivered and accepted.</p>
        <p className="body-sm muted">The framework, user types, personas and standards are edited in <Link to="/settings">Settings</Link>. Inside an initiative, each can be opened in a side panel at the step that uses it.</p>
      </section>
    </div>
  );
}

function UserTypes() {
  const { userTypes, taxonomy } = useApp();
  const target = useHashTarget();
  const domains = taxonomy.domains.filter(d => !d.retired);
  const levelOf = (v: string | undefined) => v === 'excluded' ? { name: 'Not required', n: 0 } : v ? { name: taxonomy.levels.find(l => l.id === v)?.name ?? v, n: taxonomy.levels.findIndex(l => l.id === v) + 1 } : { name: 'Not set', n: 0 };
  return (
    <div className="wrap page fd">
      <GuideHead title="User types" edit="/settings/user-types"
        lead="The ways people use an AI solution. A type means the same thing on every solution. The levels below are what the ministry expects of each type in general."
        status={<GuideStatus version={null} state="working definitions" scope="One list for the whole ministry. Saved without version history." />} />
      {userTypes.length === 0 ? (
        <div className="state"><Icon name="people" /><h2 className="heading-sm">No user types yet</h2><p>The list is empty. Add user types in Settings.</p><Link className="btn btn-primary" to="/settings/user-types">Open Settings</Link></div>
      ) : (
        <div className="stack">
          {userTypes.length > 3 && <OnThisPage className="inline" items={userTypes.map(t => ({ id: `type-${t.id}`, label: t.name }))} />}
          {userTypes.map(t => {
            return (
              <article className={target === `type-${t.id}` ? 'card stack-sm guide-target is-target' : 'card stack-sm guide-target'} key={t.id} id={`type-${t.id}`} aria-labelledby={`fdu-${t.id}`}>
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
  const target = useHashTarget();
  const group = (id: string, title: string, lead: string, items: { key: string; name: string; standard: Parameters<typeof StandardView>[0]['standard'] }[]) => (
    <section className="stack guide-target" id={id} aria-labelledby={`${id}-h`}>
      <div><h2 className="heading-md" id={`${id}-h`}>{title}</h2><p className="muted body-sm">{lead}</p></div>
      {items.map(x => (
        <details className={target === `std-${x.key}` ? 'card std guide-target is-target' : 'card std guide-target'} key={x.key} id={`std-${x.key}`}>
          <summary><h3 className="heading-sm">{x.name}</h3><Icon name="chevron" /></summary>
          <StandardView standard={x.standard} />
        </details>
      ))}
    </section>
  );
  return (
    <div className="wrap page fd">
      <GuideHead title="Delivery standards" edit="/settings/standards"
        lead="How each learning mode and each persona's support must be developed, implemented and accepted. They apply to every initiative. A handoff package carries the ones its design uses."
        status={<GuideStatus version={standards.version} warn={!standards.confirmed} state={standards.confirmed ? 'confirmed by the ministry' : 'starter set, not yet confirmed by the ministry'} scope="One set for the whole ministry" />} />
      <div className="stack">
        <OnThisPage className="inline" items={[{ id: 'std-modes', label: `Learning modes (${MODALITIES.length})` }, { id: 'std-tracks', label: `Support tracks (${SEGMENT_IDS.length})` }, { id: 'std-exceptions', label: 'When a design cannot follow a standard' }]} />
        {!standards.confirmed && <div className="alert info" role="note"><Icon name="info" /><div><b>A starter set</b>These standards are drawn from common practice in learning design, to give the ministry something to react to. They are not ministry policy until they are confirmed in Settings.</div></div>}
        {group('std-modes', 'Learning modes', 'One standard for each way of learning a design can choose.', MODALITIES.map(m => ({ key: m, name: MODALITY_NAMES[m], standard: standards.modes[m] })))}
        {group('std-tracks', 'Support tracks', 'One standard for the support given to each adoption persona.', SEGMENT_IDS.map(x => ({ key: x, name: adoption.personas[x].name, standard: standards.tracks[x] })))}
        <div className="alert info guide-target" role="note" id="std-exceptions"><Icon name="info" /><div><b>When a design cannot follow a standard</b>The initiative records the exception and the reason on its Handoff page, and the package carries it beside the standard.</div></div>
      </div>
    </div>
  );
}
