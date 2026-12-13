// Adoption needs: the persona mix of each cohort, as the change team found it, and the rule the
// learning platform will follow to place each learner. Kept apart from capability: nothing here
// changes a capability target, and the studio never places a named person.
import { RefButton } from '../components/Reference.tsx';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Select, Text } from '../components/Form.tsx';
import { MixBar, MixEditor, sourceLine } from '../components/Adoption.tsx';
import { ChangeStudio, ExportButton, ImportButton } from '../components/Import.tsx';
import { useApp } from '../state.tsx';
import { newId } from '../view.ts';
import type { ReactNode } from 'react';
import { CONFIDENCE, Records, type Ctx, type NeedsApi, type Opt } from './StepEditors.tsx';
import type { AdoptionCohort, Confidence } from '../../shared/model.ts';
import { DEFAULT_ASSIGNMENT, assignmentStatements, hasMix, mixProblem, roleMix } from '../../shared/adoption.ts';

export function AdoptionStep({ ctx, needs }: { ctx: Ctx; needs?: (api: NeedsApi) => ReactNode }) {
  const { init, update } = ctx;
  const { adoption } = useApp();
  const roleOpts: Opt[] = init.roles.map(r => [r.id, r.name || 'Unnamed role']);
  const roleName = (id: string) => roleOpts.find(o => o[0] === id)?.[1] ?? 'Role removed';
  const assessed = (c: AdoptionCohort) => hasMix(c) || c.segment !== 'unassessed';
  const a = { ...DEFAULT_ASSIGNMENT, ...init.assignment };
  const setA = (k: keyof typeof a, v: string) => update(d => { d.assignment = { ...DEFAULT_ASSIGNMENT, ...d.assignment, [k]: v }; });
  return (
    <>
      <Records<AdoptionCohort> ctx={ctx} kind="cohort" list="cohorts" noun="adoption cohort" icon="people" needs={needs} above={<ChangeStudio ctx={ctx} />} tools={init.roles.length > 0 && <><ImportButton ctx={ctx} kind="cohorts" /><ExportButton ctx={ctx} kind="cohorts" /></>}
        blocked={init.roles.length > 0 ? undefined : 'Add a role in “Affected roles” first.'}
        intro={<div className="alert info" role="note"><Icon name="info" /><div><b>Adoption needs are kept apart from capability</b>A persona describes the support people need to adopt the solution. The mix of personas in a cohort comes from the change team's evidence, never from a job title, and it never changes a capability target. Not assessed is a valid answer. <RefButton kind="personas">Meet the four personas</RefButton></div></div>}
        empty="Record one adoption cohort for each role. If the cohort has not been assessed yet, leave the mix empty."
        make={() => ({ id: newId('co'), roleId: init.roles[0].id, name: '', segment: 'unassessed', evidence: '', confidence: null, supportNeed: '' })}
        card={c => ({
          title: c.name.trim() || 'Unnamed cohort', sub: [roleName(c.roleId), hasMix(c) ? sourceLine(c) : ''].filter(Boolean).join(' · '),
          tags: <>
            {hasMix(c) && !mixProblem(c.mix) ? <MixBar mix={c.mix} model={adoption} compact /> : <span className={`tag ${c.segment === 'unassessed' ? 'neutral' : 'info'}`}>{c.segment === 'unassessed' ? 'Not assessed' : `Mostly ${adoption.personas[c.segment].name}`}</span>}
            {mixProblem(c.mix) && <span className="tag warn"><Icon name="warn" /> Mix does not add up</span>}
            {assessed(c) && !c.evidence.trim() && <span className="tag warn"><Icon name="warn" /> Evidence missing</span>}
          </>
        })}
        form={(c, set) => <>
          <Text label="Cohort name" required value={c.name} onChange={v => set(x => { x.name = v; })} />
          <Select label="Role" value={c.roleId} options={roleOpts} onChange={v => set(x => { x.roleId = v; })} />
          <MixEditor cohort={c} set={set} model={adoption} />
          <Text label="Evidence" hint="The survey, interviews or observed behaviour behind the mix. Required once a mix is entered." multiline value={c.evidence} onChange={v => set(x => { x.evidence = v; })} error={assessed(c) && !c.evidence.trim() ? 'A persona mix needs the evidence behind it.' : undefined} />
          <Select label="Confidence" value={c.confidence ?? ''} options={[['', 'Not stated'], ...CONFIDENCE]} onChange={v => set(x => { x.confidence = (v || null) as Confidence | null; })} />
          <Text label="Support needed" hint="Feeds coaching and reinforcement in “Adoption reinforcement”." multiline rows={2} value={c.supportNeed} onChange={v => set(x => { x.supportNeed = v; })} />
        </>} />

      {init.roles.length > 0 && (
        <section className="card assign" aria-labelledby="assign-h">
          <div className="assign-head">
            <div>
              <span className="kicker">Requirement for the learning platform</span>
              <h2 className="heading-sm" id="assign-h">How each learner will be placed</h2>
              <p className="muted body-sm">This studio does not place named people. It states the rule the platform must follow when the learning is launched. The rule goes into the handoff package and every journey manifest.</p>
            </div>
            <Link className="btn btn-outline btn-sm" to="/personas#survey"><Icon name="target" /> See the pulse survey</Link>
          </div>
          <div className="assign-mixes">
            {init.roles.map(r => { const m = roleMix(init, r.id); return (
              <div key={r.id}><b>{r.name || 'Unnamed role'}</b><MixBar mix={m ?? undefined} model={adoption} /></div>
            ); })}
          </div>
          <div className="form-grid">
            <Text label="How a learner's persona is found" multiline rows={2} value={a.personaMethod} onChange={v => setA('personaMethod', v)} />
            <Text label="When it is assessed again" multiline rows={2} value={a.reassess} onChange={v => setA('reassess', v)} />
            <Text label="Who owns the rule" hint="The team that runs the survey and keeps the placement up to date." value={a.owner} onChange={v => setA('owner', v)} />
          </div>
          <ol className="assign-rule">{assignmentStatements(init, adoption).map((s, i) => <li key={i}>{s}</li>)}</ol>
        </section>
      )}
    </>
  );
}
