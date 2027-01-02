import { Clock, RotateCw } from 'lucide-react';

export function QuestHeading({ title, detail, right }: { title: string; detail?: string; right?: React.ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 px-1.5 pb-1 text-[var(--q-ink)]">
      <span className="flex min-w-0 items-baseline gap-2">
        <h2 className="truncate text-[15px] font-black uppercase tracking-[0.06em]">{title}</h2>
        {detail && <span className="shrink-0 text-[13px] font-bold tabular-nums opacity-80">{detail}</span>}
      </span>
      {right && <span className="flex shrink-0 items-center gap-1.5 text-[14px] font-bold tabular-nums opacity-85">{right}</span>}
    </div>
  );
}

export function QuestTimer({ label, resets = false }: { label: string; resets?: boolean }) {
  if (!label) return null;
  const Mark = resets ? RotateCw : Clock;
  return (
    <>
      <Mark aria-hidden className="size-4" strokeWidth={2.75} />
      <span className="sr-only">{resets ? 'Resets in' : 'Ends in'}</span>
      {label}
    </>
  );
}
