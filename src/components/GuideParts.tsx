// Parts shared by the Guides page and Settings: a tab bar that shows when it scrolls, the status
// line, the "on this page" list, and the bar that holds unsaved changes in view.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import { Text } from './Form.tsx';

// A row of tabs that can scroll sideways. When tabs are cut off, the edge fades and an arrow
// appears; the arrow scrolls the row. The arrows are for pointers: the tabs themselves stay in the
// keyboard order and scroll into view when focused.
export function ScrollTabs({ label, className, active, children }: { label: string; className: string; active: string; children: ReactNode }) {
  const nav = useRef<HTMLElement>(null);
  const [more, setMore] = useState({ start: false, end: false });
  useEffect(() => {
    const el = nav.current; if (!el) return;
    const read = () => {
      const max = el.scrollWidth - el.clientWidth, x = Math.abs(el.scrollLeft);
      setMore(m => { const n = { start: x > 4, end: x < max - 4 }; return n.start === m.start && n.end === m.end ? m : n; });
    };
    read();
    el.addEventListener('scroll', read, { passive: true });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : null;
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', read); ro?.disconnect(); };
  }, []);
  // Keep the open tab in view, so a phone does not show a bar with nothing selected.
  useEffect(() => {
    const el = nav.current, a = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el || !a) return;
    const box = el.getBoundingClientRect(), r = a.getBoundingClientRect();
    if (r.left < box.left + 36 || r.right > box.right - 36) el.scrollLeft += r.left - box.left - 36;
  }, [active]);
  const move = (dir: 1 | -1) => { const el = nav.current; if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7 * (getComputedStyle(el).direction === 'rtl' ? -1 : 1), behavior: 'smooth' }); };
  return (
    <div className={`tabs-scroll${more.start ? ' more-start' : ''}${more.end ? ' more-end' : ''}`}>
      <nav className={className} aria-label={label} ref={nav}>{children}</nav>
      {more.start && <button type="button" className="tabs-more start" tabIndex={-1} aria-hidden="true" title="Earlier tabs" onClick={() => move(-1)}><Icon name="chevron" /></button>}
      {more.end && <button type="button" className="tabs-more end" tabIndex={-1} aria-hidden="true" title="More tabs" onClick={() => move(1)}><Icon name="chevron" /></button>}
    </div>
  );
}

// The same status line on every guide: the version, what standing the wording has, and its reach.
export function GuideStatus({ version, state, warn = false, scope }: { version: number | null; state: string; warn?: boolean; scope: string }) {
  return (
    <p className="guide-status">
      <span className={warn ? 'tag warn' : 'tag'}><Icon name={warn ? 'warn' : 'layers'} /> {version === null ? 'No version number' : `Version ${version}`} · {state}</span>
      <span className="caption faint">{scope}</span>
    </p>
  );
}

// The heading of a guide: its title matches its tab, then the status line, then one way to edit.
export function GuideHead({ title, lead, status, edit }: { title: string; lead: ReactNode; status?: ReactNode; edit?: string }) {
  return (
    <div className="page-head guide-head">
      <div><h1 className="heading-xl">{title}</h1><p className="muted">{lead}</p>{status}</div>
      {edit && <EditInSettings to={edit} />}
    </div>
  );
}
export function EditInSettings({ to }: { to: string }) {
  return <Link className="btn btn-outline" to={to}><Icon name="settings" /> Edit in Settings</Link>;
}

// Opens the part of the page the address names after "#". A closed section is opened first.
// It waits one frame, because the layout returns to the top of the page on every change of address.
export function useHashTarget(ready = true): string {
  const { hash, pathname } = useLocation();
  const id = decodeURIComponent(hash.slice(1));
  useEffect(() => {
    if (!id || !ready) return;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el instanceof HTMLDetailsElement) el.open = true;
      el.scrollIntoView({ block: 'start', behavior: 'auto' });
    });
    return () => cancelAnimationFrame(frame);
  }, [id, pathname, ready]);
  return id;
}

export type PageItem = { id: string; label: string; sub?: boolean };

