// The office seen from above, and the people in it, drawn in code so that both share one style and
// the people can move their own arms, legs and heads. All positions are in scene units: 1600 by 900.
import type { AgentId } from '../../shared/authoring.ts';

export type XY = [number, number];
export type Facing = 'up' | 'down' | 'left' | 'right';
export type Pose = 'stand' | 'seat' | 'sofa';
export type Spot = { p: XY; pose: Pose; via?: number };

export const W = 1600, H = 900;
// Each desk by the middle of its top edge.
export const DESK: Record<AgentId, XY> = { producer: [200, 300], writer: [500, 300], assessor: [800, 300], media: [200, 590], localiser: [500, 590], reviewer: [800, 590] };
const SEAT_DY = 154, AISLE_DY = 236, CORRIDOR = 985;
export const seat = (a: AgentId): Spot => ({ p: [DESK[a][0], DESK[a][1] + SEAT_DY], pose: 'seat', via: DESK[a][1] + AISLE_DY });
export const pileAt = (a: AgentId): XY => [DESK[a][0] + 84, DESK[a][1] + 40];
export const LOUNGE: Spot[] = [
  { p: [1262, 362], pose: 'sofa', via: 372 }, { p: [1110, 478], pose: 'stand' }, { p: [1378, 362], pose: 'sofa', via: 372 },
  { p: [1500, 486], pose: 'stand' }, { p: [1212, 556], pose: 'stand' }, { p: [1432, 560], pose: 'stand' },
];

export const SIGN: XY = [1452, 98];
// The meeting room: four seats behind the table, facing the room, and a place to stand at each end.
export const MEETING: Spot[] = [
  { p: [1180, 724], pose: 'sofa', via: 700 }, { p: [1274, 724], pose: 'sofa', via: 700 }, { p: [1368, 724], pose: 'sofa', via: 700 }, { p: [1462, 724], pose: 'sofa', via: 700 },
  { p: [1108, 806], pose: 'stand' }, { p: [1512, 806], pose: 'stand', via: 878 },
];
export const MEETING_MID = 1310;
// Two people talking work through sit side by side at the table.
export const TABLE: [Spot, Spot][] = [[MEETING[1], MEETING[2]], [MEETING[0], MEETING[4]], [MEETING[3], MEETING[5]]];

/** The way from one spot to another along the aisles, as corner points. */
export function route(from: Spot, to: Spot): XY[] {
  const a = from.via ?? from.p[1], b = to.via ?? to.p[1];
  const pts: XY[] = [[from.p[0], a]];
  if (a !== b) pts.push([CORRIDOR, a], [CORRIDOR, b]);
  pts.push([to.p[0], b], to.p);
  const out: XY[] = []; let last = from.p;
  for (const p of pts) { if (p[0] !== last[0] || p[1] !== last[1]) { out.push(p); last = p; } }
  return out;
}
export const facingOf = (from: XY, to: XY): Facing => Math.abs(to[0] - from[0]) >= Math.abs(to[1] - from[1]) ? (to[0] < from[0] ? 'left' : 'right') : (to[1] < from[1] ? 'up' : 'down');

const OAK = '#e6cfa4', OAK_D = '#c9ad7c', INK = '#16302d';

function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="30" rx="26" ry="8" fill="#0000001f" />
      <path d="M-18 6h36l-5 26h-26z" fill="#f4f1ea" stroke="#d6d0c2" strokeWidth="2" />
      <g className="leafs">
        <path d="M0 8C-6-14-26-22-34-18c2 12 14 24 34 26z" fill="#2f8a5c" /><path d="M0 8C6-16 24-26 34-20c-2 12-14 24-34 28z" fill="#3fa46c" />
        <path d="M0 8C-10-10-8-36 0-44c8 8 10 34 0 52z" fill="#56b97e" /><path d="M0 8C-14 0-30 2-36 8c8 8 24 8 36 0z" fill="#3fa46c" /><path d="M0 8C14 0 30 2 36 8c-8 8-24 8-36 0z" fill="#2f8a5c" />
      </g>
    </g>
  );
}

