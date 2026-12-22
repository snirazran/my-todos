import { seededFlyGameRandom } from './flyGame';

export const HOP = {
  width: 360,
  height: 640,
  trunk: 32,
  hero: 1.08,
  bubble: 33,
  gravity: 1500,
  kick: 425,
  speed: 190,
  speedGain: 4,
  topSpeed: 320,
  top: 40,
  water: 604,
  slots: 12,
  thorn: 33,
  reach: 54,
  flyEvery: 2,
  goldTicks: 330,
  maxTicks: 36_000,
};
export const TICK_MS = 1000 / 60;
export const SLOT = (HOP.water - HOP.top) / HOP.slots;
export const FLY_POINTS = { normal: 3, gold: 6 };
export const TREE_POINTS = 1;

const DT = 1 / 60;
const LEFT = HOP.trunk + HOP.bubble;
const RIGHT = HOP.width - LEFT;

type Point = readonly [number, number];
export type HopStats = { score: number; trees: number; flies: number; gold: number; ticks: number };
export type HopFly = { id: number; x: number; y: number; gold: boolean; tree: number; from: number };
export type HopEnd = 'thorn' | 'vine' | 'water';
export type HopEvent =
  | { type: 'kick' }
  | { type: 'tree'; close: boolean }
  | { type: 'fly'; fly: HopFly }
  | { type: 'end'; cause: HopEnd; at: Point; slot: number | null };

export const thornY = (slot: number) => HOP.top + (slot + .5) * SLOT;

const stream = (seed: number, salt: number, index: number) =>
  seededFlyGameRandom((seed ^ Math.imul(index + 1, 0x9e3779b1) ^ salt) >>> 0);

export const gapSize = (tree: number) => tree < 1 ? 5 : tree < 4 ? 4 : tree < 12 ? 3 : 2;

export function wallFor(seed: number, tree: number, previous: number) {
  const random = stream(seed, 0x51ab, tree);
  const size = gapSize(tree);
  const drift = tree ? size > 2 ? 4 : 3 : 1;
  const edge = size > 2 ? 0 : 1;
  const low = Math.max(edge, previous - drift), high = Math.min(HOP.slots - size - edge, previous + drift);
  const gap = low + Math.floor(random() * (high - low + 1));
  const thorns = Array.from({ length: HOP.slots }, (_, slot) => slot).filter(slot => slot < gap || slot >= gap + size);
  return { gap, thorns };
}

function flyFor(seed: number, id: number, tree: number): HopFly {
  const random = stream(seed, 0x2f17, id);
  return {
    id, tree, from: 0, gold: id % 5 === 4,
    x: 112 + random() * 136,
    y: 130 + random() * 380,
  };
}

