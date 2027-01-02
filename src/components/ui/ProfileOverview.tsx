'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { ChevronRight, Lock } from 'lucide-react';
import { FrogCharacter } from '@/components/profile/FrogCharacter';
import { GrowingPond } from '@/components/profile/GrowingPond';
import { MemoryShelf } from '@/components/profile/MemoryShelf';
import { ProfileHero } from '@/components/profile/ProfileHero';
import { RareFinds } from '@/components/profile/RareFinds';
import { Showcase } from '@/components/profile/Showcase';
import { StickerAlbum } from '@/components/profile/StickerAlbum';
import { TicketWallet } from '@/components/profile/TicketWallet';
import { AchievementBadge, badgeGrade } from '@/components/quests/AchievementBadge';
import { BadgePicker } from '@/components/ui/badges/BadgePicker';
import { useLoginStreak } from '@/hooks/useLoginStreak';
import { useMemoryAlbum } from '@/lib/friends/memoryAlbum';
import { MILESTONE_METRICS, type MilestoneRowView } from '@/lib/quests/milestones';
import { characterTitle, type ProfileStory } from '@/lib/profile/profile';
import { cn } from '@/lib/utils';
import { HOME_CARD_SURFACE } from './taskSurfaces';
import type { ProfileData } from './ProfileModal';

export type ProfileAchievement = Pick<MilestoneRowView,
  'trackId' | 'metric' | 'name' | 'claimedLevel' | 'progress' | 'target' | 'targets' | 'repeatEvery' | 'readyLevels' | 'complete'
>;

function focusTime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