function Desk({ a, on }: { a: AgentId; on: Screen }) {
  const [x, y] = DESK[a];
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="96" rx="118" ry="10" fill="#0000001a" />
      <rect x="-104" y="70" width="10" height="26" rx="3" fill="#8d8f8c" /><rect x="94" y="70" width="10" height="26" rx="3" fill="#8d8f8c" />
      <rect x="-112" y="64" width="224" height="16" rx="5" fill={OAK_D} />
      <rect x="-112" y="0" width="224" height="72" rx="8" fill={OAK} /><rect x="-112" y="0" width="224" height="72" rx="8" fill="none" stroke="#ffffff66" strokeWidth="2" />
      {/* Chair seat and base. The chair back is laid over whoever sits here. */}
      <g transform="translate(0 16)"><ellipse cx="0" cy="150" rx="32" ry="9" fill="#0000001f" />
        <path d="M0 132v16M-24 150l24-6 24 6M-15 157l15-13 15 13" stroke="#4b5754" strokeWidth="4" strokeLinecap="round" fill="none" />
        <ellipse cx="0" cy="124" rx="34" ry="18" fill="#6f9a2a" /><ellipse cx="0" cy="121" rx="34" ry="18" fill="#88b925" /></g>
      {/* Screen: off when nobody is at the desk, on when someone sits there, and writing while they work. */}
      <rect x="-8" y="6" width="16" height="12" rx="2" fill="#5d6966" /><rect x="-24" y="16" width="48" height="6" rx="3" fill="#74807d" />
      <g className={`scr${on === 'off' ? '' : ' on'}${on === 'busy' ? ' busy' : ''}`}>
        <rect className="scr-glow" x="-58" y="-64" width="116" height="84" rx="14" />
        <rect x="-50" y="-56" width="100" height="66" rx="7" fill="#243432" />
        <rect className="scr-face" x="-45" y="-51" width="90" height="56" rx="4" />
        <g className="scr-ui"><rect x="-45" y="-51" width="90" height="9" rx="4" /><circle cx="-39" cy="-46.5" r="1.8" /><circle cx="-33" cy="-46.5" r="1.8" /><rect x="-45" y="-42" width="20" height="47" /><rect x="-41" y="-37" width="12" height="3" rx="1.5" /><rect x="-41" y="-30" width="12" height="3" rx="1.5" /><rect x="-41" y="-23" width="9" height="3" rx="1.5" /></g>
        <g className="scr-lines" transform="translate(22 6) scale(.72)"><rect x="-38" y="-44" width="34" height="5" rx="2.5" /><rect x="-38" y="-34" width="70" height="4" rx="2" /><rect x="-38" y="-25" width="56" height="4" rx="2" /><rect x="-38" y="-16" width="64" height="4" rx="2" /><rect x="-38" y="-7" width="40" height="4" rx="2" /><rect className="scr-caret" x="-2" y="-5" width="3" height="7" /></g>
        <circle className="scr-dot" cx="0" cy="-23" r="3" />
      </g>
      <rect x="-30" y="36" width="60" height="16" rx="4" fill="#f7f8f6" stroke="#cfd5d1" strokeWidth="1.5" /><path d="M-24 41h48M-24 46h48" stroke="#d9dedb" strokeWidth="2" strokeDasharray="5 3" />
      <rect x="40" y="38" width="12" height="17" rx="6" fill="#f7f8f6" stroke="#cfd5d1" strokeWidth="1.5" />
      <g transform="translate(-86 30)"><ellipse cx="0" cy="12" rx="11" ry="4" fill="#0000001a" /><rect x="-8" y="-4" width="16" height="16" rx="4" fill="#fff" stroke="#cfd5d1" strokeWidth="1.5" /><path d="M8 0q7 4 0 8" stroke="#cfd5d1" strokeWidth="2" fill="none" /><ellipse cx="0" cy="-2" rx="6" ry="2.4" fill="#7a4b2a" /></g>
    </g>
  );
}

