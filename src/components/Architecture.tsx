// Drawing the capability architecture: the pentagon for a role, the four-step stairs for a level,
// and the compact strip shown above the learning design steps. The charts repeat what the matrix
// says in words; nothing is told by colour or shape alone.
import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon.tsx';
import type { DomainDef, Initiative, Taxonomy } from '../../shared/model.ts';
import { architecture, gapWords, roleSeries, type RoleSeries } from '../../shared/rules/architecture.ts';
import { levelName } from '../../shared/taxonomy.ts';

const W = 420, H = 372, CX = 210, CY = 176, R = 112;
const LIME = '#6c9a12', LIME_FILL = '#88b925', TEAL = '#026b68';
// Overlaid roles are told apart by line pattern as well as colour.
const OVERLAY = [{ c: '#026b68', dash: undefined }, { c: '#557a0c', dash: '8 5' }, { c: '#384250', dash: '2 5' }] as const;
const FONT = '"IBM Plex Sans Arabic", Inter, system-ui, sans-serif';

const angle = (i: number, n: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
const at = (i: number, n: number, v: number, levels = 4): [number, number] => {
  const a = angle(i, n), r = (v / levels) * R;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};
const pts = (vals: (number | null)[], levels = 4) => vals.map((v, i) => at(i, vals.length, v ?? 0, levels).map(x => x.toFixed(1)).join(',')).join(' ');
// Breaks a domain name over two lines at the space nearest its middle.
const lines = (name: string): string[] => {
  if (name.length <= 14 || !name.includes(' ')) return [name];
  const mid = name.length / 2;
  let best = -1;
  for (let i = 0; i < name.length; i++) if (name[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return [name.slice(0, best), name.slice(best + 1)];
};

export interface PentagonProps {
  taxonomy: Taxonomy;
  domains: DomainDef[];
  series: RoleSeries[];           // one role, or up to three overlaid
  // What a journey reaches in each domain, drawn as a lime fill inside the target outline.
  coverage?: (number | null)[];
  size?: number;
  compact?: boolean;              // no labels or legend: a thumbnail beside words that say the same
  title?: string;
  id?: string;
}

export function Pentagon({ taxonomy, domains, series, coverage, size = 420, compact, title, id }: PentagonProps) {
  const uid = useId().replace(/[^a-z0-9]/gi, '');
  const n = domains.length, levels = taxonomy.levels.length;
  if (n < 3) return <p className="body-sm faint">The chart needs at least three capability domains. The matrix shows the same information.</p>;
  const single = series.length === 1 ? series[0] : null;
  const say = (v: number | null) => v === null ? 'not set' : v === 0 ? 'not required' : taxonomy.levels[v - 1].name;
  const label = series.map(s => `${s.name}. ${domains.map((d, i) =>
    `${d.name}: target ${say(s.target[i])}${s.target[i] ? `, current ${s.unknown[i] ? 'unknown' : s.current[i] ? taxonomy.levels[s.current[i]! - 1].name : 'not recorded'}` : ''}${coverage ? `, journey reaches ${coverage[i] ? taxonomy.levels[coverage[i]! - 1].name : 'nothing yet'}` : ''}`).join('. ')}.`).join(' ');
  const vb = compact ? `${CX - R - 6} ${CY - R - 6} ${2 * R + 12} ${2 * R + 12}` : `-56 0 ${W + 112} ${H}`;   // room either side for the longer domain names
  const legend: { swatch: 'target' | 'current' | 'unknown' | 'coverage' | number; text: string }[] = single
    ? [{ swatch: 'target', text: 'Target' }, coverage ? { swatch: 'coverage', text: 'Reached by the journey' } : { swatch: 'current', text: 'Current' }, ...(!coverage && single.unknown.some(Boolean) ? [{ swatch: 'unknown' as const, text: 'Current unknown' }] : [])]
    : series.map((s, i) => ({ swatch: i, text: s.name }));
  let lx = 0;
  return (
    <svg id={id} className={compact ? 'penta compact' : 'penta'} xmlns="http://www.w3.org/2000/svg" viewBox={vb} width={compact ? size : undefined} height={compact ? size : undefined}
      style={compact ? undefined : { maxWidth: size }} role="img" aria-label={title ? `${title}. ${label}` : label} fontFamily={FONT}>
      <defs>
        <pattern id={`h${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#ffffff" /><rect width="3" height="6" fill="#9da4ae" /></pattern>
      </defs>
      {!compact && <rect width={W} height={H} fill="#ffffff" />}
      {/* Rings and spokes */}
      {Array.from({ length: levels }, (_, k) => (
        <polygon key={k} points={pts(Array(n).fill(k + 1), levels)} fill={k === levels - 1 ? '#f7f9f8' : 'none'} stroke="#d2d6db" strokeWidth={k === levels - 1 ? 1.4 : 1} strokeDasharray={k === levels - 1 ? undefined : '3 4'} />
      )).reverse()}
      {domains.map((d, i) => { const [x, y] = at(i, n, levels, levels); return <line key={d.id} x1={CX} y1={CY} x2={x} y2={y} stroke="#e5e7eb" strokeWidth="1" />; })}
      {!compact && taxonomy.levels.map((l, k) => { const [x, y] = at(0, n, k + 1, levels); return <text key={l.id} x={x + 5} y={y + 4} fontSize="9.5" fill="#4d5761">{k + 1}</text>; })}

      {/* Shapes */}
      {single ? <>
        {coverage
          ? <polygon className="penta-shape s2" points={pts(coverage.map((v, i) => Math.min(v ?? 0, single.target[i] ?? 0)), levels)} fill={LIME_FILL} fillOpacity=".42" stroke={LIME} strokeWidth="1.5" strokeLinejoin="round" />
          : <polygon className="penta-shape s2" points={pts(single.current, levels)} fill={TEAL} fillOpacity=".3" stroke={TEAL} strokeWidth="1.5" strokeLinejoin="round" />}
        {!coverage && single.unknown.map((u, i) => {
          if (!u || !single.target[i]) return null;
          const [x, y] = at(i, n, single.target[i]!, levels), a = angle(i, n), w = compact ? 7 : 5;
          const dx = Math.cos(a + Math.PI / 2) * w, dy = Math.sin(a + Math.PI / 2) * w;
          return <polygon key={i} className="penta-shape s2" points={`${CX + dx},${CY + dy} ${x + dx},${y + dy} ${x - dx},${y - dy} ${CX - dx},${CY - dy}`} fill={`url(#h${uid})`} stroke="#6c737f" strokeWidth=".8" />;
        })}
        <polygon className="penta-shape s1" points={pts(single.target, levels)} fill={LIME_FILL} fillOpacity={coverage ? 0 : .1} stroke={LIME} strokeWidth="2.5" strokeLinejoin="round" />
        {!compact && single.target.map((v, i) => { if (!v) return null; const [x, y] = at(i, n, v, levels); return <circle key={i} className="penta-shape s1" cx={x} cy={y} r="4" fill="#ffffff" stroke={LIME} strokeWidth="2.5" />; })}
      </> : series.map((s, k) => (
        <g key={s.roleId}>
          <polygon className={`penta-shape s${k + 1}`} points={pts(s.current, levels)} fill={OVERLAY[k].c} fillOpacity=".14" stroke="none" />
          <polygon className={`penta-shape s${k + 1}`} points={pts(s.target, levels)} fill="none" stroke={OVERLAY[k].c} strokeWidth="2.5" strokeDasharray={OVERLAY[k].dash} strokeLinejoin="round" />
        </g>
      ))}

      {/* Domain names */}
      {!compact && domains.map((d, i) => {
        const [x, y] = at(i, n, levels + .55, levels), c = Math.cos(angle(i, n)), ls = lines(d.name);
        const anchor = Math.abs(c) < .3 ? 'middle' : c > 0 ? 'start' : 'end';
        const top = y - (ls.length - 1) * 7 + (Math.sin(angle(i, n)) > .3 ? 8 : 0);
        return <text key={d.id} x={x} y={top} fontSize="12.5" fontWeight="600" fill="#161616" textAnchor={anchor}>{ls.map((t, k) => <tspan key={k} x={x} dy={k ? 15 : 0}>{t}</tspan>)}</text>;
      })}

      {/* Legend */}
      {!compact && <g transform={`translate(18 ${H - 18})`} fontSize="12" fill="#384250">
        {legend.map((l, i) => {
          const x = lx; lx += 30 + l.text.length * 6.6 + 14;
          return <g key={i} transform={`translate(${x} 0)`}>
            {l.swatch === 'target' && <line x1="0" x2="20" y1="-4" y2="-4" stroke={LIME} strokeWidth="3" />}
            {l.swatch === 'current' && <rect x="0" y="-10" width="20" height="12" rx="2" fill={TEAL} fillOpacity=".3" stroke={TEAL} />}
            {l.swatch === 'coverage' && <rect x="0" y="-10" width="20" height="12" rx="2" fill={LIME_FILL} fillOpacity=".42" stroke={LIME} />}
            {l.swatch === 'unknown' && <rect x="0" y="-10" width="20" height="12" rx="2" fill={`url(#h${uid})`} stroke="#6c737f" strokeWidth=".8" />}
            {typeof l.swatch === 'number' && <line x1="0" x2="20" y1="-4" y2="-4" stroke={OVERLAY[l.swatch].c} strokeWidth="3" strokeDasharray={OVERLAY[l.swatch].dash} />}
            <text x="26" y="0">{l.text}</text>
          </g>;
        })}
      </g>}
    </svg>
  );
}

// Saves a chart on the page as a PNG picture. The chart is drawn again on a canvas at twice its
// size; nothing leaves the browser.
export function savePng(svgId: string, name: string): Promise<boolean> {
  const el = document.getElementById(svgId);
  if (!el) return Promise.resolve(false);
  const text = new XMLSerializer().serializeToString(el);
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
      const g = c.getContext('2d'); if (!g) return resolve(false);
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => {
        if (!b) return resolve(false);
        const url = URL.createObjectURL(b), a = document.createElement('a');
        a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000); resolve(true);
      }, 'image/png');
    };
    img.onerror = () => resolve(false);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
  });
}

