'use client';

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { seasonTileTone } from '@/components/quests/SeasonTrackParts';
import Fly from '@/components/ui/fly';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { PackArt } from '@/components/ui/packs/PackArt';
import { getRewardQuantityLabel, RewardTile } from '@/components/ui/QuestCards';
import type { RevealCatalog } from '@/components/ui/questRewardReveal';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { packTierForColor } from '@/lib/packs/tiers';
import { SEASON_GIFT_ID } from '@/lib/quests/seasonLadder';
import type { QuestReward } from '@/lib/quests/types';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';

function useBoxWidth(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    const read = () => setWidth(Math.round(el.clientWidth));
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, ref]);
  return width;
}

export function SeasonRewardPreview({
  reward,
  rewardCatalog,
  isPremium,
  paused = false,
  hideQuantityBadge = false,
  showRays = false,
  still = false,
  bare = false,
  oversample = 1,
  dense = false,
  flyScale = 0.62,
  foil = null,
  inviting = true,
  className,
}: {
  reward: QuestReward;
  rewardCatalog: RevealCatalog;
  isPremium: boolean;
  paused?: boolean;
  hideQuantityBadge?: boolean;
  showRays?: boolean;
  still?: boolean;
  bare?: boolean;
  oversample?: number;
  dense?: boolean;
  flyScale?: number;
  foil?: Rarity | null;
  inviting?: boolean;
  className?: string;
}) {
  const catalogId = reward.itemId ?? reward.backgroundId;
  const item = catalogId ? rewardCatalog[catalogId] : null;
  const isPack = item?.slot === 'container' || (reward.type === 'BOX' && !item);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const quantityLabel = getRewardQuantityLabel(reward, isPremium);
  const box = useBoxWidth(frameRef, reward.type === 'FLIES');

  return (
    <div className={cn('relative h-full w-full', className)}>
      <div
        ref={frameRef}
        className={cn(
          'absolute inset-0 flex items-center justify-center overflow-hidden rounded-[10px]',
          !bare && 'bg-card',
          (foil === 'epic' || foil === 'legendary') && 'closet-foil',
          foil === 'legendary' && 'closet-foil-gold',
        )}
      >
        {showRays ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-8 z-0 animate-[spin_18s_linear_infinite] text-amber-400/55 motion-reduce:animate-none"
            style={{
              background:
                'repeating-conic-gradient(from 0deg, transparent 0deg 14deg, currentColor 14deg 24deg, transparent 24deg 32deg)',
              maskImage:
                'radial-gradient(circle at center, black 0 48%, transparent 78%)',
              WebkitMaskImage:
                'radial-gradient(circle at center, black 0 48%, transparent 78%)',
            }}
          />
        ) : null}
        {isPack ? (
          <PackArt
            tier={item ? packTierForColor(item.riveIndex) : 'fancy'}
            lively={inviting}
            className="z-10 h-[90%]"
          />
        ) : reward.type === 'FLIES' ? (
          box > 0 && (
            <div className="relative z-10">
              <Fly
                size={Math.round(box * (dense ? 0.92 : flyScale))}
                y={-1}
                paused={paused}
                interactive={false}
                oversample={oversample}
              />
            </div>
          )
        ) : reward.type === 'ITEM' && item && item.slot !== 'background' ? (
          <div className={cn('absolute z-10', dense ? 'inset-[4%]' : 'inset-[8%]')}>
            <ItemArt key={item.id} item={item} frogScale="100%" />
          </div>
        ) : (
          <div className="relative z-10 flex h-full w-full items-center justify-center" style={{ transform: 'scale(1.4)' }}>
            <RewardTile
              reward={reward}
              rewardCatalog={rewardCatalog}
              isPremium={isPremium}
              compact
              paused={paused}
              still={still}
              hideBadge
              className="h-full w-full rounded-xl border-0 bg-transparent shadow-none"
            />
          </div>
        )}
      </div>

      {!hideQuantityBadge && quantityLabel !== '×1' && (
        <div className="pointer-events-none absolute -right-1.5 -top-1.5 z-30 flex justify-center">
          <span className="flex min-w-5 items-center justify-center rounded-md border border-white/10 bg-black/50 px-1 py-0 text-[11px] font-bold leading-[16px] tracking-wide text-white shadow-sm backdrop-blur-sm">
            {quantityLabel}
          </span>
        </div>
      )}
    </div>
  );
}

