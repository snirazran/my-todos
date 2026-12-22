import type { ComponentProps, ReactNode } from 'react';
import { ChevronRight, Loader2 } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';

const SHAPE = {
  full: 'grid min-h-14 w-full grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-1 rounded-[18px] px-2.5 py-1.5 text-center text-[17px] narrow:grid-cols-[40px_minmax(0,1fr)_36px] narrow:gap-0 narrow:px-1.5 narrow:text-[16px]',
  small: 'inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] py-1.5 pl-2 pr-3.5 text-left text-[15px]',
  tile: 'flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-2xl px-1 text-center text-[12px]',
};

const ICON = { full: 'size-12 -ml-0.5', small: 'size-[30px]', tile: 'size-10' };

export function PlusButton({ title, sub, trailing, shape = 'full', busy = false, disabled, className, ...props }: Omit<ComponentProps<'button'>, 'title' | 'children'> & {
  title: ReactNode;
  sub?: ReactNode;
  trailing?: ReactNode;
  shape?: keyof typeof SHAPE;
  busy?: boolean;
}) {
  return (
    <button type="button" disabled={disabled || busy} aria-busy={busy || undefined}
      className={cn('plus-upgrade-button plus-club touch-manipulation font-bold leading-tight tracking-[-0.01em] disabled:opacity-60', SHAPE[shape], className)}
      {...props}>
      {busy
        ? <Loader2 aria-hidden className={cn('shrink-0 animate-spin p-2', ICON[shape])} strokeWidth={3} />
        : <Icon name="frogPlus" className={cn('plus-cta-frog pointer-events-none shrink-0', ICON[shape])} />}
      <span className="min-w-0">
        <span className="block text-balance">{title}</span>
        {sub && <span className="plus-club-sub mt-0.5 block text-balance text-[13px] font-semibold narrow:text-[12.5px]">{sub}</span>}
      </span>
      {shape === 'full' && (
        <span aria-hidden className="grid size-11 place-items-center justify-self-end narrow:size-9">
          {trailing ?? <ChevronRight className="size-5 opacity-70" strokeWidth={3} />}
        </span>
      )}
    </button>
  );
}
