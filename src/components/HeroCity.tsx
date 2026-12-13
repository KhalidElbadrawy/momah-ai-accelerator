import type { CSSProperties } from 'react';

/* A city district drawn at an angle, read by an AI layer. Decorative: the card that holds it carries the text alternative. */

const TW = 32;
const TH = 16;
const OX = 280;
const OY = 136;
/** Where each block starts along an axis. The wider gap after the third block is the avenue. */
const G = [0, 1.2, 2.4, 3.9, 5.1, 6.3];
const LO = -0.2;
const HI = 7.5;
const AVE = 3.65;

type Pt = [number, number, number?];
const sx = (x: number, y: number) => OX + (x - y) * TW;
const sy = (x: number, y: number, z = 0) => OY + (x + y) * TH - z;
const P = ([x, y, z = 0]: Pt) => `${sx(x, y).toFixed(1)},${sy(x, y, z).toFixed(1)}`;
const poly = (pts: Pt[]) => pts.map(P).join(' ');

type Cell = number | 'p' | 'o';
const MAP: Cell[][] = [
  [70, 96, 54, 112, 62, 40],
  [48, 'p', 82, 66, 'p', 52],
  [60, 44, 'p', 50, 72, 30],
  [34, 58, 40, 'o', 46, 'p'],
  ['p', 30, 52, 36, 26, 34],
  [24, 'p', 28, 22, 'p', 18],
];
const PLOT: [number, number] = [3, 3];
const PLOT_H = 84;

const TONES = [
  { top: '#f3fbf9', left: '#c3e6e0', right: '#8fcac2', line: '#012b2a2e' },
  { top: '#55c2b6', left: '#2a9a8f', right: '#187a71', line: '#012b2a38' },
  { top: '#2a8f85', left: '#176e66', right: '#0e5650', line: '#ffffff1f' },
];

/** A box standing on the ground: the top and the two faces that can be seen. */
function box(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number) {
  return {
    top: poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]),
    left: poly([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]),
    right: poly([[x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [x1, y0, z0]]),
  };
}

function floors(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number) {
  let d = '';
  for (let z = z0 + 9; z < z1 - 3; z += 9) {
    d += `M${P([x0, y1, z])}L${P([x1, y1, z])}L${P([x1, y0, z])}`;
  }
  return d;
}

function Building({ cx, cy, h, n }: { cx: number; cy: number; h: number; n: number }) {
  const tone = TONES[(cx * 2 + cy * 3 + (h > 60 ? 1 : 0)) % 3];
  const i = 0.12;
  const x0 = G[cx] + i, y0 = G[cy] + i, x1 = G[cx] + 1 - i, y1 = G[cy] + 1 - i;
  const base = box(x0, y0, x1, y1, 0, h);
  const tier = h > 60 ? box(x0 + 0.2, y0 + 0.2, x1 - 0.2, y1 - 0.2, h, h + 16) : null;
  const lime = (cx + cy * 5) % 7 === 0;
  // Two lit windows on the left face.
  const wins = [0, 1].map(k => {
    const wx = x0 + 0.14 + ((n * 7 + k * 5) % 4) * 0.13;
    const wz = 12 + ((n * 5 + k * 11) % Math.max(1, Math.floor((h - 20) / 9))) * 9;
    return { pts: poly([[wx, y1, wz + 5], [wx + 0.1, y1, wz + 5], [wx + 0.1, y1, wz], [wx, y1, wz]]), delay: ((n * 3 + k * 7) % 9) * 0.6 };
  });
  return (
    <g className="cb" style={{ '--d': cx + cy } as CSSProperties}>
      <polygon points={base.left} fill={tone.left} />
      <polygon points={base.right} fill={tone.right} />
      <polygon points={base.top} fill={lime ? '#b7e05a' : tone.top} />
      <path d={floors(x0, y0, x1, y1, 0, h)} fill="none" stroke={tone.line} strokeWidth="1" />
      {h > 28 && wins.map((w, k) => <polygon key={k} className="cwin" points={w.pts} style={{ animationDelay: `${w.delay}s` }} />)}
      {tier && <>
        <polygon points={tier.left} fill={tone.left} />
        <polygon points={tier.right} fill={tone.right} />
        <polygon points={tier.top} fill={tone.top} />
      </>}
    </g>
  );
}

