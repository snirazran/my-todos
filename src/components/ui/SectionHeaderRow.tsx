'use client';

import type { HTMLAttributes, MouseEvent, PointerEvent, TouchEvent } from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

// dnd-kit's Mouse/Touch sensors listen on mousedown/touchstart (not
// pointerdown), so interactive children must stop those to avoid the held
// tap being captured as a drag that swallows their click.
export const stopRowActivation = {
  onPointerDown: (e: PointerEvent) => e.stopPropagation(),
  onMouseDown: (e: MouseEvent) => e.stopPropagation(),
  onTouchStart: (e: TouchEvent) => e.stopPropagation(),
};

export function SectionHeaderRow({
  name,
  count,
  doneCount,
  collapsed,
  isDropTarget = false,
  onToggleCollapsed,
  onAddTask,
  className,
  ...rest
}: {
  name: string;
  count: number;
  doneCount: number;
  collapsed: boolean;
  isDropTarget?: boolean;
  onToggleCollapsed: () => void;
  onAddTask?: () => void;
} & Omit<HTMLAttributes<HTMLDivElement>, 'onClick' | 'children'>) {
  const remaining = count - doneCount;
  return (
    <div
      {...rest}
      onClick={onToggleCollapsed}
      aria-expanded={!collapsed}
      className={cn(
        'group flex min-h-[40px] cursor-pointer items-center gap-2 pl-3.5 pr-1 md:pl-4',
        className,
      )}
    >
      <span
        className={`min-w-0 truncate text-[15px] font-bold tracking-tight transition-colors duration-150 md:text-[15.5px] ${
          isDropTarget ? 'text-primary' : 'text-foreground/80'
        }`}
      >
        {name}
      </span>

      {count > 0 &&
        (remaining === 0 ? (
          <Check
            aria-label="All done"
            className="h-4 w-4 shrink-0 text-primary"
            strokeWidth={3.5}
          />
        ) : (
          <span className="shrink-0 text-[13px] font-bold tabular-nums text-muted-foreground">
            {remaining}
          </span>
        ))}

      <span
        className={`-ml-0.5 grid h-6 w-5 shrink-0 place-items-center transition-[transform,color] duration-[520ms] ease-[cubic-bezier(0.2,0.25,0.15,1)] [@media(hover:hover)]:group-hover:text-foreground ${
          collapsed ? '-rotate-90' : ''
        } ${isDropTarget ? 'text-primary' : 'text-muted-foreground/60'}`}
      >
        <ChevronDown className="h-4 w-4" strokeWidth={3} />
      </span>

      <span aria-hidden className="min-w-2 flex-1" />

      {!collapsed && onAddTask && (
        <button
          type="button"
          data-board-add
          aria-label={`Add a goal to ${name}`}
          title="Add goal"
          {...stopRowActivation}
          onClick={(e) => {
            e.stopPropagation();
            onAddTask();
          }}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground/70 transition-[transform,background-color,color] active:scale-90 [@media(hover:hover)]:hover:bg-primary/10 [@media(hover:hover)]:hover:text-primary"
        >
          <Plus aria-hidden className="size-[18px]" strokeWidth={2.75} />
        </button>
      )}
    </div>
  );
}
