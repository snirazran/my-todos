'use client';

import { ChevronRight } from 'lucide-react';
import { openShieldSheet, useShields } from '@/hooks/useShields';
import { lilyPadDate } from '@/lib/shields/display';
import { cn } from '@/lib/utils';
import { FlyAmount } from '../FlyAmount';
import { Icon } from '../Icon';

export function LilyPadCard({ source }: { source: 'shop' | 'streak' }) {
  const { shields, error, refresh } = useShields();
  if (!shields) {
    return error && source === 'streak' ? (
      <button type="button" className="min-h-12 text-sm font-bold text-primary" onClick={() => void refresh()}>
        Reload Lily Pads
      </button>
    ) : null;
  }
  if (!shields.isActive) return null;
  const { count, cap, cooldowns, priceFlies } = shields;
  const full = count >= cap;
  if (full && source === 'shop') return null;
  const detail = cooldowns.login
    ? `Next save ${lilyPadDate(cooldowns.login)}`
    : count ? 'Ready to save a missed day' : 'Save your daily streak';
  return (
    <button
      type="button"
      onClick={() => openShieldSheet(null, source)}
      aria-label={`Lily Pads, ${count} of ${cap} held. ${detail}. ${full ? 'Pond full' : 'From ' + priceFlies + ' flies'}`}
      className={cn(
        'group flex w-full items-center gap-2.5 rounded-2xl bg-[#edf7e0] px-3 py-3 text-left text-[#244822] ring-1 ring-inset ring-[#bdd9a7] transition-colors hover:bg-[#e5f5cf] focus-visible:outline-primary dark:bg-[#213722] dark:text-green-50 dark:ring-green-300/20 dark:hover:bg-[#29432a]',
        source === 'shop' && 'mb-5 sm:gap-4 sm:px-5',
      )}
    >
      <Icon name="lilyPad" className="size-11 shrink-0 drop-shadow-[0_3px_1px_rgba(33,77,41,0.17)] motion-safe:transition-transform motion-safe:group-hover:-rotate-6" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-black">
          Lily Pads
          <span className="text-xs font-bold tabular-nums opacity-75">{count}/{cap}</span>
        </span>
        <span className="block text-xs font-semibold leading-snug opacity-85">{detail}</span>
      </span>
      <span className="flex min-h-10 shrink-0 items-center gap-1 rounded-xl bg-card px-2.5 text-sm font-black text-foreground shadow-[0_2px_4px_rgba(35,71,30,0.12)]">
        {full ? 'Full' : <FlyAmount amount={priceFlies} />}
        <ChevronRight size={15} strokeWidth={3} />
      </span>
    </button>
  );
}