function nearestOn([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): Point {
  const dx = bx - ax, dy = by - ay;
  const u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return [ax + dx * u, ay + dy * u];
}

export function createHop(seed: number) {
  const hop = {
    seed, tick: 0, x: HOP.width / 2, y: 330, vy: 0, dir: 1 as 1 | -1,
    tilt: 0, speed: HOP.speed, trees: 0, flies: 0, gold: 0, score: 0,
    ...wallFor(seed, 0, 4), fly: flyFor(seed, 0, 1), over: false, nearest: Infinity,
  };

  function nearestThorn() {
    const wall = hop.dir > 0 ? HOP.width - HOP.trunk : HOP.trunk;
    const tip = wall - hop.dir * HOP.thorn;
    let gap = Infinity, slot = -1, at: Point = [tip, hop.y];
    if ((wall - hop.x) * hop.dir > HOP.thorn + HOP.bubble + 6) return { gap, slot, at };
    for (const each of hop.thorns) {
      const y = thornY(each);
      for (const base of [y - SLOT / 2, y + SLOT / 2]) {
        const point = nearestOn([hop.x, hop.y], [wall, base], [tip, y]);
        const dx = point[0] - hop.x, dy = point[1] - hop.y;
        const away = Math.sqrt(dx * dx + dy * dy) - HOP.bubble;
        if (away < gap) [gap, slot, at] = [away, each, point];
      }
    }
    return { gap, slot, at };
  }

  function end(events: HopEvent[], cause: HopEnd, at: Point, slot: number | null = null) {
    hop.over = true;
    events.push({ type: 'end', cause, at, slot });
    return events;
  }

  function step(tap: boolean): HopEvent[] {
    const events: HopEvent[] = [];
    if (hop.over) return events;
    if (tap) {
      hop.vy = -HOP.kick;
      events.push({ type: 'kick' });
    }
    hop.tick++;
    hop.vy += HOP.gravity * DT;
    hop.y += hop.vy * DT;
    hop.x += hop.dir * hop.speed * DT;
    hop.tilt += ((.1 + Math.max(-.2, Math.min(.26, hop.vy / 2200))) * hop.dir - hop.tilt) * .22;

    if (hop.y - HOP.bubble <= HOP.top) return end(events, 'vine', [hop.x, HOP.top]);
    if (hop.y + HOP.bubble >= HOP.water) return end(events, 'water', [hop.x, HOP.water]);
    const { gap, slot, at } = nearestThorn();
    if (gap <= 0) return end(events, 'thorn', at, slot);
    hop.nearest = Math.min(hop.nearest, gap);

    const { fly } = hop;
    if (hop.trees >= fly.tree) {
      const dx = fly.x - hop.x, dy = fly.y - hop.y;
      const eaten = dx * dx + dy * dy <= HOP.reach * HOP.reach;
      if (eaten) {
        hop.score += fly.gold ? FLY_POINTS.gold : FLY_POINTS.normal;
        if (fly.gold) hop.gold++;
        hop.flies++;
        events.push({ type: 'fly', fly });
      }
      if (eaten || (fly.gold && hop.tick >= fly.from + HOP.goldTicks)) {
        hop.fly = flyFor(seed, fly.id + 1, hop.trees + HOP.flyEvery);
      }
    }

    if (hop.dir > 0 ? hop.x >= RIGHT : hop.x <= LEFT) {
      hop.x = hop.dir > 0 ? RIGHT : LEFT;
      hop.dir = hop.dir > 0 ? -1 : 1;
      hop.trees++;
      hop.score += TREE_POINTS;
      if (hop.trees === hop.fly.tree) hop.fly = { ...hop.fly, from: hop.tick };
      hop.speed = Math.min(HOP.topSpeed, HOP.speed + hop.trees * HOP.speedGain);
      Object.assign(hop, wallFor(seed, hop.trees, hop.gap));
      events.push({ type: 'tree', close: hop.nearest < 4 });
      hop.nearest = Infinity;
    }
    return events;
  }

  const stats = (): HopStats => ({
    score: hop.score, trees: hop.trees, flies: hop.flies, gold: hop.gold, ticks: hop.tick,
  });
  return { hop, step, stats };
}

export type HopGame = ReturnType<typeof createHop>;

export function replayHop(seed: number, taps: unknown): HopStats | null {
  if (!Array.isArray(taps) || !taps.length || taps.length > 6000 || taps[0] !== 0) return null;
  for (let i = 0; i < taps.length; i++) {
    if (!Number.isInteger(taps[i]) || taps[i] >= HOP.maxTicks || (i && taps[i] <= taps[i - 1])) return null;
  }
  const game = createHop(seed);
  let next = 0;
  while (!game.hop.over && game.hop.tick < HOP.maxTicks) {
    const tap = taps[next] === game.hop.tick;
    if (tap) next++;
    game.step(tap);
  }
  return next === taps.length ? game.stats() : null;
}

export function hopSeed(day: string) {
  let hash = 0x811c9dc5;
  for (const char of 'thorn-hop-v5:' + day) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return (hash ^ (hash >>> 13)) >>> 0;
}
