import { useId } from 'react';
import type { KeepsakeId } from '@/lib/friends/social';
import { cn } from '@/lib/utils';
import { MEMORY_PROPS, type MemoryProp } from './MemoryProps';

type Scene = { prop: MemoryProp; rim: string; sky: [string, string]; water: string; buddy: [string, string]; stars?: boolean };

const GREEN: [string, string] = ['#ccdf75', '#80ad46'];
const PINK: [string, string] = ['#ffcad7', '#ec82ac'];
const BLUE: [string, string] = ['#bdeefa', '#5ea9df'];
const PURPLE: [string, string] = ['#dccbff', '#9382ed'];
const ORANGE: [string, string] = ['#ffda7f', '#f58745'];

const DAY: [string, string] = ['#7fd3f5', '#d8f5ef'];
const NIGHT: [string, string] = ['#3d3b86', '#8a78cf'];
const DAWN: [string, string] = ['#ffb48a', '#ffe9b8'];
const WINTER: [string, string] = ['#a8d8f5', '#eefaff'];
const MEADOW: [string, string] = ['#a5e3b4', '#eefbd0'];
const BLUSH: [string, string] = ['#ffb3c7', '#ffeadf'];

const SCENES: Record<string, Scene> = {
  'first-duo': { prop: 'sprout', rim: '#3f8f45', sky: DAY, water: '#4fb8a8', buddy: BLUE },
  'seven-together': { prop: 'clover', rim: '#2f8550', sky: MEADOW, water: '#4fb8a8', buddy: PINK },
  'thirty-together': { prop: 'legend', rim: '#d98a16', sky: DAWN, water: '#55b3a6', buddy: PURPLE },
  'hundred-together': { prop: 'hundred', rim: '#b8472f', sky: ['#ff9b7a', '#ffe0a3'], water: '#4aa99d', buddy: BLUE },
  'in-step': { prop: 'flame', rim: '#e0651c', sky: ['#5a4a9c', '#ff9f7c'], water: '#3b8f95', buddy: ORANGE },
  'quiet-company': { prop: 'headphones', rim: '#2f7fb5', sky: ['#5fb9ea', '#cdeefa'], water: '#4fb1b8', buddy: PURPLE },
  'study-buddies': { prop: 'book', rim: '#5a4fa8', sky: NIGHT, water: '#33718f', buddy: BLUE, stars: true },
  'full-pond': { prop: 'pads', rim: '#2b8a86', sky: ['#5cc9b8', '#c9f2d6'], water: '#3fa79c', buddy: PINK },
  'one-moon': { prop: 'moon', rim: '#5a4fa8', sky: NIGHT, water: '#33718f', buddy: PINK, stars: true },
  'around-the-sun': { prop: 'sun', rim: '#d98a16', sky: ['#6cc8f2', '#fdf3bf'], water: '#4fb8a8', buddy: BLUE },
  'wrapped-with-love': { prop: 'gift', rim: '#c9406a', sky: BLUSH, water: '#5cb8b0', buddy: ORANGE },
  'pen-pals': { prop: 'letters', rim: '#c9406a', sky: ['#f7a9c0', '#fff0d8'], water: '#5cb8b0', buddy: PURPLE },
};

