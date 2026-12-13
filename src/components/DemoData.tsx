import { useState } from 'react';
import { Icon } from './Icon.tsx';
import { useApp } from '../state.tsx';

// The demonstration set: load it, put it back, or hide it in this browser.
export function DemoData() {
  const { hasDemo, hideDemo, setHideDemo, resetDemo, save } = useApp();
  const [said, setSaid] = useState('');
  const [sure, setSure] = useState(false);
  const run = async () => { setSure(false); setSaid(''); if (await resetDemo()) setSaid(hasDemo ? 'The demonstration is back as it started.' : 'The demonstration is loaded.'); };
  return (
    <section className="card" aria-labelledby="dd-h">
      <h2 className="heading-sm" id="dd-h">Demonstration data</h2>
      <p className="body-sm muted">A complete synthetic example, tagged <span className="tag demo"><Icon name="play" /> Demo</span>: the Permit &amp; Licensing Agent designed end to end. It is there to present the studio and to try things on.</p>
      <dl className="kv"><div><dt>Status</dt><dd>{hasDemo ? (hideDemo ? 'Loaded, hidden in this browser' : 'Loaded') : 'Not loaded'}</dd></div></dl>
      <div className="row">
        {!hasDemo ? <button className="btn btn-primary" type="button" onClick={run} disabled={save.kind === 'saving'}><Icon name="plus" /> Load demo data</button>
          : sure ? <><button className="btn btn-primary" type="button" onClick={run} disabled={save.kind === 'saving'}><Icon name="restore" /> Yes, reset it</button><button className="btn btn-outline" type="button" onClick={() => setSure(false)}>Cancel</button></>
          : <button className="btn btn-outline" type="button" onClick={() => setSure(true)}><Icon name="restore" /> Reset demo data</button>}
      </div>
      {sure && <p className="body-sm" role="alert">Every change made to the demonstration will be undone, and designs started on a demonstration solution will be removed. Nothing without the Demo tag is touched.</p>}
      <div className="check" style={{ marginBlockStart: 16 }}><input id="hide-demo" type="checkbox" checked={hideDemo} onChange={e => setHideDemo(e.target.checked)} /><div><label htmlFor="hide-demo">Hide demo</label><p className="body-sm muted">Leaves the demonstration out of every list in this browser. Nothing is deleted.</p></div></div>
      <p className="body-sm" role="status">{said}</p>
    </section>
  );
}
