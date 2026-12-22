import { seededFlyGameRandom } from './flyGame';

export const HOP = {
  width: 360,
  height: 640,
  trunk: 32,
  hero: 1.15,
  halfWidth: 30,
  above: 25,
  below: 28.5,
  gravity: 1500,
  kick: 425,
  speed: 184,
  speedGain: 3,
  topSpeed: 320,
  top: 40,
  water: 604,
  slots: 12,
  thorn: 33,
  thornBase: 9.2,
  reach: 50,
  flyEvery: 2,
  goldTicks: 330,
  maxTicks: 36_000,
};
export const TICK_MS = 1000 / 60;
export const SLOT = (HOP.water - HOP.top) / HOP.slots;
export const FLY_POINTS = { normal: 3, gold: 6 };
export const TREE_POINTS = 1;

const DT = 1 / 60;
const LEFT = HOP.trunk + HOP.halfWidth;
const RIGHT = HOP.width - LEFT;

export type HopStats = { score: number; trees: number; flies: number; gold: number; ticks: number };
export type HopFly = { id: number; x: number; y: number; gold: boolean; tree: number; from: number };
export type HopEnd = 'thorn' | 'vine' | 'water';
export type HopEvent =
  | { type: 'kick' }
  | { type: 'tree'; close: boolean }
  | { type: 'fly'; fly: HopFly }
  | { type: 'end'; cause: HopEnd };

export const thornY = (slot: number) => HOP.top + (slot + .5) * SLOT;

const stream = (seed: number, salt: number, index: number) =>
  seededFlyGameRandom((seed ^ Math.imul(index + 1, 0x9e3779b1) ^ salt) >>> 0);

export const gapSize = (tree: number) => tree < 4 ? 4 : tree < 16 ? 3 : 2;

export function thornCount(tree: number) {
  return Math.min(HOP.slots - gapSize(tree), 5 + Math.floor(tree / 2));
}

export function wallFor(seed: number, tree: number, previous: number) {
  const random = stream(seed, 0x51ab, tree);
  const size = gapSize(tree);
  const drift = tree ? size > 2 ? 4 : 3 : 1;
  const low = Math.max(0, previous - drift), high = Math.min(HOP.slots - size, previous + drift);
  const gap = low + Math.floor(random() * (high - low + 1));
  const free: number[] = [];
  for (let i = 0; i < HOP.slots; i++) if (i < gap || i >= gap + size) free.push(i);
  const thorns: number[] = [];
  for (let left = thornCount(tree); left > 0; left--) {
    thorns.push(free.splice(Math.floor(random() * free.length), 1)[0]);
  }
  return { gap, thorns: thorns.sort((a, b) => a - b) };
}

function flyFor(seed: number, id: number, tree: number): HopFly {
  const random = stream(seed, 0x2f17, id);
  return {
    id, tree, from: 0, gold: id % 5 === 4,
    x: 112 + random() * 136,
    y: 130 + random() * 380,
  };
}

type Point = readonly [number, number];

const SIDE: Point[] = [[15.5, -22], [17.5, -15], [20, -6], [25.6, 0], [24, 6], [22.4, 12], [18.4, 18], [14.7, 21], [6.7, 24.5]];
const HALF = SIDE.map(([x, y]): Point => [x * HOP.hero, y * HOP.hero]);
const BODY: Point[] = [...HALF, ...HALF.map(([x, y]): Point => [-x, y]).reverse()];

function turned(points: Point[], x: number, y: number, turn: number): Point[] {
  const sin = turn - turn * turn * turn / 6, cos = 1 - turn * turn / 2 + turn * turn * turn * turn / 24;
  return points.map(([px, py]): Point => [x + px * cos - py * sin, y + px * sin + py * cos]);
}

function toSegment([px, py]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax, dy = by - ay;
  const u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  const x = px - ax - dx * u, y = py - ay - dy * u;
  return Math.sqrt(x * x + y * y);
}

const side = ([ax, ay]: Point, [bx, by]: Point, [px, py]: Point) => (bx - ax) * (py - ay) - (by - ay) * (px - ax) > 0;

function shapeGap(body: Point[], thorn: Point[]) {
  let nearest = Infinity;
  for (let i = 0; i < body.length; i++) {
    const a = body[i], b = body[(i + 1) % body.length];
    for (let j = 0; j + 1 < thorn.length; j++) {
      const c = thorn[j], d = thorn[j + 1];
      if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) return 0;
      nearest = Math.min(nearest, toSegment(a, c, d), toSegment(c, a, b), toSegment(d, a, b));
    }
  }
  return nearest;
}

export function createHop(seed: number) {
  const hop = {
    seed, tick: 0, x: HOP.width / 2, y: 330, vy: 0, dir: 1 as 1 | -1,
    tilt: 0, speed: HOP.speed, trees: 0, flies: 0, gold: 0, score: 0,
    ...wallFor(seed, 0, 4), fly: flyFor(seed, 0, 1), over: false, nearest: Infinity,
  };

  function thornGap() {
    const wall = hop.dir > 0 ? HOP.width - HOP.trunk : HOP.trunk;
    const tip = wall - hop.dir * HOP.thorn;
    if ((wall - hop.x) * hop.dir > HOP.thorn + 36) return Infinity;
    const body = turned(BODY, hop.x, hop.y, hop.tilt);
    let nearest = Infinity;
    for (const slot of hop.thorns) {
      const y = thornY(slot);
      if (Math.abs(hop.y - y) > 46) continue;
      nearest = Math.min(nearest, shapeGap(body, [[wall, y - HOP.thornBase], [tip, y], [wall, y + HOP.thornBase]]));
    }
    return nearest;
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
    hop.tilt += ((.1 + Math.max(-.2, Math.min(.26, hop.vy / 2200))) * hop.dir - hop.tilt) * .22;

    if (hop.y - HOP.above <= HOP.top) return end(events, 'vine');
    if (hop.y + HOP.below >= HOP.water) return end(events, 'water');
    const gap = thornGap();
    if (gap <= 0) return end(events, 'thorn');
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
  for (const char of 'thorn-hop-v4:' + day) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return (hash ^ (hash >>> 13)) >>> 0;
}
