'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence } from 'framer-motion';
import { Check, Plus, ZoomIn } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { SeasonPlusButton, SeasonRewardDialog } from '@/components/ui/QuestsPanel';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import type { QuestReward, SeasonLane } from '@/lib/quests/types';
import { RewardTile, rewardLabel, type QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { seasonFocusTier } from '@/lib/quests/seasonLadder';
import { seasonFocus, unclaimedPlusPrizes } from '@/lib/plus/rewards';
import type { QuestSeasonView } from '@/lib/quests/seasons';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';

export default function SeasonTierPreview({ season, catalog, disabled }: {
  season: QuestSeasonView;
  catalog: Record<string, QuestRewardCatalogItem>;
  disabled: boolean;
}) {
  const [preview, setPreview] = useState<{ tier: number; lane: SeasonLane; reward: QuestReward } | null>(null);
  const { ownedIndices } = useWardrobeIndices(true);
  useEffect(() => {
    if (!preview) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || useUIStore.getState().isPremiumModalOpen) return;
      event.stopPropagation();
      setPreview(null);
    };
    window.addEventListener('keydown', close, true);
    return () => window.removeEventListener('keydown', close, true);
  }, [preview]);
  const tier = seasonFocusTier(season);
  const entry = season.rewardsByTier.find((row) => row.tier === tier);
  if (!entry) return null;

  const claimedPlus = new Set(season.claimedPlusTiers);
  const waiting = unclaimedPlusPrizes(season);
  const unlocked = waiting.length;
  const previewClaimed = !!preview && (preview.lane === 'plus' ? claimedPlus.has(preview.tier) : season.claimedFreeTiers.includes(preview.tier));
  const reachable = season.reachableTier ?? (season.ended ? season.tier : season.tierCount);
  const offer = !season.isPremium && (unlocked > 0 || (
    tier <= reachable && entry.premiumRewards.length > 0 && !claimedPlus.has(tier)
  ));
  const upgrade = () => {
    const selected = preview ?? (unlocked ? undefined : { tier, reward: entry.premiumRewards[0] });
    const focus = seasonFocus(season, catalog, selected);
    if (focus) useUIStore.getState().setPremiumModalOpen(true, 'season_plus_track', focus);
  };

  return (
    <section className="border-t border-border/70 pt-4" aria-label={`Tier ${tier} rewards`}>
      <h3 className="mb-3 text-[17px] font-extrabold tracking-tight">Tier {tier} rewards</h3>
      <div className="relative grid grid-cols-2 gap-3">
        {(['free', 'plus'] as const).map((lane) => {
          const plus = lane === 'plus';
          const rewards = plus ? entry.premiumRewards : entry.freeRewards;
          const claimed = plus ? claimedPlus.has(tier) : season.claimedFreeTiers.includes(tier);
          const single = rewards.length === 1;
          return (
            <div key={lane} className={cn(
              'relative flex min-w-0 flex-col items-center gap-1 rounded-2xl px-2 pb-3.5 pt-2.5 text-center',
              single && 'motion-safe:transition-transform active:scale-[0.98]',
              plus
                ? 'plus-club-soft'
                : 'bg-primary/[0.08] text-foreground',
            )}>
              {single && <ZoomIn aria-hidden size={16} className="absolute right-2.5 top-3.5 opacity-60" />}
              <span className={cn('flex h-7 items-center justify-center text-sm font-black', !plus && 'text-primary')}>
                {plus && <Icon name="frogPlus" className="-ml-2 size-8" />}
                {plus ? 'Plus' : 'Free'}
              </span>
              <div className="flex flex-1 flex-wrap items-center justify-center gap-2">
                {rewards.map((reward, index) => (
                  <button
                    key={index}
                    type="button"
                    disabled={disabled}
                    onClick={() => setPreview({ tier, lane, reward })}
                    aria-label={`Preview ${rewardLabel(reward, catalog, plus)}`}
                    className={cn(
                      'rounded-2xl active:opacity-80 focus-visible:ring-2 focus-visible:ring-primary',
                      single && 'after:absolute after:inset-0 after:z-30 after:rounded-2xl',
                    )}
                  >
                    <RewardTile
                      reward={reward}
                      rewardCatalog={catalog}
                      isPremium={plus}
                      compact
                      hideBadge
                      still
                      flySize={single ? 66 : 40}
                      flyOversample={1.25}
                      className={cn(
                        'border-0 bg-none shadow-none',
                        single
                          ? 'size-24 narrow:size-20 roomy:size-[104px]'
                          : 'size-14 narrow:size-12 roomy:size-[72px]',
                      )}
                    />
                  </button>
                ))}
              </div>
              <span className="w-full break-words px-1 text-sm font-extrabold leading-tight">
                {rewards.map((reward) => rewardLabel(reward, catalog, plus)).join(' + ') || 'No reward'}
              </span>
              {claimed && <span className="flex items-center gap-1 text-xs font-bold"><Check size={14} />Claimed</span>}
            </div>
          );
        })}
        <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-card text-foreground">
          <Plus size={16} strokeWidth={3} />
        </span>
      </div>
      {offer && <SeasonPlusButton count={unlocked} onUpgrade={upgrade} disabled={disabled} />}
      {createPortal(
        <AnimatePresence>
          {preview && (
            <SeasonRewardDialog
              key="season-reward-preview"
              lane={preview.lane}
              tier={preview.tier}
              reached={preview.tier <= season.tier}
              claimed={previewClaimed}
              unreachable={preview.tier > reachable}
              rewards={[preview.reward]}
              rewardCatalog={catalog}
              wardrobeIndices={ownedIndices}
              currentTier={season.tier}
              palette={season.palette ?? null}
              waiting={preview.lane === 'plus' && offer ? waiting : []}
              onPreview={({ tier, reward }) => setPreview({ tier, lane: 'plus', reward })}
              onClose={() => setPreview(null)}
              onUpgrade={preview.lane === 'plus' && !previewClaimed && offer && preview.tier <= reachable ? upgrade : undefined}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </section>
  );
}
