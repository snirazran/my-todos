'use client';

import type { ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { Icon } from '@/components/ui/Icon';
import { RewardFly } from '@/components/ui/FlyAmount';
import { prizeFor } from '@/lib/plus/rewards';
import { prizeName } from '@/lib/plusPaywall';
import type { BonusReward, BonusRewards, LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { giftRiveIndexFor } from './LeapJoinSheet';
import { LeapPrizeTile } from './LeapPrizeTile';

function rewardName(view: LeapView, reward: BonusReward) {
  return prizeName(prizeFor(reward, view.rewardCatalog as Parameters<typeof prizeFor>[1]));
}

function GiftArt({ view, items, plus, large }: {
  view: LeapView;
  items: BonusRewards;
  plus: boolean;
  large: boolean;
}) {
  const pair = items.length > 1;
  const reduceMotion = useReducedMotion();
  return (
    <span aria-hidden className={cn('relative flex shrink-0 items-center justify-center',
      large ? 'h-[84px] w-full narrow:h-[72px]' : pair ? 'h-11 w-14 narrow:w-12' : 'size-11')}>
      {items.slice(0, 2).map((reward, i) => (
        <span key={i} className={cn('relative block aspect-square shrink-0',
          pair ? (large ? 'w-[51%] max-w-[76px]' : 'w-[66%]') : 'h-full',
          pair && (i ? '-ml-[18%] translate-y-[10%] rotate-6' : '-translate-y-[9%] -rotate-6'))}>
          {reward.type === 'BOX' ? (
            <span className={cn('pointer-events-none absolute inset-0 overflow-hidden', !large && '-translate-y-0.5 scale-[1.28]')}>
              <span className="absolute -left-1/4 -top-[55%] size-[150%]">
                <GiftRive color={giftRiveIndexFor(view.rewardCatalog, reward.itemId)}
                  paused={!!reduceMotion || large || i > 0} ambient="shake" oversample={1.5} />
              </span>
            </span>
          ) : (
            <LeapPrizeTile reward={reward} view={view} compact lane={plus ? 'plus' : 'free'} className="w-full" />
          )}
        </span>
      ))}
    </span>
  );
}

export function CompactPlusPrizes({ view }: { view: LeapView }) {
  const rewards = view.week.chest.plusRewards;
  const items = rewards.filter((r) => r.type !== 'FLIES');
  const flies = rewards.filter((r) => r.type === 'FLIES');
  return (
    <span className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-white/40 px-1.5 text-sm font-black tabular-nums narrow:gap-0 narrow:px-1">
      <span className="sr-only">{rewards.map((r) => rewardName(view, r)).join(', ')}</span>
      {items.length > 0 && <GiftArt view={view} items={items} plus large={false} />}
      {items.length > 0 && flies.length > 0 && <span aria-hidden className="text-[#805805]">+</span>}
      {flies.length > 0 && (
        <span aria-hidden className="flex items-center gap-0.5">
          <RewardFly className="size-8 scale-75" />
          {flies.reduce((sum, fly) => sum + (fly.amount ?? 0), 0)}
        </span>
      )}
    </span>
  );
}

export function LeapBundle({ view, rewards, plus = false, claimed, title, large = false, action }: {
  view: LeapView;
  rewards: BonusRewards;
  plus?: boolean;
  claimed?: boolean;
  title: string;
  large?: boolean;
  action?: ReactNode;
}) {
  const flies = rewards.filter((r) => r.type === 'FLIES');
  const items = rewards.filter((r) => r.type !== 'FLIES');
  return (
    <span className={cn('w-full min-w-0 items-center',
      large ? 'flex h-full flex-col text-center' : 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 text-left')}>
      <span className={large ? 'flex w-full min-w-0 flex-1 flex-col items-center' : 'contents'}>
        <span className="flex items-center gap-1.5 text-[15px] font-black leading-tight tracking-tight narrow:text-sm">
          {plus && !large && <Icon name="frogPlus" className="size-7 shrink-0" />}
          {claimed && <Check aria-hidden strokeWidth={3.5} className="size-5 shrink-0 rounded-full bg-primary p-1 text-primary-foreground" />}
          {title}
        </span>
        <span className={cn('mt-1 flex w-full items-center text-[13px] font-bold leading-tight',
          large ? 'flex-1 flex-col justify-center gap-1' : 'col-start-1 row-start-2 gap-4 narrow:gap-2 narrow:text-xs',
          !large && '[@container(max-width:379px)]:col-span-2')}>
          {items.length > 0 && (
            <span className={cn('flex min-w-0 items-center gap-1.5',
              large ? 'w-full flex-1 flex-col justify-center' : 'w-[clamp(9.5rem,40cqi,11rem)]')}>
              <GiftArt view={view} items={items} plus={plus} large={large} />
              <span className="flex min-w-0 flex-col gap-0.5 [overflow-wrap:anywhere]">
                {items.map((item, i) => <span key={i}>{rewardName(view, item)}</span>)}
              </span>
            </span>
          )}
          {items.length > 0 && flies.length > 0 && !large && (
            <span aria-hidden className="h-6 w-px shrink-0 bg-current opacity-20" />
          )}
          {flies.length > 0 && (
            <span className={cn('inline-flex min-w-0 shrink-0 items-center gap-1.5 tabular-nums [overflow-wrap:anywhere]',
              large || !items.length ? 'max-w-full' : 'max-w-[48%]')}>
              <RewardFly className="narrow:size-9" />
              {flies.map((r) => rewardName(view, r)).join(' + ')}
            </span>
          )}
          {!rewards.length && 'No gift'}
        </span>
      </span>
      {action && <span className="col-start-2 row-span-2 row-start-1 [@container(max-width:379px)]:row-span-1">{action}</span>}
    </span>
  );
}