// Four ascending steps, filled up to the level. `outline` marks a target above the filled level.
export function Stairs({ value, outline = 0, wave = 0 }: { value: number; outline?: number; wave?: number }) {
  return (
    <span className="stairs" aria-hidden="true" style={{ ['--w' as string]: wave }}>
      {[1, 2, 3, 4].map(k => <i key={k} className={k <= value ? 'on' : k <= outline ? 'to' : ''} style={{ ['--k' as string]: k }} />)}
    </span>
  );
}

// The strip above the learning design steps: each role's shape, and the gaps the design must close.
export function ArchStrip({ init, taxonomy, picked, onPick }: {
  init: Initiative; taxonomy: Taxonomy; picked?: { roleId: string; domainId: string } | null;
  onPick?: (gap: { roleId: string; domainId: string } | null) => void;
}) {
  const a = architecture(init, taxonomy);
  if (a.rows.length === 0 || init.targets.length === 0) return null;
  return (
    <section className="arch-strip" aria-label="Capability architecture">
      <div className="arch-strip-head">
        <span className="kicker">Capability architecture</span>
        <Link className="body-sm" to={`/i/${init.id}/steps/5`}>Open the architecture <Icon name="arrow" /></Link>
      </div>
      <ul>
        {a.rows.map(r => {
          const open = r.cells.filter(c => c.gap.kind === 'gap' || c.gap.kind === 'unknown');
          return (
            <li key={r.role.id}>
              <Pentagon taxonomy={taxonomy} domains={a.domains} series={[roleSeries(r)]} size={76} compact />
              <div>
                <b>{r.role.name || 'Unnamed role'}</b>
                <span className="body-sm muted">{open.length === 0 ? (r.unset ? `${r.unset} cell${r.unset === 1 ? '' : 's'} not set` : 'No gap to close') : `${r.gaps} gap${r.gaps === 1 ? '' : 's'}${r.unknown ? `, ${r.unknown} unknown` : ''}`}</span>
                <div className="gap-chips">
                  {open.map(c => {
                    const on = picked?.roleId === r.role.id && picked.domainId === c.domain.id;
                    const text = <>{c.domain.name}<small>{c.gap.kind === 'unknown' ? 'Unknown' : c.gap.kind === 'gap' ? `${levelName(taxonomy, c.gap.current)} → ${levelName(taxonomy, c.gap.target)}` : ''}</small></>;
                    return onPick
                      ? <button key={c.domain.id} type="button" className={on ? 'gap-chip on' : 'gap-chip'} aria-pressed={on} title={gapWords(c.gap)} onClick={() => onPick(on ? null : { roleId: r.role.id, domainId: c.domain.id })}>{text}</button>
                      : <Link key={c.domain.id} className="gap-chip" title={gapWords(c.gap)} to={`/i/${init.id}/steps/8?role=${r.role.id}&domain=${c.domain.id}`}>{text}</Link>;
                  })}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