export function seasonRewardRarity(
  reward: QuestReward,
  rewardCatalog: RevealCatalog,
): Rarity | null {
  if (reward.type === 'FLIES' || reward.itemId === SEASON_GIFT_ID) return null;
  const catalogId = reward.itemId ?? reward.backgroundId;
  const rarity = catalogId ? rewardCatalog[catalogId]?.rarity : undefined;
  return rarity && rarity in RARITY_CONFIG ? rarity : null;
}

export function seasonRewardName(
  reward: QuestReward,
  rewardCatalog: RevealCatalog,
) {
  const catalogId = reward.itemId ?? reward.backgroundId;
  const item = catalogId ? rewardCatalog[catalogId] : null;
  if (item?.name) return item.name;
  if (reward.type === 'FLIES') return 'Flies';
  if (reward.type === 'SHIELD') return 'Lily Pad';
  if (reward.type === 'BOX') return 'Mystery Box';
  if (reward.type === 'BACKGROUND') return 'Background';
  return 'Reward';
}

const SEASON_BOARD_TILE = {
  free: 'border-[var(--board-edge)] bg-white shadow-[0_4px_0_var(--board-lip)] dark:bg-[#e9efe9]',
  plus: 'border-[#f4bf45] bg-[#fffaf0] shadow-[0_4px_0_#cf8f28] dark:bg-[#fff1cf]',
};

export function SeasonRewardTile({
  reward,
  rewardCatalog,
  lane,
  paused = false,
  compact = false,
  oversample = 1,
  tagRight = false,
  muted = false,
  inviting,
  flyScale,
  board = false,
}: {
  reward: QuestReward;
  rewardCatalog: RevealCatalog;
  lane: 'free' | 'plus';
  flyScale?: number;
  board?: boolean;
  muted?: boolean;
  inviting?: boolean;
  paused?: boolean;
  compact?: boolean;
  oversample?: number;
  tagRight?: boolean;
}) {
  const rarity = board ? null : seasonRewardRarity(reward, rewardCatalog);
  const rawQuantity = getRewardQuantityLabel(reward, lane === 'plus');
  const quantity =
    rawQuantity === '×1'
      ? null
      : rawQuantity.startsWith('×')
        ? rawQuantity
        : `×${rawQuantity}`;
  const showTag = !compact && (!!rarity || !!quantity);
  return (
    <div
      className={cn(
        'relative aspect-square w-full',
        board ? 'border-[3px]' : 'border-2',
        compact ? 'rounded-[12px]' : board ? 'rounded-[22px]' : 'rounded-[16px]',
        board ? SEASON_BOARD_TILE[lane] : seasonTileTone(lane),
      )}
    >
      <div className={cn('absolute', compact || board ? 'inset-1' : 'inset-1.5')}>
        <SeasonRewardPreview
          reward={reward}
          rewardCatalog={rewardCatalog}
          isPremium={lane === 'plus'}
          paused={paused}
          still={paused}
          bare
          dense={compact || board}
          flyScale={flyScale}
          foil={rarity}
          inviting={inviting}
          oversample={oversample}
          hideQuantityBadge={!compact || reward.type !== 'FLIES'}
          className={cn('h-full w-full', muted && 'saturate-[0.85]')}
        />
      </div>
      {showTag && (
        <span
          className={cn(
            'absolute -top-[11px] z-20 inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-[7px] border-[1.5px] bg-card px-1.5 font-black leading-none shadow-[0_1px_0_rgba(15,23,42,0.08)]',
            tagRight ? '-right-1.5' : 'left-1/2 -translate-x-1/2',
            board
              ? '-top-[13px] h-6 border-0 bg-[var(--season-band)] px-2 text-white shadow-none dark:ring-2 dark:ring-[var(--board)]'
              : rarity
              ? cn(RARITY_CONFIG[rarity].border, RARITY_CONFIG[rarity].text)
              : lane === 'plus'
                ? 'border-[#f2c75c] text-[#7a5410] dark:border-amber-400/50 dark:text-amber-200'
                : 'border-[#bcd9a9] text-[#2f6b1f] dark:border-white/20 dark:text-foreground/80',
          )}
        >
          {rarity && (
            <span className="text-[9.5px] uppercase tracking-[0.08em]">
              {RARITY_CONFIG[rarity].label}
            </span>
          )}
          {quantity && (
            <span className={cn('tabular-nums tracking-tight', board ? 'text-[13px]' : 'text-[11px]')}>{quantity}</span>
          )}
        </span>
      )}
    </div>
  );
}
