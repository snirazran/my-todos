'use client';

import { playFlyLand } from '@/lib/catchSounds';
import { createFlySprite, type FlySprite } from '@/lib/flySprite';

type FlightOptions = {
  from: DOMRect;
  parked?: ParkedFlies | null;
  to?: Element | null;
  count: number;
  onFirstLand?: () => void;
  onAllLanded?: () => void;
};

let counterHolds = 0;
const holdListeners = new Set<() => void>();

function notifyHolds() {
  holdListeners.forEach((listener) => listener());
}

export function subscribeFlyCounterHold(listener: () => void) {
  holdListeners.add(listener);
  return () => {
    holdListeners.delete(listener);
  };
}

export function isFlyCounterHeld() {
  return counterHolds > 0;
}

export function holdFlyCounter(): () => void {
  counterHolds += 1;
  notifyHolds();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    counterHolds = Math.max(0, counterHolds - 1);
    notifyHolds();
  };
}

const FLY_SIZE = 56;
const MAX_FLIES = 8;
const BURST_MS = 260;
const TAKEOFF_MS = 190;
const HANG_MS = 70;
const PARKED_TTL_MS = 4000;
const BURST_EASE = 'cubic-bezier(0.2,0.9,0.3,1)';

function onScreen(node: Element) {
  const rect = node.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
}

function painted(node: Element) {
  return typeof node.checkVisibility === 'function'
    ? node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    : true;
}

export function findVisible(selector: string): HTMLElement | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const node of nodes) {
    if (onScreen(node) && painted(node)) return node;
  }
  return null;
}

export function flyCounterState(): 'shown' | 'faded' | 'absent' {
  let faded = false;
  for (const node of Array.from(document.querySelectorAll('[data-fly-counter]'))) {
    if (!onScreen(node)) continue;
    if (painted(node)) return 'shown';
    faded = true;
  }
  return faded ? 'faded' : 'absent';
}

function findCounterTarget(): DOMRect | null {
  return findVisible('[data-fly-counter]')?.getBoundingClientRect() ?? null;
}

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function createLayer() {
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:10050;overflow:hidden;contain:strict';
  document.body.appendChild(layer);
  return layer;
}

type Flyer = {
  sprite: FlySprite;
  xLayer: HTMLElement;
  yLayer: HTMLElement;
  size: number;
  x: number;
  y: number;
};

export type ParkedFlies = {
  layer: HTMLElement;
  flyers: Flyer[];
  take: () => void;
  discard: () => void;
};

function addFlyer(layer: HTMLElement, x: number, y: number, size: number): Flyer {
  const xLayer = document.createElement('div');
  const yLayer = document.createElement('div');
  const sprite = createFlySprite(size);
  xLayer.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
  yLayer.appendChild(sprite.node);
  xLayer.appendChild(yLayer);
  layer.appendChild(xLayer);
  return { sprite, xLayer, yLayer, size, x, y };
}

function removeFlyer(flyer: Flyer) {
  flyer.sprite.destroy();
  flyer.xLayer.remove();
}

export function parkFlies(origins: DOMRect[]): ParkedFlies | null {
  if (!origins.length || prefersReducedMotion()) return null;
  const layer = createLayer();
  const flyers = origins.map((rect) =>
    addFlyer(layer, rect.left + rect.width / 2, rect.top + rect.height / 2, rect.width),
  );
  const discard = () => {
    window.clearTimeout(expiry);
    flyers.forEach(removeFlyer);
    layer.remove();
  };
  const expiry = window.setTimeout(discard, PARKED_TTL_MS);
  return { layer, flyers, take: () => window.clearTimeout(expiry), discard };
}

let fliesInAir = 0;
let swarmWaiters: Array<() => void> = [];

export function afterFliesLand(callback: () => void): void {
  if (fliesInAir === 0) callback();
  else swarmWaiters.push(callback);
}

function flyDown() {
  fliesInAir = Math.max(0, fliesInAir - 1);
  if (fliesInAir > 0) return;
  const waiters = swarmWaiters;
  swarmWaiters = [];
  waiters.forEach((waiter) => waiter());
}

const mix = (from: number, to: number, weight: number) =>
  from + (to - from) * weight;

