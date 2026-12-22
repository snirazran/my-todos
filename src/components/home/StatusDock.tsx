import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type StatusDockRowState = 'idle' | 'ready' | 'golden';

export function statusDockRowClass(
  state: StatusDockRowState = 'idle',
  interactive = true,
) {
  return cn(
    'group relative flex w-full items-center gap-3 rounded-b-[19px] border-t border-border/50 py-2.5 pl-3 pr-3 text-left transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 md:h-full md:rounded-bl-none md:rounded-r-[19px] md:border-l md:border-t-0',
    interactive ? 'cursor-pointer' : 'cursor-default',
    !interactive
      ? null
      : state === 'golden'
        ? 'bg-gradient-to-r from-amber-100 to-yellow-50 dark:from-amber-500/20 dark:to-amber-500/10'
        : state === 'ready'
          ? 'bg-amber-50 dark:bg-amber-500/10 [@media(hover:hover)]:hover:bg-amber-100/70 dark:[@media(hover:hover)]:hover:bg-amber-500/15'
          : 'active:bg-foreground/[0.04] [@media(hover:hover)]:hover:bg-foreground/[0.025]',
  );
}

export const STATUS_DOCK_CARD =
  'w-full rounded-[20px] bg-[hsl(var(--card-raised))] shadow-[0_0_0_1px_rgba(15,23,42,0.035),0_2px_0_0_rgba(15,23,42,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_2px_0_0_rgba(0,0,0,0.35)]';

export function StatusDock({
  children,
  className,
  flat = false,
  tinted = false,
  header,
}: {
  children: ReactNode;
  className?: string;
  flat?: boolean;
  tinted?: boolean;
  header?: ReactNode;
}) {
  return (
    <div
      data-fly-fade
      className={cn(
        'relative w-full md:mx-auto md:w-[300px] md:has-[[data-dock-row]]:w-[calc(min(100%,48rem)-6rem)] xl:has-[[data-dock-row]]:w-[calc(min(100%,48rem)-7rem)]',
        header ? 'z-[31] flex flex-col' : 'z-[25]',
        className,
        flat && !header && 'pt-6',
      )}
    >
      {flat && (
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute bottom-0 left-1/2 top-0 -z-10 w-screen -translate-x-1/2 rounded-t-[28px] shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] md:rounded-t-[32px]',
            tinted ? 'bg-[hsl(var(--board-list))] dark:bg-background' : 'bg-background',
          )}
        />
      )}
      {header && <div className="relative -mt-[44px] mb-2">{header}</div>}
      {header ? (
        children
      ) : (
        <div
          className={cn(
            'group/dock relative flex flex-col md:flex-row md:flex-wrap md:items-stretch',
            flat && tinted
              ? STATUS_DOCK_CARD
              : flat
              ? 'w-full rounded-[20px] bg-foreground/[0.045] dark:bg-white/[0.06]'
              : 'rounded-[20px] border border-border/60 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.06),0_12px_28px_-18px_rgba(15,23,42,0.35)] dark:shadow-[0_12px_28px_-16px_rgba(0,0,0,0.8)]',
          )}
        >
          <div
            className={cn(
              'pointer-events-none absolute inset-x-6 top-0 z-10 h-px bg-gradient-to-r from-transparent via-white/90 to-transparent dark:via-white/20',
              flat && 'hidden',
            )}
          />
          {children}
        </div>
      )}
    </div>
  );
}
