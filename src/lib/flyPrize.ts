export type FlyPrize = { day: string; rank: number; total: number; amount: number };
export type FlyPrizeClaim = FlyPrize & { balance: number };

export const PRIZE_DAYS = 7;

export function placePrize(rank: number, total: number) {
  const amount = rank === 1 ? 5 : rank <= 3 ? 4 : rank <= total * .1 ? 3 : rank <= total * .5 ? 2 : 1;
  return Math.min(amount, 1 + Math.max(0, total - rank));
}
