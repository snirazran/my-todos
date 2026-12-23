import type { ReactNode } from 'react';

const BODY = 'M19 48C12 28 34 19 42 34Q50 32 58 34C68 18 88 30 81 48C100 80 74 89 50 89S1 78 19 48Z';
const STAR = 'M0-10L3-3.500L10-2.700L5 2L6 9L0 5.500L-6 9L-5 2L-10-2.700L-3-3.500Z';
const HEART = 'M0 9C-4 6-12 1-9-5C-7-11-1-9 0-5C1-9 7-11 9-5C12 1 4 6 0 9Z';
const DARK = '#1c302d';
const cut = { stroke: '#fff', strokeWidth: 5 } as const;

type Eyes = 'open' | 'up' | 'in' | 'happy' | 'calm' | 'wink' | 'star' | 'heart' | 'none';
type Mouth = 'smile' | 'laugh' | 'soft' | 'oh' | 'none';

const lash = (x: number, bend: number) => <path key={x} d={`M${x - 7} 43q7 ${bend} 14 0`} fill="none" stroke={DARK} strokeWidth="5" />;
const LOOK = { open: [2, -4], up: [0, -5], in: [4, -2] } as const;

function eye(x: number, eyes: Eyes) {
  if (eyes === 'none') return null;
  if (eyes === 'happy' || (eyes === 'wink' && x > 50)) return lash(x, -12);
  if (eyes === 'calm') return lash(x, 9);
  if (eyes === 'star') return <path key={x} d={STAR} transform={`translate(${x} 41) scale(1.150)`} fill="#ffca45" stroke={DARK} strokeWidth="3" />;
  if (eyes === 'heart') return <path key={x} d={HEART} transform={`translate(${x} 42)`} fill="#f65775" stroke="#fff" strokeWidth="2.5" />;
  const [dx, dy] = LOOK[eyes === 'wink' ? 'open' : eyes];
  return <g key={x}><ellipse cx={x} cy="42" rx="7.5" ry="9" fill={DARK} /><circle cx={x + dx} cy={42 + dy} r="3.4" fill="#fff" /></g>;
}

const MOUTHS: Record<Mouth, ReactNode> = {
  none: null,
  smile: <path d="M42 53Q50 63 58 53Z" fill={DARK} />,
  laugh: <><path d="M38 52Q50 55 62 52Q60 70 50 70Q40 70 38 52Z" fill={DARK} /><path d="M43 65Q50 59 57 65Q54 70 50 70Q46 70 43 65Z" fill="#ff8697" /></>,
  soft: <path d="M42 54Q50 61 58 54" fill="none" stroke={DARK} strokeWidth="4.5" />,
  oh: <ellipse cx="50" cy="58" rx="5" ry="6" fill={DARK} />,
};

const flower = (x: number, y: number, petal: string, s = 1) => (
  <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
    {[0, 72, 144, 216, 288].map((r) => <circle key={r} cy="-8" r="6.5" transform={`rotate(${r})`} fill={petal} stroke="#e7c9a6" strokeWidth="1" />)}
    <circle r="5.5" fill="#ffbe41" />
  </g>
);
const scarf = (main: string, stripe: string) => <>
  <path d="M62 72L78 74L80 94L64 94Z" fill={main} {...cut} strokeWidth="4" />
  <path d="M16 66Q50 82 84 66L87 77Q50 95 13 77Z" fill={main} {...cut} strokeWidth="4" />
  <path d="M30 73L28 84M50 77V88M70 73L72 84" stroke={stripe} strokeWidth="5" />
</>;

