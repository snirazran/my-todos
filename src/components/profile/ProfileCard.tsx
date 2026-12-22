import type { ReactNode } from 'react';
import { HOME_CARD_SURFACE } from '@/components/ui/taskSurfaces';
import { cn } from '@/lib/utils';

export function ProfileCard({ title, aside, className, children }: {
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="space-y-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h3 className="text-[17px] font-black tracking-tight">{title}</h3>
        {aside && <span className="shrink-0 text-[13px] font-bold tabular-nums text-muted-foreground">{aside}</span>}
      </div>
      <div className={cn(HOME_CARD_SURFACE, 'overflow-hidden', className)}>{children}</div>
    </section>
  );
}
