'use client';

import { useState } from 'react';
import {
  enqueueQuestRewardReveal,
  type RevealCatalog,
} from '@/components/ui/questRewardReveal';
import type { LeapJoin, LeapView } from '@/lib/leap/types';
import { leapTarget } from './leapCopy';
import { LeapStage, LeapStageBody, LeapStageButton, type LeapStageProps } from './LeapStage';

const GIFT_RIVE_FALLBACKS: Record<string, number> = {
  gift_box_1: 0,
  gift_box_rare: 1,
  gift_box_legendary: 2,
};

export function giftRiveIndexFor(catalog: Record<string, unknown>, giftId: string | undefined) {
  const item = giftId ? (catalog[giftId] as { riveIndex?: unknown } | undefined) : undefined;
  return typeof item?.riveIndex === 'number' ? item.riveIndex : (GIFT_RIVE_FALLBACKS[giftId ?? ''] ?? 0);
}

export function openJoinGifts(giftIds: string[], view: LeapView) {
  if (!giftIds.length) return;
  enqueueQuestRewardReveal(
    { fliesGranted: 0, grantedItemIds: giftIds },
    {
      catalog: view.rewardCatalog as RevealCatalog,
      isPremium: view.isPremium,
      showFlyGainPill: false,
    },
  );
}

function useJoinStage(
  join: LeapJoin,
  view: LeapView,
  onClose: (openGift: boolean) => void,
  busy = false,
  error = '',
): LeapStageProps {
  const gift = join.giftIds[0];
  return {
    leagues: view.leagues.map((league) => league.label),
    from: view.league,
    to: view.league,
    eyebrow: 'Weekly Leap',
    title: 'Your first hop!',
    body: view.week.leap.reached
      ? 'You’ve already unlocked your weekly gift too!'
      : `Every completed task earns a hop. Finish ${leapTarget(view)} tasks this week to unlock your league gift.`,
    frogLine: '',
    greenBackground: true,
    celebrate: true,
    panel: null,
    prize: gift ? (
      <div className="mt-6 flex w-full items-center gap-3 rounded-2xl bg-[rgba(6,44,56,0.34)] px-4 py-2 text-white ring-1 ring-white/20 backdrop-blur-[3px]" aria-label="Your welcome prize is ready to open">
        <span aria-hidden="true" className="grid h-20 w-20 shrink-0 place-items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/gift1.webp" alt="" className="h-full w-full object-contain" />
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] font-black">Your welcome prize</span>
          <span className="mt-1 block text-[13px] font-semibold text-white">A gift for joining Weekly Leap.</span>
        </span>
      </div>
    ) : null,
    actions: (
      <>
        {error && <p role="alert" className="mb-2 text-center text-sm font-semibold text-white">{error}</p>}
        <LeapStageButton onGreen disabled={busy} onClick={() => onClose(!!gift)}>
          {busy ? 'Opening…' : gift ? 'Open welcome gift' : "Let's go"}
        </LeapStageButton>
      </>
    ),
  };
}

export function LeapJoinContent({
  join,
  view,
  active,
  onClose,
  quiet = false,
  wide = false,
}: {
  join: LeapJoin;
  view: LeapView;
  active: boolean;
  onClose: (openGift: boolean) => void;
  quiet?: boolean;
  wide?: boolean;
}) {
  const stage = useJoinStage(join, view, onClose);
  return <LeapStageBody {...stage} active={active} quiet={quiet} wide={wide} />;
}

export function LeapJoinSheet({
  join,
  view,
  open,
  onClose,
}: {
  join: LeapJoin;
  view: LeapView;
  open: boolean;
  onClose: (openGift: boolean) => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = (openGift: boolean) => {
    if (busy) return;
    setError('');
    if (!openGift) {
      void onClose(false);
      return;
    }
    setBusy(true);
    void Promise.resolve(onClose(true))
      .catch(() => setError('Couldn’t open your gift. Try again.'))
      .finally(() => setBusy(false));
  };
  const stage = useJoinStage(join, view, close, busy, error);
  return (
    <LeapStage
      {...stage}
      open={open}
      onClose={() => close(false)}
      label={stage.title}
    />
  );
}
