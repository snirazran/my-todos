'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Link2, Plus } from 'lucide-react';
import { GoalArt } from './GoalArt';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { DragScrollRow } from '@/components/ui/DragScrollRow';
import { GiftTile } from '@/components/ui/invite/GiftTile';
import type { GiftOption } from '@/components/ui/invite/inviteTypes';
import type { FriendSummary } from '@/lib/friends/indices';
import { cn } from '@/lib/utils';

export type ShareableTask = { id: string; text: string; schedule: string };
export type ShareableResponse = { habits: ShareableTask[]; today: ShareableTask[] };
export type ExistingGoal = ShareableTask & { kind: 'habit' | 'today' | 'task' };

const card = 'touch-manipulation rounded-2xl bg-card shadow-[0_2px_0_rgba(15,23,42,.08)] outline-none transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-primary dark:shadow-[0_0_0_1px_rgba(255,255,255,.08)]';
const row = cn(card, 'flex min-h-[62px] w-full items-center gap-3 py-2 pl-2.5 pr-3 text-left');
const label = 'min-w-0 flex-1 break-words text-[16px] font-bold leading-snug';
const detail = 'mt-0.5 block text-[13px] font-medium text-foreground/65';
const arrow = <ChevronRight size={18} aria-hidden className="shrink-0 text-foreground/45" />;

export function GoalsLoading() {
  return (
    <div role="status" className="flex flex-col gap-2 motion-safe:animate-pulse">
      <span className="sr-only">Loading habits</span>
      {[0, 1, 2, 3].map((index) => (
        <div key={index} aria-hidden className="flex min-h-[62px] items-center gap-3 rounded-2xl bg-card px-2.5 py-2">
          <span className="size-11 shrink-0 rounded-[15px] bg-muted" />
          <span className="flex flex-1 flex-col gap-2">
            <span className={cn('h-3.5 rounded-full bg-muted', index % 2 ? 'w-4/5' : 'w-1/2')} />
            <span className="h-2.5 w-20 rounded-full bg-muted" />
          </span>
        </div>
      ))}
      <div aria-hidden className="h-[52px] rounded-2xl bg-muted" />
    </div>
  );
}

export function Goals({
  data, onSelect, onNew,
}: {
  data: ShareableResponse;
  onSelect: (task: ExistingGoal, from: DOMRect) => void;
  onNew: () => void;
}) {
  const [all, setAll] = useState(false);
  const [todayOpen, setTodayOpen] = useState(!data.habits.length);
  const taskRow = (task: ShareableTask, kind: 'habit' | 'today') => (
    <button key={task.id} type="button" onClick={(event) => onSelect({ ...task, kind }, event.currentTarget.getBoundingClientRect())} className={row}>
      <GoalArt text={task.text} />
      <span className={label}><span dir="auto" className="line-clamp-2">{task.text}</span><span className={detail}>{task.schedule}</span></span>
      {arrow}
    </button>
  );
  return (
    <div className="flex flex-col gap-2">
      {(all ? data.habits : data.habits.slice(0, 4)).map(task => taskRow(task, 'habit'))}
      {data.habits.length > 4 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="flex min-h-11 w-full items-center justify-center gap-1 text-[15px] font-bold text-primary">
          {all ? 'Show fewer' : 'All habits (' + data.habits.length + ')'} <ChevronDown size={17} className={all ? 'rotate-180' : ''} />
        </button>
      )}
      <button type="button" onClick={onNew} className="flex min-h-[52px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl bg-primary/15 px-3 text-[16px] font-black text-[#2c5a27] transition-transform active:scale-[0.98] dark:text-emerald-200">
        <Plus size={20} strokeWidth={3} /> Start a new habit
      </button>
      {data.today.length > 0 && (
        <>
          <button type="button" aria-expanded={todayOpen} onClick={() => setTodayOpen(!todayOpen)} className="flex min-h-11 w-full items-center justify-center gap-1 text-[14px] font-bold text-foreground/70 hover:text-foreground">
            One-time tasks for today <ChevronDown size={16} className={todayOpen ? 'rotate-180' : ''} />
          </button>
          {todayOpen && data.today.map(task => taskRow(task, 'today'))}
        </>
      )}
    </div>
  );
}

const tile = cn(card, 'flex min-w-0 flex-col items-center gap-1.5 px-1.5 pb-2.5 pt-3 text-center');

export function Partners({ friends, onSelect }: {
  friends: FriendSummary[];
  onSelect: (friend: FriendSummary | null) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {friends.map(friend => (
        <button type="button" key={friend.userId} className={tile} onClick={() => onSelect(friend)}>
          <BuddyFrogFace
            indices={friend.indices}
            size={76}
            zoom={friend.indices.hat ? 1.55 : 1.8}
            centerY={friend.indices.hat ? 0.5 : 0.54}
            className="shrink-0 bg-[radial-gradient(circle_at_50%_24%,#f2fbe9,#c9e6c3)] dark:bg-[radial-gradient(circle_at_50%_24%,#41644f,#223c2d)]"
          />
          <span dir="auto" className="line-clamp-2 w-full break-words text-[15px] font-bold leading-tight">{friend.name || friend.frogName}</span>
        </button>
      ))}
      <button type="button" className={tile} onClick={() => onSelect(null)}>
        <span className="grid size-[76px] shrink-0 place-items-center rounded-full bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200"><Link2 size={32} strokeWidth={2.6} /></span>
        <span className="text-[15px] font-bold leading-tight">Someone new</span>
      </button>
    </div>
  );
}

export function WelcomeGifts({ gifts, selected, onChange }: {
  gifts: GiftOption[];
  selected: GiftOption;
  onChange: (id: string) => void;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="px-1 text-[16px] font-black tracking-tight">Your friend gets</h3>
      <DragScrollRow className="-mx-4 gap-2 px-4 py-1">
        {gifts.map((gift, index) => (
          <GiftTile key={gift.id} gift={gift} index={index} chosen={gift.id === selected.id} onPick={() => onChange(gift.id)} />
        ))}
      </DragScrollRow>
    </section>
  );
}
