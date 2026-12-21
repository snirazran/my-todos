// Keep the loading state and the loaded page on the same responsive layout.
export const SEASON_BANNER = 'relative isolate overflow-hidden pb-12 md:pb-14';
export const SEASON_TITLE = 'relative flex min-h-[calc(clamp(130px,18dvh,166px)+env(safe-area-inset-top))] w-full flex-col items-center pb-4 pt-[calc(0.75rem+env(safe-area-inset-top))] md:min-h-[224px] md:pt-24';
export const SEASON_REWARD_ROW = 'flex min-w-0 flex-1 items-center gap-3 rounded-[19px] border-2 p-1.5 pr-3 text-left narrow:gap-2';
export const SEASON_REWARD_ART = 'size-[52px] shrink-0 rounded-[14px]';
export const QUEST_SECTIONS = 'mx-auto flex w-full max-w-3xl flex-col gap-6 md:gap-8';
export const SEASON_SECTIONS = 'relative z-10 -mt-6 min-h-6 bg-[hsl(var(--board-list))] px-3 pt-3 dark:bg-background md:-mt-8 md:bg-transparent md:px-6 md:pt-5 md:dark:bg-transparent';
export const ACHIEVEMENT_GRID = 'grid grid-cols-2 gap-3 [@container(min-width:600px)]:grid-cols-4';
export const BADGE_SIZE = 'size-[86px] narrow:size-[74px]';

export function PondWaveEdge() {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 hidden w-screen -translate-x-1/2 bg-[hsl(var(--board-list))] dark:bg-background md:block" />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[calc(100%-1px)] left-1/2 h-[14px] w-screen -translate-x-1/2 overflow-hidden md:h-[20px]"
      >
        <div className="pond-wave bg-[hsl(var(--board-list))] dark:bg-background" />
      </div>
    </>
  );
}
