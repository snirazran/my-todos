'use client';

import { useState, type ReactNode } from 'react';
import useSWR from 'swr';
import { Check, ChevronDown, Heart, Plus } from 'lucide-react';
import Fly from '@/components/ui/fly';
import { Icon, type IconName } from '@/components/ui/Icon';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { MemoryArt } from '@/components/ui/memories/MemoryArt';
import { PondMeter } from '@/components/ui/PondMeter';
import { StreakPill } from '@/components/ui/TaskAdornments';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { HOME_CARD_SURFACE } from '@/components/ui/taskSurfaces';
import { pondFetcher } from '@/hooks/usePond';
import type { FriendSummary } from '@/lib/friends/indices';
import { minutesLabel, type FriendStory, type StoryHabit, type StoryMoment, type StoryMomentKind } from '@/lib/friends/story';
import { cn } from '@/lib/utils';
import { timezone } from './GiftKit';
import { PondSticker } from './PondSticker';

type FrogIndices = FriendSummary['indices'];

const MOMENTS_SHOWN = 4;

const MOMENT_ICON: Record<StoryMomentKind, IconName> = {
  friends: 'inviteFriends',
  days: 'lilyPad',
  goal: 'buddyUp',
  goals: 'buddyUp',
  focus: 'clock',
  keepsake: 'community',
};

export function friendStoryKey(friendId: string) {
  return `/api/friends/story?friendId=${encodeURIComponent(friendId)}&tz=${encodeURIComponent(timezone())}`;
}

export function useFriendStory(friendId?: string) {
  return useSWR<FriendStory>(friendId ? friendStoryKey(friendId) : null, pondFetcher, {
    revalidateOnFocus: false,
  });
}

export function FriendSectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="px-1 text-[17px] font-black tracking-tight text-foreground">{children}</h3>;
}

function dayLabel(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(year, month - 1, day);
  return value.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(year !== new Date().getFullYear() && { year: 'numeric' }),
  });
}

function FlyTile({ amount, label, hint }: { amount: number; label: ReactNode; hint?: string }) {
  return (
    <div className="relative flex min-w-0 flex-col items-center rounded-[18px] bg-primary/[0.07] px-2 pb-3 pt-1.5 text-center">
      <span className="flex items-center gap-1">
        <Fly size={66} y={-4} />
        <span className={cn('font-black leading-none tabular-nums tracking-tight text-foreground',
          amount > 9999 ? 'text-[20px]' : 'text-[32px] narrow:text-[27px]')}>{amount.toLocaleString()}</span>
      </span>
      <span className="-mt-1 block w-full break-words text-[13px] font-bold leading-tight text-muted-foreground">{label}</span>
      {hint && <span className="mt-1 text-[12px] font-black text-primary">{hint}</span>}
    </div>
  );
}

function MemoryTile({ art, value, label }: { art: ReactNode; value: string; label: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-[18px] bg-primary/[0.07] px-2.5 py-3 narrow:gap-1.5 narrow:px-2">
      <span className="grid size-11 shrink-0 place-items-center narrow:size-9">{art}</span>
      <span className="min-w-0">
        <span className="block text-[22px] font-black leading-none tabular-nums tracking-tight text-foreground narrow:text-[19px]">{value}</span>
        <span className="mt-1 block break-words text-[12.5px] font-bold leading-tight text-muted-foreground">{label}</span>
      </span>
    </div>
  );
}

function shortName(name: string) {
  return name.length > 14 ? name.trim().split(/\s+/)[0] : name;
}