/** The room: walls, windows, desks, lounge and handover table. Screens light up for whoever is working. */
export type Screen = 'off' | 'idle' | 'busy';
export function FloorRoom({ screens, meeting }: { screens: Record<AgentId, Screen>; meeting: boolean }) {
  const planks = Array.from({ length: 12 }, (_, i) => 200 + i * 60);
  return (
    <svg className="floor-room" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="fl-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bfe6ea" /><stop offset="1" stopColor="#f3fbf4" /></linearGradient>
        <linearGradient id="fl-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b3534" /><stop offset="1" stopColor="#12504c" /></linearGradient>
        <pattern id="fl-rug" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M14 4l10 10-10 10L4 14z" fill="none" stroke="#ffffff14" strokeWidth="2" /></pattern>
      </defs>
      <rect width={W} height={H} fill="#f2ecde" />
      {planks.map((y, i) => <g key={y}><path d={`M0 ${y}H${W}`} stroke="#e2d9c5" strokeWidth="2" />{Array.from({ length: 6 }, (_, k) => <path key={k} d={`M${(k * 290 + (i % 2) * 145 + 60) % W} ${y}v60`} stroke="#e2d9c5" strokeWidth="2" />)}</g>)}
      {/* Wall and windows */}
      <rect width={W} height="200" fill="url(#fl-wall)" /><rect y="186" width={W} height="14" fill="#082b2a" /><rect y="200" width={W} height="10" fill="#00000014" />
      {[660, 885, 1110].map((x, i) => (
        <g key={x} transform={`translate(${x} 28)`}>
          <rect width="205" height="136" rx="6" fill="url(#fl-sky)" />
          <g fill="#9fcbc6">{[[14, 70, 22], [42, 52, 18], [66, 84, 26], [98, 40 + i * 6, 16], [120, 66, 30], [156, 58, 20], [180, 88, 25]].map(([bx, by, bw]) => <rect key={bx} x={bx} y={by} width={bw} height={136 - by} />)}</g>
          <g fill="#c4e2dc">{[[30, 96, 30], [88, 100, 26], [140, 104, 40]].map(([bx, by, bw]) => <rect key={bx} x={bx} y={by} width={bw} height={136 - by} />)}</g>
          <rect width="205" height="136" rx="6" fill="none" stroke="#f4f7f3" strokeWidth="7" /><path d="M102.5 0v136" stroke="#f4f7f3" strokeWidth="5" />
          <rect x="-8" y="134" width="221" height="9" rx="3" fill="#e4ebe6" />
        </g>
      ))}
      {/* Lounge */}
      <rect x="1052" y="238" width="520" height="366" rx="26" fill="#1b6b5a" /><rect x="1052" y="238" width="520" height="366" rx="26" fill="url(#fl-rug)" /><rect x="1066" y="252" width="492" height="338" rx="18" fill="none" stroke="#b6f36a55" strokeWidth="3" />
      <g>
        <ellipse cx="1320" cy="352" rx="150" ry="12" fill="#0000002b" />
        <rect x="1180" y="262" width="280" height="44" rx="16" fill="#6f9a2a" /><rect x="1180" y="286" width="280" height="62" rx="14" fill="#88b925" />
        <rect x="1170" y="278" width="34" height="74" rx="14" fill="#7aa828" /><rect x="1436" y="278" width="34" height="74" rx="14" fill="#7aa828" />
        <path d="M1320 292v50" stroke="#6f9a2a" strokeWidth="3" /><rect x="1214" y="284" width="46" height="30" rx="10" fill="#f4f1ea" /><rect x="1382" y="284" width="46" height="30" rx="10" fill="#0f6b68" />
      </g>
      <g><ellipse cx="1320" cy="462" rx="74" ry="9" fill="#0000002b" /><rect x="1254" y="404" width="132" height="50" rx="12" fill={OAK} /><rect x="1254" y="446" width="132" height="12" rx="6" fill={OAK_D} /><rect x="1284" y="416" width="40" height="26" rx="3" fill="#fff" stroke="#cfd5d1" strokeWidth="2" /><circle cx="1356" cy="428" r="9" fill="#fff" stroke="#cfd5d1" strokeWidth="2" /><circle cx="1356" cy="428" r="5" fill="#7a4b2a" /></g>
      <g><rect x="1096" y="214" width="96" height="52" rx="6" fill="#f4f1ea" stroke="#d6d0c2" strokeWidth="2" /><rect x="1108" y="186" width="44" height="44" rx="6" fill="#2c3b39" /><rect x="1118" y="196" width="24" height="12" rx="2" fill="#b6f36a" /><rect x="1124" y="216" width="12" height="12" rx="2" fill="#fff" /><circle cx="1172" cy="232" r="9" fill="#fff" stroke="#cfd5d1" strokeWidth="2" /></g>
      {/* Meeting room: glass walls, one table, a screen that is on while people meet */}
      <rect x="1056" y="640" width="520" height="252" rx="18" fill="#e3f0ea" /><rect x="1056" y="640" width="520" height="252" rx="18" fill="none" stroke="#9fcbc6" strokeWidth="5" strokeDasharray="0" opacity=".9" />
      <path d="M1056 676v190" stroke="#e3f0ea" strokeWidth="9" />
      {[1180, 1274, 1368, 1462].map(x => <g key={x}><ellipse cx={x} cy="719" rx="26" ry="14" fill="#6f9a2a" /><ellipse cx={x} cy="716" rx="26" ry="14" fill="#88b925" /></g>)}
      <ellipse cx="1310" cy="812" rx="170" ry="12" fill="#00000022" /><rect x="1140" y="744" width="340" height="66" rx="33" fill={OAK_D} /><rect x="1140" y="736" width="340" height="66" rx="33" fill={OAK} /><rect x="1140" y="736" width="340" height="66" rx="33" fill="none" stroke="#ffffff66" strokeWidth="2" />
      <rect x="1286" y="756" width="48" height="26" rx="4" fill="#fff" stroke="#cfd5d1" strokeWidth="2" /><circle cx="1220" cy="768" r="8" fill="#fff" stroke="#cfd5d1" strokeWidth="2" /><circle cx="1400" cy="768" r="8" fill="#fff" stroke="#cfd5d1" strokeWidth="2" />
      <g className={`scr${meeting ? ' on' : ''}`} transform="translate(1556 766)"><rect className="scr-glow" x="-22" y="-62" width="44" height="124" rx="10" /><rect x="-12" y="-56" width="24" height="112" rx="5" fill="#243432" /><rect className="scr-face" x="-8" y="-51" width="16" height="102" rx="3" /></g>
      {/* Wall pieces */}
      <g transform="translate(590 96)"><circle r="26" fill="#f4f7f3" stroke="#0a2c2b" strokeWidth="4" /><path d="M0 0V-15M0 0l11 6" stroke={INK} strokeWidth="3.5" strokeLinecap="round" /></g>
      <Plant x={44} y={236} s={1.15} /><Plant x={968} y={236} /><Plant x={1556} y={250} s={1.1} /><Plant x={52} y={840} s={1.25} />
      <g><rect x="56" y="468" width="74" height="40" rx="6" fill="#f4f1ea" stroke="#d6d0c2" strokeWidth="2" /><rect x="66" y="476" width="54" height="12" rx="2" fill="#2c3b39" /><rect x="70" y="492" width="46" height="10" rx="2" fill="#fff" stroke="#cfd5d1" /></g>
      {(Object.keys(DESK) as AgentId[]).map(a => <Desk key={a} a={a} on={screens[a]} />)}
    </svg>
  );
}

