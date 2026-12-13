import { memo, useEffect, useState, type CSSProperties } from 'react';

/* A city district drawn at an angle. On top of it the studio's own story plays in four beats: an AI solution arrives,
   the roles it touches light up, a learning journey is drawn for each role, and the journeys end at an evidence checkpoint.
   Decorative: the card that holds it carries the text alternative. */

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

type Cell = number | 'p';
const MAP: Cell[][] = [
  [70, 96, 54, 112, 62, 40],
  [48, 'p', 82, 66, 'p', 52],
  [60, 44, 'p', 50, 72, 30],
  [34, 58, 40, 64, 46, 'p'],
  ['p', 30, 52, 36, 26, 34],
  [24, 'p', 28, 22, 'p', 18],
];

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
  const h = typeof c === 'number' ? c + (c > 60 ? 16 : 0) : 0;
  return [sx(G[cx] + 0.5, G[cy] + 0.5), sy(G[cx] + 0.5, G[cy] + 0.5, h)];
}

const ORDER: { cx: number; cy: number; c: Cell }[] = [];
MAP.forEach((row, cy) => row.forEach((c, cx) => ORDER.push({ cx, cy, c })));
ORDER.sort((a, b) => a.cx + a.cy - (b.cx + b.cy) || a.cx - b.cx);

/** The city itself. It never changes, so it is drawn once. */
const District = memo(function District() {
  return (
    <>
      <defs>
        <radialGradient id="city-core" cx=".35" cy=".35" r=".8">
          <stop offset="0" stopColor="#f4ffd6" />
          <stop offset=".55" stopColor="#b7e05a" />
          <stop offset="1" stopColor="#6cae2f" />
        </radialGradient>
        <clipPath id="city-ground">
          <polygon points={poly([[LO, LO], [HI, LO], [HI, HI], [LO, HI]])} />
        </clipPath>
      </defs>
      <polygon points={poly([[LO, HI], [HI, HI], [HI, HI, -8], [LO, HI, -8]])} fill="#052f2c" />
      <polygon points={poly([[HI, LO], [HI, HI], [HI, HI, -8], [HI, LO, -8]])} fill="#03211f" />
      <polygon points={poly([[LO, LO], [HI, LO], [HI, HI], [LO, HI]])} fill="#0b4a45" stroke="#ffffff24" strokeWidth="1" />
      <path className="city-lane" d={`M${P([LO, AVE])}L${P([HI, AVE])}M${P([AVE, LO])}L${P([AVE, HI])}`} />
      {ORDER.map(({ cx, cy, c }) => (
        <polygon key={`t${cx}-${cy}`} points={tile(cx, cy)} fill={c === 'p' ? '#3f8f3a' : '#12625b'} stroke="#ffffff1c" strokeWidth=".8" />
      ))}
      <g clipPath="url(#city-ground)">
        <circle className="city-car x1" cx={sx(LO, AVE - 0.1)} cy={sy(LO, AVE - 0.1)} r="2.6" />
        <circle className="city-car x2" cx={sx(LO, AVE + 0.1)} cy={sy(LO, AVE + 0.1)} r="2.6" />
        <circle className="city-car y1" cx={sx(AVE - 0.1, LO)} cy={sy(AVE - 0.1, LO)} r="2.6" />
        <circle className="city-car y2" cx={sx(AVE + 0.1, LO)} cy={sy(AVE + 0.1, LO)} r="2.6" />
      </g>
      {ORDER.map(({ cx, cy, c }, n) => c === 'p'
        ? <Park key={`b${cx}-${cy}`} cx={cx} cy={cy} />
        : <Building key={`b${cx}-${cy}`} cx={cx} cy={cy} h={c} n={n} />)}
    </>
  );
});

/* The story. Blocks are named by column and row; every marker sits on a roof. */
const VB_W = 560;
const VB_H = 418;
const SOLUTION: [number, number] = [3, 3];
const SOLUTIONS = ['Inspection assistant', 'Service request assistant', 'Permit review assistant'];
const FLAG: [number, number] = [3, 4];
/** Each role, the block it works from, and the stops of its journey: [column, row, stop number]. */
const ROLES: { name: string; at: [number, number]; stops: [number, number, number][] }[] = [
  { name: 'Urban planner', at: [0, 2], stops: [[0, 3, 1], [1, 4, 2], [2, 4, 3]] },
  { name: 'Inspector', at: [3, 0], stops: [[5, 0, 1], [4, 3, 2]] },
  { name: 'Service agent', at: [5, 2], stops: [[4, 4, 2]] },
];
const BEATS = [
  'An AI solution changes the work',
  'See which roles it touches',
  'Design each role’s learning journey',
  'Define the evidence of readiness',
];
const STEP_MS = 400;
const LOOP = 50;
const END = 47;

