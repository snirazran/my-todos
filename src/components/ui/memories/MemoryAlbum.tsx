'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { CloseButton } from '@/components/ui/CloseButton';
import { dialogKeys, primary } from '@/components/ui/friends/GiftKit';
import type { FriendSummary } from '@/lib/friends/indices';
import type { MemoryAction } from '@/lib/friends/memoryAlbum';
import { nextKeepsake, type Keepsake, type KeepsakeId, type KeepsakeKind } from '@/lib/friends/social';
import { cn } from '@/lib/utils';
import { MemoryArt } from './MemoryArt';
import styles from './Memories.module.css';

const GOAL_KINDS: KeepsakeKind[] = ['goals', 'streak', 'party'];
const ACTION_LABEL: Record<KeepsakeKind, string | null> = {
  goals: 'Share a goal',
  streak: 'Share a goal',
  party: 'Share a goal',
  focus: 'Focus together',
  friends: 'Add a friend',
  gifts: 'Pick a friend',
  stickers: 'Pick a friend',
  days: null,
};

export function memoryAction({ kind, progress }: Pick<Keepsake, 'kind' | 'progress'>): { to: MemoryAction; label: string } | null {
  if (progress > 0 && GOAL_KINDS.includes(kind)) return { to: 'together', label: 'See our goals' };
  const label = ACTION_LABEL[kind];
  return label ? { to: kind, label } : null;
}

const focusHeading = (heading: HTMLHeadingElement | null) => heading?.focus({ preventScroll: true });

const TILTS = [-4, 3, -2, 5, -3, 2];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="px-1 text-[17px] font-black tracking-tight">{title}</h3>
      <ul className="mt-2 grid grid-cols-3 gap-x-1.5 gap-y-3 sm:grid-cols-4">{children}</ul>
    </section>
  );
}

function Tile({ item, index, face, worn, onSelect }: {
  item: Keepsake; index: number; face?: FriendSummary['indices']; worn: boolean; onSelect: () => void;
}) {
  const owned = !!item.earnedAt;
  const line = owned ? item.partnerName ?? 'With friends' : `${item.progress} of ${item.required}`;
  return (
    <li className="min-w-0">
      <button type="button" onClick={onSelect}
        aria-label={`${item.name}, ${owned ? 'collected' + (item.partnerName ? ' with ' + item.partnerName : '') : line}${worn ? ', on your profile' : ''}`}
        className={cn(styles.tile, 'flex w-full touch-manipulation flex-col items-center px-1 pb-1.5 pt-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary')}>
        <span className="relative block w-full max-w-[104px]">
          {!owned && <span aria-hidden className={styles.slot} />}
          <span className="block" style={owned ? { transform: `rotate(${TILTS[index % TILTS.length]}deg)` } : undefined}>
            <MemoryArt id={item.id} faded={!owned} className={cn('aspect-square w-full', !owned && 'scale-[.8]')} />
          </span>
          {worn && (
            <span aria-hidden className={cn(styles.worn, 'absolute right-0.5 top-1 grid size-6 place-items-center rounded-full')}>
              <Check size={14} strokeWidth={4} />
            </span>
          )}
          {face && !worn && (
            <BuddyFrogFace indices={face} size={28} className={cn(styles.face, 'absolute bottom-0 right-0 bg-[#dcefd2]')} />
          )}
        </span>
        <span className="mt-1 text-balance text-[14px] font-black leading-tight">{item.name}</span>
        <span className={cn(styles.soft, 'mt-0.5 max-w-full truncate text-[13px] font-bold tabular-nums')}><bdi>{line}</bdi></span>
      </button>
    </li>
  );
}