function Achievements({ rows, onOpenQuests }: { rows: ProfileAchievement[]; onOpenQuests: () => void }) {
  const [selection, setSelection] = useState<string>();
  const selected = rows.find(row => row.trackId === selection) ?? rows[0];
  if (!selected) return null;
  const total = rows.reduce((sum, row) => sum + row.claimedLevel, 0);
  const goal = MILESTONE_METRICS[selected.metric];
  return (
    <section aria-label="Achievements" className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h3 className="text-[17px] font-black tracking-tight">Achievements</h3>
        <span className="text-xs font-bold text-muted-foreground">{total} {total === 1 ? 'badge' : 'badges'}</span>
      </div>
      <div className={cn(HOME_CARD_SURFACE, 'p-3 narrow:p-2')}>
        <div className="grid grid-cols-4 gap-1">
          {rows.map(row => {
            const level = row.claimedLevel;
            const locked = !level && !row.readyLevels;
            return (
              <button type="button" key={row.trackId} aria-pressed={selected === row}
                aria-label={`${row.name}, ${level ? 'level ' + level : 'no badges yet'}${row.readyLevels ? ', ready to collect' : ''}`}
                onClick={() => setSelection(row.trackId)}
                className="flex min-w-0 flex-col items-center gap-1 rounded-xl px-0.5 py-2 text-center hover:bg-primary/5 focus-visible:outline-primary aria-pressed:bg-primary/10 aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-primary/40">
                <span className="relative block w-full max-w-[72px]">
                  <AchievementBadge metric={row.metric} level={level || 1} fit
                    className={cn('aspect-square w-full', locked && 'opacity-50 grayscale')} />
                  {locked && <Lock aria-hidden className="absolute bottom-0 left-1/2 size-5 -translate-x-1/2 rounded-full bg-muted p-1" />}
                  {row.readyLevels > 0 && <span className="absolute right-0.5 top-1 size-3 rounded-full bg-amber-400 ring-2 ring-card" />}
                </span>
                <span className="text-xs font-bold leading-tight [overflow-wrap:anywhere]">{row.name}</span>
              </button>
            );
          })}
        </div>
        <div aria-live="polite" className="mt-3 border-t border-border/60 px-1 pb-1 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <p className="text-sm font-black">
              {selected.claimedLevel
                ? `${badgeGrade(selected.claimedLevel).name} · Level ${selected.claimedLevel}`
                : selected.readyLevels ? 'First badge ready' : 'First badge'}
            </p>
            <p className="text-xs font-bold tabular-nums text-muted-foreground">
              {selected.progress.toLocaleString()} {selected.progress === 1 ? goal.unit.replace(/s$/, '') : goal.unit}
            </p>
          </div>
          {selected.readyLevels > 0 ? (
            <button type="button" onClick={onOpenQuests}
              className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-bold text-primary">
              Collect {selected.readyLevels === 1 ? 'badge' : `${selected.readyLevels} badges`} in Quests
              <ChevronRight aria-hidden size={18} />
            </button>
          ) : selected.complete ? (
            <p className="mt-1 text-xs font-bold text-primary">All badges collected</p>
          ) : (
            <>
              <div className="my-2 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${100 * selected.progress / selected.target}%` }} />
              </div>
              <p className="text-xs font-semibold text-muted-foreground">
                {goal.label(selected.target)} for {badgeGrade(selected.claimedLevel + 1).name}
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

const storyFetcher = (url: string) =>
  fetch(url).then((res) => {
    if (!res.ok) throw new Error('Could not load your profile');
    return res.json() as Promise<ProfileStory>;
  });

const openMemories = () => useMemoryAlbum.setState({ open: true });

export type ProfilePlace = 'closet' | 'friends';

export function ProfileOverview({ data, onRetry, onOpenQuests, onOpenPlus, onOpenPlace, onLeave }: {
  data: ProfileData;
  onRetry: () => void;
  onOpenQuests: () => void;
  onOpenPlus?: () => void;
  onOpenPlace: (place: ProfilePlace) => void;
  onLeave: () => void;
}) {
  const { active, view } = useLoginStreak();
  const [picking, setPicking] = useState(false);
  const { data: story, error, mutate } = useSWR(
    `/api/profile?timezone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`,
    storyFetcher,
    { revalidateOnFocus: false },
  );
  const frogName = data.petName || 'Frog';
  const shownMemory = story?.memories.find((memory) => memory.id === story.memoryId);
  const tasks = data.achievements?.find(row => row.metric === 'tasks_done')?.progress;
  const minutes = data.achievements?.find(row => row.metric === 'focus_minutes')?.progress;
  const stats = [
    { label: 'Tasks done', value: tasks?.toLocaleString() },
    { label: 'Day streak', value: active ? view?.count : undefined },
    { label: 'Focus time', value: minutes !== undefined ? focusTime(minutes) : undefined },
  ].flatMap(({ label, value }) => value === undefined ? [] : [{ label, value }]);

  return (
    <>
      <ProfileHero
        yourName={data.yourName || 'You'}
        frogName={frogName}
        joinedAt={data.createdAt}
        daysTogether={story?.pond.daysTogether}
        character={story ? characterTitle(story.traits) : null}
        isPremium={!!data.isPremium}
        plusEarned={story?.plusEarned}
        stats={stats}
        onOpenPlus={onOpenPlus}
      />
      {story && (
        <Showcase badge={story.badge} onBadge={data.achievements?.length ? () => setPicking(true) : undefined}
          memory={shownMemory} onMemory={openMemories} />
      )}
      {picking && (
        <BadgePicker badges={data.achievements} shownId={story?.badge?.trackId} onLeave={onLeave} onClose={() => setPicking(false)} />
      )}
      {story ? (
        <GrowingPond story={story} longestStreak={active ? view?.longestStreak : undefined} />
      ) : error ? (
        <p className="text-center text-sm font-semibold">Couldn’t load your pond.{' '}
          <button type="button" className="min-h-11 font-bold text-primary" onClick={() => void mutate()}>Try again</button>
        </p>
      ) : (
        <div role="status" className="h-72 rounded-2xl bg-card motion-safe:animate-pulse"><span className="sr-only">Loading your pond</span></div>
      )}
      {data.achievements === undefined ? (
        <div role="status" className="h-40 rounded-2xl bg-card motion-safe:animate-pulse"><span className="sr-only">Loading achievements</span></div>
      ) : data.achievements === null ? (
        <p className="text-center text-sm font-semibold">Couldn’t load achievements.{' '}
          <button type="button" className="min-h-11 font-bold text-primary" onClick={onRetry}>Try again</button>
        </p>
      ) : (
        <Achievements rows={data.achievements} onOpenQuests={onOpenQuests} />
      )}
      {story && (
        <>
          <TicketWallet tickets={story.tickets} storiesHeard={story.storiesHeard} frogName={frogName} />
          <MemoryShelf memories={story.memories ?? []} onOpen={openMemories} />
          <StickerAlbum stickers={story.stickers} onOpenFriends={() => onOpenPlace('friends')} />
          <FrogCharacter traits={story.traits} frogName={frogName} />
          <RareFinds closet={story.closet} onOpenCloset={() => onOpenPlace('closet')} />
        </>
      )}
    </>
  );
}
