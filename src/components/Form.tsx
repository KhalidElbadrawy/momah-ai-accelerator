// Form controls and the side panel used by every editor. Labels are always visible and tied to
// their control; hints and errors are announced with it.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon.tsx';

interface Base { label: string; hint?: string; error?: string }

export function Text({ label, hint, error, value, onChange, multiline, rows = 3, type = 'text', placeholder, required }: Base & {
  value: string; onChange: (v: string) => void; multiline?: boolean; rows?: number; type?: string; placeholder?: string; required?: boolean;
}) {
  const id = useId();
  const described = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined;
  const common = { id, className: 'input', value, placeholder, required, 'aria-describedby': described, 'aria-invalid': error ? true : undefined } as const;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{required && <span className="req" aria-hidden="true"> *</span>}</label>
      {multiline
        ? <textarea {...common} rows={rows} onChange={e => onChange(e.target.value)} />
        : <input {...common} type={type} onChange={e => onChange(e.target.value)} />}
      {hint && <span className="hint" id={`${id}-h`}>{hint}</span>}
      {error && <span className="field-error" id={`${id}-e`}><Icon name="error" /> {error}</span>}
    </div>
  );
}

export function Num({ label, hint, value, onChange, min = 0, max = 100000, suffix }: Base & { value: number; onChange: (v: number) => void; min?: number; max?: number; suffix?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input id={id} className="input" style={{ maxWidth: 120 }} type="number" inputMode="numeric" min={min} max={max} value={Number.isFinite(value) ? value : 0}
          aria-describedby={hint ? `${id}-h` : undefined}
          onChange={e => { const n = Math.round(Number(e.target.value)); onChange(Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min); }} />
        {suffix && <span className="body-sm muted">{suffix}</span>}
      </div>
      {hint && <span className="hint" id={`${id}-h`}>{hint}</span>}
    </div>
  );
}

export function Select<T extends string>({ label, hint, value, onChange, options, error }: Base & { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[] }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="input" value={value} onChange={e => onChange(e.target.value as T)} aria-describedby={hint ? `${id}-h` : undefined} aria-invalid={error ? true : undefined}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {hint && <span className="hint" id={`${id}-h`}>{hint}</span>}
      {error && <span className="field-error"><Icon name="error" /> {error}</span>}
    </div>
  );
}

export function Check({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="check">
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} aria-describedby={hint ? `${id}-h` : undefined} />
      <div><label htmlFor={id}>{label}</label>{hint && <span className="hint" id={`${id}-h`}>{hint}</span>}</div>
    </div>
  );
}

// A group of checkboxes for choosing several items.
export function Multi({ label, hint, values, onChange, options }: Base & { values: string[]; onChange: (v: string[]) => void; options: readonly (readonly [string, string])[] }) {
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      {hint && <span className="hint">{hint}</span>}
      {options.length === 0 && <span className="hint">Nothing to choose from yet.</span>}
      <div className="multi">
        {options.map(([v, l]) => (
          <label key={v} className="multi-item">
            <input type="checkbox" checked={values.includes(v)} onChange={e => onChange(e.target.checked ? [...values, v] : values.filter(x => x !== v))} />
            <span>{l}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// A panel that slides in from the side for editing one thing. Escape closes it, focus moves into
// it when it opens and back to where it came from when it closes.
export function Drawer({ open, title, kicker, onClose, children, footer, wide = false }: { open: boolean; title: string; kicker?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const reduce = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); before?.focus?.(); };
  }, [open, onClose]);
  // Rendered at the end of <body>: the page content sits in an animated container, which would
  // otherwise trap a fixed panel underneath the sticky header.
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="drawer-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
          <motion.div className={wide ? 'drawer wide' : 'drawer'} role="dialog" aria-modal="false" aria-labelledby={id} tabIndex={-1} ref={panel}
            initial={reduce ? { opacity: 0 } : { opacity: 0, transform: 'translateX(40px)' }}
            animate={{ opacity: 1, transform: 'translateX(0px)' }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, transform: 'translateX(40px)' }}
            transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}>
            <div className="drawer-head">
              <div>{kicker && <span className="caption faint">{kicker}</span>}<h2 className="heading-sm" id={id}>{title}</h2></div>
              <button className="btn btn-ghost btn-sm icon-btn" type="button" onClick={onClose} aria-label="Close panel"><Icon name="x" /></button>
            </div>
            <div className="drawer-body">{children}</div>
            {footer && <div className="drawer-foot">{footer}</div>}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}

// Asks before something is removed. Used inline, next to the thing being removed.
export function ConfirmDelete({ label, what, onConfirm }: { label: string; what: string; onConfirm: () => void }) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details className="confirm" ref={ref}>
      <summary className="btn btn-outline btn-sm danger-text"><Icon name="trash" /> {label}</summary>
      <div className="confirm-box" role="group" aria-label={`${label}?`}>
        <p className="body-sm">{what}</p>
        <div className="row">
          <button className="btn btn-danger btn-sm" type="button" onClick={onConfirm}>Delete</button>
          <button className="btn btn-outline btn-sm" type="button" onClick={() => ref.current?.removeAttribute('open')}>Keep it</button>
        </div>
      </div>
    </details>
  );
}

// Optional fields kept out of the way. Opens by itself when one of them already holds something.
export function More({ label = 'More detail', note = 'optional', open = false, children }: { label?: string; note?: string; open?: boolean; children: ReactNode }) {
  const [on, setOn] = useState(open);
  return (
    <details className="more" open={on} onToggle={e => setOn((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><b>{label}</b> <span className="faint">({note})</span></summary>
      <div className="stack-sm">{children}</div>
    </details>
  );
}