const WEAR = {
  headphones: <>
    <path d="M13 48C8 6 92 6 87 48" fill="none" stroke="#fff" strokeWidth="13" /><path d="M13 48C8 6 92 6 87 48" fill="none" stroke="#254752" strokeWidth="7" />
    {[4, 80].map((x) => <rect key={x} x={x} y="38" width="16" height="27" rx="8" fill="#ffca45" {...cut} strokeWidth="4" />)}
  </>,
  glasses: <g fill="#fff" fillOpacity=".35" stroke="#5a3a86" strokeWidth="4.5"><circle cx="31" cy="43" r="14" /><circle cx="69" cy="43" r="14" /><path d="M45 42Q50 38 55 42" fill="none" /></g>,
  shades: <><path d="M14 38H86" stroke={DARK} strokeWidth="6" /><path d="M17 36H47Q46 57 33 57Q18 56 17 36ZM53 36H83Q82 56 67 57Q54 57 53 36Z" fill={DARK} /><path d="M24 41L32 49M60 41L68 49" stroke="#fff" strokeWidth="4" /></>,
  band: <g transform="translate(0 6)"><path d="M82 30L98 22L95 34L99 43L83 37Z" fill="#f65775" {...cut} strokeWidth="4" /><path d="M16 34Q50 20 84 34L84 24Q50 10 16 24Z" fill="#f65775" {...cut} strokeWidth="4" /></g>,
  crown: <><path d="M32 28L25 3L40 13L50-2L60 13L75 3L68 28Q50 33 32 28Z" fill="#ffcb39" {...cut} /><path d="M50 12L55 18L50 24L45 18Z" fill="#ff637d" /></>,
  santa: <><path d="M24 26Q34-12 66-6Q84-2 92 18Q80 10 70 12Q76 18 77 27Z" fill="#e5484f" {...cut} /><path d="M19 28Q50 14 81 28" stroke="#fff" strokeWidth="13" fill="none" /><circle cx="92" cy="20" r="8" fill="#fff" /></>,
  witch: <><path d="M31 24L49-20Q62-24 70-13L60-11L70 24Z" fill="#5b3f9e" {...cut} /><path d="M10 28Q50 10 90 28Q50 40 10 28Z" fill="#5b3f9e" {...cut} strokeWidth="4" /><path d="M35 15Q50 10 66 15L68 23Q50 18 32 23Z" fill="#ff9f3f" /></>,
  beanie: <><circle cx="50" cy="-6" r="9" fill="#fff" /><path d="M24 27C24-12 76-12 76 27Z" fill="#fa7b97" {...cut} /><path d="M21 27Q50 13 79 27" stroke="#ffd6de" strokeWidth="11" fill="none" /></>,
  scarfRed: scarf('#e5484f', '#ffd1c4'),
  scarfBlue: scarf('#3f8fd0', '#d3edfb'),
  scarfGold: scarf('#e8951f', '#ffe9b8'),
  daisies: <>{flower(28, 24, '#fffdf6')}{flower(50, 29, '#fffdf6', 0.9)}{flower(72, 24, '#fffdf6')}</>,
  blossom: flower(74, 24, '#ffb0c8', 1.35),
  leafHat: <><path d="M20 28Q24-2 52 0Q82 2 86 26Q52 38 20 28Z" fill="#7ecb4b" {...cut} /><path d="M30 25Q52 8 78 22M53 1L58-9" fill="none" stroke="#2c7d3d" strokeWidth="4.5" /></>,
  mapleHat: <g transform="translate(50 16) rotate(-14) scale(1.150)"><path d="M0-24L5-14L12-17L11-6L25-8L20 1L23 5L0 14L-23 5L-20 1L-25-8L-11-6L-12-17L-5-14Z" fill="#f47a2f" stroke="#fff" strokeWidth="4" /><path d="M0 10V-14M0 6L-14-2M0 6L14-2" stroke="#b9481c" strokeWidth="2.5" fill="none" /></g>,
} as const;

const ARMS = {
  up: ['M18 66Q4 56 5 36', 'M82 66Q96 56 95 36'],
  wave: ['M82 66Q98 56 96 36'],
  hug: ['M78 74Q100 78 112 64'],
} as const;

export type MemoryPal = {
  x: number;
  y: number;
  s?: number;
  tilt?: number;
  flip?: boolean;
  eyes?: Eyes;
  mouth?: Mouth;
  wear?: (keyof typeof WEAR)[];
  arms?: keyof typeof ARMS;
  back?: boolean;
};

export function Pal({ paint, skin, pal }: { paint: string; skin: string; pal: MemoryPal }) {
  const { x, y, s = 0.46, tilt = 0, flip, eyes = 'open', mouth = 'smile', wear, arms, back } = pal;
  const limbs = arms && ARMS[arms].map((d) => <g key={d} fill="none"><path d={d} stroke="#fff" strokeWidth="19" /><path d={d} stroke={skin} strokeWidth="10" /></g>);
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${flip ? -s : s} ${s}) translate(-50 -56)`}>
      {arms !== 'hug' && limbs}
      <path d={BODY} fill={`url(#${paint})`} {...cut} />
      {back ? <g fill={skin} fillOpacity=".55"><ellipse cx="38" cy="62" rx="6" ry="4.5" /><ellipse cx="58" cy="54" rx="4.5" ry="3.5" /><ellipse cx="60" cy="72" rx="7" ry="5" /></g> : <>
        <ellipse cx="50" cy="80" rx="22" ry="10" fill="#fff1d2" />
        {[31, 69].map((at) => eye(at, eyes))}
        <ellipse cx="24" cy="57" rx="6" ry="4" fill="#ff9c99" /><ellipse cx="76" cy="57" rx="6" ry="4" fill="#ff9c99" />
        {MOUTHS[mouth]}
      </>}
      {wear?.map((item) => <g key={item}>{WEAR[item]}</g>)}
      {arms === 'hug' && limbs}
    </g>
  );
}
