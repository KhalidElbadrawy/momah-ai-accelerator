// The journey manifest: the versioned JSON a delivery team would take away. It can be read here,
// copied or downloaded. Producing it publishes nothing.
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon.tsx';
import { Ready } from '../components/Layout.tsx';
import { Crumbs, Missing, useInit } from '../components/InitFrame.tsx';
import { useApp, useTaxonomy } from '../state.tsx';
import { journeyManifest } from '../../shared/manifest.ts';
import { JOURNEY_STATUS_NAMES, minutes } from '../../shared/names.ts';

export function download(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Colours the JSON for reading. Keys, text, numbers and literals get a class each.
function Json({ text }: { text: string }) {
  const parts = text.split(/("(?:\\.|[^"\\])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?)/g);
  return <pre className="json" tabIndex={0} aria-label="Manifest JSON"><code>{parts.map((p, i) => {
    if (i % 2 === 0) return p;
    const cls = p.endsWith(':') ? 'k' : p.startsWith('"') ? 's' : /^(true|false|null)$/.test(p) ? 'b' : 'n';
    return <span key={i} className={cls}>{p}</span>;
  })}</code></pre>;
}

export function ManifestPage() { return <Ready><Manifest /></Ready>; }
function Manifest() {
  const { view, init } = useInit();
  const { jid } = useParams();
  const taxonomy = useTaxonomy(init);
  const { adoption, standards } = useApp();
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const journey = init?.journeys.find(j => j.id === jid);
  const manifest = useMemo(() => journey && init && view ? journeyManifest(init, journey, taxonomy, { solution: view.solution, recordVersion: view.row.version, adoption, standards }) : null, [journey, init, view, standards, taxonomy, adoption]);
  if (!view || !init) return <Missing />;
  if (!journey || !manifest) return <div className="wrap page"><div className="state" role="alert"><Icon name="search" /><h1 className="heading-sm">This journey could not be found</h1><Link className="btn btn-primary" to={`/i/${init.id}/journeys`}>All journeys</Link></div></div>;
  const text = JSON.stringify(manifest, null, 2);
  const items = manifest.milestones.flatMap(m => m.modules.flatMap(x => x.items));
  const file = `${journey.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'journey'}-manifest-v${journey.version}.json`;
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied('yes'); } catch { setCopied('failed'); } setTimeout(() => setCopied('no'), 3000); };
  return (
    <div className="wrap page">
      <Crumbs init={init} trail={[{ label: 'Journeys', to: `/i/${init.id}/journeys` }, { label: journey.title, to: `/i/${init.id}/journeys/${journey.id}` }, { label: 'Manifest' }]} />
      <div className="page-head">
        <div>
          <span className="caption faint">Technical view · {journey.title}</span>
          <h1 className="heading-xl">Journey manifest</h1>
          <div className="row" style={{ marginBlockStart: 8 }}>
            <span className={journey.status === 'approved' ? 'tag' : 'tag warn'}><Icon name={journey.status === 'approved' ? 'check' : 'edit'} /> {JOURNEY_STATUS_NAMES[journey.status]} · v{journey.version}</span>
            {journey.status !== 'approved' && <span className="body-sm muted">This journey is not approved yet, so the file may still change.</span>}
          </div>
          <p className="muted">The file that carries this journey out of the studio, for a delivery or platform team. It describes the journey completely: its structure, links, assessments and how each item traces back to an objective.</p>
        </div>
        <div className="row">
          <Link className="btn btn-outline" to={`/i/${init.id}/journeys/${journey.id}`}><Icon name="back" flip /> Back to the builder</Link>
          <button className="btn btn-outline" type="button" onClick={copy}><Icon name={copied === 'yes' ? 'check' : 'copy'} /> {copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Copy was blocked by the browser' : 'Copy'}</button>
          <button className="btn btn-primary" type="button" onClick={() => download(file, text)}><Icon name="download" /> Download JSON</button>
        </div>
      </div>
      <div className="alert info" role="note" style={{ marginBlockEnd: 24 }}><Icon name="info" /><div><b>Design only</b>{manifest.notice.replace(/^Design only[.:]?\s*/i, '').replace(/^./, c => c.toUpperCase())}</div></div>
      <dl className="facts" style={{ marginBlock: '0 24px' }}>
        <div><dt>v{manifest.manifestVersion}</dt><dd><b>manifest format</b><span>journey v{journey.version}, record v{view.row.version}</span></dd></div>
        <div><dt>{items.length}</dt><dd><b>items</b><span>in {manifest.milestones.length} milestones</span></dd></div>
        <div><dt>{manifest.links.length}</dt><dd><b>links</b><span>{manifest.links.filter(l => l.kind === 'branch').length} branch</span></dd></div>
        {items.some(x => x.dap)
          ? <div><dt>{items.filter(x => x.dap && !x.dap.deliveryReady).length}</dt><dd><b>waiting on on-screen guidance</b><span>{minutes(manifest.journey.duration.mandatoryMin)} mandatory</span></dd></div>
          : <div><dt>{minutes(manifest.journey.duration.mandatoryMin)}</dt><dd><b>mandatory</b><span>{minutes(manifest.journey.duration.optionalMin)} optional</span></dd></div>}
      </dl>
      {manifest.validation.ok
        ? <div className="alert ok" role="status" style={{ marginBlockEnd: 16 }}><Icon name="check" /><div><b>Journey checks pass</b>The manifest describes a journey with no critical problems.</div></div>
        : <div className="alert warn" role="status" style={{ marginBlockEnd: 16 }}><Icon name="warn" /><div><b>This journey still has problems</b>The manifest records them under "validation". Fix them in the builder before handing it over.</div></div>}
      <Json text={text} />
    </div>
  );
}
