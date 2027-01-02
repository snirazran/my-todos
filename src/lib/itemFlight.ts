'use client';

import { playItemLand } from '@/lib/catchSounds';
import { createLayer, findVisible, prefersReducedMotion } from '@/lib/flyFlight';
import { hapticImpact } from '@/lib/haptics';
import { RARITY_LIGHT } from '@/lib/packs/tiers';
import type { Rarity } from '@/lib/skins/catalog';

type Point = { x: number; y: number };

export type ItemParcel = {
  visual: HTMLElement;
  rarity: Rarity;
  framed?: boolean;
};

type ItemFlightOptions = ItemParcel & {
  from: DOMRect;
  onLand?: () => void;
};

const SIZE = 150;
const LIFT_MS = 300;
const SAMPLES = 24;
const TAIL = 10;
const TAIL_GAP_MS = 13;
const SPARKLES = 11;
const GULP_LEAD_MS = 150;
const GULP_MS = 560;
const GOLD = '#FFC83D';
const STAR = 'M8 0c.5 5.200 2.300 7 8 8-5.700 1-7.500 2.800-8 8-.5-5.200-2.300-7-8-8 5.700-1 7.500-2.800 8-8Z';

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

let inAir = 0;
let waiters: Array<() => void> = [];

export function afterItemFlightsLand(callback: () => void): void {
  if (inAir === 0) callback();
  else waiters.push(callback);
}

function flightEnded() {
  inAir = Math.max(0, inAir - 1);
  if (inAir > 0) return;
  const ready = waiters;
  waiters = [];
  ready.forEach((waiter) => waiter());
}

function findTarget() {
  if (typeof document === 'undefined' || prefersReducedMotion()) return null;
  if (typeof document.body.animate !== 'function') return null;
  return findVisible('[data-inventory-target]');
}

export function canFlyToInventory(): boolean {
  return !!findTarget();
}

function piece(css: string) {
  const node = document.createElement('div');
  node.style.cssText = `position:absolute;will-change:transform,opacity;${css}`;
  return node;
}

function glow(size: number, color: string, stops: string) {
  return `left:${-size / 2}px;top:${-size / 2}px;width:${size}px;height:${size}px;border-radius:50%;background:radial-gradient(circle,${stops.replaceAll('$', color)})`;
}

function star(size: number, color: string) {
  const node = piece(`left:${-size / 2}px;top:${-size / 2}px;width:${size}px;height:${size}px;opacity:0`);
  node.innerHTML = `<svg viewBox="0 0 16 16" width="100%" height="100%"><path d="${STAR}" fill="${color}"/></svg>`;
  return node;
}

function curve(start: Point, end: Point) {
  const down = end.y > start.y;
  const away = (Math.sign(end.x - start.x) || 1) * -Math.max(46, Math.abs(end.x - start.x) * 0.22);
  const rise = Math.min(130, 50 + Math.abs(end.y - start.y) * 0.16);
  const a = { x: start.x + away, y: start.y + (down ? -rise : rise * 0.6) };
  const b = { x: end.x, y: end.y + (down ? -1 : 1) * Math.min(260, Math.abs(end.y - start.y) * 0.62) };
  return (k: number): Point => {
    const q = 1 - k;
    const at = (from: number, one: number, two: number, to: number) =>
      q ** 3 * from + 3 * q * q * k * one + 3 * q * k * k * two + k ** 3 * to;
    return { x: at(start.x, a.x, b.x, end.x), y: at(start.y, a.y, b.y, end.y) };
  };
}

const pace = (t: number) => 0.42 * t + 0.58 * t * t * t;

function timeAt(progress: number) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i += 1) {
    const middle = (low + high) / 2;
    if (pace(middle) < progress) low = middle;
    else high = middle;
  }
  return low;
}

