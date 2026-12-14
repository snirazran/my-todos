import React from 'react';
import { cn } from '@/lib/utils';
import { POND_OVERLAY_BOTTOM, PondStage } from '@/components/ui/friends/PondStage';
import {
  BOARD_CARD_SURFACE,
  BOARD_LIST_SURFACE,
  HOME_CARD_SURFACE,
  TASK_CARD_SURFACE,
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

function TaskRowSkeleton({
  width,
  className,
  circleClassName,
}: {
  width: string;
  className?: string;
  circleClassName?: string;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 rounded-2xl border border-border/50 bg-card px-3 py-2.5 shadow-sm',
        className,
      )}
    >
      <Skeleton className="h-4 w-1 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1">
        <Skeleton className={cn('h-3.5 rounded-full', width)} />
      </div>
      <Skeleton
        className={cn('h-10 w-10 shrink-0 rounded-full', circleClassName)}
      />
    </div>
  );
}

export function HomePageSkeleton({ room = false }: { room?: boolean }) {
  return (
    <SkeletonShell
      label="Loading your tasks"
      className="relative min-h-screen overflow-x-hidden pb-20 md:pb-8"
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
            room ? 'flex flex-col' : '-mt-2 pt-6',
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
              : '-mt-6 pt-10 md:pt-12',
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
          <div className="mb-2 mt-2 flex gap-1.5 overflow-hidden px-1 md:mb-5 md:mt-0 md:px-4">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <Skeleton key={i} className="h-[54px] w-[calc((100%-42px)/7.5)] shrink-0 rounded-[15px]" />
            ))}
          </div>
          <div className="mb-2 flex min-h-11 items-center justify-between pl-5 pr-2 md:min-h-9 md:pl-8 md:pr-5">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-3.5 w-12 rounded-full" />
            </div>
            <div className="flex items-center gap-1 md:gap-0.5">
              <Skeleton className="hidden h-9 w-9 rounded-xl md:block" />
              <Skeleton className="h-11 w-11 rounded-2xl md:h-9 md:w-9 md:rounded-xl" />
              <Skeleton className="h-11 w-11 rounded-2xl md:h-9 md:w-9 md:rounded-xl" />
            </div>
          </div>

          <div className="mb-16 px-1.5 md:px-4">
            {['w-2/5', 'w-1/4', 'w-1/3', 'w-2/5', 'w-1/4'].map((w, i) => (
              <div key={i} className="pb-3">
                <div
                  className={cn(
                    'flex items-center gap-3 py-[15px] pl-3.5 pr-2.5 md:py-4 md:pl-4 md:pr-3',
                    TASK_CARD_SURFACE,
                  )}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <Skeleton className={cn('h-4 rounded-full', w)} />
                  </div>
                  <Skeleton className="h-11 w-11 shrink-0 rounded-full md:h-12 md:w-12" />
                </div>
              </div>
            ))}
            <div className="pt-1">
              <div className="flex h-16 items-center gap-4 rounded-[18px] bg-foreground/[0.04] pl-4 pr-3.5 dark:bg-white/[0.05] md:pl-[18px]">
                <span className="h-8 w-8 shrink-0 rounded-full bg-foreground/[0.08] dark:bg-white/[0.1]" />
                <Skeleton className="h-4 w-24 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </SkeletonShell>
  );
}

const QUEST_CARD_SKELETON = `overflow-hidden ${HOME_CARD_SURFACE}`;

function QuestSectionHeaderSkeleton({
  titleWidth,
  right,
}: {
  titleWidth: string;
  right: React.ReactNode;
}) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-2 pb-1.5 pl-3.5 pr-1">
      <div className="flex items-center gap-2">
        <Skeleton className={cn('h-[18px] rounded-full', titleWidth)} />
        <Skeleton className="h-3 w-10 rounded-full" />
      </div>
      <div className="flex items-center gap-1.5">{right}</div>
    </div>
  );
}