// "On this page": a list of the sections, with the one being read marked. `before` runs first,
// for a section that is only on screen in one view.
export function OnThisPage({ items, before, className = '' }: { items: PageItem[]; before?: (id: string) => void; className?: string }) {
  const [current, setCurrent] = useState('');
  const key = items.map(i => i.id).join('|');
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      let at = '';
      for (const i of items) { const el = document.getElementById(i.id); if (el && el.getBoundingClientRect().top <= 200) at = i.id; }
      setCurrent(at);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (frame) cancelAnimationFrame(frame); };
  }, [key]);
  const go = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    before?.(id);
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el instanceof HTMLDetailsElement) el.open = true;
      el.scrollIntoView({ block: 'start', behavior: 'auto' });
      // Move focus with the view, so the next Tab continues from the section.
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
      window.history.replaceState(window.history.state, '', `#${id}`);
    });
  };
  return (
    <nav className={`otp ${className}`.trim()} aria-label="On this page">
      <span className="otp-title">On this page</span>
      <ol>
        {items.map(i => <li key={i.id} className={i.sub ? 'sub' : undefined}><a href={`#${i.id}`} aria-current={current === i.id ? 'location' : undefined} onClick={e => go(e, i.id)}>{i.label}</a></li>)}
      </ol>
    </nav>
  );
}

// Settings: one bar for saving, used by every tab. With changes it stays at the bottom of the
// window; with none it is a quiet line at the end of the tab.
export function SaveBar({ changes, problem, note, saveLabel, onSave, onDiscard, idle, said, footnote }: {
  changes: string[]; problem?: string | null;
  note?: { value: string; onChange: (v: string) => void; hint?: string };
  saveLabel: string; onSave: () => void; onDiscard: () => void; idle: string; said?: string; footnote?: string;
}) {
  const n = changes.length;
  const needsNote = !!note && !note.value.trim();
  return (
    <section className={n ? 'card save-bar pending' : 'card save-bar'} aria-label={n ? 'Changes not saved yet' : 'Saving'}>
      <p className="sr-only" role="status">{said}</p>
      {n === 0 ? (
        <div className="save-idle">
          <div><h2 className="heading-sm">No changes to save</h2><p className="body-sm muted">{idle}</p></div>
          {said && <p className="body-sm save-said" aria-hidden="true"><Icon name="check" /> {said}</p>}
        </div>
      ) : (
        <>
          <div className="save-what">
            <h2 className="heading-sm">{n} change{n === 1 ? '' : 's'} not saved yet</h2>
            <ul className="change-list" tabIndex={n > 3 ? 0 : undefined} aria-label="Changes not saved yet">{changes.map((c, i) => <li key={i}><Icon name="edit" /> {c}</li>)}</ul>
          </div>
          {problem && <div className="alert error" role="alert"><Icon name="error" /><div><b>This cannot be saved yet</b>{problem}</div></div>}
          <div className="save-do">
            {note && <Text label="What changed, and why" value={note.value} onChange={note.onChange} required hint={note.hint} />}
            <div className="row">
              <button className="btn btn-primary" type="button" onClick={onSave} disabled={!!problem || needsNote} title={needsNote && !problem ? 'Say what changed and why' : undefined}><Icon name="check" /> {saveLabel}</button>
              <button className="btn btn-outline" type="button" onClick={onDiscard}>Discard changes</button>
            </div>
          </div>
          {footnote && <p className="caption faint">{footnote}</p>}
        </>
      )}
    </section>
  );
}

// Settings: asks before unsaved work is left behind. Closing or reloading the tab gets the
// browser's own question; a link to another page of the studio gets the one below.
export function LeaveGuard({ unsaved }: { unsaved: string[] }) {
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const [to, setTo] = useState<string | null>(null);
  const on = unsaved.length > 0;
  useEffect(() => {
    if (!on) return;
    const unload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.hasAttribute('download') || a.origin !== window.location.origin) return;
      if (a.closest('.settings .tabs')) return;   // a tab of Settings keeps the drafts
      e.preventDefault(); e.stopPropagation();
      setTo(a.pathname + a.search + a.hash);
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', click, true); };
  }, [on]);
  useEffect(() => { const d = dialog.current; if (!d) return; if (to && !d.open) d.showModal(); if (!to && d.open) d.close(); }, [to]);
  return (
    <dialog className="leave" ref={dialog} aria-labelledby="leave-h" onClose={() => setTo(null)}>
      <h2 className="heading-sm" id="leave-h">Leave without saving?</h2>
      <p className="body-sm">There are changes not saved yet in {unsaved.join(', ')}. They are lost if you leave Settings now.</p>
      <div className="row">
        <button className="btn btn-primary" type="button" autoFocus onClick={() => setTo(null)}>Stay and keep editing</button>
        <button className="btn btn-outline danger-text" type="button" onClick={() => { const next = to; setTo(null); if (next) navigate(next); }}>Leave without saving</button>
      </div>
    </dialog>
  );
}