export function flyItemToInventory({ from, visual, rarity, framed = false, onLand }: ItemFlightOptions): void {
  const target = findTarget();
  if (!target) {
    onLand?.();
    return;
  }

  const light = RARITY_LIGHT[rarity] ?? RARITY_LIGHT.common;
  const color = rarity === 'common' ? '#FFD27A' : light.ray;
  const tint = rarity === 'common' ? '#FFF0C9' : light.tint;
  const rect = target.getBoundingClientRect();
  const start = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
  const end = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  const path = curve(start, end);
  const diveMs = Math.round(Math.min(800, 600 + Math.hypot(end.x - start.x, end.y - start.y) * 0.16));
  const total = LIFT_MS + diveMs;
  const liftEnd = LIFT_MS / total;
  const big = Math.max(0.8, Math.min(1.7, (Math.min(from.width, from.height) * 0.84) / SIZE));
  const small = Math.max(0.16, (Math.min(rect.width, rect.height) * 0.8) / SIZE);
  const lean = Math.sign(end.x - start.x) || 1;
  const layer = createLayer();
  inAir += 1;

  const steps = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const t = i / SAMPLES;
    return { offset: liftEnd + (1 - liftEnd) * t, t, at: path(pace(t)) };
  });
  const place = ({ x, y }: Point) => `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
  const travel: Keyframe[] = [
    { transform: place(start), offset: 0 },
    ...steps.map(({ offset, at }) => ({ transform: place(at), offset })),
  ];

  for (let i = TAIL; i >= 1; i -= 1) {
    const k = 1 - i / (TAIL + 1);
    const mover = piece('left:0;top:0');
    const dot = piece(`${glow(lerp(14, 64, k), color, '#fff 0%,$ 26%,transparent 70%')};opacity:0`);
    mover.appendChild(dot);
    layer.appendChild(mover);
    const delay = i * TAIL_GAP_MS;
    mover.animate(travel, { duration: total, delay, fill: 'both' });
    dot.animate(
      [
        { opacity: 0, transform: 'scale(1)', offset: 0 },
        { opacity: 0, transform: 'scale(1)', offset: liftEnd },
        { opacity: lerp(0.18, 0.62, k), transform: 'scale(1)', offset: liftEnd + (1 - liftEnd) * 0.35 },
        { opacity: lerp(0.18, 0.62, k), transform: 'scale(0.42)', offset: 1 },
      ],
      { duration: total, delay, fill: 'backwards' },
    );
  }

  for (let i = 0; i < SPARKLES; i += 1) {
    const progress = 0.06 + (0.86 * i) / (SPARKLES - 1);
    const at = path(progress);
    const side = i % 2 ? 1 : -1;
    const holder = piece(`left:${at.x + side * (6 + Math.random() * 20)}px;top:${at.y + (Math.random() * 22 - 11)}px`);
    const shine = star(lerp(20, 11, progress) + Math.random() * 6, [GOLD, color, tint][i % 3]);
    holder.appendChild(shine);
    layer.appendChild(holder);
    shine.animate(
      [
        { opacity: 0, transform: 'scale(0) rotate(0deg)' },
        { opacity: 1, transform: `translate3d(${side * 3}px,2px,0) scale(1) rotate(${side * 14}deg)`, offset: 0.3 },
        { opacity: 0, transform: `translate3d(${side * 9}px,20px,0) scale(0.2) rotate(${side * 46}deg)` },
      ],
      { duration: 520, delay: LIFT_MS + diveMs * timeAt(progress) + 24, easing: 'ease-out', fill: 'both' },
    );
  }

  const mover = piece('left:0;top:0');
  const token = piece(`left:${-SIZE / 2}px;top:${-SIZE / 2}px;width:${SIZE}px;height:${SIZE}px`);
  const halo = piece(`${glow(SIZE * 1.9, color, `${tint} 0%,$88 30%,transparent 68%`)};left:${-SIZE * 0.45}px;top:${-SIZE * 0.45}px`);
  const art = piece(
    framed
      ? 'inset:12% 4%;border-radius:20px;overflow:hidden;background:#fff;border:5px solid #fff;box-shadow:0 10px 22px rgb(15 23 42 / 0.32)'
      : 'inset:0;filter:drop-shadow(0 7px 8px rgb(15 23 42 / 0.28))',
  );
  visual.style.cssText = `${visual.style.cssText};position:absolute;inset:0;width:100%;height:100%`;
  art.appendChild(visual);
  token.append(halo, art);
  mover.appendChild(token);
  layer.appendChild(mover);

  halo.animate(
    [
      { opacity: 0, transform: 'scale(0.5)', offset: 0 },
      { opacity: 0.95, transform: 'scale(1)', offset: liftEnd * 0.7 },
      { opacity: 0.7, transform: 'scale(0.9)', offset: liftEnd + (1 - liftEnd) * 0.4 },
      { opacity: 0.55, transform: 'scale(0.75)', offset: 1 },
    ],
    { duration: total, fill: 'both' },
  );
  token.animate(
    [
      { transform: `scale(${big * 0.8}) rotate(0deg)`, offset: 0, easing: 'cubic-bezier(0.25,0.9,0.35,1)' },
      { transform: `scale(${big * 1.2}, ${big * 1.12}) rotate(${-lean * 7}deg)`, offset: liftEnd * 0.62, easing: 'cubic-bezier(0.4,0,0.6,1)' },
      { transform: `scale(${big * 1.06}, ${big * 1.1}) rotate(${-lean * 9}deg)`, offset: liftEnd },
      ...steps.slice(1).map(({ offset, t }) => {
        const size = lerp(big * 1.07, small, t ** 1.35);
        const stretch = 0.2 * t * t;
        const turn = lean * (lerp(-9, 15, Math.min(1, t * 1.7)) * (1 - t ** 5));
        return { transform: `scale(${(size * (1 - stretch)).toFixed(4)}, ${(size * (1 + stretch)).toFixed(4)}) rotate(${turn.toFixed(2)}deg)`, offset };
      }),
    ],
    { duration: total, fill: 'both' },
  );
  const flight = mover.animate(travel, { duration: total, fill: 'both' });

  const origin = target.style.transformOrigin;
  target.style.transformOrigin = '50% 88%';
  const gulp = target.animate(
    [
      { transform: 'scale(1)', offset: 0, easing: 'ease-out' },
      { transform: 'scale(0.9, 1.16)', offset: GULP_LEAD_MS / (GULP_LEAD_MS + GULP_MS), easing: 'cubic-bezier(0.2,0.8,0.4,1)' },
      { transform: 'scale(1.36, 0.74)', offset: 0.36, easing: 'ease-in-out' },
      { transform: 'scale(0.9, 1.17)', offset: 0.56, easing: 'ease-in-out' },
      { transform: 'scale(1.07, 0.95)', offset: 0.76, easing: 'ease-in-out' },
      { transform: 'scale(1)', offset: 1 },
    ],
    { duration: GULP_LEAD_MS + GULP_MS, delay: total - GULP_LEAD_MS },
  );
  const settle = () => {
    target.style.transformOrigin = origin;
  };
  gulp.onfinish = settle;
  gulp.oncancel = settle;

  flight.onfinish = () => {
    mover.remove();
    playItemLand();
    hapticImpact();
    welcome(layer, end, color, tint);
    onLand?.();
    flightEnded();
  };
  flight.oncancel = () => {
    layer.remove();
    gulp.cancel();
    onLand?.();
    flightEnded();
  };
}

function welcome(layer: HTMLElement, { x, y }: Point, color: string, tint: string) {
  const center = piece(`left:${x}px;top:${y}px`);
  layer.appendChild(center);
  const bloom = piece(glow(120, color, `${tint} 0%,$99 34%,transparent 70%`));
  center.appendChild(bloom);
  bloom.animate(
    [
      { transform: 'scale(0.35)', opacity: 0.95 },
      { transform: 'scale(1.15)', opacity: 0 },
    ],
    { duration: 460, easing: 'cubic-bezier(0.2,0.8,0.3,1)', fill: 'both' },
  );
  const ring = piece(`left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;border:3px solid ${color}`);
  center.appendChild(ring);
  ring.animate(
    [
      { transform: 'scale(0.45)', opacity: 0.9 },
      { transform: 'scale(1.5)', opacity: 0 },
    ],
    { duration: 520, easing: 'cubic-bezier(0.15,0.8,0.3,1)', fill: 'both' },
  );

  const count = 9;
  const up = y > window.innerHeight / 2 ? -1 : 1;
  for (let i = 0; i < count; i += 1) {
    const angle = lerp(0.1, 0.9, i / (count - 1)) * Math.PI + (Math.random() - 0.5) * 0.2;
    const reach = 40 + (i % 3) * 14 + Math.random() * 10;
    const shine = star(9 + (i % 3) * 4, [GOLD, color, tint][i % 3]);
    center.appendChild(shine);
    const px = Math.cos(angle) * reach;
    const py = Math.sin(angle) * reach * up;
    shine.animate(
      [
        { transform: 'translate3d(0,0,0) scale(0.3) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(0.1,0.8,0.3,1)' },
        { transform: `translate3d(${px}px,${py}px,0) scale(1) rotate(40deg)`, opacity: 1, offset: 0.5, easing: 'cubic-bezier(0.5,0,0.9,0.6)' },
        { transform: `translate3d(${px * 1.1}px,${py + 20}px,0) scale(0.1) rotate(80deg)`, opacity: 0 },
      ],
      { duration: 640 + (i % 3) * 60, fill: 'both' },
    );
  }
  window.setTimeout(() => layer.remove(), 900);
}
