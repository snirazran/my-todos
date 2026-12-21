'use client';

import type { ReactNode } from 'react';
import type { LeapView } from '@/lib/leap/types';
import { LeapPlusRow } from './LeapPlusRow';
import { LeapBundle } from './LeapBundle';
import { leapChestState, weekdayOf } from './leapCopy';

export function LeapChestLanes({ view, onPlus, action, plusOnly = false, compactOffer = false }: {
  view: LeapView;
  onPlus?: () => void;
  action?: ReactNode;
  plusOnly?: boolean;
  compactOffer?: boolean;
}) {
  const { chest } = view.week;
  const state = leapChestState(view);
  const showPlus = !chest.plusClaimed && chest.plusRewards.length > 0;
  const offer = !view.isPremium && onPlus;
  const showFree = !plusOnly && !chest.claimed;
  if (!showFree && !showPlus) return null;
  return (
    <div className={`flex flex-col gap-2 [container-type:inline-size]${plusOnly ? ' mt-3' : ''}`}>
      {showFree && (
        <div className={compactOffer ? 'rounded-[18px] bg-primary/[0.065] px-4 py-3 narrow:px-3' : 'px-4 py-1 narrow:px-3'}>
          <LeapBundle view={view} rewards={chest.rewards}
            title={state === 'ready' ? 'Weekly gift ready!' : 'Weekly gift'}
            action={state === 'ready' && action} />
          {state === 'progress' && (
            <p className="mt-1 text-xs font-semibold text-muted-foreground">
              Weekly goal resets on {weekdayOf(view.week.weekKey)}.
            </p>
          )}
        </div>
      )}
      {showPlus && (offer ? (
        <LeapPlusRow view={view} onClick={offer} compact={compactOffer} />
      ) : (
        <div className="rounded-2xl bg-[#fff1c5] px-4 pb-2 pt-3 text-[#624306] dark:bg-[#403517] dark:text-[#fff1cb] narrow:px-3">
          <LeapBundle view={view} rewards={chest.plusRewards} plus
            title={state === 'plusReady' ? 'Plus gift ready!' : 'Plus gift'}
            action={state === 'plusReady' && action} />
        </div>
      ))}
    </div>
  );
}
