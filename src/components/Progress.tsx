import { Link } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { stepPath } from '../../shared/model.ts';
import type { InitiativeView } from '../view.ts';
import type { StepState } from '../../shared/rules/gates.ts';

// Six segments, one per group. The text beside it says the same thing in words.
export function StageBar({ view }: { view: InitiativeView }) {
  return (
    <div>
      <div className="stagebar" role="img" aria-label={`${view.progress.completeCount} of 15 steps complete. ${view.stageLabel}.`}>
        {view.stages.map(s => <i key={s.name} className={s.state === 'done' ? 'done' : s.state === 'part' ? 'part' : ''} />)}
      </div>
      <div className="caption faint" style={{ marginBlockStart: 4 }}>{view.stageLabel} · {view.progress.completeCount} of 15 steps</div>
    </div>
  );
}

// Status is always an icon and a word, never colour alone.
export function StepTag({ state }: { state: StepState }) {
  if (state === 'complete') return <span className="tag"><Icon name="check" /> Complete</span>;
  if (state === 'draft') return <span className="tag warn"><Icon name="progress" /> In progress</span>;
  return <span className="tag neutral"><Icon name="circle" /> Not started</span>;
}

// With `links`, each blocker opens the step where it is fixed. `max` shortens a long list and
// points to the initiative's overview for the rest.
export function Blockers({ view, links = false, max }: { view: InitiativeView; links?: boolean; max?: number }) {
  const all = view.progress.blockers;
  if (!all.length) return <p className="body-sm faint">No blockers.</p>;
  const shown = max ? all.slice(0, max) : all;
  return (
    <ul className="blockers">
      {shown.map((b, i) => (
        <li key={i}><Icon name="warn" />
          {links ? <Link to={stepPath(view.row.id, b.step)}>{b.message}</Link> : <span>{b.message}</span>}
        </li>
      ))}
      {shown.length < all.length && <li className="more"><Link to={`/i/${view.row.id}`}>and {all.length - shown.length} more</Link></li>}
    </ul>
  );
}