function Park({ cx, cy }: { cx: number; cy: number }) {
  const spots: [number, number][] = [[0.3, 0.32], [0.68, 0.5], [0.36, 0.74]];
  return (
    <g className="cb" style={{ '--d': cx + cy } as CSSProperties}>
      {spots.map(([dx, dy], k) => {
        const x = sx(G[cx] + dx, G[cy] + dy), y = sy(G[cx] + dx, G[cy] + dy);
        return (
          <g key={k} className="ctree" style={{ animationDelay: `${k * 0.7}s` }}>
            <ellipse cx={x} cy={y} rx="6" ry="3" fill="#012b2a40" />
            <rect x={x - 0.8} y={y - 7} width="1.6" height="7" fill="#0e5650" />
            <circle cx={x} cy={y - 10} r="6.2" fill="#6cae2f" />
            <circle cx={x - 1.6} cy={y - 11.6} r="3.6" fill="#a9d94a" />
          </g>
        );
      })}
    </g>
  );
}

function tile(cx: number, cy: number, inset = 0.02): string {
  const x0 = G[cx] + inset, y0 = G[cy] + inset, x1 = G[cx] + 1 - inset, y1 = G[cy] + 1 - inset;
  return poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
}

function roof(cx: number, cy: number): [number, number] {
  const c = MAP[cy][cx];
  const h = c === 'o' ? PLOT_H : typeof c === 'number' ? c + (c > 60 ? 16 : 0) : 0;
  return [sx(G[cx] + 0.5, G[cy] + 0.5), sy(G[cx] + 0.5, G[cy] + 0.5, h)];
}

const CORE: [number, number] = [280, 26];
const LINKS: [number, number][] = [[0, 2], [2, 1], [4, 2], [5, 0], [1, 3], PLOT, [2, 4]];

