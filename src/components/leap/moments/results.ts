import { enqueueQuestRewardReveal, type RevealCatalog } from '@/components/ui/questRewardReveal';
import type { LeapView, LeapWeekResult } from '@/lib/leap/types';

export function openJoinGifts(giftIds: string[], view: LeapView) {
  if (!giftIds.length) return;
  enqueueQuestRewardReveal(
    { fliesGranted: 0, grantedItemIds: giftIds },
    { catalog: view.rewardCatalog as RevealCatalog, isPremium: view.isPremium, showFlyGainPill: false },
  );
}

export function weekResultPrizes(result: LeapWeekResult) {
  return (result.newItemIds?.length ?? 0) + (result.newBackgroundIds?.length ?? 0) + Math.max(0, result.newFlies ?? 0);
}

export function weekResultWorthShowing(result: LeapWeekResult) {
  return result.outcome === 'up' || !!result.place || weekResultPrizes(result) > 0;
}

export function revealWeekPrizes(result: LeapWeekResult, view: LeapView, flyBalance?: number) {
  enqueueQuestRewardReveal(
    {
      fliesGranted: Math.max(0, result.newFlies ?? 0),
      flyBalanceAfter: flyBalance,
      grantedItemIds: result.newItemIds ?? [],
      grantedBackgroundIds: result.newBackgroundIds ?? [],
    },
    { catalog: view.rewardCatalog as RevealCatalog, isPremium: false },
  );
}
