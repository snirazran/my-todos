'use client';

import { create } from 'zustand';
import { candyColor } from './candyColor';
import type { CandyJar } from './types';

type FlyDay = {
  candy?: boolean;
  earnedToday?: number;
  limit?: number;
  limitHit?: boolean;
  isPremium?: boolean;
  plusLimit?: number;
};

export type Toss = {
  id: number;
  taskId: string;
  color: number;
  from: DOMRect | null;
  paid: 'waiting' | 'yes' | 'no' | 'won';
  up: boolean;
  landed: boolean;
  ended: boolean;
};

type CandyState = {
  open: boolean;
  held: boolean;
  jar: CandyJar | null;
  landing: number;
  won: number[] | null;
  tosses: Toss[];
  lids: number;
  panels: number;
  fliesToday: number;
  morePlusFlies: boolean;
  explaining: boolean;
};

const EMPTY: CandyState = {
  open: false,
  held: false,
  jar: null,
  landing: 0,
  won: null,
  tosses: [],
  lids: 0,
  panels: 0,
  fliesToday: 0,
  morePlusFlies: false,
  explaining: false,
};

export const useCandy = create<CandyState>(() => EMPTY);

export function syncCandy(day: FlyDay | undefined, jar: CandyJar | undefined) {
  if (!day) return;
  useCandy.setState((state) => ({
    open: !!day.candy,
    jar: jar ?? state.jar,
    fliesToday: day.earnedToday ?? state.fliesToday,
    morePlusFlies: !!day.limitHit && !day.isPremium && (day.plusLimit ?? 0) > (day.limit ?? 0),
  }));
}

export const holdCandy = () => useCandy.setState({ held: true });
export const startCandy = () => useCandy.setState({ held: false, explaining: false });
export const explainCandy = () => useCandy.setState({ explaining: true });
export const sendCandy = () => useCandy.setState(({ landing }) => ({ landing: landing + 1 }));
export const landCandy = () =>
  useCandy.setState(({ landing }) => ({ landing: Math.max(0, landing - 1) }));

const hold = (key: 'lids' | 'panels') => () => {
  let held = true;
  useCandy.setState((state) => ({ [key]: state[key] + 1 }));
  return () => {
    if (!held) return;
    held = false;
    useCandy.setState((state) => ({ [key]: Math.max(0, state[key] - 1) }));
  };
};
export const holdLid = hold('lids');
export const holdPanel = hold('panels');

const isOver = ({ paid, landed, ended }: Toss) => paid === 'won' ? ended : ended && landed && paid !== 'waiting';
const changeToss = (pick: (toss: Toss) => boolean, change: Partial<Toss>) =>
  useCandy.setState(({ tosses }) => ({
    tosses: tosses.map((toss) => (pick(toss) ? { ...toss, ...change } : toss)).filter((toss) => !isOver(toss)),
  }));

let tossed = 0;
export const isCandyTime = () => {
  const { open, held } = useCandy.getState();
  return open && !held;
};
export function tossCandy(taskId: string, from: DOMRect | null) {
  tossed += 1;
  const toss: Toss = {
    id: tossed, taskId, from, color: candyColor(taskId), paid: 'waiting', up: false, landed: false, ended: false,
  };
  useCandy.setState(({ tosses }) => ({ tosses: [...tosses, toss] }));
}
export const liftToss = (id: number) => changeToss((toss) => toss.id === id, { up: true });
export const landToss = (id: number) => changeToss((toss) => toss.id === id, { landed: true });
export const endToss = (id: number) => changeToss((toss) => toss.id === id, { ended: true });
export const endWonToss = (taskId?: string) => changeToss((toss) => toss.taskId === taskId && toss.paid === 'won', { ended: true });
export const refuseToss = (taskId: string) =>
  changeToss((toss) => toss.taskId === taskId && toss.paid === 'waiting', { paid: 'no' });
export function payToss(taskId: string | undefined, paid: 'yes' | 'won') {
  const mine = useCandy.getState().tosses.some((toss) => toss.taskId === taskId);
  if (mine) changeToss((toss) => toss.taskId === taskId && toss.paid === 'waiting', { paid });
  return mine;
}
export const recallCandies = () => useCandy.setState({ landing: 0 });
export const winJar = (won: number[] | null) => useCandy.setState({ won });
export const resetCandy = () => useCandy.setState(EMPTY);

export const useCandyTime = () => useCandy((state) => state.open && !state.held);

export function useJarCount() {
  const jar = useCandy((state) => state.jar);
  const landing = useCandy((state) => state.landing);
  const won = useCandy((state) => state.won);
  const tosses = useCandy((state) => state.tosses);
  const need = jar?.need ?? 20;
  const early = tosses.filter(({ paid, landed }) => paid === 'waiting' && landed);
  const flying = tosses.filter(({ paid, landed }) => paid === 'yes' && !landed);
  return {
    need,
    have: won ? need - 1 : Math.max(0, (jar?.have ?? 0) - landing - flying.length + early.length),
    colors: won ?? [...(jar?.colors ?? []), ...early.map(({ color }) => color)],
    waiting: !!jar?.waiting && !won,
  };
}
