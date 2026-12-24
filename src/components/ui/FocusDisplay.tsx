export const CTA_BASE =
  'relative flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-[17px] font-black motion-safe:transition-[transform,box-shadow,background-color,opacity] duration-100 disabled:opacity-60';
export const CTA_FOCUS =
  'bg-[var(--pond-accent)] text-[color:var(--pond-accent-ink)] shadow-[0_5px_0_var(--pond-accent-shadow)] hover:bg-[var(--pond-accent-hover)] active:translate-y-[5px] active:shadow-none';
export const CTA_QUIET =
  'bg-[var(--pond-well)] text-[color:var(--pond-ink)] shadow-[0_4px_0_var(--pond-track)] ring-1 ring-inset ring-[var(--pond-line)] active:translate-y-1 active:shadow-none';

export function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}
