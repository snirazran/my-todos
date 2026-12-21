'use client';

import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { TASK_CARD_SURFACE } from '@/components/ui/taskSurfaces';

export function AddGoalMark({ size = 'row' }: { size?: 'floating' | 'row' | 'compact' }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 52 52"
      fill="none"
      className={`shrink-0 group-hover:brightness-105 group-active:translate-y-0.5 group-active:scale-95 motion-safe:transition-[transform,filter] ${size === 'floating' ? 'size-[52px] drop-shadow-[0_3px_4px_#153b2540]' : size === 'compact' ? 'size-6' : 'size-10'}`}
    >
      <path d="M44 11 35 18 49 16C56 35 44 51 26 51 11 51 1 41 1 26 1 11 12 2 26 2 33 2 40 5 44 11Z" fill="#24512b" />
      <path d="M44 9 34 18 49 15C55 32 44 47 26 47 11 47 1 38 1 24 1 10 12 1 26 1 33 1 40 4 44 9Z" fill="#4b913e" stroke="#275a2c" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M2 27Q15 21 32 28T50 22C51 36 40 46 26 46 13 46 3 39 2 27Z" fill="#397835" />
      <path d="M6 15C12 2 31 -2 42 9L35 15C37 11 37 10 36 9Q21 0 6 15Z" fill="#93ce5e" />
      <path d="M32 32 42 40M16 32 8 38M15 20 7 15M37 24 48 22" stroke="#a3da69" strokeWidth="1.4" opacity=".38" />
      <path d="M25 13V35M14 24H36" stroke="#24552a" strokeWidth="6" strokeLinecap="round" transform="translate(0 1.5)" />
      <path d="M25 13V35M14 24H36" stroke="white" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="14" cy="12" r="3" fill="#bce790" />
      <circle cx="13.5" cy="11" r="1.35" fill="white" />
      <circle cx="9" cy="17" r="1.4" fill="#cdf694" />
    </svg>
  );
}

export function AddTaskComposerRow({
  label = 'Add goal',
  disabled,
  hint = true,
  firstGoal = false,
  footer,
  onClick,
}: {
  label?: string;
  disabled?: boolean;
  hint?: boolean;
  firstGoal?: boolean;
  footer?: ReactNode;
  onClick: () => void;
}) {
  const desktop = useMediaQuery('(min-width: 768px)');
  if (firstGoal) {
    return (
      <div className={`mt-2 overflow-hidden ${TASK_CARD_SURFACE}`}>
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          data-board-add
          data-hint={hint ? 'add-task' : undefined}
          className="group flex min-h-16 w-full items-center gap-3 px-3 text-left font-bold text-foreground transition-colors focus-visible:outline-offset-[-3px] active:bg-primary/10 [@media(hover:hover)]:hover:bg-primary/5"
        >
          <AddGoalMark />
          <span className="flex-1 text-[16px] leading-tight tracking-tight md:text-[17px]">{label}</span>
          <ChevronRight aria-hidden className="mr-1.5 size-5 text-primary" strokeWidth={2.6} />
        </button>
        {footer}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-board-add
      data-hint={desktop && hint ? 'add-task' : undefined}
      className="group flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold text-primary transition-colors hover:bg-primary/5 focus-visible:outline-primary active:bg-primary/10 disabled:pointer-events-none disabled:opacity-60"
    >
      <AddGoalMark size="compact" />
      {label}
    </button>
  );
}
