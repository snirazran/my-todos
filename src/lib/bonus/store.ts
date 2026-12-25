'use client';

import { create } from 'zustand';
import { holdCandy, payToss, recallCandies, refuseToss, resetCandy, sendCandy, syncCandy, winJar } from './candy';
import { bonusFlies, isBigBonus, type Bonus, type CandyJar } from './types';

export type QueuedBonus = Bonus & { away: boolean; balance?: number };

type BonusQueue = { queue: QueuedBonus[] };

const useQueue = create<BonusQueue>(() => ({ queue: [] }));
const met = new Map<string, string | undefined>();
const seen = new Set<string>();

const IN_INBOX = new Set<Bonus['kind']>(['streak', 'buddy', 'duo', 'jar', 'pond']);

function acknowledge(ids: string[]) {
  if (!ids.length) return;
  void fetch('/api/bonuses/seen', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
    keepalive: true,
  }).catch(() => {});
}

function enqueue(bonuses: Bonus[], extra: Pick<QueuedBonus, 'away' | 'balance'>) {
  const fresh = bonuses.filter(({ id }) => !met.has(id));
  if (!fresh.length) return;
  fresh.forEach(({ id, taskId }) => met.set(id, taskId));
  useQueue.setState(({ queue }) => {
    const next = [...queue, ...fresh.map((bonus) => ({ ...bonus, ...extra }))];
    return { queue: [...next.filter((bonus) => !isBigBonus(bonus)), ...next.filter(isBigBonus)] };
  });
}

type Paid =
  | { bonuses?: Bonus[]; candies?: CandyJar; flyStatus?: Parameters<typeof syncCandy>[0] & { balance?: number } }
  | null
  | undefined;

export function takeBonuses(paid: Paid): number | undefined {
  const balance = paid?.flyStatus?.balance;
  const bonuses = (paid?.bonuses ?? []).filter(({ id }) => !met.has(id));
  syncCandy(paid?.flyStatus, paid?.candies);
  const caught = new Set<string>();
  bonuses.forEach(({ id, kind, colors, taskId }) => {
    if (kind === 'full') holdCandy();
    if (kind === 'candy') {
      if (payToss(taskId, 'yes')) caught.add(id);
      else sendCandy();
    }
    if (kind === 'jar') {
      payToss(taskId, 'won');
      winJar(colors ?? []);
    }
  });
  enqueue(bonuses.filter(({ id }) => !caught.has(id)), { away: false, balance });
  return typeof balance === 'number' ? Math.max(0, balance - bonusFlies(bonuses)) : undefined;
}

export function takeAwayBonuses(bonuses: Bonus[] | undefined, balance?: number) {
  if (!bonuses?.length) return;
  acknowledge(bonuses.filter(({ id }) => seen.has(id)).map(({ id }) => id));
  enqueue(bonuses, { away: true, balance });
}

const canBeUndone = (id: string) => !id.startsWith('streak:');

export function dropBonuses(taskId: string) {
  recallCandies();
  refuseToss(taskId);
  useQueue.setState(({ queue }) => ({
    queue: queue.filter((bonus) => bonus.taskId !== taskId || !canBeUndone(bonus.id)),
  }));
  Array.from(met).forEach(([id, owner]) => {
    if (owner === taskId && canBeUndone(id)) met.delete(id);
  });
}

export function bonusShown(bonus: QueuedBonus) {
  useQueue.setState(({ queue }) => ({ queue: queue.filter(({ id }) => id !== bonus.id) }));
  if (!IN_INBOX.has(bonus.kind)) return;
  seen.add(bonus.id);
  acknowledge([bonus.id]);
}

export function resetBonuses() {
  met.clear();
  seen.clear();
  resetCandy();
  useQueue.setState({ queue: [] });
}

export const useNextBonus = () => useQueue((state) => state.queue[0] ?? null);