function homingEase(lead: number) {
  return `cubic-bezier(${mix(0.7, 0.45, lead).toFixed(3)},0,${mix(0.9, 0.3, lead).toFixed(3)},${mix(0.45, 1, lead).toFixed(3)})`;
}

function punchTarget(node: Element, last: boolean) {
  if (!node.isConnected) return;
  const stretch = last ? 1.26 : 1.16;
  node.animate(
    [
      { transform: 'scale(1)' },
      { transform: `scale(${stretch}, ${2 - stretch})`, offset: 0.25 },
      { transform: 'scale(0.95, 1.08)', offset: 0.6 },
      { transform: 'scale(1)' },
    ],
    { duration: last ? 340 : 220, easing: 'cubic-bezier(0.22,1,0.36,1)' },
  );
}

function landingSpot(target: Element) {
  const rect = (target.querySelector('canvas') ?? target).getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    size: Math.min(rect.width, rect.height),
  };
}

export function flyFliesToCounter({
  from,
  parked: held,
  to,
  count,
  onFirstLand,
  onAllLanded,
}: FlightOptions): void {
  const parked = held?.layer.isConnected ? held : null;
  const targetNode =
    typeof document === 'undefined'
      ? null
      : (to ?? findVisible('[data-fly-counter]'));

  if (!targetNode || prefersReducedMotion() || typeof document.body.animate !== 'function') {
    parked?.discard();
    onFirstLand?.();
    onAllLanded?.();
    return;
  }

  parked?.take();
  const spot = landingSpot(targetNode);
  const layer = parked?.layer ?? createLayer();
  const total = parked?.flyers.length ?? Math.max(1, Math.min(count, MAX_FLIES));
  const flyers =
    parked?.flyers ??
    Array.from({ length: total }, () =>
      addFlyer(layer, from.left + from.width / 2, from.top + from.height / 2, FLY_SIZE),
    );
  const stagger = Math.max(50, Math.min(90, 480 / total));
  const pairs = Math.ceil(total / 2);
  const burstMs = parked ? TAKEOFF_MS : BURST_MS;
  let landed = 0;
  fliesInAir += total;

  const land = (flyer: Flyer, arrived: boolean) => {
    landed += 1;
    const last = landed === total;
    removeFlyer(flyer);
    if (landed === 1) onFirstLand?.();
    if (arrived) {
      playFlyLand(landed - 1, last && total > 1);
      punchTarget(targetNode, last);
    }
    flyDown();
    if (last) {
      layer.remove();
      onAllLanded?.();
    }
  };

  flyers.forEach((flyer, index) => {
    const dx = spot.x - flyer.x;
    const dy = spot.y - flyer.y;
    const travel = Math.max(420, Math.min(700, 340 + Math.hypot(dx, dy) * 0.4));
    const angle = (index / total) * Math.PI * 2 + Math.random() * 0.7;
    const radius = 30 + Math.random() * 34;
    const burstX = parked ? -Math.sign(dx) * 5 : Math.cos(angle) * radius;
    const burstY = parked ? 10 : Math.sin(angle) * radius - 10;
    const duration = burstMs + HANG_MS + travel + (Math.random() * 2 - 1) * 24;
    const burstEnd = burstMs / duration;
    const hangEnd = (burstMs + HANG_MS) / duration;
    const delay = index * stagger;
    const spread = 0.4 * (1 - Math.floor(index / 2) / pairs);
    const xLead = index % 2 === 0 ? 0.5 + spread : 0.5 - spread;
    const tilt = Math.sign(dx || 1) * 12;
    const endScale = spot.size / flyer.size;
    const timing: KeyframeAnimationOptions = { duration, delay, fill: 'both' };

    flyer.xLayer.animate([], { duration: delay + duration * 0.76 }).onfinish = () =>
      flyer.sprite.drawFor(spot.size);

    flyer.xLayer.animate(
      [
        { transform: 'translate3d(0,0,0)', easing: BURST_EASE },
        { transform: `translate3d(${burstX}px,0,0)`, offset: burstEnd },
        {
          transform: `translate3d(${burstX * 1.08}px,0,0)`,
          offset: hangEnd,
          easing: homingEase(xLead),
        },
        { transform: `translate3d(${dx}px,0,0)` },
      ],
      timing,
    );
    flyer.yLayer.animate(
      [
        { transform: 'translate3d(0,0,0)', easing: BURST_EASE },
        { transform: `translate3d(0,${burstY}px,0)`, offset: burstEnd },
        {
          transform: `translate3d(0,${burstY * 1.08}px,0)`,
          offset: hangEnd,
          easing: homingEase(1 - xLead),
        },
        { transform: `translate3d(0,${dy}px,0)` },
      ],
      timing,
    );
    const flight = flyer.sprite.node.animate(
      [
        parked
          ? { transform: 'scale(1) rotate(0deg)', opacity: 1 }
          : {
              transform: 'scale(0.3) rotate(0deg)',
              opacity: 0,
              easing: 'cubic-bezier(0.34,1.56,0.64,1)',
            },
        {
          transform: `scale(1) rotate(${-tilt * 0.5}deg)`,
          opacity: 1,
          offset: burstEnd,
        },
        {
          transform: `scale(1) rotate(${-tilt * 0.5}deg)`,
          opacity: 1,
          offset: hangEnd,
          easing: 'cubic-bezier(0.4,0,0.6,1)',
        },
        { transform: `scale(${mix(1, endScale, 0.7)}) rotate(${tilt}deg)`, opacity: 1, offset: 0.75 },
        { transform: `scale(${endScale}) rotate(0deg)`, opacity: 1 },
      ],
      timing,
    );
    flight.onfinish = () => land(flyer, true);
    flight.oncancel = () => land(flyer, false);
  });
}

