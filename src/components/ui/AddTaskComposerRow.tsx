'use client';

import type { ReactNode } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { TASK_CARD_SURFACE } from '@/components/ui/taskSurfaces';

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
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)] motion-safe:transition-transform motion-safe:group-hover:scale-105 motion-safe:group-active:scale-95">
            <Plus aria-hidden className="size-5" strokeWidth={3} />
          </span>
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
      className="flex min-h-12 w-full items-center justify-center gap-1 rounded-2xl text-[15px] font-semibold text-primary transition-colors hover:bg-primary/5 focus-visible:outline-primary active:bg-primary/10 disabled:pointer-events-none disabled:opacity-60"
    >
      <span aria-hidden>+</span>
      {label}
    </button>
  );
}
