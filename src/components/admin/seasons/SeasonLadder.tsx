'use client';

import { useState } from 'react';
import { PondButton } from '@/components/admin/kit';
import { RewardTile } from '@/components/ui/QuestCards';
import {
  AMAZING_GIFT_ID,
  buildSeasonPassLadder,
  FANCY_GIFT_ID,
  SIMPLE_GIFT_ID,
  type QuestSeasonTierReward,
} from '@/lib/quests/seasonLadder';
import { withSeasonGift, type AdminSeason, type RewardCatalog } from './season';

const LANES = ['free', 'plus'] as const;

function stripLadder(tiers: QuestSeasonTierReward[]) {
  return JSON.stringify(
    tiers.map((entry) =>
      [entry.freeRewards, entry.premiumRewards].map((rewards) =>
        rewards.map((reward) => [reward.type, reward.itemId ?? '', reward.amount ?? 0]),
      ),
    ),
  );
}

export function ladderOutdated(season: AdminSeason) {
  return stripLadder(buildSeasonPassLadder(season.tierCount, season.skinIds, season.set, season.plusTiers)) !== stripLadder(season.tierRewards);
}

function describe(tiers: QuestSeasonTierReward[], lane: (typeof LANES)[number], catalog: RewardCatalog) {
  const rewards = tiers.flatMap((entry) => (lane === 'free' ? entry.freeRewards : entry.premiumRewards));
  const boxes = (id: string) => rewards.filter((reward) => reward.type === 'BOX' && reward.itemId === id).length;
  const flies = rewards.reduce((sum, reward) => sum + (reward.type === 'FLIES' ? (reward.amount ?? reward.maxAmount ?? 0) : 0), 0);
  const count = (amount: number, one: string, many = `${one}s`) => amount > 0 && `${amount} ${amount === 1 ? one : many}`;
  return [
    count(rewards.filter((reward) => reward.type === 'ITEM').length, 'item'),
    count(flies, 'fly', 'flies'),
    ...[SIMPLE_GIFT_ID, FANCY_GIFT_ID, AMAZING_GIFT_ID].map((id) => count(boxes(id), catalog[id]?.name ?? 'Pack')),
  ].filter(Boolean).join(', ');
}

export function SeasonLadder({ season, rewardCatalog, live, locked, busy, onRestamp }: {
  season: AdminSeason;
  rewardCatalog: RewardCatalog;
  live: boolean;
  locked: boolean;
  busy: string | null;
  onRestamp: () => void;
}) {
  const [sure, setSure] = useState(false);
  const catalog = withSeasonGift(rewardCatalog);
  return (
    <div>
      {!locked && ladderOutdated(season) && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
          <p className="min-w-0 flex-1 text-[13px] font-bold text-amber-800 dark:text-amber-300">
            This season still pays an older prize recipe.
            {live ? ' Updating it changes the days players have not collected yet.' : ''}
          </p>
          <PondButton
            size="sm"
            disabled={busy !== null}
            loading={busy === 'restamp'}
            onClick={() => {
              if (live && !sure) setSure(true);
              else {
                setSure(false);
                onRestamp();
              }
            }}
          >
            {sure ? 'Yes, update the live season' : 'Use the latest recipe'}
          </PondButton>
        </div>
      )}
      <dl className="mb-4 grid gap-2 text-[13px] sm:grid-cols-2">
        {LANES.map((lane) => (
          <div key={lane}>
            <dt className="font-black text-foreground">{lane === 'free' ? 'Everyone gets' : 'Plus adds'}</dt>
            <dd className="font-medium text-muted-foreground">{describe(season.tierRewards, lane, catalog)}</dd>
          </div>
        ))}
      </dl>
      <div className="overflow-hidden rounded-2xl border border-border/60">
        <div className="grid grid-cols-[4rem_1fr_1fr] gap-2 bg-muted/50 px-3 py-2 text-[12px] font-black text-muted-foreground">
          <span>Tier</span>
          <span>Free</span>
          <span>Plus</span>
        </div>
        {season.tierRewards.map((entry) => (
          <div key={entry.tier} className="grid grid-cols-[4rem_1fr_1fr] items-center gap-2 border-t border-border/40 px-3 py-1.5">
            <span className="text-[13px] font-black tabular-nums text-foreground">{entry.tier}</span>
            {LANES.map((lane) => (
              <div key={lane} className="flex gap-1">
                {(lane === 'free' ? entry.freeRewards : entry.premiumRewards).map((reward, index) => (
                  <RewardTile key={index} reward={reward} rewardCatalog={catalog} isPremium={false} compact still paused className="size-10 rounded-lg" />
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
