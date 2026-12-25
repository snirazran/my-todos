'use client';

import { create } from 'zustand';
import type { CandyJar } from './types';

type FlyDay = {
  candy?: boolean;
  earnedToday?: number;
  limit?: number;
  limitHit?: boolean;
  isPremium?: boolean;
  plusLimit?: number;
};

type CandyState = {
  open: boolean;
  held: boolean;
  jar: CandyJar | null;
  landing: number;
  won: number[] | null;
  lidUp: boolean;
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
  lidUp: false,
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
export const liftLid = (lidUp: boolean) => useCandy.setState({ lidUp });
export const recallCandies = () => useCandy.setState({ landing: 0 });
export const winJar = (won: number[] | null) => useCandy.setState({ won });
export const resetCandy = () => useCandy.setState(EMPTY);

export const useCandyTime = () => useCandy((state) => state.open && !state.held);

export function useJarCount() {
  const jar = useCandy((state) => state.jar);
  const landing = useCandy((state) => state.landing);
  const won = useCandy((state) => state.won);
  const need = jar?.need ?? 20;
  return {
    need,
    have: won ? need - 1 : Math.max(0, (jar?.have ?? 0) - landing),
    colors: won ?? jar?.colors,
    waiting: !!jar?.waiting && !won,
  };
}
