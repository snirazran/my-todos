import { daysBetweenYMD } from '@/lib/weekStart';
import { eventDaysLeft, type PuzzleEventView, type PuzzlePrize } from './puzzleEvent';

export const PUZZLE = {
  tiles: 9,
  maxTaskDuplicates: 2,
  trade: 5,
  refund: 20,
  prices: { 1: 250, 5: 1000 },
} as const;

export type Drop = { tile: number; duplicate: boolean; source: 'task' | 'quests' };
export type PuzzleState = {
  eventId?: string;
  revision: number;
  start: string;
  taskDay: string;
  bonusDay: string;
  taskDuplicates?: number;
  pieces: number[];
  duplicates: number[];
  pending: Drop[];
  completedAt?: string;
  grantedAt?: string;
  granted?: PuzzlePrize[];
  settled?: boolean;
  refund?: number;
  dismissed?: boolean;
};

export type PuzzleAction = 'reveal' | 'trade' | 'buy1' | 'buy5' | 'dismiss' | 'wear' | `buyGap:${number}`;
export type PuzzleView = ReturnType<typeof puzzleView>;

export function emptyPuzzle(): PuzzleState {
  return { revision: 0, start: '', taskDay: '', bonusDay: '', pieces: [], duplicates: [], pending: [] };
}

export function puzzleView(state: PuzzleState, today: string, balance: number, event: PuzzleEventView) {
  const total = Math.min(event.days, eventDaysLeft(event, state.start || today));
  const daysLeft = state.settled ? 0 : state.start
    ? Math.max(0, total - Math.max(0, daysBetweenYMD(state.start, today)))
    : total;
  return {
    revision: state.revision, daysLeft, total, started: !!state.start, balance, event,
    pieces: state.pieces, duplicates: state.duplicates, pending: state.pending,
    complete: !!state.completedAt, granted: !!state.grantedAt, refund: state.refund ?? 0,
    earnedToday: state.taskDay === today, bonusToday: state.bonusDay === today,
  };
}

const tiles = Array.from({ length: PUZZLE.tiles }, (_, i) => i);

export function puzzleOffer(view: PuzzleView) {
  if (!view.started || view.complete || !view.daysLeft || view.pending.length) return null;
  const missing = PUZZLE.tiles - view.pieces.length;
  const trades = Math.floor(view.duplicates.length / PUZZLE.trade);
  const daily = 2 * view.daysLeft - Number(view.earnedToday) - Number(view.bonusToday);
  const count = missing - daily - trades;
  if (count <= 0) return null;
  const cost = Math.floor(count / 5) * PUZZLE.prices[5] + (count % 5) * PUZZLE.prices[1];
  return { missing, trades, daily, count, cost };
}

export function advancePuzzle(
  previous: PuzzleState,
  input: {
    today: string;
    now: string;
    taskDone?: boolean;
    questsDone?: boolean;
    action?: PuzzleAction;
    balance: number;
    prizesReady: boolean;
    event: PuzzleEventView;
  },
  random = Math.random,
) {
  const { today, now, taskDone, questsDone, action, balance, prizesReady, event } = input;
  const state = { ...previous, pieces: [...previous.pieces], duplicates: [...previous.duplicates], pending: [...previous.pending] };
  const view = puzzleView(state, today, balance, event);
  const { daysLeft } = view;
  let delta = 0;
  let grant = false;
  let changed = false;

  function draw(source?: Drop['source']) {
    const missing = tiles.filter(tile => !state.pieces.includes(tile));
    const guaranteed = !source || state.pieces.length < 4 ||
      (source === 'task' && (state.taskDuplicates ?? 0) >= PUZZLE.maxTaskDuplicates) ||
      state.duplicates.length >= PUZZLE.trade || daysLeft <= missing.length;
    const pool = guaranteed ? missing : tiles;
    const tile = pool[Math.floor(random() * pool.length)];
    const duplicate = state.pieces.includes(tile);
    if (duplicate) {
      state.duplicates.push(tile);
      if (source === 'task') state.taskDuplicates = (state.taskDuplicates ?? 0) + 1;
    } else state.pieces.push(tile);
    if (source) state.pending.push({ tile, duplicate, source });
    if (state.pieces.length === PUZZLE.tiles) state.completedAt = now;
    changed = true;
  }

  if (!daysLeft && !state.settled) {
    state.settled = true;
    delta = state.duplicates.length * PUZZLE.refund;
    state.refund = delta;
    state.duplicates = [];
    if (!state.completedAt) {
      state.pieces = [];
      state.pending = [];
    }
    changed = true;
  }

  if (action === 'reveal') {
    if (!state.pending.shift()) return null;
    changed = true;
  } else if (action === 'dismiss') {
    if (!state.settled || state.completedAt || state.dismissed) return null;
    state.dismissed = true;
    changed = true;
  } else if (action === 'wear') {
    if (!state.grantedAt || state.pending.length) return null;
    changed = true;
  } else if (action) {
    if (!state.start || !daysLeft || state.completedAt || state.pending.length) return null;
    if (action === 'trade') {
      if (state.duplicates.length < PUZZLE.trade) return null;
      state.duplicates.splice(0, PUZZLE.trade);
      draw();
    } else {
      const offer = action.startsWith('buyGap:') ? puzzleOffer(view) : null;
      if (action !== 'buy1' && action !== 'buy5' && (!offer || action !== `buyGap:${offer.count}`)) return null;
      const pack = action === 'buy5' ? 5 : 1;
      const count = offer?.count ?? pack;
      const cost = offer?.cost ?? PUZZLE.prices[pack];
      if (state.pieces.length + count > PUZZLE.tiles || balance < cost) return null;
      delta = -cost;
      for (let i = 0; i < count; i++) draw();
    }
  } else if (daysLeft && !state.completedAt) {
    if (taskDone && state.taskDay < today) {
      state.start ||= today;
      state.eventId = event.id;
      state.taskDay = today;
      draw('task');
    }
    if (questsDone && state.taskDay === today && state.bonusDay < today && !state.completedAt) {
      state.bonusDay = today;
      draw('quests');
    }
  }

  if (state.completedAt && !state.grantedAt && prizesReady) {
    state.grantedAt = now;
    grant = true;
    changed = true;
  }
  if (changed) state.revision++;
  return { state, delta, grant, changed };
}