export function TogetherCard({ story, name, myIndices, friendIndices, liveReceived, receivedToday }: {
  story: FriendStory;
  name: string;
  myIndices?: FrogIndices;
  friendIndices: FrogIndices;
  liveReceived: number;
  receivedToday: number;
}) {
  const { days, milestone, goals, focus, flies, gifts, stickers } = story;
  const progress = milestone ? (days - milestone.from) / Math.max(1, milestone.target - milestone.from) : 1;
  const received = Math.max(flies.received, liveReceived);
  const swappedGifts = gifts.received + gifts.sent;
  const swappedStickers = stickers.received + stickers.sent;
  const anyFlies = received + flies.sent > 0;
  const empty = !anyFlies && !goals && !focus.minutes && !swappedGifts && !swappedStickers;
  const short = shortName(name);
  return (
    <section className={cn(HOME_CARD_SURFACE, 'p-4 narrow:p-3')}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[17px] font-black leading-tight tracking-tight text-foreground">
            You &amp; <bdi className="break-words">{name}</bdi>
          </h3>
          <p className="mt-1.5 flex items-baseline gap-1.5 text-foreground">
            {days > 0 ? <>
              <span className="text-[40px] font-black leading-none tabular-nums tracking-tighter">{days.toLocaleString()}</span>
              <span className="text-[15px] font-black">{days === 1 ? 'day' : 'days'} as friends</span>
            </> : <span className="text-[24px] font-black leading-tight tracking-tight">Day one together</span>}
          </p>
        </div>
        <div aria-hidden className="relative flex shrink-0 -space-x-3 pr-0.5">
          <BuddyFrogFace indices={friendIndices} size={62} className="bg-[#dcefd2] ring-4 ring-card dark:bg-[#2f4a33]" />
          <BuddyFrogFace indices={myIndices} size={62} className="bg-[#fdeac0] ring-4 ring-card dark:bg-[#54431f]" />
          <span className="absolute -bottom-1.5 left-1/2 grid size-7 -translate-x-1/2 place-items-center rounded-full bg-card shadow-sm">
            <Heart size={17} fill="currentColor" strokeWidth={0} className="text-rose-500" />
          </span>
        </div>
      </div>

      {milestone && (
        <div className="mt-3.5">
          <PondMeter fraction={progress} />
          <p className="mt-1 text-[13px] font-bold text-muted-foreground">
            {milestone.left === 1 ? '1 day' : `${milestone.left} days`} until {milestone.target === 7 ? 'your first week' : `${milestone.target} days`} together
          </p>
        </div>
      )}

      {empty ? (
        <p className="mt-3.5 rounded-[18px] bg-primary/[0.07] px-4 py-3.5 text-center text-[14px] font-bold leading-snug text-foreground">
          This is where your story starts. Send a sticker or share a goal, and it will show up here.
        </p>
      ) : (
        <div className="mt-3.5 grid grid-cols-2 gap-2 [&>:last-child:nth-child(odd)]:col-span-2">
          {anyFlies && <>
            <FlyTile amount={received} label={<><bdi>{short}</bdi> sent you</>}
              hint={receivedToday > 0 ? `+${receivedToday} today` : undefined} />
            <FlyTile amount={flies.sent} label={<>You sent <bdi>{short}</bdi></>} />
          </>}
          {goals > 0 && (
            <MemoryTile art={<Icon name="buddyUp" className="size-11 narrow:size-9" />} value={goals.toLocaleString()}
              label={goals === 1 ? 'goal together' : 'goals together'} />
          )}
          {focus.minutes > 0 && (
            <MemoryTile art={<Icon name="clock" className="size-9 narrow:size-8" />} value={minutesLabel(focus.minutes)}
              label="focused together" />
          )}
          {swappedGifts > 0 && (
            <MemoryTile art={<Icon name="closetGifts" className="size-11 narrow:size-9" />} value={swappedGifts.toLocaleString()}
              label={swappedGifts === 1 ? 'gift between you' : 'gifts between you'} />
          )}
          {swappedStickers > 0 && (
            <MemoryTile art={<PondSticker id={stickers.recent[0]?.sticker ?? 'hug'} size={44} />} value={swappedStickers.toLocaleString()}
              label={swappedStickers === 1 ? 'sticker between you' : 'stickers between you'} />
          )}
        </div>
      )}
    </section>
  );
}

function DoneFace({ indices, done, label }: { indices?: FrogIndices; done: boolean; label: string }) {
  return (
    <span className="relative" role="img" aria-label={`${label}, ${done ? 'done today' : 'not done yet today'}`}>
      <BuddyFrogFace indices={indices} size={38}
        className={cn('ring-2', done ? 'ring-primary' : 'opacity-70 ring-border')} />
      {done && (
        <span className="absolute -bottom-1 -right-1 grid size-[18px] place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
          <Check size={11} strokeWidth={4.5} />
        </span>
      )}
    </span>
  );
}

