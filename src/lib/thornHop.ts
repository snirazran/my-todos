import { seededFlyGameRandom } from './flyGame';

export const HOP = {
  width: 360,
  height: 640,
  trunk: 32,
  halfWidth: 26,
  radius: 16,
  gravity: 1500,
  kick: 425,
  speed: 190,
  speedGain: 3.2,
  topSpeed: 320,
  top: 44,
  water: 604,
  slots: 12,
  thorn: 21,
  reach: 46,
  goldTicks: 330,
  maxTicks: 36_000,
};
export const TICK_MS = 1000 / 60;
export const SLOT = (HOP.water - HOP.top) / HOP.slots;
export const FLY_POINTS = { normal: 1, gold: 3 };

const DT = 1 / 60;
const SHOULDER = HOP.halfWidth - HOP.radius;
const LEFT = HOP.trunk + HOP.halfWidth;
const RIGHT = HOP.width - LEFT;

export type HopStats = { score: number; trees: number; flies: number; gold: number; ticks: number };
export type HopFly = { id: number; x: number; y: number; gold: boolean; from: number };
export type HopEnd = 'thorn' | 'vine' | 'water';
export type HopEvent =
  | { type: 'kick' }
  | { type: 'tree'; close: boolean }
  | { type: 'fly'; fly: HopFly }
  | { type: 'end'; cause: HopEnd };

const stream = (seed: number, salt: number, index: number) =>
  seededFlyGameRandom((seed ^ Math.imul(index + 1, 0x9e3779b1) ^ salt) >>> 0);

export function thornCount(tree: number) {
  return Math.min(8, 1 + Math.floor(tree / 3));
}

export function wallFor(seed: number, tree: number, previous: number) {
  const random = stream(seed, 0x51ab, tree);
  const low = Math.max(0, previous - 4), high = Math.min(HOP.slots - 2, previous + 5);
  const gap = low + Math.floor(random() * (high - low + 1));
  const free: number[] = [];
  for (let i = 0; i < HOP.slots; i++) if (i !== gap && i !== gap + 1) free.push(i);
  const thorns: number[] = [];
  for (let left = thornCount(tree); left > 0; left--) {
    thorns.push(free.splice(Math.floor(random() * free.length), 1)[0]);
  }
  return { gap, thorns: thorns.sort((a, b) => a - b) };
}

function flyFor(seed: number, id: number, from: number): HopFly {
  const random = stream(seed, 0x2f17, id);
  const side = random() < .5 ? 0 : 1;
  return {
    id, from, gold: id % 6 === 5,
    x: 112 + side * 84 + random() * 52,
    y: 150 + random() * 330,
  };
}

function gapToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  const x = px - ax - dx * u, y = py - ay - dy * u;
  return Math.sqrt(x * x + y * y);
}

export function createHop(seed: number) {
  const hop = {
    seed, tick: 0, x: HOP.width / 2, y: 330, vy: 0, dir: 1 as 1 | -1,
    speed: HOP.speed, trees: 0, flies: 0, gold: 0, score: 0,
    ...wallFor(seed, 0, 5), fly: flyFor(seed, 0, 60), over: false, nearest: Infinity,
  };

  function thornGap() {
    const px = hop.x + hop.dir * SHOULDER;
    const wall = hop.dir > 0 ? HOP.width - HOP.trunk : HOP.trunk;
    const tip = wall - hop.dir * HOP.thorn;
    let nearest = Infinity;
    for (const slot of hop.thorns) {
      const top = HOP.top + slot * SLOT + 7, bottom = top + SLOT - 14, middle = (top + bottom) / 2;
      if (hop.y < top - 70 || hop.y > bottom + 70) continue;
      nearest = Math.min(nearest,
        gapToSegment(px, hop.y, wall, top, tip, middle),
        gapToSegment(px, hop.y, wall, bottom, tip, middle));
    }
    return nearest - HOP.radius;
  }

  function end(events: HopEvent[], cause: HopEnd) {
    hop.over = true;
    events.push({ type: 'end', cause });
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

    if (hop.y - HOP.radius <= HOP.top) return end(events, 'vine');
    if (hop.y + HOP.radius >= HOP.water) return end(events, 'water');
    const gap = thornGap();
    if (gap <= 0) return end(events, 'thorn');
    hop.nearest = Math.min(hop.nearest, gap);

    const { fly } = hop;
    if (hop.tick >= fly.from) {
      const dx = fly.x - hop.x, dy = fly.y - hop.y;
      if (dx * dx + dy * dy <= HOP.reach * HOP.reach) {
        hop.score += fly.gold ? FLY_POINTS.gold : FLY_POINTS.normal;
        if (fly.gold) hop.gold++;
        hop.flies++;
        events.push({ type: 'fly', fly });
        hop.fly = flyFor(seed, fly.id + 1, hop.tick + 30);
      } else if (fly.gold && hop.tick >= fly.from + HOP.goldTicks) {
        hop.fly = flyFor(seed, fly.id + 1, hop.tick + 30);
      }
    }

    if (hop.dir > 0 ? hop.x >= RIGHT : hop.x <= LEFT) {
      hop.x = hop.dir > 0 ? RIGHT : LEFT;
      hop.dir = hop.dir > 0 ? -1 : 1;
      hop.trees++;
      hop.score++;
      hop.speed = Math.min(HOP.topSpeed, HOP.speed + hop.trees * HOP.speedGain);
      Object.assign(hop, wallFor(seed, hop.trees, hop.gap));
      events.push({ type: 'tree', close: hop.nearest < 5 });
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
  for (const char of 'thorn-hop-v1:' + day) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return (hash ^ (hash >>> 13)) >>> 0;
}
