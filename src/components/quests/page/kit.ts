import { cn } from '@/lib/utils';

const CHUNKY =
  'inline-flex h-11 shrink-0 touch-manipulation select-none items-center justify-center rounded-[15px] text-[15px] font-black transition-transform duration-100 active:translate-y-[3px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60';

export const QUEST_GO = cn(
  CHUNKY,
  'w-12 bg-[#edf1e8] text-[#45543f] shadow-[0_4px_0_#cbd5c1] dark:bg-white/15 dark:text-white dark:shadow-[0_4px_0_rgba(0,0,0,0.35)]',
);
export const QUEST_TEXT_BUTTON = cn(
  CHUNKY,
  'px-3.5 bg-[#edf1e8] text-[#45543f] shadow-[0_4px_0_#cbd5c1] dark:bg-white/15 dark:text-white dark:shadow-[0_4px_0_rgba(0,0,0,0.35)]',
);
export const QUEST_CLAIM = cn(CHUNKY, 'px-4 bg-[#ffcf4a] text-[#5b3200] shadow-[0_4px_0_#d9922a]');

export const QUEST_CARD = 'rounded-[22px] bg-card shadow-[0_3px_0_var(--q-lip)] dark:bg-[var(--q-card)]';
export const QUEST_CARD_READY = 'rounded-[22px] bg-[#fff3c9] shadow-[0_3px_0_#dfa73f] dark:bg-[#4d4320] dark:shadow-[inset_0_0_0_2px_#ffcf4a80,0_3px_0_#1d1808]';
