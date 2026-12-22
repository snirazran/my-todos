import type { SweepReward, SweepRollEntry } from '@/lib/models/QuestStreakConfig';

export type LotusTone = 'pink' | 'violet' | 'gold';
export type LotusStep = { amount: number; tone: LotusTone };

const MAX_STEPS = 4;
const MAX_FLIES = 11;

function flyAmount(reward: SweepReward | null | undefined) {
  if (reward?.type !== 'FLIES') return 0;
  return Math.max(0, Math.round(Number(reward.amount) || 0));
}

export function lotusSteps(
  table: SweepRollEntry[] | undefined,
  reward: SweepReward | null,
): LotusStep[] | null {
  const won = flyAmount(reward);
  const live = (table ?? []).filter((entry) => entry.chance > 0 && entry.reward);
  if (won <= 0 || live.some((entry) => flyAmount(entry.reward) <= 0)) return null;
  const amounts = Array.from(new Set([...live.map((entry) => flyAmount(entry.reward)), won])).sort(
    (a, b) => a - b,
  );
  const climb = amounts.slice(0, amounts.indexOf(won) + 1);
  const kept =
    climb.length <= MAX_STEPS
      ? climb
      : Array.from(
          { length: MAX_STEPS },
          (_, index) => climb[Math.round((index * (climb.length - 1)) / (MAX_STEPS - 1))],
        );
  return kept.map((amount) => ({
    amount,
    tone:
      amount === amounts[0] ? 'pink' : amount === amounts[amounts.length - 1] ? 'gold' : 'violet',
  }));
}

export function fliesShown(amount: number, steps: LotusStep[]) {
  if (steps[0].amount <= MAX_FLIES) return Math.min(MAX_FLIES, amount);
  const reached = steps.filter((step) => step.amount <= amount).length;
  const doubled = amount > steps[steps.length - 1].amount;
  return Math.min(MAX_FLIES, doubled ? MAX_FLIES : reached * 3 + (reached ? 2 : 0));
}

const ROWS = [
  { max: 5, y: -214, gap: 62, sag: 8 },
  { max: 6, y: -266, gap: 54, sag: 6 },
];

export function flySlots(count: number) {
  const slots: { x: number; y: number }[] = [];
  let left = count;
  for (const row of ROWS) {
    const size = Math.min(row.max, left);
    left -= size;
    for (let index = 0; index < size; index += 1) {
      const offset = index - (size - 1) / 2;
      slots.push({ x: offset * row.gap, y: row.y + offset * offset * row.sag });
    }
  }
  return slots;
}
