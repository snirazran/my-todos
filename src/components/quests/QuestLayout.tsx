// Keep the loading state and the loaded page on the same responsive layout.
export const SEASON_BANNER = 'relative isolate overflow-hidden z-[21] pb-12 [clip-path:inset(0_0_1.5rem)] md:z-auto md:pb-14 md:[clip-path:none]';
export const SEASON_TITLE = 'relative flex min-h-[calc(clamp(176px,25dvh,214px)+env(safe-area-inset-top))] w-full flex-col items-center pb-4 pt-[calc(0.75rem+env(safe-area-inset-top))] md:min-h-[300px] md:pt-24';
export const QUEST_SECTIONS = 'mx-auto flex w-full max-w-3xl flex-col gap-7 md:gap-9';
export const SEASON_SECTIONS = 'relative -mt-6 min-h-6 bg-[var(--q-ground)] px-3 pt-3 md:z-10 md:-mt-8 md:bg-transparent md:px-6 md:pt-5';
export const ACHIEVEMENT_GRID = 'grid grid-cols-2 gap-3 [@container(min-width:600px)]:grid-cols-4';
export const BADGE_SIZE = 'size-[86px] narrow:size-[74px]';

export function PondWaveEdge() {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 hidden w-screen -translate-x-1/2 bg-[var(--q-ground)] md:block" />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[calc(100%-1px)] left-1/2 z-[22] h-[14px] w-screen -translate-x-1/2 overflow-hidden md:h-[20px]"
      >
        <div className="pond-wave bg-[var(--q-ground)]" />
      </div>
    </>
  );
}
