'use client';

import { Plus } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { TASK_CARD_SURFACE } from '@/components/ui/taskSurfaces';

export function AddTaskComposerRow({
  label = 'Add goal',
  disabled,
  hint = true,
  onClick,
}: {
  label?: string;
  disabled?: boolean;
  hint?: boolean;
  onClick: () => void;
}) {
  const desktop = useMediaQuery('(min-width: 768px)');
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-board-add
      data-hint={desktop && hint ? 'add-task' : undefined}
      className={`group flex min-h-[54px] w-full items-center justify-between gap-2 pl-4 pr-3 text-left text-[16px] font-semibold text-primary disabled:pointer-events-none disabled:opacity-60 narrow:pl-3 narrow:pr-2.5 md:text-[17px] ${TASK_CARD_SURFACE}`}
    >
      {label}
      <span className="grid size-11 shrink-0 place-items-center md:size-12">
        <span className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)] motion-safe:transition-transform motion-safe:group-hover:scale-105 motion-safe:group-active:scale-95">
          <Plus aria-hidden className="size-5" strokeWidth={3} />
        </span>
      </span>
    </button>
  );
}
