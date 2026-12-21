'use client';

import { ChevronRight } from 'lucide-react';
import type { LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { leapPlusChestWaiting } from './leapCopy';
import { CompactPlusPrizes, LeapBundle } from './LeapBundle';
import { Icon } from '@/components/ui/Icon';

export function LeapPlusRow({ view, onClick, compact }: { view: LeapView; onClick: () => void; compact?: boolean }) {
  const waiting = leapPlusChestWaiting(view);
  if (compact) {
    return (
      <button type="button" onClick={onClick}
        className={cn('group flex min-h-12 w-full touch-manipulation items-center gap-2 rounded-2xl px-3 py-1.5 text-left narrow:gap-1 narrow:px-2',
          waiting ? 'plus-upgrade-button plus-club' : 'bg-amber-50 text-amber-900 hover:bg-amber-100 dark:bg-amber-400/10 dark:text-amber-200')}>
        <Icon name="frogPlus" className="size-8 shrink-0" />
        <span className="min-w-0 flex-1 text-sm font-bold leading-tight tracking-tight narrow:text-[13px]">
          {waiting ? 'Unlock Plus gift' : 'Extra gift with Plus'}
        </span>
        <CompactPlusPrizes view={view} />
        <span className="grid size-6 shrink-0 place-items-center">
          <ChevronRight aria-hidden className="size-4" strokeWidth={3.5} />
        </span>
      </button>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cn(
      'plus-upgrade-button flex w-full touch-manipulation items-center rounded-2xl px-4 pb-2 pt-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground narrow:px-3 [@media(max-height:620px)]:py-1.5',
      waiting ? 'plus-club group border border-[#e7ad29] bg-gradient-to-b from-white/20 to-transparent' : 'plus-club-soft',
    )}>
      <LeapBundle view={view} rewards={view.week.chest.plusRewards} plus
        title={waiting ? 'Unlock your Plus gift' : 'Extra gift with Plus'}
        action={<span className={cn('grid size-8 shrink-0 place-items-center rounded-full [@container(max-width:379px)]:size-6',
          waiting ? 'bg-[#fff5cc] text-[#865409] shadow-[0_2px_0_#c58b15] group-active:translate-y-0.5 group-active:shadow-none' : 'bg-white/40 dark:bg-black/10')}>
          <ChevronRight className="size-[18px]" strokeWidth={3} aria-hidden />
        </span>} />
    </button>
  );
}
