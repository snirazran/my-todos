'use client';

import React, { useLayoutEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import Fly from '@/components/ui/fly';
import { useCandyTime } from '@/lib/bonus/candy';
import { ChecklistCheckbox } from '@/components/board/ChecklistEditor';
import { listSlide, slideFollowers } from '@/lib/taskEntrance';
import type { ChecklistItem } from '@/lib/checklist';

const stopRowGesture = {
  onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
  onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
  onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
  onClick: (e: React.MouseEvent) => e.stopPropagation(),
};

type Flip = { height: number; siblings: [HTMLElement, number][] };

export function StepsChip({
  done,
  total,
  open = false,
  onClick,
  label,
}: {
  done: number;
  total: number;
  open?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  label?: string;
}) {
  const allDone = total > 0 && done === total;
  const body = (
    <>
      {allDone ? (
        <Check aria-hidden className="size-4" strokeWidth={3} />
      ) : (
        <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 -rotate-90 fill-none stroke-current" strokeWidth="2.5">
          <circle cx="8" cy="8" r="6" opacity="0.3" />
          <circle cx="8" cy="8" r="6" pathLength="1" strokeDasharray="1"
            strokeDashoffset={1 - done / Math.max(total, 1)}
            className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-200" />
        </svg>
      )}
      {done}/{total} {total === 1 ? 'step' : 'steps'}
      {onClick && (
        <ChevronDown
          aria-hidden
          className={`size-3.5 motion-safe:transition-transform motion-safe:duration-200 ${open ? 'rotate-180' : ''}`}
          strokeWidth={3}
        />
      )}
    </>
  );
  const look = `inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold tabular-nums transition-colors ${
    open || done > 0
      ? 'bg-primary/10 text-[#34682f] dark:text-primary'
      : 'bg-muted text-foreground/75'
  }`;
  if (!onClick) {
    return (
      <span aria-hidden className={look}>
        {body}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={label}
      {...stopRowGesture}
      onClick={onClick}
      className={`${look} touch-manipulation hover:bg-primary/15 active:bg-primary/20`}
    >
      {body}
    </button>
  );
}

export function StepsStrip({
  taskText,
  items,
  doneCount,
  open,
  isDone,
  onToggleOpen,
  onToggleItem,
  slideRows = true,
  renderMeta,
}: {
  taskText: string;
  items: ChecklistItem[];
  doneCount: number;
  open: boolean;
  isDone: boolean;
  onToggleOpen: () => void;
  onToggleItem?: (itemId: string) => void;
  slideRows?: boolean;
  renderMeta: (chip: React.ReactNode) => React.ReactNode;
}) {
  const candyTime = useCandyTime();
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<Flip | null>(null);
  const total = items.length;
  const canTick = !!onToggleItem && !isDone;

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const root = rootRef.current;
    const col = root?.parentElement;
    const flexRow = col?.parentElement;
    if (root && col && flexRow) {
      const siblings: [HTMLElement, number][] = [];
      Array.from(flexRow.children).forEach((el) => {
        if (el !== col && el instanceof HTMLElement) {
          siblings.push([el, el.getBoundingClientRect().top]);
        }
      });
      flipRef.current = { height: root.offsetHeight, siblings };
    }
    onToggleOpen();
  };

  useLayoutEffect(() => {
    const flip = flipRef.current;
    flipRef.current = null;
    const root = rootRef.current;
    if (!flip || !root || reduceMotion || typeof root.animate !== 'function') {
      return;
    }
    const slide = listSlide();
    const spring = { duration: slide.duration, easing: slide.easing };
    flip.siblings.forEach(([el, top]) => {
      const dy = top - el.getBoundingClientRect().top;
      if (Math.abs(dy) < 0.5) return;
      el.animate(
        [
          { transform: `translate3d(0, ${dy}px, 0)` },
          { transform: 'translate3d(0, 0, 0)' },
        ],
        { ...spring, composite: 'add' },
      );
    });
    const row = slideRows ? root.closest<HTMLElement>('[data-row]') : null;
    if (row) slideFollowers(row, root.offsetHeight - flip.height);

    if (open) {
      root.querySelectorAll<HTMLElement>('[data-step-in]').forEach((el, i) => {
        el.animate(
          [
            { opacity: 0, transform: 'translate3d(0, -6px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          {
            duration: 260,
            delay: Math.min(i, 8) * 22,
            easing: 'cubic-bezier(0.2, 0, 0, 1)',
            fill: 'backwards',
          },
        );
      });
    }
  }, [open, reduceMotion, slideRows]);

  return (
    <div ref={rootRef}>
      {renderMeta(
        <StepsChip
          done={doneCount}
          total={total}
          open={open}
          onClick={toggle}
          label={
            `${open ? 'Hide' : 'Show'} steps for ${taskText}, ${doneCount} of ${total} done`
          }
        />,
      )}
      {open && (
          <ul data-step-list aria-label={`Steps for ${taskText}`} className="mt-2.5 flex flex-col divide-y divide-border/50 border-t border-border/70">
            {items.map((item, i) => (
              <li key={item.id} data-step-in>
                <button
                  type="button"
                  disabled={!canTick}
                  {...stopRowGesture}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleItem?.(item.id);
                  }}
                  aria-pressed={item.done}
                  className="flex min-h-11 w-full touch-manipulation items-center gap-2.5 rounded-lg px-0.5 py-2 text-left transition-colors disabled:cursor-default enabled:hover:bg-muted/60 enabled:active:bg-primary/10"
                >
                  <span className="flex w-[22px] shrink-0 justify-center">
                    <ChecklistCheckbox
                      size={21}
                      checked={item.done}
                      onToggle={() => onToggleItem?.(item.id)}
                      interactive={false}
                    />
                  </span>
                  <span
                    className={`min-w-0 flex-1 break-words text-[14px] font-medium leading-snug transition-colors duration-200 ${
                      item.done
                        ? 'text-muted-foreground line-through decoration-muted-foreground/60'
                        : 'text-foreground'
                    }`}
                  >
                    {item.text || 'Untitled step'}
                  </span>
                  {item.reward && !candyTime && (
                    <span
                      aria-label="Pays a fly"
                      className={`shrink-0 transition-[opacity,filter] duration-300 ${
                        doneCount >= i + 1 ? '' : 'opacity-40 grayscale'
                      }`}
                      style={{ width: 18, height: 18 }}
                    >
                      <Fly size={22} x={-2} y={-3} interactive={false} paused />
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
      )}
    </div>
  );
}
