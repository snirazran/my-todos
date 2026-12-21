'use client';

import React, { useState } from 'react';
import { Check, ChevronDown, ChevronRight, Link2, Plus } from 'lucide-react';
import { GoalArt } from './GoalArt';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { GiftOutfitPreview } from '@/components/ui/friends/GiftOutfitPreview';
import type { BuddyGiftOption } from './BuddyGoalSheet';
import type { FriendSummary } from '@/lib/friends/indices';
import { cn } from '@/lib/utils';

export type ShareableTask = { id: string; text: string; schedule: string };
export type ShareableResponse = { habits: ShareableTask[]; today: ShareableTask[] };
export type ExistingGoal = ShareableTask & { kind: 'habit' | 'today' | 'task' };

const row = 'flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-muted/65 active:bg-muted';
const label = 'min-w-0 flex-1 break-words text-[15px] font-bold leading-snug';
const detail = 'mt-0.5 block text-[13px] font-medium text-foreground/65';
const arrow = <ChevronRight size={18} aria-hidden className="shrink-0 text-foreground/45" />;

export function GoalsLoading() {
  // Match the initial four choices and controls so the pond opens at list height.
  return (
    <div role="status" className="motion-safe:animate-pulse">
      <span className="sr-only">Loading habits</span>
      {[0, 1, 2, 3].map((index) => (
        <div key={index} aria-hidden className="flex items-center gap-3 px-2 py-2">
          <span className="size-11 shrink-0 rounded-[15px] bg-muted" />
          <span className="flex flex-1 flex-col gap-2">
            <span className={cn('h-3.5 rounded-full bg-muted', index % 2 ? 'w-4/5' : 'w-1/2')} />
            <span className="h-2.5 w-20 rounded-full bg-muted" />
          </span>
        </div>
      ))}
      <div aria-hidden className="mx-auto my-4 h-3 w-24 rounded-full bg-muted" />
      <div aria-hidden className="mt-6 h-12 rounded-2xl bg-muted" />
      <div aria-hidden className="grid h-[52px] place-items-center"><span className="h-3 w-36 rounded-full bg-muted" /></div>
    </div>
  );
}

export function Goals({
  data, onSelect, onNew,
}: {
  data: ShareableResponse;
  onSelect: (task: ExistingGoal) => void;
  onNew: () => void;
}) {
  const [all, setAll] = useState(false);
  const [todayOpen, setTodayOpen] = useState(!data.habits.length);
  const taskRow = (task: ShareableTask, kind: 'habit' | 'today') => (
    <button key={task.id} type="button" onClick={() => onSelect({ ...task, kind })} className={row}>
      <GoalArt text={task.text} />
      <span className={label}><span dir="auto" className="line-clamp-2">{task.text}</span><span className={detail}>{task.schedule}</span></span>
      {arrow}
    </button>
  );
  return (
    <>
      {(all ? data.habits : data.habits.slice(0, 4)).map(task => taskRow(task, 'habit'))}
      {data.habits.length > 4 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="flex min-h-11 w-full items-center justify-center gap-1 text-sm font-semibold text-primary">
          {all ? 'Show fewer' : 'All habits (' + data.habits.length + ')'} <ChevronDown size={17} className={all ? 'rotate-180' : ''} />
        </button>
      )}
      <button type="button" onClick={onNew} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary/10 px-3 text-[15px] font-bold text-[#356a30] hover:bg-primary/15 active:bg-primary/20 dark:text-emerald-200">
        <Plus size={19} strokeWidth={2.7} /> Start a new habit
      </button>
      {data.today.length > 0 && (
        <>
          <button type="button" aria-expanded={todayOpen} onClick={() => setTodayOpen(!todayOpen)} className="mt-2 flex min-h-11 w-full items-center justify-center gap-1 text-[13px] font-semibold text-foreground/70 hover:text-foreground">
            One-time tasks for today <ChevronDown size={16} className={todayOpen ? 'rotate-180' : ''} />
          </button>
          {todayOpen && data.today.map(task => taskRow(task, 'today'))}
        </>
      )}
    </>
  );
}

export function Partners({ friends, onSelect }: {
  friends: FriendSummary[];
  onSelect: (friend: FriendSummary | null) => void;
}) {
  return (
    <div className="mt-2">
      {friends.map(friend => (
        <button type="button" key={friend.userId} className={row} onClick={() => onSelect(friend)}>
          <BuddyFrogFace
            indices={friend.indices}
            size={48}
            zoom={friend.indices.hat ? 1.55 : 1.8}
            centerY={friend.indices.hat ? 0.5 : 0.54}
            className="shrink-0 bg-[radial-gradient(circle_at_50%_24%,#f2fbe9,#c9e6c3)] ring-1 ring-[#47783c]/15 dark:bg-[radial-gradient(circle_at_50%_24%,#41644f,#223c2d)] dark:ring-white/15"
          />
          <span className={label}>
            {friend.name || friend.frogName}
            {friend.name && friend.frogName && friend.name !== friend.frogName && <span className={detail}>{friend.frogName}</span>}
          </span>
          {arrow}
        </button>
      ))}
      <button type="button" className={cn(row, 'mt-1')} onClick={() => onSelect(null)}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sky-100 text-sky-800 dark:bg-sky-400/10 dark:text-sky-200"><Link2 size={22} /></span>
        <span className={label}>Invite with a link<span className={detail}>They can join Frogress with a gift</span></span>
        {arrow}
      </button>
    </div>
  );
}

export function WelcomeGift({ gifts, selected, onChange }: {
  gifts: BuddyGiftOption[];
  selected: BuddyGiftOption;
  onChange: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} type="button" aria-expanded={expanded} disabled={gifts.length < 2} onClick={() => setExpanded(!expanded)} className={cn(row, 'mt-1')}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-100/70 dark:bg-amber-200/15"><GiftOutfitPreview item={selected.item} ready /></span>
        <span className={label}>Welcome gift<span className={detail}>{selected.name}</span></span>
        {gifts.length > 1 && <span className="text-[13px] font-bold text-primary">{expanded ? 'Done' : 'Change'}</span>}
      </button>
      {expanded && (
        <div ref={node => { node?.scrollIntoView({ block: 'nearest' }); }} className="grid grid-cols-3 gap-2 py-2" role="group" aria-label="Welcome gift">
          {gifts.map(gift => (
            <button type="button" key={gift.id} aria-pressed={gift.id === selected.id}
              onClick={() => { onChange(gift.id); setExpanded(false); trigger.current?.focus(); }}
              className="relative flex flex-col items-center rounded-xl bg-muted/70 p-2 text-[12px] font-semibold aria-pressed:bg-primary/10 aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-primary">
              <span className="h-14 w-full"><GiftOutfitPreview item={gift.item} ready /></span>
              <span className="w-full break-words">{gift.name}</span>
              {gift.id === selected.id && <Check size={17} className="absolute right-1.5 top-1.5 text-primary" />}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