export function QuestsPageSkeleton() {
  return (
    <SkeletonShell
      label="Loading quests"
      className="h-full overflow-hidden bg-[hsl(var(--board-list))] dark:bg-background md:h-auto md:overflow-x-clip md:overflow-y-visible"
    >
      <div className="relative h-[calc(318px+env(safe-area-inset-top))] w-full overflow-hidden md:h-[460px]">
        <Skeleton className="absolute inset-0 h-full w-full rounded-none" />
        <div aria-hidden="true" className="absolute inset-0 bg-muted-foreground/10" />
        <div className="absolute inset-x-0 top-[calc(0.5rem+env(safe-area-inset-top))] flex flex-col items-center gap-1.5 px-6 md:top-24 md:gap-2">
          <div className="h-[22px] w-20 rounded-full bg-background/50" />
          <div className="h-7 w-56 rounded-2xl bg-background/50 md:h-12 md:w-80" />
        </div>
      </div>

      <div className="relative z-10 mx-auto -mt-6 flex w-full max-w-3xl flex-col gap-7 bg-[hsl(var(--board-list))] px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 dark:bg-background md:-mt-8 md:gap-9 md:bg-transparent md:px-6 md:pb-12 md:pt-8 md:dark:bg-transparent">
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 hidden w-screen -translate-x-1/2 bg-[hsl(var(--board-list))] dark:bg-background md:block" />
        <div className="absolute inset-x-3 bottom-[calc(100%+24px)] h-16 rounded-[18px] bg-background/50 md:inset-x-6 md:bottom-[calc(100%+32px)]" />
        <div>
          <QuestSectionHeaderSkeleton
            titleWidth="w-32"
            right={<Skeleton className="mr-1 h-3.5 w-14 rounded-full" />}
          />
          <div className={cn(QUEST_CARD_SKELETON, 'divide-y divide-border/60')}>
            <div className="flex items-center gap-3 py-3 pl-3 pr-3">
              <Skeleton className="h-11 w-11 shrink-0 rounded-xl min-[400px]:h-12 min-[400px]:w-12" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-2/5 rounded-full" />
                <Skeleton className="h-6 w-full rounded-full" />
              </div>
            </div>
            <div className="flex items-center gap-3 py-3 pl-3 pr-3">
              <Skeleton className="h-11 w-11 shrink-0 rounded-xl min-[400px]:h-12 min-[400px]:w-12" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-1/2 rounded-full" />
                <Skeleton className="h-6 w-full rounded-full" />
              </div>
            </div>
            <div className="flex items-center gap-3 py-3 pl-3 pr-3">
              <Skeleton className="h-11 w-11 shrink-0 rounded-xl min-[400px]:h-12 min-[400px]:w-12" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-1/3 rounded-full" />
                <Skeleton className="h-6 w-full rounded-full" />
              </div>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-3 rounded-[18px] border-2 border-dashed border-foreground/[0.12] py-3 pl-4 pr-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-3/5 rounded-full" />
              <Skeleton className="h-3 w-2/5 rounded-full" />
            </div>
          </div>
        </div>

        <div>
          <QuestSectionHeaderSkeleton
            titleWidth="w-28"
            right={null}
          />
          <div className={cn(QUEST_CARD_SKELETON, 'divide-y divide-border/60')}>
            <div className="flex items-center gap-3 py-3 pl-3 pr-3">
              <Skeleton className="h-11 w-11 shrink-0 rounded-xl min-[400px]:h-12 min-[400px]:w-12" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-2/5 rounded-full" />
                <Skeleton className="h-6 w-full rounded-full" />
              </div>
            </div>
            <div className="flex items-center gap-3 py-3 pl-3 pr-3">
              <Skeleton className="h-11 w-11 shrink-0 rounded-xl min-[400px]:h-12 min-[400px]:w-12" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-1/2 rounded-full" />
                <Skeleton className="h-6 w-full rounded-full" />
              </div>
            </div>
            <div className="flex items-center gap-3 py-3 pl-3 pr-3">
              <Skeleton className="h-11 w-11 shrink-0 rounded-xl min-[400px]:h-12 min-[400px]:w-12" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-1/3 rounded-full" />
                <Skeleton className="h-6 w-full rounded-full" />
              </div>
            </div>
          </div>
        </div>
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
          <div className="-mx-4 -mt-2 flex flex-col items-center rounded-b-[32px] bg-muted/60 px-4 pb-5 pt-[calc(env(safe-area-inset-top)+16px)] md:mx-0 md:mt-0 md:rounded-[28px] md:pt-7">
            <Skeleton className="h-[84px] w-[84px] rounded-[24px]" />
            <Skeleton className="mt-3.5 h-5 w-24 rounded-full" />
            <div className="mt-[44px] flex gap-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-[60px] w-[60px] rounded-2xl" />
              ))}
            </div>
          </div>
          <div className="mt-5 flex justify-between px-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex flex-col items-center gap-2">
                <Skeleton className="h-[60px] w-[60px] rounded-[18px]" />
                <Skeleton className="h-3 w-12 rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-5 grid grid-cols-4 gap-2 md:mt-0 md:grid-cols-3 md:gap-3 lg:grid-cols-5 xl:grid-cols-6">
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
        <div className="pt-[60px] md:pt-2">
          <div className="mx-auto hidden h-12 w-full gap-1 rounded-[18px] border border-border/50 bg-muted p-1 shadow-lg md:flex md:translate-y-16">
            {Array.from({ length: tabs }).map((_, i) => (
              <div key={i} className="flex flex-1 items-center justify-center gap-2 rounded-[14px]">
                <Skeleton className="h-5 w-5 rounded-md" />
                <Skeleton className="h-3.5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="relative -mx-4 flex flex-1 flex-col rounded-t-[24px] bg-background md:-mx-6 md:mt-20">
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
      <div className="fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[51] border-t border-border/50 bg-background md:hidden">
        <div className="mx-auto h-[60px] max-w-md px-4 py-2">
          <div className="grid h-full grid-cols-2 gap-1 rounded-[16px] bg-muted p-1">
            {[0, 1].map((i) => (
              <div key={i} className={cn('flex items-center justify-center gap-2 rounded-[12px]', i === 0 && 'bg-card')}>
                <Skeleton className="h-6 w-6 rounded-lg" />
                <Skeleton className="h-3.5 w-14 rounded-full" />
              </div>
            ))}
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