const SPEND_MS = 450;
const SPEND_STAGGER_MS = 40;

export function flyFliesFromCounter({ to, count, onFirstLand }: {
  to: DOMRect;
  count: number;
  onFirstLand: () => void;
}): void {
  const counter = findVisible('[data-fly-counter]');
  if (!counter || prefersReducedMotion() || typeof document.body.animate !== 'function') {
    onFirstLand();
    return;
  }
  const start = landingSpot(counter);
  const dx = to.left + to.width / 2 - start.x;
  const dy = to.top + to.height / 2 - start.y;
  const layer = createLayer();
  const total = Math.max(1, Math.min(count, MAX_FLIES));
  let landed = 0;
  fliesInAir += total;

  Array.from({ length: total }, (_, index) => {
    const flyer = addFlyer(layer, start.x, start.y, FLY_SIZE);
    const startScale = start.size / FLY_SIZE;
    const bow = (index % 2 === 0 ? 1 : -1) * (24 + (index % 4) * 14);
    const timing: KeyframeAnimationOptions = {
      duration: SPEND_MS,
      delay: index * SPEND_STAGGER_MS,
      fill: 'both',
    };
    flyer.xLayer.animate(
      [
        { transform: 'translate3d(0,0,0)', easing: 'cubic-bezier(0.3,0,0.6,1)' },
        { transform: `translate3d(${dx * 0.5 + bow}px,0,0)`, offset: 0.5, easing: 'cubic-bezier(0.4,0,0.7,1)' },
        { transform: `translate3d(${dx}px,0,0)` },
      ],
      timing,
    );
    flyer.yLayer.animate(
      [{ transform: 'translate3d(0,0,0)', easing: 'cubic-bezier(0.55,0,0.85,0.6)' }, { transform: `translate3d(0,${dy}px,0)` }],
      timing,
    );
    const flight = flyer.sprite.node.animate(
      [
        { transform: `scale(${startScale})`, opacity: 0 },
        { transform: 'scale(0.9) rotate(8deg)', opacity: 1, offset: 0.2 },
        { transform: 'scale(0.75) rotate(0deg)', opacity: 1, offset: 0.85 },
        { transform: 'scale(0.4)', opacity: 0 },
      ],
      timing,
    );
    const land = () => {
      landed += 1;
      removeFlyer(flyer);
      if (landed === 1) onFirstLand();
      flyDown();
      if (landed === total) layer.remove();
    };
    flight.onfinish = land;
    flight.oncancel = land;
  });
}