export function HeroCity() {
  const order: { cx: number; cy: number; c: Cell }[] = [];
  MAP.forEach((row, cy) => row.forEach((c, cx) => order.push({ cx, cy, c })));
  order.sort((a, b) => a.cx + a.cy - (b.cx + b.cy) || a.cx - b.cx);

  const pi = 0.12;
  const px0 = G[PLOT[0]] + pi, py0 = G[PLOT[1]] + pi, px1 = G[PLOT[0]] + 1 - pi, py1 = G[PLOT[1]] + 1 - pi;
  const prop = box(px0, py0, px1, py1, 0, PLOT_H);
  const edges =
    `M${P([px0, py1])}L${P([px0, py1, PLOT_H])}M${P([px1, py1])}L${P([px1, py1, PLOT_H])}M${P([px1, py0])}L${P([px1, py0, PLOT_H])}` +
    `M${P([px0, py1])}L${P([px1, py1])}L${P([px1, py0])}` +
    `M${P([px0, py0, PLOT_H])}L${P([px1, py0, PLOT_H])}L${P([px1, py1, PLOT_H])}L${P([px0, py1, PLOT_H])}Z`;
  const [bx, by] = roof(PLOT[0], PLOT[1]);

  return (
    <svg className="city-svg" viewBox="0 0 560 418" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="city-scan" gradientUnits="userSpaceOnUse" x1={sx(AVE, LO)} y1={sy(AVE, LO)} x2={sx(AVE, LO + 0.9)} y2={sy(AVE, LO + 0.9)}>
          <stop offset="0" stopColor="#b7e05a" stopOpacity="0" />
          <stop offset="1" stopColor="#b7e05a" stopOpacity=".55" />
        </linearGradient>
        <radialGradient id="city-core" cx=".35" cy=".35" r=".8">
          <stop offset="0" stopColor="#f4ffd6" />
          <stop offset=".55" stopColor="#b7e05a" />
          <stop offset="1" stopColor="#6cae2f" />
        </radialGradient>
        <clipPath id="city-ground">
          <polygon points={poly([[LO, LO], [HI, LO], [HI, HI], [LO, HI]])} />
        </clipPath>
      </defs>

      {/* The ground: a slab with a visible edge, the streets, then the base of every block. */}
      <polygon points={poly([[LO, HI], [HI, HI], [HI, HI, -8], [LO, HI, -8]])} fill="#052f2c" />
      <polygon points={poly([[HI, LO], [HI, HI], [HI, HI, -8], [HI, LO, -8]])} fill="#03211f" />
      <polygon points={poly([[LO, LO], [HI, LO], [HI, HI], [LO, HI]])} fill="#0b4a45" stroke="#ffffff24" strokeWidth="1" />
      <path className="city-lane" d={`M${P([LO, AVE])}L${P([HI, AVE])}M${P([AVE, LO])}L${P([AVE, HI])}`} />
      {order.map(({ cx, cy, c }) => (
        <polygon key={`t${cx}-${cy}`} points={tile(cx, cy)} fill={c === 'p' ? '#3f8f3a' : c === 'o' ? '#0e5650' : '#12625b'} stroke="#ffffff1c" strokeWidth=".8" />
      ))}

      <g clipPath="url(#city-ground)">
        <g className="city-scan">
          <polygon points={poly([[LO, LO], [HI, LO], [HI, LO + 0.9], [LO, LO + 0.9]])} fill="url(#city-scan)" />
          <path d={`M${P([LO, LO + 0.9])}L${P([HI, LO + 0.9])}`} stroke="#e6ffb0" strokeWidth="1.6" />
        </g>
        <circle className="city-car x1" cx={sx(LO, AVE - 0.1)} cy={sy(LO, AVE - 0.1)} r="2.6" />
        <circle className="city-car x2" cx={sx(LO, AVE + 0.1)} cy={sy(LO, AVE + 0.1)} r="2.6" />
        <circle className="city-car y1" cx={sx(AVE - 0.1, LO)} cy={sy(AVE - 0.1, LO)} r="2.6" />
        <circle className="city-car y2" cx={sx(AVE + 0.1, LO)} cy={sy(AVE + 0.1, LO)} r="2.6" />
      </g>

      {order.map(({ cx, cy, c }, n) => {
        if (c === 'p') return <Park key={`b${cx}-${cy}`} cx={cx} cy={cy} />;
        if (c === 'o') {
          return (
            <g key="plot" className="city-prop">
              <polygon className="plot-mark" points={tile(cx, cy, 0.08)} />
              <polygon className="pf" points={prop.left} fill="#b7e05a" fillOpacity=".5" />
              <polygon className="pf" points={prop.right} fill="#88b925" fillOpacity=".55" />
              <polygon className="pf" points={prop.top} fill="#e6ffb0" fillOpacity=".8" />
              <path className="pe" d={edges} pathLength={1} />
              <g className="pb">
                <circle cx={bx} cy={by - 16} r="9" fill="#fff" />
                <path d={`M${bx - 4} ${by - 16}l3 3l5.5 -6`} fill="none" stroke="#0a6b62" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </g>
          );
        }
        return <Building key={`b${cx}-${cy}`} cx={cx} cy={cy} h={c} n={n} />;
      })}

      {/* The AI layer: a core above the district, linked to roofs across it. */}
      <g className="city-ai">
        {LINKS.map(([cx, cy], k) => {
          const [x, y] = roof(cx, cy);
          const mx = (CORE[0] + x) / 2 + (x - CORE[0]) * 0.25;
          const my = CORE[1] + (y - CORE[1]) * 0.18;
          return (
            <g key={k} style={{ '--k': k } as CSSProperties}>
              <path className="city-link" d={`M${CORE[0]} ${CORE[1]}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`} />
              {!(cx === PLOT[0] && cy === PLOT[1]) && <>
                <circle className="city-ping" cx={x} cy={y} r="7" />
                <circle cx={x} cy={y} r="2.8" fill="#e6ffb0" />
              </>}
            </g>
          );
        })}
        <circle className="city-ring" cx={CORE[0]} cy={CORE[1]} r="15" />
        <circle className="city-ring late" cx={CORE[0]} cy={CORE[1]} r="15" />
        <circle cx={CORE[0]} cy={CORE[1]} r="15" fill="url(#city-core)" />
        <path className="city-spark" d={`M${CORE[0]} ${CORE[1] - 9}q1.4 7.6 9 9q-7.6 1.4 -9 9q-1.4 -7.6 -9 -9q7.6 -1.4 9 -9z`} fill="#0a4d47" />
      </g>
    </svg>
  );
}
