import React from 'react';
import { cn } from '@/lib/utils';
import {
  ACHIEVEMENT_GRID, BADGE_SIZE, PondWaveEdge, QUEST_SECTIONS,
  SEASON_BANNER, SEASON_REWARD_ART, SEASON_REWARD_ROW, SEASON_SECTIONS, SEASON_TITLE,
} from '@/components/quests/QuestLayout';
import { POND_OVERLAY_BOTTOM, PondStage } from '@/components/ui/friends/PondStage';
import {
  HOME_CARD_SURFACE,
  OPEN_GOAL_SURFACE,
  TASK_PADDING,
} from './taskSurfaces';
import { ROOM_SHEET_HEIGHT, RoomPoster, roomSheetVars } from '@/components/room/RoomPoster';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton rounded-lg', className)} />;
}

function SkeletonShell({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

function TodayListSkeleton() {
  return (
    <>
      <div className="mt-2 px-1 md:mt-0 md:px-4">
        <div className="flex h-[54px] items-center justify-around rounded-[18px] bg-card/55 px-1 dark:bg-card/75">
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} className={cn('flex flex-col items-center gap-1.5', index >= 5 && '[@media(max-width:335px)]:hidden')}>
              <Skeleton className="h-2 w-5 rounded-full" />
              <Skeleton className="h-3.5 w-4 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 px-3 md:mt-5 md:px-8">
        <div className="flex h-11 items-center gap-2 md:h-9">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-3 w-10 rounded-full" />
          <div className="ml-auto flex gap-6 pr-1 md:gap-4">
            <Skeleton className="hidden size-5 rounded-md md:block" />
            <Skeleton className="size-5 rounded-md" />
            <Skeleton className="size-5 rounded-md" />
            <Skeleton className="size-5 rounded-md" />
          </div>
        </div>
        <div className="mb-3 flex h-6 items-center gap-3">
          <Skeleton className="h-2.5 flex-1 rounded-full" />
          <Skeleton className="h-6 w-14 rounded-full" />
        </div>
      </div>
      <div className="px-1.5 pb-16 md:px-4">
        {['w-3/5', 'w-2/5', 'w-1/2'].map((width) => (
          <div key={width} className={cn('mb-2.5 flex items-center gap-3 narrow:gap-2', TASK_PADDING, OPEN_GOAL_SURFACE)}>
            <Skeleton className="size-11 shrink-0 rounded-[15px] narrow:size-9 narrow:rounded-xl" />
            <div className="min-w-0 flex-1"><Skeleton className={cn('h-4 rounded-full', width)} /></div>
            <Skeleton className="size-11 shrink-0 rounded-full md:size-12" />
          </div>
        ))}
        <div className="flex h-12 items-center justify-center gap-2">
          <Skeleton className="size-6 rounded-full" />
          <Skeleton className="h-3.5 w-16 rounded-full" />
        </div>
        <div className="mb-3 flex h-11 items-center gap-2 px-2">
          <Skeleton className="size-5 rounded-full" />
          <Skeleton className="h-3 w-24 rounded-full" />
          <span className="h-px flex-1 bg-foreground/10" />
        </div>
        <div className="flex h-[68px] items-center rounded-[20px] bg-card/80 px-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-1 items-center justify-center gap-2">
              <Skeleton className="size-8 rounded-xl" />
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-12 rounded-full narrow:w-10" />
                <Skeleton className="h-2.5 w-8 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export function HomePageSkeleton({ room = false }: { room?: boolean }) {
  return (
    <SkeletonShell
      label="Loading your tasks"
      className="relative min-h-screen overflow-x-hidden pb-20 md:pb-8 [&_.skeleton]:bg-foreground/[0.075] dark:[&_.skeleton]:bg-foreground/10"
    >
      {room ? (
        <div aria-hidden style={roomSheetVars('home')}>
          <RoomPoster className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[calc(var(--room-sheet-phone)+40px)] md:h-[calc(var(--room-sheet-wide)+40px)]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 top-[calc(var(--room-sheet-phone)+40px)] bg-[hsl(var(--board-list))] dark:hidden md:top-[calc(var(--room-sheet-wide)+40px)]" />
        </div>
      ) : (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 top-[calc(440px+env(safe-area-inset-top))] -z-10 bg-[hsl(var(--board-list))] dark:hidden md:top-[640px]"
        />
      )}
      <div
        className={cn(
          'mx-auto max-w-4xl px-3 pb-4 md:px-6',
          !room && 'pt-[calc(3rem+env(safe-area-inset-top))] md:pt-40',
        )}
      >
        {room ? (
          <div className={ROOM_SHEET_HEIGHT} style={roomSheetVars('home')} />
        ) : (
          <div className="h-[226px] md:h-[254px]" />
        )}
        <div
          className={cn(
            'relative z-[25] w-full md:mx-auto md:w-[calc(min(100%,48rem)-6rem)] xl:w-[calc(min(100%,48rem)-7rem)]',
            room ? '-mt-2 flex flex-col' : '-mt-2 pt-6',
          )}
        >
          <div aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 top-0 -z-10 w-screen -translate-x-1/2 rounded-t-[28px] bg-[hsl(var(--board-list))] shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:bg-background dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] md:rounded-t-[32px]" />
          {room ? (
            <div className="relative -mt-[44px] mb-2 flex h-9 w-full items-center gap-2.5 rounded-[18px] bg-[rgba(18,24,21,0.32)] px-3.5 backdrop-blur-[6px]">
              <div className="h-4 w-4 shrink-0 rounded-full bg-white/[0.28]" />
              <div className="h-2.5 w-12 rounded-[5px] bg-white/[0.28]" />
              <div className="h-2.5 flex-1 rounded-[5px] bg-white/[0.28]" />
              <div className="h-3.5 w-7 rounded-[5px] bg-white/[0.28]" />
            </div>
          ) : (
            <div className="w-full rounded-[20px] bg-[hsl(var(--card-raised))] shadow-[0_0_0_1px_rgba(15,23,42,0.035),0_2px_0_0_rgba(15,23,42,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_2px_0_0_rgba(0,0,0,0.35)] overflow-hidden">
              <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3">
                <div className="flex h-5 items-center justify-between">
                  <Skeleton className="h-3.5 w-24 rounded-full" />
                  <Skeleton className="h-3.5 w-12 rounded-full" />
                </div>
                <Skeleton className="h-4 w-full rounded-full" />
              </div>
            </div>
          )}
        </div>

        <div
          className={cn(
            'relative z-20 -mx-3 bg-[hsl(var(--board-list))] px-1.5 dark:bg-background md:mx-auto md:w-full md:max-w-3xl md:bg-transparent md:px-8 xl:px-10',
            room
              ? 'rounded-t-[28px] pt-1 shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] md:rounded-none md:pt-6 md:shadow-none'
              : '-mt-8 pt-10 md:pt-12',
          )}
        >
          <div
            aria-hidden
            className={cn(
              'pointer-events-none absolute inset-y-0 left-1/2 -z-10 hidden w-screen -translate-x-1/2 bg-[hsl(var(--board-list))] dark:bg-background md:block',
              room &&
                'rounded-t-[32px] shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)]',
            )}
          />
          <TodayListSkeleton />
        </div>
      </div>
    </SkeletonShell>
  );
}

const QUEST_CARD_SKELETON = `overflow-hidden ${HOME_CARD_SURFACE}`;

function QuestSectionHeaderSkeleton({ daily = false }: { daily?: boolean }) {
  return (
    <div className="flex min-h-9 items-center gap-2 pb-1.5 pl-3.5 pr-1">
      <Skeleton className={cn('h-[18px] rounded-full', daily ? 'w-28' : 'w-36')} />
      {daily && <Skeleton className="h-3 w-14 rounded-full" />}
      <Skeleton className={cn('ml-auto h-3.5 rounded-full', daily ? 'w-16' : 'w-20')} />
    </div>
  );
}

function DailyQuestsSkeleton() {
  return (
    <div>
      <QuestSectionHeaderSkeleton daily />
      <div className={cn(QUEST_CARD_SKELETON, 'divide-y divide-border/60')}>
        {['w-2/5', 'w-1/2', 'w-3/4'].map((width, index) => (
          <div key={width} className="flex items-center gap-3 px-3 py-3.5 narrow:gap-2.5">
            <Skeleton className="size-12 shrink-0 rounded-xl" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className={cn('h-3.5 rounded-full', width)} />
              <Skeleton className={cn('h-3 rounded-full', index === 1 ? 'w-11/12' : 'w-20')} />
            </div>
            {index !== 1 && <Skeleton className="h-11 w-20 shrink-0 rounded-[14px]" />}
          </div>
        ))}
        <div className="flex items-center gap-3 bg-primary/5 px-3 py-3.5 narrow:gap-2.5">
          <Skeleton className="size-12 shrink-0 rounded-full" />
          <div className="flex h-[62px] min-w-0 flex-1 flex-col justify-center gap-2">
            <Skeleton className="h-3.5 w-2/5 rounded-full" />
            <Skeleton className="h-3 w-1/2 rounded-full" />
            <Skeleton className="h-2.5 w-5/6 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

function AchievementsSkeleton() {
  return (
    <div className="[container-type:inline-size]">
      <QuestSectionHeaderSkeleton />
      <div className={ACHIEVEMENT_GRID}>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={cn(QUEST_CARD_SKELETON, 'flex flex-col items-center px-3 pb-3.5 pt-3')}>
            <Skeleton className={cn(BADGE_SIZE, '[clip-path:polygon(50%_4%,92%_18%,87%_64%,73%_82%,50%_96%,27%_82%,13%_64%,8%_18%)]')} />
            <Skeleton className="mt-1.5 h-3.5 w-2/3 rounded-full" />
            <Skeleton className="mt-1.5 h-3 w-1/2 rounded-full" />
            <Skeleton className="mt-4 h-3 w-3/5 rounded-full" />
            <Skeleton className="mt-[7px] h-2 w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function QuestsPageSkeleton() {
  return (
    <SkeletonShell
      label="Loading quests"
      className="h-full overflow-hidden bg-[hsl(var(--board-list))] dark:bg-background md:h-auto md:min-h-dvh md:overflow-x-clip md:overflow-y-visible [&_.skeleton]:bg-foreground/[0.075] dark:[&_.skeleton]:bg-foreground/10"
    >
      <div aria-hidden className={cn(SEASON_BANNER, 'bg-primary/10')}>
        <div className={cn(SEASON_TITLE, 'gap-1.5 md:gap-2')}>
          <Skeleton className="h-[22px] w-40 rounded-full" />
          <Skeleton className="h-6 w-52 rounded-xl md:h-9 md:w-72" />
        </div>
        <div className="mx-auto w-full max-w-[340px] px-3">
          <div className={cn(SEASON_REWARD_ROW, 'border-transparent bg-card/80')}>
            <Skeleton className={SEASON_REWARD_ART} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-2/3 rounded-full" />
              <Skeleton className="h-2.5 w-full rounded-full" />
            </div>
            <Skeleton className="size-8 shrink-0 rounded-full" />
          </div>
        </div>
      </div>
      <div className={cn(QUEST_SECTIONS, SEASON_SECTIONS, 'pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12')}>
        <PondWaveEdge />
        <DailyQuestsSkeleton />
        <AchievementsSkeleton />
      </div>
    </SkeletonShell>
  );
}

export function WardrobeGridSkeleton({
  showAction = false,
}: {
  showAction?: boolean;
}) {
  return (
    <div className="grid grid-cols-4 gap-2 pb-20 md:grid-cols-6 md:gap-2.5 md:pb-4">
      {Array.from({ length: 12 }).map((_, index) => (
        <div
          key={index}
          className="skeleton flex aspect-square w-full flex-col items-center justify-end overflow-hidden rounded-2xl p-2"
        >
          {showAction && <div className="h-4 w-1/2 rounded-full bg-background/60" />}
        </div>
      ))}
    </div>
  );
}

export function TradePanelSkeleton() {
  return (
    <div className="pb-24 md:pb-10 md:pt-4" aria-hidden>
      <div className="md:grid md:grid-cols-[300px_minmax(0,1fr)] md:items-start md:gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-8">
        <div>
          <div className="-mx-4 -mt-2 flex flex-col items-center rounded-b-[28px] bg-muted/60 px-3 pb-4 pt-2 md:mx-0 md:mt-0 md:rounded-[28px]">
            <Skeleton className="h-[92px] w-24 rounded-full" />
            <Skeleton className="my-3 h-5 w-48 rounded-full" />
            <div className="flex gap-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="size-[60px] rounded-2xl" />
              ))}
            </div>
          </div>
          <Skeleton className="mt-4 h-[52px] w-full rounded-2xl" />
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2 md:mt-0 md:grid-cols-3 md:gap-3 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, index) => (
            <Skeleton key={index} className="aspect-square rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function WardrobePageSkeleton({ tabs = 2 }: { tabs?: number }) {
  if (tabs === 0) return <ShopPageSkeleton />;
  return (
    <SkeletonShell
      label="Loading wardrobe"
      className="relative flex min-h-[100dvh] flex-col overflow-x-clip md:min-h-[calc(100vh-4rem)]"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 md:px-6">
        <div className="h-[calc(252px+env(safe-area-inset-top))] shrink-0 md:h-[calc(302px+env(safe-area-inset-top))]" />
        <div className="relative -mx-4 mt-[60px] flex flex-1 flex-col rounded-t-[24px] bg-background md:-mx-6 md:mt-[136px]">
          <div className="flex items-center gap-3 px-4 pt-4 md:px-6">
            <Skeleton className="h-12 flex-1 rounded-2xl" />
            <Skeleton className="h-11 w-24 rounded-[14px]" />
          </div>
          <div aria-hidden className="pointer-events-none absolute -bottom-px left-1/2 top-0 -z-10 hidden w-screen -translate-x-1/2 rounded-t-[32px] bg-background shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] md:block" />
          <div className="flex gap-2 overflow-hidden border-b border-border/60 px-4 pb-1.5 pt-5 md:px-6 md:pt-3">
            <Skeleton className="h-10 w-[4.5rem] shrink-0 rounded-full" />
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-10 shrink-0 rounded-full" />
            ))}
          </div>
          <div className="px-4 pt-2 md:px-6 md:pt-3">
            <WardrobeGridSkeleton />
          </div>
        </div>
      </div>
    </SkeletonShell>
  );
}

