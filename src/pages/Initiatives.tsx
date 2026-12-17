// New initiative: choose a solution, what the design starts from, a name and an owner. The list of
// initiatives lives on the Solutions page.
import { LIVE_SOLUTION_ID } from '../../shared/demoLive.ts';
import { startFromArchitecture } from '../../shared/rules/architecture.ts';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { useApp } from '../state.tsx';
import { newId } from '../view.ts';
import { newInitiative, type Solution } from '../../shared/model.ts';
import { copyInitiative, copySummary } from '../../shared/rules/copy.ts';
import { STATUS_WORDS, architectureSources, bySector, nameTaken, solutionMatches, suggestedName } from '../../shared/lists.ts';

type Start = 'empty' | 'arch' | 'copy';
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function NewInitiative() {
  const { solutions: allSolutions, initiatives, taxonomy, saveInitiative } = useApp();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  // Archived solutions cannot take a new initiative.
  // The full demo's own solution is not offered here while its profile is still empty.
  const solutions = allSolutions.filter(s => !s.data.archived && !(s.id === LIVE_SOLUTION_ID && !s.data.name.trim()));
  const asked = params.get('solution');
  const askedArchived = !!asked && allSolutions.some(s => s.id === asked && s.data.archived);
  const [fromId, setFromId] = useState(params.get('from') ?? '');
  const from = initiatives.find(r => r.id === fromId);
  const [solutionId, setSolutionId] = useState(asked ?? '');
  // Until the designer picks, the start follows the solution: its approved architecture when it has one.
  const [picked, setPicked] = useState<Start | null>(params.get('from') ? 'copy' : null);
  const [archId, setArchId] = useState('');
  const [q, setQ] = useState('');
  const [name, setName] = useState('');
  const [owner, setOwner] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  // The page can be opened directly, before the lists have loaded, so nothing here is fixed at the first render.
  const chosen = solutions.find(s => s.id === (solutionId || from?.data.solutionId)) ?? (solutions.length === 1 ? solutions[0] : undefined);
  // Arriving from a solution's own button shows that solution alone until the designer asks for the list.
  const [asksList, setListOpen] = useState(false);
  const listOpen = asksList || !(asked && chosen?.id === asked);

  const sources = chosen ? architectureSources(initiatives, chosen.id) : [];
  const source = sources.find(s => s.id === archId) ?? sources[0];
  const sourceRow = source && initiatives.find(r => r.id === source.id);
  const auto: Start = sources[0]?.approved ? 'arch' : 'empty';
  const want = picked ?? auto;
  const start: Start = want === 'arch' && !source ? 'empty' : want;

  const allNames = initiatives.map(r => r.data.name);
  const suggestion = chosen ? suggestedName(chosen.data.name, initiatives.filter(r => r.data.solutionId === chosen.id).map(r => r.data.name), allNames) : '';
  const finalName = name.trim() || suggestion;
  const duplicate = nameTaken(name, allNames);
  const needCopy = start === 'copy' && !from;

  const needle = q.trim();
  const groups = bySector(solutions.filter(s => solutionMatches(s.data, needle) || s.id === chosen?.id).map(s => s.data));
  const shownCount = groups.reduce((n, g) => n + g.items.length, 0);
  const countOf = (id: string) => initiatives.filter(r => r.data.solutionId === id).length;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!chosen || !finalName || duplicate || needCopy) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.new-init [role="alert"]')?.scrollIntoView({ block: 'center' }));
      return;
    }
    setBusy(true);
    // A copy keeps the framework version its levels were written against.
    const init = start === 'copy' && from ? copyInitiative(from.data, newId('init'), finalName, chosen.data, from.data.taxonomyVersion) : newInitiative(newId('init'), finalName, chosen.id, taxonomy.version);
    if (start === 'arch' && sourceRow) startFromArchitecture(init, sourceRow.data, newId);
    init.owner = owner.trim();
    // A design started on a demonstration solution belongs to the demonstration set, so a reset removes it.
    if (chosen.data.demo) init.demo = true; else delete init.demo;
    const ok = await saveInitiative(init, null);
    setBusy(false);
    if (ok) navigate(`/i/${init.id}`);
  }

  const card = (s: Solution) => (
    <label className="choice sol-choice" key={s.id}>
      <input type="radio" name="solution" value={s.id} checked={chosen?.id === s.id} onChange={() => { setSolutionId(s.id); setArchId(''); }} />
      <span className="sol-choice-body">
        <span className="sol-choice-top"><b>{s.name}</b>
          <span className={s.status === 'unknown' ? 'tag warn' : 'tag neutral'}>{STATUS_WORDS[s.status]}</span>
          {s.demo && <span className="tag demo"><Icon name="play" /> Demo</span>}
        </span>
        <span className="body-sm muted sol-choice-purpose">{s.purpose}</span>
        <span className="caption faint">{countOf(s.id) === 0 ? 'No initiative yet' : plural(countOf(s.id), 'initiative', 'initiatives')}</span>
      </span>
    </label>
  );

  // What the chosen start brings, and what it leaves empty.
  const brings: { copied: string[]; empty: string[] } = start === 'copy'
    ? (from ? (() => { const s = copySummary(from.data); return { copied: s.copied, empty: s.left }; })() : { copied: [], empty: [] })
    : start === 'arch' && source
      ? { copied: [plural(source.roles, 'role', 'roles'), `${plural(source.targets, 'target level', 'target levels')}, each to confirm`], empty: ['Tasks and change impacts', 'Current capability levels', 'Adoption cohorts and evidence', 'Objectives, activities and journeys'] }
      : { copied: [], empty: ['Tasks and change impacts', 'Roles and target levels', 'Current capability levels', 'Adoption cohorts and evidence', 'Objectives, activities and journeys'] };

  return (
    <Ready>
      <div className="wrap page new-init" style={{ maxWidth: 760 }}>
        <nav className="crumbs" aria-label="Breadcrumb"><Link to="/solutions">Initiatives</Link><span aria-hidden="true">/</span><span>New initiative</span></nav>
        <h1 className="heading-xl">Start an initiative</h1>
        <p className="muted" style={{ marginBlock: '8px 32px' }}>Choose the AI solution this design is for. Nothing is assumed about people: current levels and adoption needs always start empty.</p>
        {solutions.length === 0 ? (
          <div className="state"><Icon name="grid" /><h2 className="heading-sm">No AI solutions to choose from</h2>
            <p>{allSolutions.length ? 'Every solution is archived, so an initiative cannot be started. Put one back on the Initiatives page, or add a new one.' : 'No AI solution has been added, so an initiative cannot be started.'}</p>
            <div className="row"><Link className="btn btn-primary" to="/solutions?add=1"><Icon name="plus" /> Add an AI solution</Link>{allSolutions.length > 0 && <Link className="btn btn-outline" to="/solutions">See archived solutions</Link>}</div></div>
        ) : (
          <form className="stack" onSubmit={submit} noValidate>
            {askedArchived && <p className="alert warn" role="status"><Icon name="warn" /> <span>That solution is archived, so it cannot take a new initiative. Choose another, or put it back on the <Link to="/solutions">Initiatives page</Link>.</span></p>}
            <fieldset className="field">
              <legend>AI solution</legend>
              {!listOpen && chosen ? (
                <div className="stack-sm" style={{ marginBlockStart: 8 }}>
                  {card(chosen.data)}
                  {solutions.length > 1 && <div><button className="btn btn-outline btn-sm" type="button" onClick={() => setListOpen(true)}>Choose a different solution</button></div>}
                </div>
              ) : (
                <div className="stack-sm" style={{ marginBlockStart: 8 }}>
                  {solutions.length > 3 && (
                    <div className="field">
                      <label htmlFor="sol-q" className="sr-only">Search solutions</label>
                      <input className="input" id="sol-q" type="search" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} placeholder="Search by solution, sector or owner" />
                      <span className="sr-only" role="status">{needle ? `${shownCount} of ${solutions.length} solutions shown` : ''}</span>
                    </div>
                  )}
                  <div className={shownCount > 6 ? 'sol-pick scrolls' : 'sol-pick'} tabIndex={shownCount > 6 ? 0 : undefined} role={shownCount > 6 ? 'group' : undefined} aria-label={shownCount > 6 ? 'Solutions' : undefined}>
                    {groups.map(g => (
                      <div className="stack-sm" key={g.sector} role="group" aria-label={g.sector}>
                        {(groups.length > 1 || solutions.length > 3) && <span className="sol-sector">{g.sector} <span className="faint">({g.items.length})</span></span>}
                        {g.items.map(card)}
                      </div>
                    ))}
                    {needle && shownCount === (chosen ? 1 : 0) && <p className="body-sm muted">No other solution matches “{needle}”. <button className="link-btn" type="button" onClick={() => setQ('')}>Clear the search</button></p>}
                  </div>
                </div>
              )}
              {tried && !chosen && <p className="field-error" role="alert"><Icon name="error" /> Choose an AI solution.</p>}
              <p className="body-sm muted not-listed">My solution is not listed. <Link to="/solutions?add=1">Add a solution</Link></p>
            </fieldset>

            <fieldset className="field">
              <legend>Start from</legend>
              <div className="stack-sm" style={{ marginBlockStart: 8 }}>
                <label className="choice">
                  <input type="radio" name="start" value="empty" checked={start === 'empty'} onChange={() => setPicked('empty')} />
                  <span><b>An empty design</b><span className="body-sm muted" style={{ display: 'block' }}>Nothing is copied. Roles, target levels and everything else start empty.</span></span>
                </label>
                <div className={start === 'arch' ? 'choice-wrap on' : 'choice-wrap'}>
                  <label className={source ? 'choice' : 'choice off'}>
                    <input type="radio" name="start" value="arch" checked={start === 'arch'} disabled={!source} onChange={() => setPicked('arch')} aria-describedby="arch-why" />
                    <span><b>{!source || source.approved ? 'The approved capability architecture' : 'A capability architecture that is not approved'}</b>
                      <span className="body-sm muted" style={{ display: 'block' }} id="arch-why">{!chosen ? 'Choose a solution first.'
                        : !source ? 'Not available: no design on this solution has roles and target levels yet.'
                        : `The roles and their target levels from a design on this solution. Every level arrives to confirm.`}</span></span>
                  </label>
                  {start === 'arch' && source && (
                    <div className="choice-more">
                      {sources.length > 1 ? (
                        <div className="field">
                          <label htmlFor="arch-src">Take it from</label>
                          <select className="input" id="arch-src" value={source.id} onChange={e => setArchId(e.target.value)}>
                            {sources.map(s => <option key={s.id} value={s.id}>{s.name} ({s.status})</option>)}
                          </select>
                        </div>
                      ) : <p className="body-sm"><span className="faint">Taken from:</span> <b>{source.name}</b></p>}
                      <p className="row body-sm">
                        <span className={source.approved ? 'tag' : 'tag warn'}><Icon name={source.approved ? 'check' : 'warn'} /> {source.status}</span>
                        <span className="muted">{plural(source.roles, 'role', 'roles')} · {plural(source.targets, 'target level', 'target levels')}</span>
                        <Link to={`/i/${source.id}/steps/5`} target="_blank" rel="noreferrer">Look at it <span className="sr-only">(opens in a new tab)</span></Link>
                      </p>
                      {!source.approved && <p className="alert warn"><Icon name="warn" /> <span>This design has not been approved, so its roles and target levels are a draft. {sources.some(s => s.approved) ? 'An approved design is in the list.' : 'No design on this solution is approved yet.'}</span></p>}
                    </div>
                  )}
                </div>
                <div className={start === 'copy' ? 'choice-wrap on' : 'choice-wrap'}>
                  <label className={initiatives.length ? 'choice' : 'choice off'}>
                    <input type="radio" name="start" value="copy" checked={start === 'copy'} disabled={!initiatives.length} onChange={() => setPicked('copy')} aria-describedby="copy-why" />
                    <span><b>A copy of an existing design</b><span className="body-sm muted" style={{ display: 'block' }} id="copy-why">{initiatives.length ? 'Brings the whole design and leaves behind what was found out about people.' : 'Not available: there is no design to copy yet.'}</span></span>
                  </label>
                  {start === 'copy' && (
                    <div className="choice-more">
                      <div className="field">
                        <label htmlFor="from">Design to copy</label>
                        <select className="input" id="from" value={from ? fromId : ''} aria-invalid={tried && needCopy ? true : undefined}
                          onChange={e => { setFromId(e.target.value); const src = initiatives.find(r => r.id === e.target.value); if (src && !chosen && solutions.some(s => s.id === src.data.solutionId)) setSolutionId(src.data.solutionId); }}>
                          <option value="">Choose a design</option>
                          {(() => {
                            const here = initiatives.filter(r => r.data.solutionId === chosen?.id), other = initiatives.filter(r => r.data.solutionId !== chosen?.id);
                            const opt = (r: typeof initiatives[number]) => <option key={r.id} value={r.id}>{r.data.name}</option>;
                            return !chosen || !here.length ? other.map(opt) : <><optgroup label="On this solution">{here.map(opt)}</optgroup>{other.length > 0 && <optgroup label="On other solutions">{other.map(opt)}</optgroup>}</>;
                          })()}
                        </select>
                        {tried && needCopy && <p className="field-error" role="alert"><Icon name="error" /> Choose the design to copy, or pick another start.</p>}
                      </div>
                      {from && chosen && from.data.solutionId !== chosen.id && <p className="body-sm muted"><Icon name="info" /> This design was made for another solution. Check that its tasks and roles fit this one.</p>}
                    </div>
                  )}
                </div>
              </div>
              {!(start === 'copy' && !from) && (
                <div className="copy-note" role="status" aria-label="What this start brings">
                  <div><b><Icon name="copy" /> Copied</b>{brings.copied.length ? <ul className="body-sm">{brings.copied.map(x => <li key={x}>{x}</li>)}</ul> : <p className="body-sm">{start === 'copy' ? 'That design is empty.' : 'Nothing.'}</p>}</div>
                  <div><b><Icon name="circle" /> {start === 'copy' ? 'Not copied' : 'Starts empty'}</b><ul className="body-sm">{brings.empty.map(x => <li key={x}>{x}</li>)}</ul></div>
                </div>
              )}
            </fieldset>

            <div className="field">
              <label htmlFor="name">Initiative name</label>
              <input className="input" id="name" value={name} onChange={e => setName(e.target.value)} maxLength={160} placeholder={suggestion} aria-describedby="name-hint" aria-invalid={duplicate ? true : undefined} />
              <span className="hint" id="name-hint">Leave it empty to use the suggested name{suggestion ? `: “${suggestion}”.` : '.'}</span>
              {duplicate && <p className="field-error" role="alert"><Icon name="error" /> Another initiative already has this name. Change it so the two can be told apart.</p>}
            </div>
            <div className="field">
              <label htmlFor="owner">Initiative owner <span className="faint">(optional)</span></label>
              <input className="input" id="owner" value={owner} onChange={e => setOwner(e.target.value)} maxLength={120} autoComplete="off" aria-describedby="owner-hint" />
              <span className="hint" id="owner-hint">The role or team that leads this design, for example “Capability lead, licensing”. It is shown in the lists and can be changed in the first step.</span>
            </div>
            <p className="next-note body-sm"><Icon name="arrow" /> <span><b>What happens next.</b> The design opens at the first step that needs work, usually “Business process and value”. The solution profile is already filled in. Nothing is published or sent to anyone.</span></p>
            <div className="row">
              <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create initiative'}</button>
              <Link className="btn btn-outline" to="/solutions">Cancel</Link>
            </div>
          </form>
        )}
      </div>
    </Ready>
  );
}