function UpNext({ item, onSelect, onAction }: { item: Keepsake; onSelect: () => void; onAction: (action: MemoryAction) => void }) {
  const action = memoryAction(item);
  return (
    <section aria-label="Up next" className={cn(styles.next, 'p-3.5')}>
      <button type="button" onClick={onSelect}
        className="flex w-full touch-manipulation items-center gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <MemoryArt id={item.id} className="size-[92px] narrow:size-20" />
        <span className="min-w-0 flex-1">
          <span className={cn(styles.soft, 'block text-[13px] font-black')}>Up next</span>
          <span className="block text-[19px] font-black leading-tight tracking-tight">{item.name}</span>
          <span className="mt-0.5 block text-[14px] font-semibold leading-snug">{item.description}</span>
          <span className="mt-2 flex items-center gap-2.5">
            <span aria-hidden className={cn(styles.track, 'h-2.5 flex-1 overflow-hidden rounded-full')}>
              <span className="block h-full rounded-full bg-[#5aa63f]" style={{ width: `${Math.max(4, (item.progress / item.required) * 100)}%` }} />
            </span>
            <span className="shrink-0 text-[14px] font-black tabular-nums">{item.progress}/{item.required}</span>
          </span>
        </span>
      </button>
      {action && <button type="button" onClick={() => onAction(action.to)} className={cn(primary, 'mt-3')}>{action.label}</button>}
    </section>
  );
}

export function MemoryAlbum({ open, onClose, keepsakes, pinnedId, friends, onSelect, onAction }: {
  open: boolean;
  onClose: () => void;
  keepsakes?: Keepsake[];
  pinnedId?: KeepsakeId | null;
  friends: FriendSummary[];
  onSelect: (item: Keepsake) => void;
  onAction: (action: MemoryAction) => void;
}) {
  const items = keepsakes ?? [];
  const next = nextKeepsake(items);
  const earned = items.filter((item) => item.earnedAt).sort((a, b) => b.earnedAt!.localeCompare(a.earnedAt!));
  const waiting = items.filter((item) => !item.earnedAt && item !== next)
    .sort((a, b) => b.progress / b.required - a.progress / a.required || a.required - b.required);
  const faces = new Map(friends.map((friend) => [friend.userId, friend.indices]));
  const tile = (item: Keepsake, index: number) => (
    <Tile key={item.id} item={item} index={index} worn={pinnedId === item.id}
      face={item.earnedAt && item.partnerId ? faces.get(item.partnerId) : undefined} onSelect={() => onSelect(item)} />
  );
  return (
    <BaseSheet open={open} zIndex={1400} onOpenChange={(value) => { if (!value) onClose(); }} showClose={false}
      className={cn(styles.page, 'h-[92dvh] sm:h-[min(86dvh,760px)] sm:max-w-xl')}>
      {({ bindScroll }) => (
        <div role="dialog" aria-modal="true" aria-label="Memories" onKeyDown={(event) => dialogKeys(event, false, onClose)}
          className="flex min-h-0 flex-1 flex-col">
          <CloseButton ariaLabel="Close memories" onClick={onClose} className="size-11 bg-black/[0.07] text-inherit hover:bg-black/[0.12] hover:text-inherit" />
          <div className={cn(styles.head, 'shrink-0 px-5 pb-3 pr-16 sm:pt-5')}>
            <h2 tabIndex={-1} ref={focusHeading} className="flex items-baseline gap-2 text-[24px] font-black leading-tight tracking-tight outline-none">
              Memories
              {items.length > 0 && <span className={cn(styles.soft, 'text-[15px] font-black tabular-nums')}>{earned.length} of {items.length}</span>}
            </h2>
            <p className={cn(styles.soft, 'text-[14px] font-bold leading-snug')}>Little moments you made with friends</p>
          </div>
          <div ref={bindScroll} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-4">
            {!keepsakes ? <p role="status" className={cn(styles.soft, 'py-10 text-center text-[15px] font-bold')}>Opening your album…</p> : <>
              {next && <UpNext item={next} onSelect={() => onSelect(next)} onAction={onAction} />}
              {earned.length > 0 && <Section title="In your album">{earned.map(tile)}</Section>}
              {waiting.length > 0 && <Section title="Still to come">{waiting.map(tile)}</Section>}
            </>}
          </div>
        </div>
      )}
    </BaseSheet>
  );
}
