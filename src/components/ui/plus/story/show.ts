import type { RefObject } from 'react';
import type { FrogHandle } from '@/components/ui/frog';
import type { PackParticles } from '@/components/ui/packs/packFx';
import type { CompanionMood, Point } from '@/lib/companion/flight';
import { clamp, easeOut, smooth, stamp, TAU } from '../worlds/motion';
import type { Stage, Touch } from '../worlds/World';
import { POINTS, tracePath } from '../worlds/pondNight';
import type { StoryPack } from './storyPack';

export type Mood = 'pond' | 'night' | 'violet' | 'gold' | 'teal' | 'indigo';
export type Face = { mood: CompanionMood; waving: boolean };
export type Nodes = RefObject<Array<HTMLDivElement | null>>;
export type Cast = {
  pond: RefObject<HTMLImageElement | null>;
  seat: RefObject<HTMLDivElement | null>;
  frog: RefObject<FrogHandle | null>;
  veil: RefObject<HTMLCanvasElement | null>;
  deep: RefObject<HTMLCanvasElement | null>;
  pack: RefObject<HTMLCanvasElement | null>;
  source: RefObject<HTMLSpanElement | null>;
  buddy: RefObject<HTMLSpanElement | null>;
  turn: RefObject<HTMLSpanElement | null>;
  cards: Nodes;
  drops: Nodes;
  photos: Nodes;
  pillars: Nodes;
  perks: Nodes;
  prize: RefObject<HTMLDivElement | null>;
  lock: RefObject<HTMLDivElement | null>;
  chips: Nodes;
  pass: RefObject<HTMLDivElement | null>;
};
export type Cues = {
  words: () => void;
  count: (value: number) => void;
  hint: (text: string | null) => void;
  done: () => void;
  face: (face: Face) => void;
  wear: (count: number) => void;
  out: (count: number) => void;
};
export type Guide = { x: number; y: number; size: number; tight: boolean; lit: number; face: Face };
export type Hole = { x: number; y: number; size: number; power: number };
export type Show = {
  still: boolean;
  t: number;
  dt: number;
  clock: number;
  out: number;
  away: number;
  stage: Stage;
  pond: Stage;
  deep: CanvasRenderingContext2D;
  cast: Cast;
  cue: Cues;
  sparks: PackParticles;
  pack: StoryPack;
  warm: HTMLCanvasElement;
  white: HTMLCanvasElement;
  buddy: Point;
  guide: Guide;
  dark: number;
  rays: { x: number; y: number; power: number };
  holes: Hole[];
  at: (key: string, time: number, run: () => void) => void;
  fx: (run: () => void) => void;
};
export type Scene = {
  mood: Mood;
  dusk?: number;
  frame: (show: Show) => void;
  resize?: (show: Show) => void;
  down?: (at: Touch) => void;
  move?: (at: Touch) => void;
  up?: (at: Touch, tapped: boolean) => void;
  hide?: () => void;
  stop?: () => void;
};

export const HAPPY: Face = { mood: 'happy', waving: false };
export const GRIN: Face = { mood: 'grin', waving: false };
export const HELLO: Face = { mood: 'grin', waving: true };

export const show = (node: HTMLElement | null | undefined, on: boolean) => {
  if (node) node.style.visibility = on ? 'visible' : 'hidden';
};

export function guideTo(play: Show, x: number, y: number, size: number, face: Face = HAPPY, tight = false) {
  Object.assign(play.guide, { x, y, size, face, tight });
}

const DIGITS: Record<number, string> = {
  3: 'M20 34C28 4 82-2 86 32C88 56 66 66 44 66C70 64 94 76 92 104C90 146 24 150 10 110',
  7: 'M12 12H92C68 48 48 90 40 138',
};
const HEART = 'M50 34C50 6 6-2 6 40C6 78 34 104 50 126C66 104 94 78 94 40C94-2 50 6 50 34Z';

export function lightPath(days: number | null): Point[] {
  const points = tracePath((days && DIGITS[days]) || HEART);
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const tall = Math.max(...ys) - Math.min(...ys);
  return points.map(({ x, y }) => ({ x: (x - middle.x) / tall, y: (y - middle.y) / tall }));
}

export function drawLight(ink: CanvasRenderingContext2D, points: Point[], { x, y, size, shown, unit, fade = 1, tall = size, tint = ['#ffd75e', '#ff9f2e'] }: {
  x: number; y: number; size: number; shown: number; unit: number; fade?: number; tall?: number; tint?: readonly string[];
}) {
  const until = Math.round(clamp(shown) * POINTS);
  if (until < 1 || fade <= 0) return;
  const color = ink.createLinearGradient(0, y - tall / 2, 0, y + tall / 2);
  color.addColorStop(0, tint[0]);
  color.addColorStop(1, tint[1]);
  ink.globalCompositeOperation = 'lighter';
  for (const [width, alpha, stroke] of [[44, 0.1, color], [28, 0.2, color], [15, 0.85, color], [6, 1, '#fffbe6']] as const) {
    ink.globalAlpha = alpha * fade;
    ink.lineWidth = width * unit;
    ink.strokeStyle = stroke;
    ink.beginPath();
    for (let i = 0; i <= until; i += 1) ink.lineTo(x + points[i].x * size, y + points[i].y * size);
    ink.stroke();
  }
  ink.globalCompositeOperation = 'source-over';
  ink.globalAlpha = 1;
}

export function burstOfLight({ stage, warm }: Show, x: number, y: number, age: number, reach: number) {
  if (age <= 0 || age >= 0.55) return;
  const k = age / 0.55;
  stage.front.globalCompositeOperation = 'lighter';
  stamp(stage.front, warm, x, y, reach * (0.4 + easeOut(k)), undefined, 0.85 * (1 - k));
  stage.front.globalCompositeOperation = 'source-over';
}

export const loop = (clock: number, pace: number, shift = 0) => Math.sin(clock * pace + shift);
export const leaving = (play: Show) => 1 - smooth(play.out);
export const circle = (index: number, total: number, turn: number) => (index / total) * TAU + turn;