/** The back of a desk chair, laid over the person sitting in it. */
export function ChairBack() {
  return <svg viewBox="0 0 70 56" aria-hidden="true" focusable="false"><rect x="31" y="38" width="8" height="16" fill="#4b5754" /><rect x="5" y="4" width="60" height="40" rx="13" fill="#6f9a2a" /><rect x="5" y="2" width="60" height="38" rx="13" fill="#88b925" /><rect x="13" y="9" width="44" height="24" rx="8" fill="#9ccc3c" /></svg>;
}

type Look = { kind: 'robe' | 'casual'; robe: string; shade: string; skin: string; head: 'hijab' | 'shemagh' | 'ghutra' | 'hair'; cloth: string; cloth2: string; beard?: string; glasses?: boolean; shoe: string };
const LOOK: Record<AgentId, Look> = {
  producer: { kind: 'robe', robe: '#23252b', shade: '#34373f', skin: '#ecc0a0', head: 'hijab', cloth: '#23252b', cloth2: '#34373f', shoe: '#111' },
  writer: { kind: 'robe', robe: '#fbfbf7', shade: '#dfe3dd', skin: '#dba983', head: 'shemagh', cloth: '#f6f2ee', cloth2: '#c63a3a', beard: '#3b2a22', shoe: '#5b3a22' },
  assessor: { kind: 'robe', robe: '#22335a', shade: '#31477a', skin: '#efc8aa', head: 'hijab', cloth: '#bfc4cc', cloth2: '#a4aab4', glasses: true, shoe: '#16223d' },
  media: { kind: 'casual', robe: '#1c7a78', shade: '#2b3140', skin: '#d8a47c', head: 'hair', cloth: '#2a1c16', cloth2: '#3b2920', beard: '#2a1c16', shoe: '#f4f4f1' },
  localiser: { kind: 'robe', robe: '#f3ead2', shade: '#dfd2ae', skin: '#f0c8a6', head: 'hijab', cloth: '#9dbb4c', cloth2: '#86a43a', shoe: '#c9b98f' },
  reviewer: { kind: 'robe', robe: '#fbfbf7', shade: '#dfe3dd', skin: '#d9ab87', head: 'ghutra', cloth: '#fdfdfb', cloth2: '#e3e6e1', beard: '#bdbdb7', glasses: true, shoe: '#3d2a1c' },
};

