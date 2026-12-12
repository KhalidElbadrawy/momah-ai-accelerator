import { Icon } from './Icon.tsx';
import type { InitiativeView } from '../view.ts';
import type { StepState } from '../../shared/rules/gates.ts';

// Six segments, one per stage. The text beside it says the same thing in words.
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

export function Blockers({ view }: { view: InitiativeView }) {
  if (!view.progress.blockers.length) return <p className="body-sm faint">No blockers.</p>;
  return (
    <ul className="blockers">
      {view.progress.blockers.map((b, i) => <li key={i}><Icon name="warn" /><span>{b.message}</span></li>)}
    </ul>
  );
}
