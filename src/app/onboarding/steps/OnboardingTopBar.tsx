'use client';

import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  onBack?: () => void;
  rightSlot?: ReactNode;
  className?: string;
};

export function OnboardingTopBar({ onBack, rightSlot, className }: Props) {
  return (
    <div
      className={cn(
        'absolute inset-x-0 top-[calc(0.5rem+env(safe-area-inset-top))] z-40 flex items-center justify-between gap-3 px-3 animate-in fade-in duration-300',
        className,
      )}
    >
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-card/90 text-foreground shadow-sm transition-colors hover:bg-card lg:bg-transparent lg:shadow-none lg:hover:bg-primary/10"
        >
          <svg width="21" height="21" viewBox="0 0 16 16" fill="none">
            <path d="M10 12L6 8L10 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : (
        <div aria-hidden className="h-10 w-10 shrink-0" />
      )}

      {rightSlot}
    </div>
  );
}
