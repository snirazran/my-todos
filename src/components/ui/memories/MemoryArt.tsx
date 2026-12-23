import { useId } from 'react';
import type { KeepsakeId } from '@/lib/friends/social';
import { cn } from '@/lib/utils';
import { Pal, type MemoryPal } from './MemoryPals';
import { MEMORY_PROPS, type MemoryProp } from './MemoryProps';

type Scene = {
  prop: MemoryProp;
  rim: string;
  sky: [string, string];
  water: string;
  buddy: [string, string];
  stars?: boolean;
  cast: MemoryPal[];
  at?: [x: number, y: number, scale?: number];
  behind?: boolean;
};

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
  'first-duo': { prop: 'sprout', rim: '#3f8f45', sky: DAY, water: '#4fb8a8', buddy: BLUE,
    at: [50, 62, 0.85], cast: [{ x: 29, y: 70, s: 0.42, tilt: 6, eyes: 'in' }, { x: 71, y: 70, s: 0.42, tilt: -6, flip: true, eyes: 'in', mouth: 'oh' }] },
  'seven-together': { prop: 'clover', rim: '#2f8550', sky: MEADOW, water: '#4fb8a8', buddy: PINK,
    cast: [{ x: 34, y: 77, tilt: 9, eyes: 'happy' }, { x: 66, y: 77, tilt: -9, flip: true, eyes: 'happy', mouth: 'soft' }] },
  'thirty-together': { prop: 'legend', rim: '#d98a16', sky: DAWN, water: '#55b3a6', buddy: PURPLE,
    at: [50, 27, 0.95], cast: [{ x: 31, y: 74, s: 0.4, tilt: -8, eyes: 'star', mouth: 'laugh', arms: 'up' }, { x: 69, y: 74, s: 0.4, tilt: 8, flip: true, eyes: 'happy', mouth: 'laugh', arms: 'up' }] },
  'hundred-together': { prop: 'hundred', rim: '#b8472f', sky: ['#ff9b7a', '#ffe0a3'], water: '#4aa99d', buddy: BLUE,
    at: [50, 74, 0.8], cast: [{ x: 31, y: 56, s: 0.45, tilt: -4, eyes: 'happy', mouth: 'laugh', wear: ['crown'] }, { x: 69, y: 56, s: 0.45, tilt: 4, flip: true, eyes: 'wink', wear: ['crown'] }] },
  'in-step': { prop: 'flame', rim: '#e0651c', sky: ['#5a4a9c', '#ff9f7c'], water: '#3b8f95', buddy: ORANGE,
    at: [50, 27, 0.95], cast: [{ x: 33, y: 78, s: 0.44, tilt: 10, wear: ['band'], mouth: 'soft' }, { x: 69, y: 78, s: 0.44, tilt: 10, wear: ['band'], mouth: 'soft' }] },
  'quiet-company': { prop: 'headphones', rim: '#2f7fb5', sky: ['#5fb9ea', '#cdeefa'], water: '#4fb1b8', buddy: PURPLE,
    at: [50, 28, 0.9], cast: [{ x: 32, y: 72, s: 0.44, tilt: 8, eyes: 'calm', mouth: 'soft', wear: ['headphones'] }, { x: 68, y: 72, s: 0.44, tilt: -8, flip: true, eyes: 'calm', mouth: 'soft', wear: ['headphones'] }] },
  'study-buddies': { prop: 'book', rim: '#5a4fa8', sky: NIGHT, water: '#33718f', buddy: BLUE, stars: true,
    at: [50, 79, 0.95], cast: [{ x: 32, y: 57, s: 0.45, tilt: 5, wear: ['glasses'], mouth: 'soft' }, { x: 68, y: 57, s: 0.45, tilt: -5, flip: true, mouth: 'oh' }] },
  'full-pond': { prop: 'pads', rim: '#2b8a86', sky: ['#5cc9b8', '#c9f2d6'], water: '#3fa79c', buddy: BLUE,
    at: [50, 26, 0.85], cast: [{ x: 33, y: 60, s: 0.3 }, { x: 67, y: 60, s: 0.3, flip: true, eyes: 'happy' }, { x: 28, y: 79, s: 0.34, eyes: 'wink' }, { x: 72, y: 79, s: 0.34, flip: true, mouth: 'laugh' }] },
  'one-moon': { prop: 'moon', rim: '#5a4fa8', sky: NIGHT, water: '#33718f', buddy: PINK, stars: true,
    at: [50, 32, 1.05], cast: [{ x: 37, y: 79, s: 0.44, tilt: 8, back: true }, { x: 64, y: 79, s: 0.44, tilt: -8, flip: true, back: true }] },
  'around-the-sun': { prop: 'sun', rim: '#d98a16', sky: ['#6cc8f2', '#fdf3bf'], water: '#4fb8a8', buddy: BLUE,
    at: [50, 28, 1], cast: [{ x: 30, y: 78, s: 0.44, tilt: -10, eyes: 'calm', mouth: 'laugh', wear: ['blossom'] }, { x: 70, y: 78, s: 0.44, tilt: 10, flip: true, eyes: 'happy', arms: 'wave' }] },
  'wrapped-with-love': { prop: 'gift', rim: '#c9406a', sky: BLUSH, water: '#5cb8b0', buddy: ORANGE,
    at: [58, 74, 0.95], cast: [{ x: 59, y: 51, s: 0.46, flip: true, eyes: 'star', mouth: 'laugh', arms: 'up' }, { x: 24, y: 74, s: 0.4, tilt: 6, eyes: 'happy' }] },
  'pen-pals': { prop: 'letters', rim: '#c9406a', sky: ['#f7a9c0', '#fff0d8'], water: '#5cb8b0', buddy: PURPLE,
    at: [50, 34, 0.95], cast: [{ x: 26, y: 72, s: 0.4, tilt: -10, eyes: 'heart', arms: 'wave' }, { x: 74, y: 72, s: 0.4, tilt: 10, flip: true, eyes: 'happy', arms: 'wave' }] },
};