/** One person, seen from the front, the back or the side. Arms, legs and head are separate so they can move. */
export function FloorPerson({ agent, facing, pose }: { agent: AgentId; facing: Facing; pose: Pose }) {
  const k = LOOK[agent], side = facing === 'left' || facing === 'right', back = facing === 'up';
  const pid = `chk-${agent}`;
  const covered = k.head !== 'hair', men = k.head === 'shemagh' || k.head === 'ghutra';
  const clothFill = k.head === 'shemagh' ? `url(#${pid})` : k.cloth;
  const hem = pose === 'sofa' ? 68 : 89;
  return (
    <svg className={`person view-${side ? 'side' : back ? 'back' : 'front'} pose-${pose}`} viewBox="0 0 60 100" style={facing === 'left' ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true" focusable="false">
      {k.head === 'shemagh' && <defs><pattern id={pid} width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill={k.cloth} /><path d="M0 0h2.5v2.5H0zM2.5 2.5H5V5H2.5z" fill={k.cloth2} /></pattern></defs>}
      {pose !== 'seat' && <ellipse className="p-shadow" cx="30" cy="96" rx={pose === 'sofa' ? 13 : 16} ry="4" fill="#00000033" />}
      <g className="p-all">
        {/* Legs and feet */}
        {pose !== 'seat' && (side ? (
          <g>
            <g className="leg l">{k.kind === 'casual' && <rect x="26.5" y="60" width="7.5" height="30" rx="3.5" fill={k.shade} />}<ellipse cx="32" cy={hem + 5} rx="6" ry="3.4" fill={k.shoe} /></g>
            <g className="leg r">{k.kind === 'casual' && <rect x="26.5" y="60" width="7.5" height="30" rx="3.5" fill={k.shade} />}<ellipse cx="32" cy={hem + 5} rx="6" ry="3.4" fill={k.shoe} /></g>
          </g>
        ) : (
          <g>
            <g className="leg l">{k.kind === 'casual' && <rect x="21" y="60" width="8" height={hem - 57} rx="3.5" fill={k.shade} />}<ellipse cx="25" cy={hem + 5} rx="5" ry="3.4" fill={k.shoe} /></g>
            <g className="leg r">{k.kind === 'casual' && <rect x="31" y="60" width="8" height={hem - 57} rx="3.5" fill={k.shade} />}<ellipse cx="35" cy={hem + 5} rx="5" ry="3.4" fill={k.shoe} /></g>
          </g>
        ))}
        {/* The far arm, behind the body when seen from the side */}
        {side && <g className="arm r"><rect x="26.5" y="37" width="7" height="25" rx="3.5" fill={k.kind === 'casual' ? k.robe : k.shade} /><circle cx="30" cy="63" r="3.3" fill={k.skin} /></g>}
        {/* Body */}
        <g className="p-body">
          {k.kind === 'robe'
            ? <path d={side ? `M23 36Q30 32 37 36L41 ${hem}Q30 ${hem + 4} 19 ${hem}Z` : `M18 37Q30 31 42 37L46 ${hem}Q30 ${hem + 5} 14 ${hem}Z`} fill={k.robe} />
            : <><rect x={side ? 22 : 17.5} y="34" width={side ? 16 : 25} height="32" rx="8" fill={k.robe} />{!back && !side && <path d="M27 35h6l-1 30h-4z" fill="#f7f7f4" />}</>}
          {k.kind === 'robe' && !side && <path d={`M30 40V${hem + 2}`} stroke={k.shade} strokeWidth="1.3" opacity=".7" />}
        </g>
        {/* Arms */}
        {side
          ? <g className="arm l"><rect x="26.5" y="37" width="7" height="25" rx="3.5" fill={k.robe} stroke={k.shade} strokeWidth=".8" /><circle cx="30" cy="63" r="3.3" fill={k.skin} /></g>
          : <>
            <g className="arm l"><rect x="12.5" y="37" width="7.5" height={pose === 'seat' ? 17 : 25} rx="3.7" fill={k.robe} stroke={k.shade} strokeWidth=".8" />{pose !== 'seat' && <circle cx="16.2" cy="63" r="3.3" fill={k.skin} />}</g>
            <g className="arm r"><rect x="40" y="37" width="7.5" height={pose === 'seat' ? 17 : 25} rx="3.7" fill={k.robe} stroke={k.shade} strokeWidth=".8" />{pose !== 'seat' && <circle cx="43.8" cy="63" r="3.3" fill={k.skin} />}</g>
          </>}
        {/* Head */}
        <g className="p-head">
          {covered && !side && <path d={men ? 'M15 21a15 15 0 0 1 30 0L48 45Q30 50 12 45Z' : 'M15.5 21a14.5 14.5 0 0 1 29 0L45 40Q30 46 15 40Z'} fill={clothFill} />}
          {covered && side && <path d={men ? 'M14 21a15 15 0 0 1 28-8L38 30l-4 16Q22 50 12 44Z' : 'M15 21a14.5 14.5 0 0 1 27-8L37 30l-3 11Q24 45 15 40Z'} fill={clothFill} />}
          {(!covered || !back) && <circle cx={side ? 31.5 : 30} cy="21.5" r={covered ? 11 : 12.5} fill={k.skin} />}
          {!covered && back && <><rect x="26" y="28" width="8" height="8" fill={k.skin} /><circle cx="30" cy="20" r="13.2" fill={k.cloth} /><path d="M20 14q4-5 9-3M30 10q6-1 9 5M22 24q4 3 9 1" stroke={k.cloth2} strokeWidth="2" fill="none" strokeLinecap="round" /></>}
          {!covered && !back && <path d={side ? 'M17 24Q15 6 30 6Q45 6 43 16Q36 11 29 14Q27 22 22 26Z' : 'M16.5 22Q14 6 30 6Q46 6 43.5 22Q40 13 30 13Q20 13 16.5 22Z'} fill={k.cloth} />}
          {covered && !back && !side && <path d={men ? 'M17 20a13 13 0 0 1 26 0q-3-7-13-7t-13 7Z' : 'M16 22a14 14 0 0 1 28 0q-3-9-14-9t-14 9Z'} fill={clothFill} />}
          {covered && !back && side && <path d="M17 24a14 14 0 0 1 25-10q-9-3-14 2t-5 14Z" fill={clothFill} />}
          {!back && !side && <>
            {k.beard && <path d="M20.5 24q1 11 9.5 11t9.5-11q-3 5-9.5 5t-9.5-5Z" fill={k.beard} />}
            <circle cx="25.6" cy="22.5" r="1.55" fill="#2b2320" /><circle cx="34.4" cy="22.5" r="1.55" fill="#2b2320" />
            <path d="M26.5 27.4q3.5 2.6 7 0" stroke={k.beard ? '#fff' : '#b5654f'} strokeWidth="1.3" fill="none" strokeLinecap="round" />
            {k.glasses && <path d="M21.6 22.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0M30.4 22.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0" fill="none" stroke="#2b2320" strokeWidth="1.1" />}
          </>}
          {!back && side && <>
            <circle cx="43" cy="24.5" r="1.7" fill={k.skin} />
            {k.beard && <path d="M30 27q3 8 9 7q4-2 3.5-8q-5 3-12.500 1Z" fill={k.beard} />}
            <circle cx="37.6" cy="22" r="1.55" fill="#2b2320" />
            {k.glasses && <path d="M34 22a3.6 3.6 0 1 0 7.200 0a3.6 3.600 0 1 0-7.200 0M34 22h-6" fill="none" stroke="#2b2320" strokeWidth="1.1" />}
          </>}
          {men && <path d={side ? 'M16.500 14Q28 5 41.500 12' : 'M17.500 14Q30 6 42.500 14'} stroke="#15171a" strokeWidth="3.2" fill="none" strokeLinecap="round" />}
        </g>
      </g>
    </svg>
  );
}
