const LINE = '#fff';
const GOLD = '#ffca45';
const AMBER = '#e8951f';
const ROSE = '#f65775';
const LEAF = '#5dbb4d';
const FOREST = '#2c7d3d';
const CREAM = '#fff7e4';
const INK = '#254752';
const STAR = 'M0-20L6-7L20-5.500L9.5 4L12.5 18L0 11L-12.5 18L-9.5 4L-20-5.500L-6-7Z';
const HEART = 'M0 14C-5 10-18 2-14-8C-10-17-2-14 0-8C2-14 10-17 14-8C18 2 5 10 0 14Z';
const SPARK = 'M0-9Q1-1 8 0Q1 1 0 9Q-1 1-8 0Q-1-1 0-9';

function Spark({ x, y, s = 0.7, fill = '#fff6c2' }: { x: number; y: number; s?: number; fill?: string }) {
  return <path d={SPARK} transform={`translate(${x} ${y}) scale(${s})`} fill={fill} />;
}

function Petals({ count, fill, rx = 6, ry = 9, at = -11 }: { count: number; fill: string; rx?: number; ry?: number; at?: number }) {
  return <>{Array.from({ length: count }, (_, i) => (
    <ellipse key={i} cy={at} rx={rx} ry={ry} fill={fill} stroke={LINE} strokeWidth="2" transform={`rotate(${(360 / count) * i})`} />
  ))}</>;
}

const cut = { stroke: LINE, strokeWidth: 3 } as const;

