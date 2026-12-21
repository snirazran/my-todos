'use client';

import type { ReactNode } from 'react';
import { ChevronLeft, ChevronsUp } from 'lucide-react';
import { hapticTick } from '@/lib/haptics';

export function ClosetNavigation({ trading, department, count, hint, onSwitch }: {
  trading: boolean;
  department?: ReactNode;
  count: number;
  hint?: string;
  onSwitch: () => void;
}) {
  const switchView = () => {
    hapticTick();
    onSwitch();
  };
  const badge = count > 0 && (
    <span title={hint} className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[11px] font-black text-white dark:bg-amber-300 dark:text-amber-950 ring-2 ring-background">
      {count > 9 ? '9+' : count}
    </span>
  );
  if (trading) {
    return (
      <header className="relative flex min-h-14 items-center justify-center bg-background">
        <button type="button" data-hint="wardrobe-inventory-tab" aria-label="Back to Closet" onClick={switchView}
          className="absolute left-0 flex h-11 items-center gap-0.5 rounded-xl pl-1 pr-2 text-sm font-bold text-primary hover:bg-primary/10 active:scale-95">
          <ChevronLeft aria-hidden className="size-5" strokeWidth={3} />
          Closet
          {badge}
        </button>
        <h1 className="text-xl font-black tracking-tight">Trade Up</h1>
      </header>
    );
  }
  return (
    <div className="mb-3 flex items-center gap-3 narrow:gap-2">
      <div className="min-w-0 flex-1 [container-type:inline-size]" data-hint="wardrobe-inventory-tab">
        {department ?? <h1 className="text-xl font-black tracking-tight">Closet</h1>}
      </div>
      <button type="button" data-hint="wardrobe-trade-tab" onClick={switchView} title={hint}
        className="relative mb-0.5 flex h-11 shrink-0 items-center justify-center gap-1 rounded-[14px] bg-primary px-3 text-sm font-bold text-primary-foreground shadow-[0_3px_0_#2c571f] active:translate-y-0.5 active:shadow-none motion-safe:transition-[transform,box-shadow] narrow:px-2 narrow:text-[13px]">
        <ChevronsUp className="size-5 narrow:size-4" strokeWidth={3} aria-hidden />
        Trade Up
        {badge}
      </button>
    </div>
  );
}
