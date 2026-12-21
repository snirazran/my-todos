import {
  FLY_GAME_DURATION_MS, seededFlyGameRandom,
  type FlyGameEvent, type FlyGameKind, type FlyGameStats,
} from './flyGame';

export const DAY_MS = 86_400_000;
export const COUNTDOWN_MS = 2400;
export const SAVE_WINDOW_MS = 5 * 60_000;
export const COMBO_STEP = 5;
export const BOOST_MS = 3_000;
export const SWEEP_MS = 800;
export const MAX_SWEEP = 4;
export const POINTS = { normal: 1, gold: 3, trap: -4, miss: -1 };
export const SWARM_PHASES = [
  { at: 0, name: 'First flight', interval: 320, life: 2270, trap: 0.09, gold: 0.13 },
  { at: 10_000, name: 'Swarm', interval: 245, life: 1780, trap: 0.19, gold: 0.16 },
  { at: 20_000, name: 'Gold rush', interval: 185, life: 1400, trap: 0.22, gold: 0.40 },
];

export function flyDay(now = Date.now()) {
  const start = Math.floor(now / DAY_MS) * DAY_MS;
  return {
    day: new Date(start).toISOString().slice(0, 10),
    yesterday: new Date(start - DAY_MS).toISOString().slice(0, 10),
    resetsAt: start + DAY_MS,
    serverNow: now,
  };
}

export function flyStreak(days: string[], current: string) {
  const played = new Set(days);
  let cursor = Date.parse(current);
  if (!played.has(current)) cursor -= DAY_MS;
  let streak = 0;
  while (played.has(new Date(cursor).toISOString().slice(0, 10))) {
    streak++;
    cursor -= DAY_MS;
  }
  return streak;
}

export type SwarmFly = {
  id: number;
  kind: FlyGameKind;
  cell: number;
  start: number;
  end: number;
  angle: number;
  speed: number;
};

export function makeSwarm(seed: number): SwarmFly[] {
  const random = seededFlyGameRandom(seed);
  const freeAt = Array<number>(9).fill(0);
  const swarm: SwarmFly[] = [];
  let t = 0;
  while (t <= FLY_GAME_DURATION_MS - 640) {
    const phase = SWARM_PHASES[t < 10_000 ? 0 : t < 20_000 ? 1 : 2];
    const cells = freeAt.map((_, i) => i).filter(i => freeAt[i] <= t);
    if (cells.length) {
      const cell = swarm.length < 3 ? [3, 4, 5][swarm.length] : cells[Math.floor(random() * cells.length)];
      const roll = random();
      const kind = swarm.length === 1 ? 'gold' : t >= 2600 && roll < phase.trap ? 'trap'
        : roll >= 1 - phase.gold ? 'gold' : 'normal';
      const end = Math.min(FLY_GAME_DURATION_MS, t + phase.life);
      swarm.push({
        id: swarm.length, kind, cell, start: t, end,
        angle: random() * Math.PI * 2,
        speed: (random() > 0.5 ? 1 : -1) * (1.35 + random() * 1.2),
      });
      freeAt[cell] = end + 100;
    }
    if (swarm.length >= 3) {
      const pair = swarm.length % 5 === 0;
      t += pair ? 75 : swarm.length % 5 === 1 ? phase.interval * 2 - 75 : phase.interval;
    }
  }
  return swarm;
}

export const EMPTY_STATS: FlyGameStats = {
  score: 0, catches: 0, misses: 0, goldHits: 0, trapHits: 0, combo: 0,
  maxCombo: 0, durationMs: FLY_GAME_DURATION_MS,
};

export function playSwarm(swarm: SwarmFly[]) {
  const caught = new Set<number>();
  const stats = { ...EMPTY_STATS };
  const power = { charge: 0, until: 0, sweep: 0, since: 0 };
  let last = -100;
  function tap(event: FlyGameEvent) {
    if (!event || !Number.isInteger(event.t) || event.t < 0 ||
        event.t >= FLY_GAME_DURATION_MS || event.t < last) return false;
    const { id, t } = event;
    if (event.sweep === true) {
      if (id === null || !power.sweep || power.sweep >= MAX_SWEEP || t - power.since > SWEEP_MS) return false;
    } else if (t - last < 80) return false;
    if (id !== null && (!Number.isInteger(id) || !swarm[id] || caught.has(id) ||
        t < swarm[id].start || t >= swarm[id].end)) return false;
    last = t;
    if (event.sweep !== true) {
      power.since = t;
      power.sweep = 0;
    }
    if (id !== null) caught.add(id);
    const kind = id === null ? 'miss' : swarm[id].kind;
    if (kind === 'trap' || kind === 'miss') {
      if (kind === 'trap') stats.trapHits++;
      else stats.misses++;
      stats.combo = 0;
      power.charge = power.sweep = power.until = 0;
      stats.score = Math.max(0, stats.score + POINTS[kind]);
    } else {
      if (kind === 'gold') stats.goldHits++;
      stats.catches++;
      stats.combo++;
      stats.maxCombo = Math.max(stats.maxCombo, stats.combo);
      const boosted = t < power.until;
      stats.score += (POINTS[kind] + power.sweep) * (boosted ? 2 : 1);
      power.sweep++;
      if (!boosted && ++power.charge === COMBO_STEP) {
        power.until = t + BOOST_MS;
        power.charge = 0;
      }
    }
    return true;
  }
  return { swarm, stats, caught, power, tap };
}

export function replaySwarm(seed: number, events: FlyGameEvent[]) {
  if (!Array.isArray(events) || events.length > 550) return null;
  const game = playSwarm(makeSwarm(seed));
  return events.every(game.tap) ? game : null;
}

export type FlyLeader = {
  rank: number;
  name: string;
  score: number;
  maxCombo: number;
  me: boolean;
};
export type FlyStanding = {
  leaders: FlyLeader[];
  total: number;
  rank: number | null;
};
export type FlyBoard = ReturnType<typeof flyDay> & {
  boardDay: string;
  everyone: FlyStanding;
  friends: FlyStanding | null;
  eligible: boolean;
  attempted: boolean;
  result: FlyGameStats | null;
  best: number;
  streak: number;
  playerName: string;
  reminder: boolean;
  rewardClaimed: boolean;
};
export type FlyStatus = { day: string; resetsAt: number; serverNow: number; attempted: boolean; score?: number };