const MONTHS: Scene[] = [
  { prop: 'snowflake', rim: '#3c86bd', sky: ['#5a9fd6', '#d3edfb'], water: '#7cc3d8', buddy: PINK,
    at: [50, 24, 0.9], cast: [{ x: 33, y: 74, s: 0.43, tilt: 6, eyes: 'happy', wear: ['beanie', 'scarfBlue'] }, { x: 67, y: 74, s: 0.43, tilt: -6, flip: true, mouth: 'oh', wear: ['scarfRed'] }] },
  { prop: 'valentine', rim: '#c9406a', sky: BLUSH, water: '#5cb8b0', buddy: PINK,
    at: [50, 28, 0.9], cast: [{ x: 35, y: 77, tilt: 12, eyes: 'calm', mouth: 'soft' }, { x: 65, y: 77, tilt: -4, flip: true, eyes: 'heart' }] },
  { prop: 'tulip', rim: '#3f8f45', sky: MEADOW, water: '#4fb8a8', buddy: PURPLE,
    at: [50, 58, 1.05], behind: true, cast: [{ x: 27, y: 77, s: 0.4, tilt: 8, eyes: 'calm', mouth: 'soft' }, { x: 73, y: 77, s: 0.4, tilt: -4, wear: ['blossom'] }] },
  { prop: 'shower', rim: '#3c7fae', sky: ['#7ea9c9', '#cfe5ec'], water: '#4b9fb0', buddy: ORANGE,
    at: [50, 25, 1], cast: [{ x: 33, y: 77, s: 0.44, eyes: 'up', wear: ['leafHat'] }, { x: 67, y: 77, s: 0.44, flip: true, eyes: 'happy', mouth: 'laugh', wear: ['leafHat'] }] },
  { prop: 'daisy', rim: '#3f8f45', sky: ['#78cdf2', '#d9f6cf'], water: '#4fb8a8', buddy: PINK,
    at: [50, 28, 0.95], cast: [{ x: 32, y: 77, tilt: -6, eyes: 'happy', wear: ['daisies'] }, { x: 68, y: 77, tilt: 6, flip: true, wear: ['daisies'] }] },
  { prop: 'shades', rim: '#1f8fa6', sky: ['#45bdec', '#c8f3f0'], water: '#2fb0b8', buddy: PURPLE,
    at: [50, 27, 0.95], cast: [{ x: 33, y: 76, s: 0.42, tilt: -4, wear: ['shades'], mouth: 'soft' }, { x: 67, y: 76, s: 0.42, tilt: 4, flip: true, wear: ['shades'], mouth: 'laugh' }] },
  { prop: 'shell', rim: '#dd6e52', sky: ['#74d2ee', '#fff0cf'], water: '#38b3bd', buddy: BLUE,
    at: [50, 34, 1.05], cast: [{ x: 31, y: 82, s: 0.42, tilt: -6, eyes: 'happy' }, { x: 69, y: 82, s: 0.42, tilt: 6, flip: true, mouth: 'oh', eyes: 'up' }] },
  { prop: 'melon', rim: '#c9406a', sky: ['#8fe0c0', '#f6fbd0'], water: '#4fb8a8', buddy: ORANGE,
    at: [50, 78, 1.1], cast: [{ x: 32, y: 55, s: 0.45, tilt: 4, eyes: 'happy', mouth: 'laugh' }, { x: 68, y: 55, s: 0.45, tilt: -4, flip: true, eyes: 'star', mouth: 'oh' }] },
  { prop: 'maple', rim: '#a4572b', sky: DAWN, water: '#5fa79a', buddy: BLUE,
    at: [50, 27, 0.9], cast: [{ x: 33, y: 75, s: 0.44, tilt: 6, eyes: 'up', mouth: 'oh', wear: ['scarfGold'] }, { x: 67, y: 75, s: 0.44, flip: true, eyes: 'happy', wear: ['mapleHat'] }] },
  { prop: 'pumpkin', rim: '#6a3f99', sky: ['#4b3a86', '#c783b8'], water: '#3d6f91', buddy: PURPLE, stars: true,
    at: [70, 72, 1], cast: [{ x: 34, y: 66, s: 0.5, tilt: -6, eyes: 'wink', wear: ['witch'] }, { x: 70, y: 48, s: 0.4, flip: true, eyes: 'happy', mouth: 'laugh', tilt: 6 }] },
  { prop: 'mushroom', rim: '#8a5a34', sky: ['#c9b58a', '#f6ecc9'], water: '#6fa88c', buddy: ORANGE,
    at: [50, 49, 1.45], behind: true, cast: [{ x: 28, y: 76, s: 0.38, tilt: 6, eyes: 'calm', mouth: 'soft' }, { x: 72, y: 76, s: 0.38, tilt: -6, flip: true, eyes: 'up' }] },
  { prop: 'tree', rim: '#b23a46', sky: WINTER, water: '#7cc3d8', buddy: PINK,
    at: [50, 38, 1.35], behind: true, cast: [{ x: 29, y: 77, s: 0.42, tilt: 6, flip: true, eyes: 'happy', wear: ['santa'] }, { x: 71, y: 77, s: 0.42, tilt: -6, mouth: 'laugh', wear: ['santa'] }] },
];