const arc = (a: [number, number], b: [number, number], lift = 24) =>
  `M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${((a[0] + b[0]) / 2).toFixed(1)} ${(Math.min(a[1], b[1]) - lift).toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
const pct = (x: number, y: number): CSSProperties => ({ left: `${(x / VB_W) * 100}%`, top: `${(y / VB_H) * 100}%` });

export function HeroCity() {
  const still = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [tick, setTick] = useState(still ? END - 1 : 0);
  useEffect(() => {
    if (still) return;
    const id = window.setInterval(() => setTick(t => t + 1), STEP_MS);
    return () => window.clearInterval(id);
  }, [still]);

  const step = still ? END - 1 : tick % LOOP;
  const loop = Math.floor(tick / LOOP);
  const on = (from: number) => (step >= from && step < END ? ' on' : '');
  const beat = step < 11 ? 0 : step < 20 ? 1 : step < 30 ? 2 : 3;

  const [ox, oy] = roof(SOLUTION[0], SOLUTION[1]);
  const orb: [number, number] = [ox, oy - 22];
  const [fx, fy] = roof(FLAG[0], FLAG[1]);

  return (
    <>
      <div className="city-stage">
        <svg className="city-svg" viewBox={`0 0 ${VB_W} ${VB_H}`} aria-hidden="true" focusable="false">
          <District />

          {/* Beat 2: the solution reaches the roles it touches. */}
          {ROLES.map((r, k) => {
            const [x, y] = roof(r.at[0], r.at[1]);
            return <path key={r.name} className={`st-line link${on(11 + k)}`} d={arc(orb, [x, y - 12], 30)} pathLength={1} />;
          })}

          {/* Beat 3: a journey for each role, hopping from stop to stop. */}
          {ROLES.map((r, k) => {
            const pts: [number, number][] = [roof(r.at[0], r.at[1]), ...r.stops.map(([cx, cy]) => roof(cx, cy)), [fx, fy]];
            return (
              <g key={r.name}>
                {pts.slice(0, -1).map((a, j) => (
                  <path key={j} className={`st-line hop${on(20 + j * 2 + k)}`} d={arc(a, pts[j + 1])} pathLength={1} />
                ))}
                {r.stops.map(([cx, cy, n], j) => {
                  const [x, y] = roof(cx, cy);
                  return (
                    <g key={j} className={`st${on(22 + j * 2 + k)}`}>
                      <circle cx={x} cy={y - 2} r="8.5" fill="#fff" stroke="#88b925" strokeWidth="2" />
                      <text x={x} y={y + 1.6} className="st-num">{n}</text>
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Beat 4: the checkpoint where the journeys meet. */}
          <g className={`st${on(30)}`}>
            <circle className="city-ring" cx={fx} cy={fy} r="9" />
            <path d={`M${fx} ${fy}v-36`} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
            <path className="st-flag" d={`M${fx + 1} ${fy - 36}l24 8l-24 8z`} fill="#b7e05a" stroke="#0a4d47" strokeWidth="1.2" strokeLinejoin="round" />
            <circle cx={fx} cy={fy} r="3.2" fill="#fff" />
          </g>

          {/* Beat 2: the people. */}
          {ROLES.map((r, k) => {
            const [x, y] = roof(r.at[0], r.at[1]);
            return (
              <g key={r.name} className={`st${on(12 + k)}`}>
                <path d={`M${x} ${y}v-6`} stroke="#fff" strokeWidth="2" />
                <circle cx={x} cy={y - 15} r="10" fill="#fff" stroke="#88b925" strokeWidth="2" />
                <circle cx={x} cy={y - 18} r="3.1" fill="#0a6b62" />
                <path d={`M${x - 5.6} ${y - 9.6}a5.6 5 0 0 1 11.2 0z`} fill="#0a6b62" />
              </g>
            );
          })}

          {/* Beat 1: the AI solution lands. */}
          <g className={`st st-orb${on(1)}`}>
            <circle className="city-ring" cx={orb[0]} cy={orb[1]} r="13" />
            <circle className="city-ring late" cx={orb[0]} cy={orb[1]} r="13" />
            <path d={`M${ox} ${oy}v-10`} stroke="#e6ffb0" strokeWidth="1.5" strokeDasharray="2 3" />
            <circle cx={orb[0]} cy={orb[1]} r="13" fill="url(#city-core)" />
            <path className="city-spark" d={`M${orb[0]} ${orb[1] - 8}q1.2 6.8 8 8q-6.8 1.2 -8 8q-1.2 -6.8 -8 -8q6.8 -1.2 8 -8z`} fill="#0a4d47" />
          </g>
        </svg>

        <span className={`city-tag sol${on(3)}`} style={pct(orb[0], orb[1] - 18)} aria-hidden="true">
          AI solution: {SOLUTIONS[loop % SOLUTIONS.length]}
        </span>
        {ROLES.map((r, k) => {
          const [x, y] = roof(r.at[0], r.at[1]);
          return <span key={r.name} className={`city-tag${on(12 + k)}`} style={pct(x, y - 29)} aria-hidden="true">{r.name}</span>;
        })}
      </div>

      <p className="city-legend" aria-hidden="true">
        <span><i>1</i> Learn</span>
        <span><i>2</i> Practise</span>
        <span><i>3</i> Support on the job</span>
        <span><i className="f" /> Evidence of readiness</span>
      </p>
      <p className="city-status" aria-hidden="true">
        <span className="city-beats">{BEATS.map((_, i) => <i key={i} className={i <= beat ? 'on' : ''} />)}</span>
        <span key={beat} className="city-beat">{BEATS[beat]}</span>
      </p>
    </>
  );
}
