import type { Task } from '@/components/board/helpers';

type DayChange = (date: string, list: Task[]) => Task[];
type PendingMove = { change: DayChange; doneAt: number | null };

const KEEP_MS = 30_000;
const moves = new Set<PendingMove>();

export function beginMove(change: DayChange) {
  const now = performance.now();
  moves.forEach((move) => {
    if (move.doneAt !== null && now - move.doneAt > KEEP_MS) moves.delete(move);
  });
  const move: PendingMove = { change, doneAt: null };
  moves.add(move);
  return {
    saved: () => {
      move.doneAt = performance.now();
    },
    drop: () => {
      moves.delete(move);
    },
  };
}

export function withPendingMoves(date: string, list: Task[], requestedAt: number) {
  let next = list;
  moves.forEach(({ change, doneAt }) => {
    if (doneAt === null || doneAt >= requestedAt) next = change(date, next);
  });
  return next;
}
