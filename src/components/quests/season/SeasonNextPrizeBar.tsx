'use client';

import { motion } from 'framer-motion';
import type { SeasonNextPrize } from '@/lib/quests/seasonNextPrize';
import type { ItemDef } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { SeasonRewardTile, seasonRewardName } from './SeasonRewardTile';

const MOST_PIPS = 8;

export function SeasonNextPrizeBar({ prize, tier, rewardCatalog, tasksLeft, teaser, still, onOpen }: {
  prize: SeasonNextPrize;
  tier: number;
  rewardCatalog: Record<string, ItemDef>;
  tasksLeft: number;
  teaser: string | null;
  still: boolean;
  onOpen: () => void;
}) {
  const shown = !teaser;
  const name = seasonRewardName(prize.reward, rewardCatalog);
  const span = prize.tier - prize.from;
  const done = Math.max(0, tier - prize.from);
  const soon = prize.daysAway <= 1;
  const when = prize.daysAway === 0 ? `${tasksLeft} ${tasksLeft === 1 ? 'task' : 'tasks'} left` : prize.daysAway === 1 ? 'Tomorrow' : `In ${prize.daysAway} days`;
  return (
    <div className="relative z-40 shrink-0 overflow-hidden border-t-2 border-[var(--board-line)] bg-[color-mix(in_srgb,var(--board)_35%,white)] pb-[max(0.375rem,calc(env(safe-area-inset-bottom)-0.5rem))] dark:bg-[color-mix(in_srgb,var(--board)_92%,white)]">
      {teaser && (
        <p aria-hidden className="absolute inset-x-0 top-0 flex h-[3.75rem] items-center justify-center gap-1.5 px-4 text-[15px] font-black text-[var(--season-band)] dark:text-white">
          <span className="shrink-0">Coming up:</span>
          <span className="truncate">{teaser}</span>
        </p>
      )}
      <motion.button
        type="button"
        onClick={onOpen}
        initial={false}
        animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: still ? 0 : 28 }}
        transition={still || !shown ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 30 }}
        aria-label={`Next prize: ${name}, tier ${prize.tier}. ${when}`}
        className="mx-auto flex h-[3.75rem] w-full max-w-[36rem] touch-manipulation items-center gap-3 px-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--season-band)]"
      >
        <span aria-hidden className="size-12 shrink-0 -rotate-3">
          <span key={`${prize.tier}-${shown}`} className={cn('block size-full', soon && shown && 'claim-wobble')}>
            <SeasonRewardTile reward={prize.reward} rewardCatalog={rewardCatalog} lane={prize.lane} board paused compact />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-black leading-tight text-[var(--season-band)] dark:text-white">
            <span className="font-bold opacity-75 narrow:hidden">Next: </span>{name}
          </span>
          <span aria-hidden className="mt-1.5 flex h-2 max-w-52 gap-1">
            {span <= MOST_PIPS ? (
              Array.from({ length: span }, (_, i) => (
                <span key={i} className={cn('h-full flex-1 rounded-full', i < done ? 'bg-[var(--season-accent)]' : 'bg-[var(--board-line)] dark:bg-white/20')} />
              ))
            ) : (
              <span className="h-full flex-1 overflow-hidden rounded-full bg-[var(--board-line)] dark:bg-white/20">
                <span className="block h-full rounded-full bg-[var(--season-accent)]" style={{ width: `${(done / span) * 100}%` }} />
              </span>
            )}
          </span>
        </span>
        <span className={cn(
          'shrink-0 whitespace-nowrap rounded-[11px] px-3 py-1.5 text-[13px] font-black tabular-nums',
          soon ? 'bg-[#ffc23d] text-[#3b2b0c]' : 'bg-[var(--season-fill)] text-[var(--season-band)]',
        )}>
          {when}
        </span>
      </motion.button>
    </div>
  );
}
