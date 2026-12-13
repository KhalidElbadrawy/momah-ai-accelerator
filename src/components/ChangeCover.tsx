// How a journey answers the changes the change assessment rates high severity. Rules decide what
// is shown; a person decides what to do about it. A warning only: it never blocks approval.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { Text } from './Form.tsx';
import { stepPath, type Activity, type Initiative, type Journey } from '../../shared/model.ts';
import { MODALITY_NAMES } from '../../shared/names.ts';
import { handsOn, type ImpactCover } from '../../shared/rules/impacts.ts';

export function ChangeCover({ init, journey, cover, change, onOpen, onAdd }: {
  init: Initiative; journey: Journey; cover: ImpactCover[];
  change: (fn: (j: Journey) => void) => void; onOpen: (nodeId: string) => void; onAdd: (a: Activity) => void;
}) {
  const [reason, setReason] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState<string | null>(null);
  if (cover.length === 0) return null;
  const hasModule = journey.milestones.some(m => m.modules.length > 0);
  return (
    <div className="cc" aria-labelledby="cc-h">
      <h3 className="label" id="cc-h"><Icon name="flag" /> High-severity changes from the change assessment</h3>
      <p className="body-sm muted">A change rated high should be practised, not only explained. This is advice for the design and does not block approval.</p>
      <ul className="cc-list">
        {cover.map(c => {
          const id = c.impact.id, practice = c.candidates.filter(handsOn), other = c.candidates.filter(a => !handsOn(a));
          return (
            <li key={id} className={`cc-item is-${c.state}`}>
              <div className="cc-head">
                <span className={c.state === 'open' ? 'tag warn' : c.state === 'waived' ? 'tag info' : 'tag'}><Icon name={c.state === 'open' ? 'warn' : c.state === 'waived' ? 'info' : 'check'} /> {c.state === 'open' ? 'Not practised' : c.state === 'waived' ? 'Left to reinforcement' : 'Practised'}</span>
                <b>{c.impact.description || 'Undescribed change'}</b>
              </div>
              <p className="body-sm muted">Task: {c.task?.name ?? 'removed'}{c.impact.barrier ? ` · Barrier: ${c.impact.barrier}` : ''}</p>
              {c.state === 'practised' && <p className="body-sm">Practised in: {c.practised.slice(0, 3).map((n, i) => <span key={n.id}>{i > 0 && ', '}<button className="link-btn" type="button" onClick={() => onOpen(n.id)}>{n.title}</button></span>)}{c.practised.length > 3 && ` and ${c.practised.length - 3} more`}</p>}
              {c.state === 'waived' && <>
                <p className="body-sm"><b>Reason:</b> {c.waiver}</p>
                {c.reinforcement.length === 0 && <p className="body-sm imp-note"><Icon name="warn" /> No reinforcement action is recorded against this barrier yet. <Link to={stepPath(init.id, 12)}>Plan one</Link>.</p>}
                <div><button className="btn btn-ghost btn-sm" type="button" onClick={() => change(j => { delete j.changeWaivers?.[id]; })}>Undo<span className="sr-only">: {c.impact.description}</span></button></div>
              </>}
              {c.state === 'open' && <>
                {c.explained.length > 0 && <p className="body-sm">Explained, not practised, in: {c.explained.map(n => n.title).join(', ')}.</p>}
                {practice.length > 0 ? (
                  <div className="cc-actions">
                    {practice.slice(0, 3).map(a => <button key={a.id} className="btn btn-outline btn-sm" type="button" disabled={!hasModule} title={hasModule ? 'Adds it as a practice item at the end of the journey. Move it where it belongs.' : 'Add a milestone and a module first.'} onClick={() => onAdd(a)}><Icon name="plus" /> Add “{a.title}” ({MODALITY_NAMES[a.type]})</button>)}
                  </div>
                ) : (
                  <p className="body-sm">The catalogue has no hands-on activity on this task for this role{other.length ? ` (it has ${other.map(a => `“${a.title}”`).join(', ')}, which explains it)` : ''}. <Link to={stepPath(init.id, 10)}>Add one to the catalogue</Link>{c.objectiveIds.length > 0 && <>, or <Link to={stepPath(init.id, 8)}>draft a practice scenario on its objective</Link> to build one from</>}.</p>
                )}
                {asking === id ? (
                  <div className="cc-waive">
                    <Text label="Why reinforcement is enough" multiline rows={2} value={reason[id] ?? ''} onChange={v => setReason({ ...reason, [id]: v })} hint={c.reinforcement.length ? `Recorded against this barrier: ${c.reinforcement.map(r => r.intervention || `Exception: ${r.exception}`).join('; ')}` : 'No reinforcement action is recorded against this barrier yet.'} />
                    <div className="row">
                      <button className="btn btn-primary btn-sm" type="button" disabled={!(reason[id] ?? '').trim()} onClick={() => { change(j => { (j.changeWaivers ??= {})[id] = (reason[id] ?? '').trim(); }); setAsking(null); }}><Icon name="check" /> Record the reason</button>
                      <button className="btn btn-ghost btn-sm" type="button" onClick={() => setAsking(null)}>Cancel</button>
                    </div>
                  </div>
                ) : <div><button className="btn btn-ghost btn-sm" type="button" onClick={() => setAsking(id)}>Reinforcement is enough<span className="sr-only">: {c.impact.description}</span></button></div>}
              </>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