function ShopPageSkeleton() {
  return (
    <SkeletonShell
      label="Loading shop"
      className="relative flex min-h-[100dvh] flex-col overflow-x-clip md:min-h-[calc(100vh-4rem)]"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 md:px-6">
        <div className="relative h-[calc(312px+env(safe-area-inset-top))] shrink-0 md:h-[438px]">
          <Skeleton className="absolute left-0 top-[calc(env(safe-area-inset-top)+0.5rem)] h-10 w-24 rounded-full md:hidden" />
          <Skeleton className="absolute right-0 top-[calc(env(safe-area-inset-top)+0.5rem)] h-11 w-11 rounded-full md:top-[5.5rem]" />
        </div>
        <div className="relative -mx-4 flex flex-1 flex-col rounded-t-[24px] bg-background px-4 pt-5 md:-mx-6 md:px-6 md:pt-6">
          <div aria-hidden className="pointer-events-none absolute -bottom-px left-1/2 top-0 -z-10 hidden w-screen -translate-x-1/2 rounded-t-[32px] bg-background shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] md:block" />
          <div className="mb-2 flex min-h-7 items-center gap-2 px-0.5">
            <Skeleton className="h-3.5 w-28 rounded-full" />
            <Skeleton className="ml-auto h-7 w-24 rounded-full" />
          </div>
          <WardrobeGridSkeleton />
        </div>
      </div>
    </SkeletonShell>
  );
}

export function FriendsPageSkeleton() {
  return (
    <SkeletonShell label="Loading your pond" className="fixed inset-0 z-0 overflow-hidden">
      <PondStage>
        <div aria-hidden className={POND_OVERLAY_BOTTOM}>
          <div className="flex h-12 items-center gap-2.5 rounded-full bg-white pl-2.5 pr-5 shadow-[0_4px_0_rgba(17,52,14,0.28),0_10px_24px_-8px_rgba(17,52,14,0.45)]">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-4 w-[92px] rounded-md" />
          </div>
          <div className={cn('flex w-full items-center gap-3 py-2.5 pl-2.5 pr-3', HOME_CARD_SURFACE)}>
            <Skeleton className="h-[58px] w-[58px] shrink-0 rounded-2xl" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-1/2 rounded-md" />
              <Skeleton className="h-3 w-2/3 rounded-md" />
              <Skeleton className="h-2.5 w-full rounded-full" />
            </div>
          </div>
        </div>
      </PondStage>
    </SkeletonShell>
  );
}
