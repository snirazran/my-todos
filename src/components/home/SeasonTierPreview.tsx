'use client';

import { Check, ZoomIn } from 'lucide-react';
import { RewardFly } from '@/components/ui/FlyAmount';
import { Icon } from '@/components/ui/Icon';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { seasonPeek } from '@/components/quests/seasonPeek';
import { SeasonPlusButton } from '@/components/ui/QuestsPanel';
import { openPrizePeek, usePrizePeek } from '@/components/ui/win/prizePeek';
import type { QuestReward, SeasonLane } from '@/lib/quests/types';
import { RewardTile, rewardLabel, type QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { seasonFocusTier } from '@/lib/quests/seasonLadder';
import { seasonFocus, unclaimedPlusPrizes } from '@/lib/plus/rewards';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';

export default function SeasonTierPreview({ season, catalog, disabled, claim }: {
  season: QuestSeasonView;
  catalog: Record<string, QuestRewardCatalogItem>;
  disabled: boolean;
  claim?: { tier: number; busy: boolean; onClaim: () => void };
}) {
  const peeking = usePrizePeek((state) => !!state.request);
  const tier = seasonFocusTier(season);
  const entry = season.rewardsByTier.find((row) => row.tier === tier);
  const claimButton = claim && (
    <button
      type="button"
      aria-label={`Claim tier ${claim.tier} reward`}
      aria-busy={claim.busy}
      onClick={claim.onClaim}
      disabled={disabled}
      className={cn(PRIMARY_BUTTON, 'h-11 rounded-xl px-2 text-[15px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary')}
    >
      {claim.busy ? 'Claiming…' : 'Claim'}
    </button>
  );
  if (!entry) return claimButton ?? null;

  const claimedPlus = new Set(season.claimedPlusTiers);
  const claimLane = claim?.tier !== tier ? null
    : season.claimableFreeTiers.includes(tier) && entry.freeRewards.length ? 'free'
    : season.claimablePlusTiers.includes(tier) && entry.premiumRewards.length ? 'plus'
    : null;
  const waiting = unclaimedPlusPrizes(season);
  const unlocked = waiting.length;
  const reachable = season.reachableTier ?? (season.ended ? season.tier : season.tierCount);
  const offer = !season.isPremium && (unlocked > 0 || (
    tier <= reachable && entry.premiumRewards.length > 0 && !claimedPlus.has(tier)
  ));
  const inlineUpgrade = offer && unlocked === 1 && waiting[0].tier === tier;
  const upgrade = (selected = unlocked ? undefined : { tier, reward: entry.premiumRewards[0] }) => {
    const focus = seasonFocus(season, catalog, selected);
    if (focus) useUIStore.getState().setPremiumModalOpen(true, 'season_plus_track', focus);
  };

  const peek = (lane: SeasonLane, reward: QuestReward, from: Element) => openPrizePeek({
    from,
    entries: seasonPeek(season, catalog, { tier, lane, rewards: [reward] }, {
      onUpgrade: upgrade,
      onClaim: claim?.tier === tier && !disabled ? claim.onClaim : undefined,
    }),
  });

  return (
    <section aria-label={`Tier ${tier} rewards`}>
      <h3 className="mb-3 text-lg font-extrabold tracking-tight short:mb-2">Tier {tier} rewards</h3>
      <div className={cn('grid gap-3 narrow:gap-2', entry.freeRewards.length && entry.premiumRewards.length && 'grid-cols-2')}>
        {(['free', 'plus'] as const).map((lane) => {
          const plus = lane === 'plus';
          const rewards = plus ? entry.premiumRewards : entry.freeRewards;
          if (!rewards.length) return null;
          const claimed = plus ? claimedPlus.has(tier) : season.claimedFreeTiers.includes(tier);
          const single = rewards.length === 1;
          return (
            <div key={lane} className={cn(
              'flex min-w-0 flex-col gap-3 rounded-[20px] border-2 px-2.5 pb-3.5 pt-2 text-center narrow:px-2 short:gap-2 short:pb-3 short:pt-1',
              plus
                ? 'border-[#f4d588] bg-[#fff3cf] text-[#68400a] dark:border-[#987737] dark:bg-[#3e311a] dark:text-amber-100'
                : 'border-[#c5e1b6] bg-[#eff8e8] text-[#245122] dark:border-[#54794c] dark:bg-[#203d29] dark:text-[#d9f4ce]',
            )}>
              <div className="relative flex flex-1 flex-col items-center gap-1">
                <div className="flex h-8 w-full items-center justify-between px-1 text-[15px] font-black">
                  <span className="flex items-center gap-1">
                    {plus && <Icon name="frogPlus" className="-ml-1 size-8" />}
                    {plus ? 'Plus' : 'Free'}
                  </span>
                  {single && <ZoomIn aria-hidden size={18} strokeWidth={2.5} />}
                </div>
                <div className="flex flex-1 flex-wrap items-center justify-center gap-2">
                  {rewards.map((reward, index) => (
                    <button
                      key={index}
                      type="button"
                      disabled={disabled}
                      onClick={(event) => peek(lane, reward, event.currentTarget)}
                      aria-label={`Preview ${rewardLabel(reward, catalog, plus)} (${plus ? 'Plus' : 'Free'})`}
                      className={cn(
                        'group flex items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:ring-current',
                        single
                          ? 'size-24 narrow:size-20 short:size-20 after:absolute after:inset-0 after:z-30 after:rounded-xl'
                          : 'size-14 narrow:size-12',
                      )}
                    >
                      <span className="flex size-full min-w-0 items-center justify-center motion-safe:transition-transform motion-safe:group-hover:scale-105 motion-safe:group-active:scale-95">
                        {reward.type === 'FLIES' ? (
                          <RewardFly size={single ? 112 : 68} paused={peeking} className="size-full rounded-full dark:bg-[#c9dfc0]" />
                        ) : (
                          <RewardTile
                            reward={reward}
                            rewardCatalog={catalog}
                            isPremium={plus}
                            compact
                            hideBadge
                            still
                            className="size-full border-0 bg-none shadow-none"
                            frogClassName="size-[138%] -translate-y-[20%]"
                          />
                        )}
                      </span>
                    </button>
                  ))}
                </div>
                <span className="w-full break-words px-1 text-[16px] font-extrabold leading-tight narrow:text-[15px]">
                  {rewards.map((reward) => rewardLabel(reward, catalog, plus)).join(' + ')}
                </span>
              </div>
              {claimed && <span className="flex h-11 items-center justify-center gap-1 text-sm font-bold"><Check aria-hidden size={17} strokeWidth={3} />Claimed</span>}
              {claimLane === lane && claimButton}
              {plus && inlineUpgrade && (
                <PlusButton shape="small" title="Unlock" onClick={() => upgrade()} disabled={disabled} className="w-full" />
              )}
            </div>
          );
        })}
      </div>
      {claim && !claimLane && <div className="mt-3">{claimButton}</div>}
      {offer && !inlineUpgrade && <SeasonPlusButton count={unlocked} onUpgrade={() => upgrade()} disabled={disabled} />}
    </section>
  );
}