export const MEMORY_PROPS = {
  sprout: <>
    <path d="M-17 13Q0 3 17 13Q17 21 0 21Q-17 21-17 13Z" fill="#a8683c" {...cut} />
    <path d="M0 13Q-1 2 0-6" fill="none" stroke={LINE} strokeWidth="9" />
    <path d="M0-5C-3-20-16-21-23-17C-22-5-11 0 0-5Z" fill={LEAF} {...cut} />
    <path d="M0-7C1-23 14-26 22-22C22-9 12-3 0-7Z" fill="#8bdc5d" {...cut} />
    <path d="M0 13Q-1 2 0-6M0-6Q-8-14-16-14M0-8Q7-17 15-18" fill="none" stroke={FOREST} strokeWidth="3" />
  </>,
  clover: <g transform="rotate(10)">
    <path d="M1 2Q4 14 11 22" fill="none" stroke={LINE} strokeWidth="9" />
    <path d="M1 2Q4 14 11 22" fill="none" stroke="#1e874c" strokeWidth="4" />
    {[45, 135, 225, 315].map((r) => <path key={r} transform={`rotate(${r})`} d="M0 1C-22-8-12-28 0-19C12-28 22-8 0 1" fill="#41c771" {...cut} />)}
    {[45, 135, 225, 315].map((r) => <path key={r} transform={`rotate(${r})`} d="M0-2V-12" stroke="#bdff80" strokeWidth="2.5" />)}
  </g>,
  legend: <>
    <path d={STAR} transform="scale(1.180)" fill={GOLD} {...cut} />
    <path d="M0-16L4.5-6L-1 7L-13 14L-10 3L-18-4L-6-5Z" fill="#ffe486" />
    <ellipse cx="-5" cy="-1" rx="2.2" ry="3" fill="#5a3303" /><ellipse cx="5" cy="-1" rx="2.2" ry="3" fill="#5a3303" />
    <path d="M-3.5 4.500Q0 8 3.5 4.5" fill="none" stroke="#5a3303" strokeWidth="2" />
  </>,
  hundred: <>
    <path d="M-20-19H20V-8Q19 8 5 11V16H-5V11Q-19 8-20-8Z" fill={GOLD} {...cut} />
    <path d="M-20-15H-28Q-28 0-15 2M20-15H28Q28 0 15 2" fill="none" stroke={LINE} strokeWidth="8" />
    <path d="M-19-15H-27Q-27-1-16 1M19-15H27Q27-1 16 1" fill="none" stroke={AMBER} strokeWidth="3.5" />
    <path d="M-19-18H19V-8Q18 7 4 10V15H-4V10Q-18 7-19-8Z" fill={GOLD} />
    <path d="M-13 15H13V22H-13Z" fill="#a4572b" {...cut} strokeWidth="2.5" />
    <text y="1" fontSize="14" fontWeight="900" textAnchor="middle" fill="#8a4b05" stroke="none" style={{ letterSpacing: '-.5px' }}>100</text>
  </>,
  flame: <>
    <path d="M1-26C5-14 19-10 19 5C19 16 11 22 0 22C-11 22-19 16-19 5C-19-3-14-8-11-15C-8-11-7-9-5-8C-5-15-3-21 1-26Z" fill="#ff8a2a" {...cut} />
    <path d="M1-5C4 2 11 4 11 11C11 17 6 20 0 20C-6 20-11 17-11 11C-11 5-3 2 1-5Z" fill="#ffd34f" />
    <path d={HEART} transform="translate(0 12) scale(.4)" fill={ROSE} />
  </>,
  headphones: <>
    <path d="M-20 6V0C-20-26 20-26 20 0V6" fill="none" stroke={LINE} strokeWidth="11" />
    <path d="M-20 6V0C-20-26 20-26 20 0V6" fill="none" stroke={INK} strokeWidth="5.5" />
    <rect x="-28" y="-1" width="15" height="22" rx="7" fill="#59c5f2" {...cut} />
    <rect x="13" y="-1" width="15" height="22" rx="7" fill="#59c5f2" {...cut} />
    <path d="M-3 13V-1L8-4V10" fill="none" stroke={LINE} strokeWidth="3" /><circle cx="-6" cy="13" r="4" fill={LINE} /><circle cx="5" cy="10" r="4" fill={LINE} />
  </>,
  book: <>
    <path d="M-29-11Q-14-18 0-10Q14-18 29-11V14Q14 7 0 15Q-14 7-29 14Z" fill="#fa7b97" {...cut} />
    <path d="M-25-13Q-12-18 0-10V11Q-12 4-25 9ZM25-13Q12-18 0-10V11Q12 4 25 9Z" fill={CREAM} />
    <path d="M0-10V11M-20-7Q-12-10-5-6M-20 0Q-12-3-5 1M20-7Q12-10 5-6M20 0Q12-3 5 1" fill="none" stroke="#cf9f72" strokeWidth="2.2" />
    <Spark x={-15} y={-23} /><Spark x={2} y={-22} s={1} fill={GOLD} /><Spark x={18} y={-24} s={0.6} />
  </>,
  pads: <>
    {[[-14, 9, 1], [14, 9, 1], [-11, -9, 0.75], [12, -10, 0.75]].map(([x, y, s]) => <g key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0L6-9A15 10 0 1 1-6-9Z" fill="#8ed356" {...cut} />
      <path d="M0 0L-10 2M0 0L1 9M0 0L10 2" stroke="#4d9540" strokeWidth="1.8" />
    </g>)}
    <g transform="translate(1 -2)"><Petals count={6} fill="#ffb1c8" rx={3.6} ry={6} at={-5} /><circle r="3" fill={GOLD} /></g>
  </>,
  moon: <>
    <path d="M9-23A23 23 0 1 0 21 11A19 19 0 0 1 9-23Z" fill="#ffe387" {...cut} />
    <circle cx="-11" cy="3" r="3" fill="#f5c95c" /><circle cx="-3" cy="13" r="2.2" fill="#f5c95c" /><circle cx="-8" cy="-9" r="1.8" fill="#f5c95c" />
    <Spark x={15} y={-8} s={0.850} /><Spark x={23} y={-20} s={0.450} />
  </>,
  sun: <>
    {Array.from({ length: 12 }, (_, i) => <path key={i} d="M-4-15L0-27L4-15Z" fill={i % 2 ? '#ff9d38' : GOLD} stroke={LINE} strokeWidth="2.5" transform={`rotate(${i * 30})`} />)}
    <circle r="17" fill={GOLD} {...cut} />
    <ellipse cx="-6" cy="-1" rx="2.2" ry="3" fill="#5a3303" /><ellipse cx="6" cy="-1" rx="2.2" ry="3" fill="#5a3303" />
    <path d="M-4 5Q0 9 4 5" fill="none" stroke="#5a3303" strokeWidth="2" />
    <circle cx="-11" cy="4" r="2.5" fill="#ff9d6b" /><circle cx="11" cy="4" r="2.5" fill="#ff9d6b" />
  </>,
  gift: <>
    <path d="M-19-2H19V21H-19Z" fill="#fa7b97" {...cut} />
    <path d="M-23-11H23V0H-23Z" fill={ROSE} {...cut} />
    <path d="M0-10V20" stroke={GOLD} strokeWidth="7" />
    <path d="M0-11C-4-24-20-25-17-15C-15-10-6-10 0-11C6-10 15-10 17-15C20-25 4-24 0-11Z" fill={GOLD} {...cut} />
    <circle cy="-12" r="4" fill={AMBER} />
  </>,
  letters: <>
    <g transform="translate(6 -9) rotate(14)"><rect x="-18" y="-12" width="36" height="25" rx="4" fill="#bfe6fb" {...cut} /><path d="M-15-9L0 3L15-9" fill="none" stroke="#5aa6d4" strokeWidth="2.5" /></g>
    <g transform="translate(-4 7) rotate(-8)"><rect x="-21" y="-14" width="42" height="29" rx="4" fill={CREAM} {...cut} /><path d="M-18-11L0 4L18-11" fill="none" stroke="#d9a25f" strokeWidth="2.5" /><path d={HEART} transform="translate(0 3) scale(.62)" fill={ROSE} /></g>
  </>,
  snowflake: <>
    {[LINE, '#6fc4f0'].map((stroke, i) => <g key={stroke} stroke={stroke} strokeWidth={i ? 3.5 : 9} fill="none">
      {[0, 60, 120, 180, 240, 300].map((r) => <path key={r} transform={`rotate(${r})`} d="M0 0V-23M-6-20L0-14L6-20" />)}
    </g>)}
    <circle r="4" fill="#2d8fcb" />
  </>,
  valentine: <><path d={HEART} transform="scale(1.5)" fill={ROSE} stroke={LINE} strokeWidth="2.2" /><path d="M-15-7Q-14-15-7-15" fill="none" stroke="#ffc1cd" strokeWidth="4" /></>,
  tulip: <>
    <path d="M0 0V24" stroke={LINE} strokeWidth="9" /><path d="M0 0V24" stroke={FOREST} strokeWidth="4" />
    <path d="M0 22C-3 8-14 6-18 7C-18 18-9 23 0 22C9 23 18 18 18 7C14 6 3 8 0 22Z" fill={LEAF} {...cut} />
    <path d="M-15-20Q-8-18-6-12Q-3-22 0-24Q3-22 6-12Q8-18 15-20Q19 4 0 5Q-19 4-15-20Z" fill="#ff7ea6" {...cut} />
    <path d="M0-22Q8-8 0 3Q-8-8 0-22" fill="#ffb0c8" />
  </>,
  shower: <>
    <path d="M-17 2C-30 0-27-16-15-15C-13-28 8-29 11-17C25-19 29 0 16 2Z" fill="#fdfeff" stroke="#a5cfe8" strokeWidth="2.5" />
    {[[-13, 11], [0, 16], [13, 10]].map(([x, y]) => <path key={x} d="M0-8C5-1 6 7 0 7C-6 7-5-1 0-8" transform={`translate(${x} ${y})`} fill="#41a9ec" stroke={LINE} strokeWidth="2" />)}
  </>,
  daisy: <><Petals count={9} fill="#fffdf6" rx={5.5} ry={9} at={-14} /><circle r="8.5" fill={GOLD} stroke={AMBER} strokeWidth="2" /></>,
  shades: <>
    <circle r="22" fill={GOLD} {...cut} />
    <path d="M-20-5H20" stroke={INK} strokeWidth="4" />
    <path d="M-17-6H-2Q-3 6-10 6Q-17 5-17-6ZM2-6H17Q17 5 10 6Q3 6 2-6Z" fill={INK} /><path d="M-13-2L-9 2M6-2L10 2" stroke={LINE} strokeWidth="2" />
    <path d="M-6 11Q0 16 6 11" fill="none" stroke="#5a3303" strokeWidth="2.5" />
  </>,
  shell: <>
    <path d="M-7 14L-11 22H11L7 14Z" fill="#ff9d86" {...cut} />
    <path d="M0 17C-14 16-26 4-24-8C-22-15-16-16-13-14C-11-22-4-24 0-20C4-24 11-22 13-14C16-16 22-15 24-8C26 4 14 16 0 17Z" fill="#ffb7a1" {...cut} />
    <path d="M0 14V-15M-3 13L-13-9M3 13L13-9M-6 11L-20-4M6 11L20-4" fill="none" stroke="#ee7c66" strokeWidth="2.5" />
  </>,
  melon: <g transform="rotate(-8)">
    <path d="M-27-10H27C25 14 12 22 0 22C-12 22-25 14-27-10Z" fill="#3aa457" {...cut} />
    <path d="M-23-9H23C21 10 10 17 0 17C-10 17-21 10-23-9Z" fill="#dff7bb" /><path d="M-20-9H20C18 8 9 13.5 0 13.500C-9 13.5-18 8-20-9Z" fill="#ff647b" />
    {[[-11, -2], [0, -3], [11, -2], [-5, 5], [6, 5]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="1.6" ry="2.6" fill="#40222b" />)}
  </g>,
  maple: <g transform="rotate(12)">
    <path d="M0 10V25" stroke={LINE} strokeWidth="8" /><path d="M0 10V25" stroke="#a4431c" strokeWidth="3.5" />
    <path d="M0-26L5-15L12-18L11-7L25-9L20 0L23 4L11 10L12 15L0 12L-12 15L-11 10L-23 4L-20 0L-25-9L-11-7L-12-18L-5-15Z" fill="#f47a2f" {...cut} />
    <path d="M0 11V-17M0 6L-15-3M0 6L15-3" stroke="#b9481c" strokeWidth="2.2" fill="none" />
  </g>,
  pumpkin: <>
    <path d="M-2-13Q-3-22 5-25L8-20Q3-18 4-12Z" fill="#4c9a48" {...cut} />
    <ellipse cx="-13" cy="4" rx="12" ry="15" fill="#f5862c" {...cut} /><ellipse cx="13" cy="4" rx="12" ry="15" fill="#f5862c" {...cut} />
    <ellipse cy="4" rx="13" ry="17" fill="#ff9f3f" />
    <path d="M-13-1L-8-6L-4-1ZM13-1L8-6L4-1ZM-14 6Q0 12 14 6Q10 17 0 17Q-10 17-14 6Z" fill="#5a2a08" /><path d="M-4 8.500H2V12H-4Z" fill="#ff9f3f" />
  </>,
  mushroom: <>
    <path d="M-9 0H9L11 18Q0 25-11 18Z" fill={CREAM} {...cut} />
    <path d="M-26 3C-26-16-13-24 0-24C13-24 26-16 26 3Q0 10-26 3Z" fill="#e9503f" {...cut} />
    <circle cx="-13" cy="-7" r="4.5" fill={CREAM} /><circle cx="3" cy="-14" r="5" fill={CREAM} /><circle cx="15" cy="-3" r="4" fill={CREAM} />
    <circle cx="-4" cy="11" r="1.6" fill="#5a3303" /><circle cx="4" cy="11" r="1.6" fill="#5a3303" />
  </>,
  tree: <>
    <path d="M-5 14H5V23H-5Z" fill="#9b5a32" {...cut} />
    <path d="M0-22L11-7H7L16 5H11L20 17H-20L-11 5H-16L-7-7H-11Z" fill="#35a15a" {...cut} />
    <path d={STAR} transform="translate(0 -21) scale(.36)" fill={GOLD} stroke={LINE} strokeWidth="4" />
    {[[-3, -6, ROSE], [5, 3, GOLD], [-7, 8, '#6fc4f0'], [8, 12, ROSE], [-1, 12, GOLD]].map(([x, y, c]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.7" fill={c as string} />)}
  </>,
};

export type MemoryProp = keyof typeof MEMORY_PROPS;
