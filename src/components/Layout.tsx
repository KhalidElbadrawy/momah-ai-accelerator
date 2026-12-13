// The frame around every screen: skip link, synthetic-data notice, header with navigation and save
// status, and footer.
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import logo from '../assets/momah-logo.png';
import { useReveal } from './Motion.tsx';
import { useApp } from '../state.tsx';
import { RafeeqRobot } from './Rafeeq.tsx';
import { GuideStrip } from './GuideStrip.tsx';

// The logo leads to the landing page, so Home is not repeated here. Help opens the studio guide,
// which is one tab of Guides; the menu marks whichever of the two was asked for.
const HELP = '/foundations/studio';
const NAV = [
  { to: '/dashboard', label: 'Dashboard', also: [] as string[] },
  { to: '/solutions', label: 'Initiatives', also: ['/i/'] },
  { to: '/packages', label: 'Packages', also: [] as string[] },
  { to: '/foundations', label: 'Guides', also: [] as string[] },
  { to: '/demo', label: 'Demo', also: [] as string[] }
];

function SaveStatus() {
  const { save } = useApp();
  if (save.kind === 'idle') return null;
  if (save.kind === 'saving') return <span className="save-state" role="status"><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> <span>Saving…</span></span>;
  if (save.kind === 'saved') return <span className="save-state" role="status"><Icon name="check" /> <span>Saved</span></span>;
  return <span className="save-state error" role="alert" title={save.message}><Icon name="error" /> <span>Not saved</span></span>;
}

export function Layout() {
  const { save, status } = useApp();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  const main = useRef<HTMLElement>(null);
  useReveal(main);
  const starting = pathname === '/initiatives/new';
  const help = pathname === HELP;
  const on = (n: { to: string; also: string[] }) => !starting && !help && (pathname.startsWith(n.to) || n.also.some(a => pathname.startsWith(a)));

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <aside className="notice-bar" aria-label="About this build">
        <div className="wrap">
          <Icon name="info" />
          <span><b>Demonstration build.</b> All content is synthetic sample data, not approved MoMAH material. This is not an official ministry website.</span>
        </div>
      </aside>
      <div className="scroll-progress" aria-hidden="true" />
      <header className="site-header">
        <div className="wrap">
          <Link className="brand" to="/home">
            <img src={logo} alt="Ministry of Municipalities and Housing" width="157" height="44" />
            <span className="brand-name">AI Capability &amp; Adoption Accelerator<small>Design studio</small></span>
          </Link>
          <nav className={open ? 'main-nav open' : 'main-nav'} id="main-nav" aria-label="Main">
            {NAV.map(n => <Link key={n.to} to={n.to} aria-current={on(n) ? 'page' : undefined}>{n.label}</Link>)}
            <Link className="nav-end" to={HELP} aria-current={help ? 'page' : undefined}>Help</Link>
            <NavLink to="/settings">Settings</NavLink>
            <Link className="btn btn-primary btn-sm nav-start" to="/initiatives/new" aria-current={starting ? 'page' : undefined}><Icon name="plus" /> Start an initiative</Link>
          </nav>
          <SaveStatus />
          <button className="btn btn-ghost btn-sm menu-btn" type="button" aria-label="Menu" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(o => !o)}>
            <Icon name="menu" />
          </button>
        </div>
      </header>
      <main id="main" ref={main}>
        {save.kind === 'error' && (
          <div className="wrap" style={{ paddingBlockStart: 16 }}>
            <div className="alert error" role="alert"><Icon name="error" /><div><b>Not saved</b>{save.message}</div></div>
          </div>
        )}
        {status?.storage === 'memory' && (
          <div className="wrap" style={{ paddingBlockStart: 16 }}>
            <div className="alert warn" role="status"><Icon name="warn" /><div><b>No database connected</b>Changes are kept in the server's memory and will be lost when it restarts.</div></div>
          </div>
        )}
        <div className="route" key={pathname}><Outlet /></div>
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <b>MoMAH AI Capability &amp; Adoption Accelerator</b>
          <span>A design studio for learning designers and change practitioners. It defines how readiness will be assessed; it does not report that readiness has been achieved.</span>
          <span>Demonstration build with synthetic data. Sign-in and live delivery integrations are not part of this build. Rafeeq's AI drafting is {status?.rafeeq.ai ? 'on' : 'off'}.</span>
        </div>
      </footer>
      <RafeeqRobot />
      <GuideStrip />
    </>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div className="state" role="status"><span className="spinner" /><p>{label}…</p></div>;
}

export function LoadFailed() {
  const { loadError, reload } = useApp();
  return (
    <div className="state" role="alert">
      <Icon name="error" />
      <h2 className="heading-sm">The data could not be loaded</h2>
      <p>{loadError}</p>
      <button className="btn btn-primary" type="button" onClick={() => reload()}>Try again</button>
    </div>
  );
}

// Wraps a page that needs the data: shows the loading or error state until it is there.
export function Ready({ children }: { children: React.ReactNode }) {
  const { loading, loadError } = useApp();
  if (loading) return <div className="wrap page"><Loading /></div>;
  if (loadError) return <div className="wrap page"><LoadFailed /></div>;
  return <>{children}</>;
}