function sceneFor(id: string): Scene {
  const month = /^pond-party-\d{4}-(\d{2})$/.exec(id)?.[1];
  return SCENES[id] ?? MONTHS[Number(month) - 1] ?? SCENES['first-duo'];
}

export function MemoryArt({ id, className, faded }: { id: KeepsakeId | string; className?: string; faded?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const { prop, rim, sky, water, buddy, stars, cast, behind, at: [x, y, scale = 1] = [50, 30] } = sceneFor(id);
  const skins = [GREEN, buddy, PINK, ORANGE];
  const object = <g transform={`translate(${x} ${y}) scale(${scale})`}>{MEMORY_PROPS[prop]}</g>;
  const fills = { sky, ...Object.fromEntries(cast.map((_, i) => ['pal' + i, skins[i]])) };
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round"
      className={cn('block shrink-0 overflow-visible', faded ? 'opacity-45 grayscale' : 'drop-shadow-[0_3px_2px_rgba(46,39,20,0.22)]', className)}>
      <defs>
        {Object.entries(fills).map(([name, [from, to]]) => (
          <linearGradient key={name} id={uid + name} x2="0" y2="1"><stop stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient>
        ))}
        <clipPath id={uid + 'clip'}><circle cx="50" cy="53" r="38" /></clipPath>
        <clipPath id={uid + 'frogs'}><path d="M-10-20H110V53H88A38 38 0 0 1 12 53H-10Z" /></clipPath>
      </defs>
      <circle cx="50" cy="53" r="46" fill="#fff" />
      <circle cx="50" cy="53" r="42.5" fill={rim} />
      <circle cx="50" cy="53" r="38" fill={`url(#${uid}sky)`} />
      <g clipPath={`url(#${uid}clip)`}>
        {stars && [[24, 36], [78, 40], [70, 24], [30, 22]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.4" fill="#fff6c2" />)}
        <path d="M8 71Q29 66 50 71T92 71V95H8Z" fill={water} />
        <path d="M20 86h14M66 86h14" stroke="#fff" strokeOpacity=".45" strokeWidth="2" />
      </g>
      {behind && object}
      <g clipPath={`url(#${uid}frogs)`}>
        {cast.map((pal, i) => <Pal key={i} paint={uid + 'pal' + i} skin={skins[i][1]} pal={pal} />)}
      </g>
      {!behind && object}
    </svg>
  );
}