const MONTHS: Scene[] = [
  { prop: 'snowflake', rim: '#3c86bd', sky: ['#5a9fd6', '#d3edfb'], water: '#7cc3d8', buddy: PINK },
  { prop: 'valentine', rim: '#c9406a', sky: BLUSH, water: '#5cb8b0', buddy: PINK },
  { prop: 'tulip', rim: '#3f8f45', sky: MEADOW, water: '#4fb8a8', buddy: PURPLE },
  { prop: 'shower', rim: '#3c7fae', sky: ['#7ea9c9', '#cfe5ec'], water: '#4b9fb0', buddy: ORANGE },
  { prop: 'daisy', rim: '#3f8f45', sky: ['#78cdf2', '#d9f6cf'], water: '#4fb8a8', buddy: PINK },
  { prop: 'shades', rim: '#1f8fa6', sky: ['#45bdec', '#c8f3f0'], water: '#2fb0b8', buddy: PURPLE },
  { prop: 'shell', rim: '#dd6e52', sky: ['#74d2ee', '#fff0cf'], water: '#38b3bd', buddy: BLUE },
  { prop: 'melon', rim: '#c9406a', sky: ['#8fe0c0', '#f6fbd0'], water: '#4fb8a8', buddy: ORANGE },
  { prop: 'maple', rim: '#a4572b', sky: DAWN, water: '#5fa79a', buddy: BLUE },
  { prop: 'pumpkin', rim: '#6a3f99', sky: ['#4b3a86', '#c783b8'], water: '#3d6f91', buddy: PURPLE, stars: true },
  { prop: 'mushroom', rim: '#8a5a34', sky: ['#c9b58a', '#f6ecc9'], water: '#6fa88c', buddy: ORANGE },
  { prop: 'tree', rim: '#b23a46', sky: WINTER, water: '#7cc3d8', buddy: PINK },
];

function sceneFor(id: string): Scene {
  const month = /^pond-party-\d{4}-(\d{2})$/.exec(id)?.[1];
  return SCENES[id] ?? MONTHS[Number(month) - 1] ?? SCENES['first-duo'];
}

const FACE = 'M19 48C12 28 34 19 42 34Q50 32 58 34C68 18 88 30 81 48C100 80 74 89 50 89S1 78 19 48Z';

function Pal({ paint, x, flip }: { paint: string; x: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} 51) scale(${flip ? -0.46 : 0.46} .46)`}>
      <path d={FACE} fill={`url(#${paint})`} stroke="#fff" strokeWidth="5" />
      <ellipse cx="50" cy="80" rx="22" ry="10" fill="#fff1d2" />
      {[31, 70].map((eye) => <g key={eye}>
        <ellipse cx={eye} cy="42" rx="7.5" ry="9" fill="#1c302d" />
        <circle cx={eye + 2} cy="38" r="3.2" fill="#fff" />
      </g>)}
      <ellipse cx="24" cy="56" rx="6" ry="4" fill="#ff9c99" /><ellipse cx="76" cy="56" rx="6" ry="4" fill="#ff9c99" />
      <path d="M42 52Q50 62 58 52Z" fill="#1c302d" />
    </g>
  );
}

export function MemoryArt({ id, className, faded }: { id: KeepsakeId | string; className?: string; faded?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const { prop, rim, sky, water, buddy, stars } = sceneFor(id);
  const fills = { sky, me: GREEN, pal: buddy };
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round"
      className={cn('block shrink-0 overflow-visible', faded ? 'opacity-45 grayscale' : 'drop-shadow-[0_3px_2px_rgba(46,39,20,0.22)]', className)}>
      <defs>
        {Object.entries(fills).map(([name, [from, to]]) => (
          <linearGradient key={name} id={uid + name} x2="0" y2="1"><stop stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient>
        ))}
        <clipPath id={uid + 'clip'}><circle cx="50" cy="53" r="38" /></clipPath>
      </defs>
      <circle cx="50" cy="53" r="46" fill="#fff" />
      <circle cx="50" cy="53" r="42.5" fill={rim} />
      <circle cx="50" cy="53" r="38" fill={`url(#${uid}sky)`} />
      <g clipPath={`url(#${uid}clip)`}>
        {stars && [[24, 36], [78, 40], [70, 24], [30, 22]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.4" fill="#fff6c2" />)}
        <path d="M8 71Q29 66 50 71T92 71V95H8Z" fill={water} />
        <path d="M20 86h14M66 86h14" stroke="#fff" strokeOpacity=".45" strokeWidth="2" />
        <Pal paint={uid + 'pal'} x={91} flip />
        <Pal paint={uid + 'me'} x={9} />
      </g>
      <g transform="translate(50 30)">{MEMORY_PROPS[prop]}</g>
    </svg>
  );
}
