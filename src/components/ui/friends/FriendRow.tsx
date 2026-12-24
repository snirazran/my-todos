'use client';
import React from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { StreakPill } from '@/components/ui/TaskAdornments';
import { StickerSheet } from './SendGift';
import { useFocusLeft } from './FocusBubble';
import { PinnedSticker, PondSticker } from './PondSticker';
import { LeagueFrogFace } from '@/components/ui/BuddyBadge';
import { MemoryArt } from '@/components/ui/memories/MemoryArt';
import { isKeepsakeId } from '@/lib/friends/social';
import type { FriendSummary } from '@/lib/friends/indices';
import { cn } from '@/lib/utils';
import { hapticTick } from '@/lib/haptics';

export type FriendRowEntry = FriendSummary & { isYou?: boolean };

export function FriendRow({
  entry,
  onOpen,
  buddyInvites = 0,
  showFrogName = false,
}: {
  entry: FriendRowEntry;
  onOpen: () => void;
  buddyInvites?: number;
  showFrogName?: boolean;
}) {
  const [stickers, setStickers] = React.useState(false);
  const name = entry.name || entry.frogName;
  const tasks = entry.tasksToday ?? 0;
  const streak = entry.streak ?? 0;
  const focus = useFocusLeft(entry);

  return (
    <li className="relative flex min-w-0 items-center gap-2 py-1">
      <button
        type="button"
        onClick={() => { hapticTick(); onOpen(); }}
        aria-label={'Visit ' + name + "'s pond" + (showFrogName ? ', ' + entry.frogName : '')}
        className="flex min-w-0 flex-1 touch-manipulation items-center gap-3 rounded-2xl py-2 pl-1 text-left transition-transform duration-150 focus-visible:outline-primary motion-safe:active:scale-[0.985]"
      >
        <span className="relative shrink-0">
          <LeagueFrogFace indices={entry.indices} />
          <PinnedSticker pin={entry.stickerPin} position="avatar" size={22} />
          {isKeepsakeId(entry.pinnedKeepsakeId) && (
            <MemoryArt id={entry.pinnedKeepsakeId} className="absolute -bottom-1.5 -right-1.5 size-[22px]" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <span dir="auto" className={cn('truncate text-[16px] font-bold leading-snug text-foreground', entry.premium && 'plus-name-shimmer')}>
              {name}
            </span>
            {entry.premium && <Icon name="frogPlus" label="Frogress Plus" className="size-4 shrink-0" />}
            <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={2.5} />
          </span>
          {(buddyInvites > 0 || focus.focusing || tasks > 0 || streak > 0 || showFrogName) && (
            <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12.5px] font-semibold">
              {streak > 0 && <StreakPill count={streak} size="sm" />}
              {buddyInvites > 0 ? (
                <span className="truncate text-amber-700 dark:text-amber-400">Habit invite</span>
              ) : focus.focusing ? (
                <>
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#447d3f] motion-safe:animate-pulse" aria-hidden />
                  <span className="truncate text-[#3d7a38] dark:text-emerald-400">{focus.label}</span>
                </>
              ) : tasks > 0 ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#447d3f] dark:text-emerald-400" strokeWidth={3.5} aria-hidden />
                  <span className="truncate text-muted-foreground">{tasks}<span className="narrow:hidden"> done</span> today</span>
                </>
              ) : showFrogName ? <span dir="auto" className="truncate text-muted-foreground">{entry.frogName}</span> : null}
            </span>
          )}
        </span>
      </button>
      <button type="button" aria-label={'Send a sticker to ' + name + (showFrogName ? ', ' + entry.frogName : '')} onClick={() => setStickers(true)}
        className="flex min-h-11 shrink-0 touch-manipulation items-center gap-1 rounded-full bg-primary/10 pl-2 pr-3 text-[13px] font-bold text-[#356532] focus-visible:outline-primary active:bg-primary/20 dark:text-[#b9e6ae] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-primary/15">
        <PondSticker id="hug" size={28} />
        <span className="hidden roomy:inline">Send sticker</span>
        <span className="roomy:hidden">Sticker</span>
      </button>
      {stickers && <StickerSheet friend={entry} onClose={() => setStickers(false)} />}
    </li>
  );
}