export function SharedGoals({ habits, name, myIndices, friendIndices, bonusFlies, onShare }: {
  habits: StoryHabit[];
  name: string;
  myIndices?: FrogIndices;
  friendIndices: FrogIndices;
  bonusFlies: number;
  onShare: () => void;
}) {
  return (
    <section className={cn(HOME_CARD_SURFACE, 'overflow-hidden')}>
      {habits.length > 0 && (
        <ul className="divide-y divide-border/60 px-4 pt-1 narrow:px-3">
          {habits.map((habit) => (
            <li key={habit.bondId} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p dir="auto" className="line-clamp-2 break-words text-[15.5px] font-bold leading-snug text-foreground">{habit.text}</p>
                <p className="mt-0.5 flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
                  {habit.streak > 1 && <StreakPill count={habit.streak} size="sm" />}
                  {habit.together > 0 ? `${habit.together}× together` : habit.schedule}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <DoneFace indices={friendIndices} done={habit.theirsDone} label={name} />
                <DoneFace indices={myIndices} done={habit.mineDone} label="You" />
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className={cn('p-4 narrow:p-3', habits.length > 0 && 'pt-1')}>
        {!habits.length && (
          <div className="mb-3 flex items-center gap-3">
            <Icon name="buddyUp" className="size-14 shrink-0" />
            <div className="min-w-0">
              <p className="text-[16px] font-black leading-tight tracking-tight text-foreground">Start something together</p>
              <p className="mt-1 text-[13px] font-semibold leading-snug text-muted-foreground">
                {bonusFlies > 0
                  ? `Finish the same goal and earn ${bonusFlies} ${bonusFlies === 1 ? 'fly' : 'flies'} each.`
                  : 'Pick a goal and keep each other going.'}
              </p>
            </div>
          </div>
        )}
        <button type="button" onClick={onShare}
          className={cn(PRIMARY_BUTTON, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2')}>
          <Plus size={19} strokeWidth={3.2} />
          {habits.length ? 'Share another goal' : 'Share a goal'}
        </button>
      </div>
    </section>
  );
}

function MomentRow({ moment, last }: { moment: StoryMoment; last: boolean }) {
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {!last && <span aria-hidden className="absolute bottom-0 left-[21px] top-11 w-0.5 rounded-full bg-primary/20" />}
      {moment.keepsakeId ? <MemoryArt id={moment.keepsakeId} className="size-11" /> : (
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/[0.09]">
          <Icon name={MOMENT_ICON[moment.kind]} className="size-8" />
        </span>
      )}
      <div className="min-w-0 flex-1 self-center">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 break-words text-[15px] font-bold leading-snug text-foreground">{moment.title}</p>
          <time dateTime={moment.date} className="shrink-0 text-[12.5px] font-bold text-muted-foreground">{dayLabel(moment.date)}</time>
        </div>
        {moment.detail && <p dir="auto" className="line-clamp-1 break-words text-left text-[13px] font-semibold text-muted-foreground">{moment.detail}</p>}
      </div>
    </li>
  );
}

export function StoryTimeline({ story }: { story: FriendStory }) {
  const [all, setAll] = useState(false);
  const { moments, milestone } = story;
  const shown = all ? moments : moments.slice(0, MOMENTS_SHOWN);
  const hidden = moments.length - MOMENTS_SHOWN;
  return (
    <section className="flex flex-col gap-2.5">
      <FriendSectionTitle>Our story</FriendSectionTitle>
      <div className={cn(HOME_CARD_SURFACE, 'p-4 narrow:p-3')}>
        <ol>
          {milestone && (
            <li className="relative flex gap-3 pb-4">
              <span aria-hidden className="absolute bottom-0 left-[20px] top-11 border-l-2 border-dashed border-primary/25" />
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-dashed border-primary/35">
                <Icon name="lilyPad" className="size-7 opacity-45" />
              </span>
              <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 self-center text-muted-foreground">
                <p className="min-w-0 text-[15px] font-bold leading-snug">{milestone.target} days as friends</p>
                <span className="shrink-0 text-[12.5px] font-bold">{milestone.left === 1 ? 'tomorrow' : `in ${milestone.left} days`}</span>
              </div>
            </li>
          )}
          {shown.map((moment, index) => <MomentRow key={moment.id} moment={moment} last={index === shown.length - 1} />)}
        </ol>
        {hidden > 0 && (
          <button type="button" onClick={() => setAll((value) => !value)} aria-expanded={all}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl text-[14px] font-black text-primary transition-colors hover:bg-primary/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            {all ? 'Show less' : `See the whole story (${hidden} more)`}
            <ChevronDown size={17} strokeWidth={3} className={cn('transition-transform', all && 'rotate-180')} />
          </button>
        )}
      </div>
    </section>
  );
}

export function StorySkeleton() {
  return (
    <div role="status" aria-label="Loading your story" className="flex animate-pulse flex-col gap-5 motion-reduce:animate-none">
      <div className={cn(HOME_CARD_SURFACE, 'h-[318px]')} />
      <div className={cn(HOME_CARD_SURFACE, 'h-[142px]')} />
    </div>
  );
}
