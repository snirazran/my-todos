'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthContext';
import { useLeapView } from '@/components/leap/useLeapView';
import { useFrogodoroStore } from '@/lib/frogodoroStore';
import type { FlyStatus } from '@/lib/flyChallenge';
import type { FlyPrizeClaim } from '@/lib/flyPrize';
import { holdAutoPopups, releaseAutoPopups, useAutoPopupHold, usePopupGateStore, whenScreenIsFree } from '@/lib/popupGate';
import { postGame, refreshFlyStatus, useFlyData } from './flyClient';
import { deferred } from '@/lib/deferred';

const HopPrize = deferred(() => import('./HopPrize').then((m) => m.HopPrize));

const PRIZE_HOLD = 'hop-prize';
const HOME_DELAY_MS = 3200;
const GAME_DELAY_MS = 700;
const GIVES_WAY_TO = ['leap-day', 'friend-mail', 'campaign', 'plus-paywall', 'thorn-hop'];

export function HopPrizeHost() {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const inGame = pathname === '/fly-catch';
  if (loading || !user || !(inGame || pathname === '/')) return null;
  return <PrizeOnArrival key={user.uid + pathname} uid={user.uid} inGame={inGame} />;
}

function PrizeOnArrival({ uid, inGame }: { uid: string; inGame: boolean }) {
  const delay = inGame ? GAME_DELAY_MS : HOME_DELAY_MS;
  const { data } = useFlyData<FlyStatus>('status', uid);
  const [won, setWon] = useState<FlyPrizeClaim>();
  const settled = useRef(false);
  const focusing = useFrogodoroStore(state => state.timerActive && state.isRunning && state.phase === 'focus');
  const { data: leap, isLoading: leapLoading } = useLeapView(!inGame);
  const leapFirst = !inGame && (leapLoading || !!leap?.weekResult);
  const day = focusing || leapFirst ? undefined : data?.prize?.day;

  useEffect(() => {
    if (!day || settled.current) return;
    const cancel = whenScreenIsFree(() => {
      settled.current = true;
      holdAutoPopups(PRIZE_HOLD);
      postGame<FlyPrizeClaim>({ action: 'prize', day })
        .then(setWon)
        .catch(() => releaseAutoPopups(PRIZE_HOLD, 0))
        .finally(refreshFlyStatus);
    }, { initialDelayMs: delay });
    const unsubscribe = usePopupGateStore.subscribe(({ holds }) => {
      if (!holds.some(reason => GIVES_WAY_TO.includes(reason))) return;
      settled.current = true;
      cancel();
    });
    return () => {
      cancel();
      unsubscribe();
    };
  }, [day, delay]);

  useAutoPopupHold(PRIZE_HOLD, !!won);

  return won ? <HopPrize prize={won} onClose={() => setWon(undefined)} /> : null;
}
