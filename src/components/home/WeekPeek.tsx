'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useSWR, { useSWRConfig } from 'swr';
import { Check, CalendarDays } from 'lucide-react';
import { animate, motion, useMotionValue } from 'framer-motion';
import { useDaySwipe } from './useDaySwipe';
import TaskDetailSheet from '@/components/board/TaskDetailSheet';
import { EditScopeDialog } from '@/components/board/EditScopeDialog';
import { DeleteDialog } from '@/components/ui/DeleteDialog';
import { EditTaskDialog } from '@/components/ui/EditTaskDialog';
import {
  addDays,
  cmpYmd,
  parseYmd,
  todayYmd,
  type Task,
} from '@/components/board/helpers';
import Fly from '@/components/ui/fly';
import { TaskMetaLine, type TaskMetaTag } from '@/components/ui/TaskMeta';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import {
  HOME_CARD_SURFACE,
  OPEN_GOAL_FLY,
  OPEN_GOAL_SURFACE,
  OPEN_GOAL_TITLE,
  TASK_CARD_SURFACE,
  TASK_FLY_SLOT,
} from '@/components/ui/taskSurfaces';
import { FlyValueBadge } from '@/components/ui/FlyValueBadge';
import { FilteredEmptyState } from '@/components/ui/TaskFilterBar';
import { taskFlyWorthNow } from '@/lib/flyValue';
import { markFlyEarn } from '@/lib/flyEarn';
import {
  matchesTaskFilters,
  sortTasks,
  type TaskFilters,
} from '@/lib/taskFilters';
import {
  HALF_WEEK,
  RANGE_PREFIX,
  blockKey,
  blockOf,
  daysBetween,
  fetchRange,
  type RangeResponse,
} from '@/components/home/dayRange';
import {
  startPeekGrab,
  useDayDrag,
  useDayDragValue,
  type GrabHandler,
} from '@/components/home/DayDrag';
import { hapticSelect, hapticSuccess } from '@/lib/haptics';
import { playTaskDone } from '@/lib/catchSounds';
import { useNotification } from '@/components/providers/NotificationProvider';
import { INVENTORY_KEY, INVENTORY_SUMMARY_KEY } from '@/hooks/useInventory';
import { AddTaskComposerRow } from '@/components/ui/AddTaskComposerRow';
import { SelectRowOverlay, useHomeSelection } from '@/components/home/HomeBulk';
import { HOME_CARD_RADIUS } from '@/components/ui/taskSurfaces';
import { cn } from '@/lib/utils';

const PAST_BLOCKS = 6;
const FUTURE_BLOCKS = 12;

function useBlock(today: string, block: number, enabled: boolean) {
  const { data } = useSWR<RangeResponse>(
    enabled && typeof window !== 'undefined' ? blockKey(today, block) : null,
    fetchRange,
    { revalidateOnFocus: false, keepPreviousData: true },
  );
  return { byDate: data?.byDate, payableDays: data?.payableDays ?? 0, loaded: !!data };
}

const NO_TASKS: Task[] = [];

export function useDayTasks(date: string | null): Task[] {
  const today = todayYmd();
  const { byDate } = useBlock(today, date ? blockOf(today, date) : 0, !!date);
  return (date && byDate?.[date]) || NO_TASKS;
}

export const peekFlyKey = (date: string, taskId: string) => `peek:${date}:${taskId}`;

function useRangeRefresh(enabled: boolean) {
  const { mutate } = useSWRConfig();
  useEffect(() => {
    if (!enabled) return;
    const refresh = () =>
      void mutate((key) => typeof key === 'string' && key.startsWith(RANGE_PREFIX));
    window.addEventListener('board-refresh', refresh);
    window.addEventListener('tags-updated', refresh);
    return () => {
      window.removeEventListener('board-refresh', refresh);
      window.removeEventListener('tags-updated', refresh);
    };
  }, [enabled, mutate]);
}

const SETTLE = { type: 'spring' as const, stiffness: 540, damping: 46, restDelta: 0.5, restSpeed: 8 };
const FLICK_SPEED = 320;
type Neighbour = string | null | undefined;
type Side = { date: string | null; dir: 1 | -1 };

export function stripNeighbour(from: string | null, dir: 1 | -1): Neighbour {
  const today = todayYmd();
  const next = addDays(from ?? today, dir);
  const offset = daysBetween(today, next);
  if (offset < -(PAST_BLOCKS * 7 + HALF_WEEK) || offset > FUTURE_BLOCKS * 7 + HALF_WEEK) {
    return undefined;
  }
  return next === today ? null : next;
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function DaySlider({
  target,
  todayContent,
  renderDay,
  onNavigate,
  children,
}: {
  target: string | null;
  todayContent: React.ReactNode;
  renderDay: (date: string) => React.ReactNode;
  onNavigate?: (date: string | null) => void;
  children?: React.ReactNode;
}) {
  const [shown, setShown] = useState(target);
  const [side, setSide] = useState<Side | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const previousHeight = useRef(0);
  const x = useMotionValue(0);
  const drag = useRef({ origin: 0, width: 0, dir: 0, next: undefined as Neighbour });
  const releaseVelocity = useRef(0);

  const settle = useCallback((velocity: number) => {
    if (prefersReducedMotion()) {
      x.jump(0);
      setSide(null);
      return;
    }
    animate(x, 0, {
      ...SETTLE,
      velocity: Math.max(-2400, Math.min(2400, velocity)),
      onComplete: () => setSide(null),
    });
  }, [x]);

  // Shift the origin by one page before paint. The preview becomes the
  // current page in place, including when a new swipe catches a moving page.
  useLayoutEffect(() => {
    const el = track.current;
    if (target === shown || !el) return;
    const today = todayYmd();
    const dir = cmpYmd(target ?? today, shown ?? today) > 0 ? 1 : -1;
    const width = el.clientWidth;
    previousHeight.current = el.getBoundingClientRect().height;
    const shift = x.get();
    const start = dir * shift > 0 ? 0 : shift;
    x.jump(start + dir * width);
    setSide({ date: shown, dir: dir === 1 ? -1 : 1 });
    setShown(target);
    settle(releaseVelocity.current);
    releaseVelocity.current = 0;
  }, [target, shown, settle, x]);

  useLayoutEffect(() => {
    const el = track.current;
    const from = previousHeight.current;
    previousHeight.current = 0;
    if (!el || !from || prefersReducedMotion()) return;
    const to = el.offsetHeight;
    if (Math.abs(from - to) < 2) return;
    const resize = el.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: 280, easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
    });
    return () => resize.cancel();
  }, [shown]);

  const step = (dir: 1 | -1, velocity = 0) => {
    const next = stripNeighbour(shown, dir);
    if (next === undefined || !onNavigate) return;
    releaseVelocity.current = velocity;
    hapticSelect();
    onNavigate(next);
  };

  const swipe = useDaySwipe({
    enabled: !!onNavigate,
    onLock() {
      x.stop();
      drag.current = { origin: x.get(), width: track.current?.clientWidth || 1, dir: 0, next: undefined };
    },
    onMove(dx) {
      const g = drag.current;
      const offset = g.origin + dx;
      const dir = offset < 0 ? 1 : -1;
      if (dir !== g.dir) {
        g.dir = dir;
        g.next = stripNeighbour(shown, dir);
        setSide(g.next === undefined ? null : { date: g.next, dir });
      }
      x.set(g.next === undefined
        ? offset * 0.25 / (1 + Math.abs(offset) / 400)
        : Math.min(g.width, Math.max(-g.width, offset)));
    },
    onRelease(dx, velocity, cancelled) {
      const distance = Math.abs(dx);
      const flick = distance >= 20 && Math.abs(velocity) >= FLICK_SPEED && dx * velocity > 0;
      const far = distance >= Math.min(88, drag.current.width * 0.22);
      const reversing = dx * velocity < 0 && Math.abs(velocity) > 400;
      const dir = dx < 0 ? 1 : -1;
      if (!cancelled && !reversing && (far || flick) && stripNeighbour(shown, dir) !== undefined) {
        step(dir, velocity);
      } else {
        settle(cancelled ? 0 : velocity);
      }
    },
    onStep: step,
  });

  // Keep Today mounted for its local state. Key other pages by date so
  // settling a swipe doesn't remount the list that was under the finger.
  const pages = [null, shown, side?.date].filter(
    (day, i, all): day is string | null => day !== undefined && all.indexOf(day) === i,
  );
  return (
    <div
      {...swipe}
      className="relative -mx-1.5 px-1.5 pb-16 pt-2 md:mx-0 md:min-h-[360px] md:px-0 md:pb-4 md:pt-5"
      style={onNavigate ? { touchAction: 'pan-y pinch-zoom' } : undefined}
    >
      <div className={cn(side && 'overflow-x-clip')}>
        <motion.div ref={track} className="relative" style={{ x }}>
          {pages.map((day) => (
            <div
              key={day ?? 'today'}
              data-board-day={day ?? 'today'}
              inert={day !== shown}
              aria-hidden={day !== shown || undefined}
              className={day === shown ? undefined : day === side?.date
                ? 'pointer-events-none absolute inset-x-0 top-0'
                : 'hidden'}
              style={day === side?.date ? { transform: `translateX(${side.dir * 100}%)` } : undefined}
            >
              {day === null ? todayContent : renderDay(day)}
            </div>
          ))}
        </motion.div>
      </div>
      {children}
    </div>
  );
}

function weekdayLong(d: string) {
  return parseYmd(d).toLocaleDateString('en-US', { weekday: 'long' });
}

function monthDay(d: string) {
  return parseYmd(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function PastBlockLoader({
  today,
  block,
  onData,
}: {
  today: string;
  block: number;
  onData: (byDate: Record<string, Task[]>) => void;
}) {
  const { byDate } = useBlock(today, block, true);
  useEffect(() => {
    if (byDate) onData(byDate);
  }, [byDate, onData]);
  return null;
}

export function HomeWeekStrip({
  enabled,
  selected,
  onSelect,
  className,
}: {
  enabled: boolean;
  selected: string;
  onSelect: (date: string) => void;
  className?: string;
}) {
  const today = todayYmd();
  useRangeRefresh(enabled);
  const [seenPast, setSeenPast] = useState<number[]>([]);
  const [pastData, setPastData] = useState<Record<string, Task[]>>({});
  const { byDate: currentWeek } = useBlock(today, 0, enabled);
  const dayDrag = useDayDrag();
  const dragHover = useDayDragValue((s) => s.hover);
  const dragging = useDayDragValue((s) => !!s.session);

  const dates = useMemo(() => {
    const first = -PAST_BLOCKS * 7 - HALF_WEEK;
    const last = FUTURE_BLOCKS * 7 + HALF_WEEK;
    const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
    const label = new Intl.DateTimeFormat('en-US', { dateStyle: 'full' });
    return Array.from({ length: last - first + 1 }, (_, i) => {
      const date = addDays(today, first + i);
      const parsed = parseYmd(date);
      return {
        date, block: blockOf(today, date), day: parsed.getDate(),
        weekday: weekday.format(parsed), label: label.format(parsed),
      };
    });
  }, [today]);
  const mergePast = useCallback((byDate: Record<string, Task[]>) => {
    setPastData((prev) => ({ ...prev, ...byDate }));
  }, []);

  const scroll = useRef<ReturnType<typeof animate> | null>(null);
  const origin = useRef(0);
  const index = dates.findIndex((item) => item.date === selected);
  const center = useCallback((el: HTMLDivElement, date: string, smooth: boolean, velocity = 0) => {
    const tile = el.querySelector<HTMLElement>(`[data-date="${date}"]`);
    if (!tile) return;
    scroll.current?.stop();
    const left = tile.offsetLeft + (tile.offsetWidth - el.clientWidth) / 2;
    if (!smooth || prefersReducedMotion() || Math.abs(left - el.scrollLeft) > el.clientWidth * 2) {
      el.scrollLeft = left;
      return;
    }
    scroll.current = animate(el.scrollLeft, left, {
      ...SETTLE,
      velocity: Math.max(-1200, Math.min(1200, velocity)),
      onUpdate: (value) => { el.scrollLeft = value; },
    });
  }, []);

  const select = (date?: string) => {
    if (!date || date === selected) return;
    hapticSelect();
    onSelect(date);
  };
  const swipe = useDaySwipe({
    enabled,
    mouse: true,
    onLock() {
      scroll.current?.stop();
      origin.current = swipe.ref.current!.scrollLeft;
    },
    onMove(dx) {
      swipe.ref.current!.scrollLeft = origin.current - dx;
    },
    onRelease(dx, velocity, cancelled) {
      const el = swipe.ref.current!;
      const width = el.querySelector<HTMLElement>('[data-date]')!.getBoundingClientRect().width;
      const flick = Math.abs(dx) >= 20 && Math.abs(velocity) >= FLICK_SPEED && dx * velocity > 0;
      let next = Math.round(el.scrollLeft / width);
      if (flick && next === index) next += dx < 0 ? 1 : -1;
      const date = cancelled ? selected : dates[Math.max(0, Math.min(next, dates.length - 1))].date;
      if (date === selected) center(el, selected, true, cancelled ? 0 : -velocity);
      else select(date);
    },
    onStep: (dir) => select(dates[index + dir]?.date),
  });
  const scrollerRef = swipe.ref;
  const previous = useRef<string | null>(null);
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!enabled || !el || dragging) return;
    center(el, selected, previous.current !== null);
    previous.current = selected;
    return () => scroll.current?.stop();
  }, [enabled, selected, dragging, center, scrollerRef]);

  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!enabled || !el) return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === el.clientWidth) return;
      width = el.clientWidth;
      if (previous.current) center(el, previous.current, false);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, center, scrollerRef]);

  useEffect(() => {
    if (!dayDrag) return;
    dayDrag.setStrip(enabled ? scrollerRef.current : null);
    return () => dayDrag.setStrip(null);
  }, [dayDrag, enabled, scrollerRef]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!enabled || !scroller) return;
    const io = new IntersectionObserver(
      (entries) => {
        const blocks = entries
          .filter((e) => e.isIntersecting)
          .map((e) => Number((e.target as HTMLElement).dataset.block))
          .filter((b) => b < 0);
        if (!blocks.length) return;
        setSeenPast((prev) => {
          const next = new Set(prev);
          let changed = false;
          for (const b of blocks) {
            if (!next.has(b)) {
              next.add(b);
              changed = true;
            }
          }
          return changed ? Array.from(next) : prev;
        });
      },
      { root: scroller, rootMargin: '0px 25%' },
    );
    scroller.querySelectorAll('[data-block]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [enabled, dates, scrollerRef]);

  if (!enabled) return null;

  return (
    <div className={cn('relative w-full', className)}>
      {seenPast.map((b) => (
        <PastBlockLoader key={b} today={today} block={b} onData={mergePast} />
      ))}
      <div className="rounded-[18px] bg-card/55 px-1 dark:bg-card/75">
        <div
          {...swipe}
          role="group"
          aria-label="Days"
          style={{ touchAction: 'pan-y pinch-zoom' }}
          className="relative flex cursor-grab select-none overflow-hidden py-1 active:cursor-grabbing [--visible:7] [@media(max-width:335px)]:[--visible:5] [-webkit-touch-callout:none]"
          onKeyDown={(e) => {
            const date = e.key === 'ArrowLeft' ? dates[index - 1]?.date
              : e.key === 'ArrowRight' ? dates[index + 1]?.date
              : e.key === 'Home' ? today : undefined;
            if (!date) return;
            e.preventDefault();
            select(date);
            e.currentTarget.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus({ preventScroll: true });
          }}
        >
          <div aria-hidden className="shrink-0 basis-[calc(50%-50%/var(--visible))]" />
          {dates.map(({ date, block, day, weekday, label }) => {
            const isToday = date === today;
            const isSelected = date === selected;
            const isPast = date < today;
            const list = (block === 0 ? currentWeek?.[date] : pastData[date]) ?? [];
            const allDone = isPast && list.length > 0 && list.every((t) => t.completed);
            return (
              <button
                key={date}
                type="button"
                data-date={date}
                data-block={block}
                aria-current={isToday ? 'date' : undefined}
                aria-pressed={isSelected}
                aria-label={`${label}${isToday ? ', today' : ''}${allDone ? ', all done' : ''}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => select(date)}
                className={cn(
                  'group relative flex h-[46px] shrink-0 basis-[calc(100%/var(--visible))] cursor-inherit justify-center rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                  dragging && isPast && 'opacity-40',
                )}
              >
                <span className={cn(
                  'relative flex h-full w-[calc(100%-4px)] max-w-[68px] flex-col items-center justify-center gap-1.5 rounded-[14px] motion-safe:transition-[background-color,color,transform] motion-safe:duration-150 group-active:scale-95',
                  isSelected
                    ? 'bg-primary text-primary-foreground'
                    : 'group-active:bg-primary/10 [@media(hover:hover)]:group-hover:bg-primary/10',
                  !isSelected && isToday && 'bg-primary/10 font-bold text-primary ring-1 ring-inset ring-primary/35 dark:ring-primary',
                  !isSelected && !isToday && (isPast ? 'text-muted-foreground' : 'text-foreground'),
                  dragHover === date && 'scale-105 bg-primary/20 ring-2 ring-primary',
                )}>
                  <span className={cn(
                    'text-[10px] font-bold uppercase leading-none tracking-[0.05em]',
                    !isSelected && !isToday && 'text-muted-foreground',
                  )}>{weekday}</span>
                  <span className="text-base font-bold leading-none tabular-nums">{day}</span>
                  {allDone && (
                    <Check
                      aria-hidden
                      strokeWidth={4}
                      className="absolute -bottom-1 h-3.5 w-3.5 rounded-full border-2 border-[hsl(var(--card-raised))] bg-primary text-primary-foreground"
                    />
                  )}
                </span>
              </button>
            );
          })}
          <div aria-hidden className="shrink-0 basis-[calc(50%-50%/var(--visible))]" />
        </div>
      </div>
      <span className="sr-only" aria-live="polite" aria-atomic="true">{dates[index]?.label}</span>
    </div>
  );
}

const SHIFT_EASE = 'transform 200ms cubic-bezier(0.25, 1, 0.5, 1)';
const COLLAPSE_EASE =
  'grid-template-rows 240ms cubic-bezier(0.25, 1, 0.5, 1), opacity 160ms ease-out';
const DROP_SLOT =
  'rounded-[18px] border-2 border-dashed border-primary/35 bg-primary/[0.06]';


type PeekFly = {
  ref: (el: HTMLElement | null) => void;
  onCatch: () => void;
};

function PeekCardBody({
  task,
  onOpen,
  tags,
  lift,
  groupCount,
  onToggle,
  fly,
}: {
  task: Task;
  tags: TaskMetaTag[];
  lift?: boolean;
  groupCount?: number;
  onOpen?: () => void;
  onToggle?: () => void;
  fly?: PeekFly;
}) {
  const done = !!task.completed;
  const selecting = useHomeSelection()?.active && !lift;
  return (
    <div
      data-task-card
      inert={selecting}
      data-drag-lift={lift ? '' : undefined}
      data-tilt={lift ? '' : undefined}
      className={cn(
        'relative flex items-center gap-3 narrow:gap-2 py-[15px] pl-3.5 pr-2.5 md:pl-4 md:pr-3',
        done ? TASK_CARD_SURFACE : OPEN_GOAL_SURFACE,
        groupCount && 'py-3 md:py-3.5',
        selecting && (done ? 'opacity-50' : '[&>[data-fly-slot]]:invisible [&>[data-arrival-slot]]:invisible'),
      )}
    >
      {onOpen && (
        <button
          type="button"
          aria-label={`Open task: ${task.text}`}
          aria-haspopup="dialog"
          className="absolute inset-0 rounded-[inherit] focus-visible:ring-2 focus-visible:ring-primary"
          onClick={onOpen}
        />
      )}
      <GoalArt text={task.text} taskRow />
      <span className="pointer-events-none min-w-0 flex-1">
        <span className={done
          ? 'line-clamp-2 break-words text-base font-semibold leading-snug text-muted-foreground line-through decoration-muted-foreground/40'
          : OPEN_GOAL_TITLE}>
          {task.text}
        </span>
        <TaskMetaLine
          tags={tags}
          startTime={task.startTime}
          endTime={task.endTime}
          isDone={done}
          fromCalendar={!!task.calendarEventId}
          streak={done ? 0 : task.streak ?? 0}
        />
      </span>
      {groupCount ? (
        <span className="grid size-11 shrink-0 place-items-center md:size-12">
          <span className="grid h-7 min-w-7 place-items-center rounded-[10px] bg-primary px-1.5 text-[14px] font-bold tabular-nums text-primary-foreground">
            {groupCount > 1 ? groupCount : <Check size={16} strokeWidth={3.5} />}
          </span>
        </span>
      ) : fly && !done ? (
        <button
          type="button"
          ref={fly.ref}
          aria-label={`Catch the fly: mark “${task.text}” done`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            fly.onCatch();
          }}
          className={cn(
            'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-12 md:w-12',
            OPEN_GOAL_FLY,
          )}
          data-fly-slot
        >
          <Fly size={40} y={-3} x={0} interactive={false} />
          <FlyValueBadge value={taskFlyWorthNow({ checklist: task.checklist })} />
        </button>
      ) : onToggle ? (
        <button
          type="button"
          data-arrival-slot
          aria-pressed={done}
          aria-label={done ? `Mark “${task.text}” not done` : `Mark “${task.text}” done`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className={cn(
            'grid h-11 w-11 shrink-0 place-items-center rounded-full transition-[transform,background-color,color,border-color] duration-150 ease-out active:scale-[0.9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-12 md:w-12',
            done
              ? 'bg-primary/[0.1] text-primary dark:bg-primary/[0.14]'
              : 'border-2 border-foreground/[0.14] text-foreground/25 dark:border-input dark:text-muted-foreground [@media(hover:hover)]:hover:border-primary/60 [@media(hover:hover)]:hover:text-primary',
          )}
        >
          <Check className="h-5 w-5" strokeWidth={3.5} />
        </button>
      ) : done ? (
        <span
          aria-label="Done"
          className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/[0.1] text-primary dark:bg-primary/[0.14] md:h-12 md:w-12"
        >
          <Check className="h-5 w-5" strokeWidth={3.5} />
        </span>
      ) : (
        <span
          aria-hidden
          data-arrival-slot
          className={cn(
            'pointer-events-none relative flex h-11 w-11 shrink-0 items-center justify-center opacity-55 grayscale md:h-12 md:w-12',
            TASK_FLY_SLOT,
          )}
        >
          <Fly size={40} y={-3} x={0} paused interactive={false} />
        </span>
      )}
    </div>
  );
}

function PeekTaskCard({
  task,
  onOpen,
  tags,
  shift,
  hole,
  moving,
  onGrab,
  onGroupGrab,
  collapsed,
  onToggle,
  fly,
}: {
  task: Task;
  tags: TaskMetaTag[];
  shift: number;
  onOpen?: () => void;
  hole: boolean;
  moving: boolean;
  onGrab?: GrabHandler;
  onGroupGrab?: GrabHandler;
  collapsed?: boolean;
  onToggle?: () => void;
  fly?: PeekFly;
}) {
  const grabbedRef = useRef(false);
  return (
    <li
      data-peek-row
      data-task-id={task.id}
      data-open={task.completed ? undefined : 'true'}
      data-source={hole ? 'true' : undefined}
      onPointerDown={(e) => {
        grabbedRef.current = false;
        if (onGrab) startPeekGrab(e, (x, y, el) => {
          grabbedRef.current = true;
          onGrab(x, y, el);
        }, { mouseNeedsMove: true });
      }}
      onContextMenu={onGrab ? (e) => e.preventDefault() : undefined}
      onDragStart={(e) => e.preventDefault()}
      className={cn(
        'grid',
        collapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]',
        onGrab && 'cursor-grab select-none [-webkit-touch-callout:none]',
        hole && 'opacity-0',
      )}
      style={{
        transform: shift ? `translate3d(0, ${shift}px, 0)` : undefined,
        transition: moving ? `${SHIFT_EASE}, ${COLLAPSE_EASE}` : undefined,
      }}
    >
      <div className={cn('relative min-h-0 pb-3', collapsed && 'overflow-hidden')}>
      <PeekCardBody task={task} tags={tags} onToggle={onToggle} fly={fly}
        onOpen={onOpen && (() => { if (!grabbedRef.current) onOpen(); })} />
      <SelectRowOverlay
        task={task}
        radius={HOME_CARD_RADIUS}
        onGrabStart={
          onGroupGrab
            ? (e) => {
                grabbedRef.current = false;
                startPeekGrab(
                  e,
                  (x, y, el) => {
                    grabbedRef.current = true;
                    onGroupGrab(x, y, el);
                  },
                  { mouseNeedsMove: true, touchMs: 260 },
                );
              }
            : undefined
        }
        suppressClick={() => {
          const grabbed = grabbedRef.current;
          grabbedRef.current = false;
          return grabbed;
        }}
      />
      </div>
    </li>
  );
}

export function DayDragGhost() {
  const dayDrag = useDayDrag();
  const session = useDayDragValue((s) => (s.session?.source === 'peek' ? s.session : null));
  if (!dayDrag || !session || typeof document === 'undefined') return null;
  return createPortal(
    <div
      ref={dayDrag.setGhost}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[70]"
      style={{ width: session.width }}
    >
      <div className="relative pb-3">
        {session.group?.length ? (
          <div
            className={cn('absolute inset-x-3 bottom-0.5 top-3', TASK_CARD_SURFACE)}
          />
        ) : null}
        <PeekCardBody
          task={session.task}
          tags={session.tags}
          lift
          groupCount={session.group ? session.group.length + 1 : undefined}
        />
      </div>
    </div>,
    document.body,
  );
}

export function DayPeek({
  date,
  onDuplicate,
  tags,
  onBackToToday,
  onAdd,
  filters,
  onClearFilters,
  actions,
  registerFly,
  catchFly,
  className,
}: {
  date: string;
  tags?: TaskMetaTag[];
  onBackToToday: () => void;
  onDuplicate?: (id: string, when: 'today' | 'tomorrow') => Promise<void>;
  onAdd?: (date: string) => void;
  filters?: TaskFilters;
  onClearFilters?: () => void;
  actions?: React.ReactNode;
  registerFly?: (key: string, el: HTMLElement | null) => void;
  catchFly?: (key: string, onPersist: () => Promise<void>) => void;
  className?: string;
}) {
  const today = todayYmd();
  const { byDate, payableDays, loaded } = useBlock(today, blockOf(today, date), true);
  const dayDrag = useDayDrag();
  const session = useDayDragValue((s) => s.session);
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !dayDrag) return;
    // Register before the finger lands. Adding a listener only after the
    // long press can let native scrolling cancel the first vertical move.
    const holdScroll = (event: TouchEvent) => {
      if (event.cancelable && dayDrag.store.get().session?.source === 'peek') event.preventDefault();
    };
    section.addEventListener('touchmove', holdScroll, { passive: false });
    return () => section.removeEventListener('touchmove', holdScroll);
  }, [dayDrag]);
  const targetIndex = useDayDragValue((s) => (s.target?.date === date ? s.target.index : null));
  const isPast = cmpYmd(date, today) < 0;
  const { mutate } = useSWRConfig();
  const { showNotification } = useNotification();
  const pendingRef = useRef(new Set<string>());

  const paysFlies = isPast && daysBetween(date, today) <= payableDays;
  const sel = useHomeSelection();
  const groupIds = session?.group && session.from === date ? session.group.map((t) => t.id) : null;

  const togglePast = async (task: Task, caught = false) => {
    if (pendingRef.current.has(task.id)) return;
    pendingRef.current.add(task.id);
    const next = !task.completed;
    if (!caught) {
      if (next) {
        hapticSuccess();
        playTaskDone();
      }
      else hapticSelect();
    }
    const key = blockKey(today, blockOf(today, date));
    const setDone = (value: boolean) =>
      mutate(
        key,
        (cur?: RangeResponse) =>
          cur?.byDate
            ? {
                ...cur,
                byDate: {
                  ...cur.byDate,
                  [date]: (cur.byDate[date] ?? []).map((t) =>
                    t.id === task.id ? { ...t, completed: value } : t,
                  ),
                },
              }
            : cur,
        { revalidate: false },
      );
    void setDone(next);
    try {
      const res = await fetch('/api/tasks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          taskId: task.id,
          completed: next,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        flyStatus?: { balance?: number };
      };
      if (!res.ok || !json.ok) throw new Error('toggle failed');
      const balance = json.flyStatus?.balance;
      if (typeof balance === 'number') {
        if (next) markFlyEarn();
        const patchFlies = (cur: any) =>
          cur?.wardrobe && cur.wardrobe.flies !== balance
            ? { ...cur, wardrobe: { ...cur.wardrobe, flies: balance } }
            : cur;
        void mutate(INVENTORY_KEY, patchFlies, { revalidate: false });
        void mutate(INVENTORY_SUMMARY_KEY, patchFlies, { revalidate: false });
      }
      window.dispatchEvent(new Event('board-refresh'));
    } catch {
      void setDone(!next);
      showNotification(next ? 'Couldn’t mark that done. Try again.' : 'Couldn’t undo that. Try again.');
    } finally {
      pendingRef.current.delete(task.id);
    }
  };
  const isTomorrow = date === addDays(today, 1);
  const allItems = byDate?.[date] ?? NO_TASKS;
  const [detailId, setDetailId] = useState<string | null>(null);
  const detail = allItems.find(item => item.id === detailId) ?? null;
  const refreshBoard = () => window.dispatchEvent(new Event('board-refresh'));
  const [action, setAction] = useState<{ kind: 'edit' | 'delete'; task: Task } | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingName, setPendingName] = useState<string | null>(null);
  const closeAction = () => {
    if (saving) return;
    setPendingName(null);
    setAction(null);
  };
  const saveAction = async (update: { text: string; scope?: 'one' | 'all' } | { deleteSeries: boolean }) => {
    if (!action || saving) return;
    const { task } = action;
    const editing = 'text' in update;
    setSaving(true);
    try {
      const res = await fetch('/api/tasks', {
        method: editing ? 'PUT' : 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: task.id, date,
          ...update,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      if (!res.ok || !(await res.json()).ok) throw new Error();
      void mutate(blockKey(today, blockOf(today, date)), (cur?: RangeResponse) => {
        if (!cur?.byDate?.[date]) return cur;
        const items = cur.byDate[date];
        const next = editing
          ? items.map(item => item.id === task.id ? { ...item, text: update.text } : item)
          : items.filter(item => item.id !== task.id);
        return { ...cur, byDate: { ...cur.byDate, [date]: next } };
      }, { revalidate: false });
      setPendingName(null);
      setAction(null);
      refreshBoard();
    } catch {
      showNotification(editing ? 'Couldn’t rename that task. Try again.' : 'Couldn’t delete that task. Try again.');
    } finally {
      setSaving(false);
    }
  };
  const lensOn =
    !!filters &&
    (filters.tags.length > 0 ||
      filters.views.length > 0 ||
      filters.search.trim().length > 0 ||
      filters.sort !== 'manual');
  const tagOrder = useMemo(() => (tags ?? []).map((t) => t.id), [tags]);
  const list = useMemo(() => {
    const shown = filters
      ? sortTasks(
          allItems.filter((t) => matchesTaskFilters(t, { ...filters, showCompleted: true })),
          filters.sort,
          tagOrder,
        )
      : allItems;
    return [...shown].sort((a, b) => Number(!!a.completed) - Number(!!b.completed));
  }, [allItems, filters, tagOrder]);
  const hiddenByFilters = allItems.length - list.length;
  const open = list.filter((t) => !t.completed).length;
  const tagById = useMemo(() => new Map((tags ?? []).map((t) => [t.id, t])), [tags]);
  const dayName = isTomorrow ? 'Tomorrow' : date === addDays(today, -1) ? 'Yesterday' : weekdayLong(date);
  const summary =
    !loaded || list.length === 0
      ? monthDay(date)
      : isPast
        ? `${monthDay(date)} · ${list.length - open}/${list.length} done`
        : `${monthDay(date)} · ${open} ${open === 1 ? 'task' : 'tasks'}`;

  const isSourceDay = !!session && session.source === 'peek' && session.from === date;
  const landed =
    !!session &&
    (isSourceDay
      ? list.filter((t) => !t.completed).findIndex((t) => t.id === session.task.id) !==
        session.fromIndex
      : list.some((t) => t.id === session.task.id));
  const gap = session?.height ?? 0;
  const shiftFor = (i: number, task: Task) => {
    if (!session || targetIndex === null || landed) return 0;
    if (!isSourceDay) return i >= targetIndex ? gap : 0;
    if (task.id === session.task.id) return 0;
    const from = session.fromIndex;
    const j = i < from ? i : i - 1;
    if (i < from && j >= targetIndex) return gap;
    if (i > from && j < targetIndex) return -gap;
    return 0;
  };


  return (
    <section
      ref={sectionRef}
      aria-label={`${dayName} tasks`}
      className={cn(
        'px-1.5 md:px-4',
        className,
      )}
    >
      <div className="mb-2 flex min-h-11 items-center justify-between gap-2 pl-3.5 pr-0.5 md:pl-4 md:pr-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
          <h2 className="text-[19px] font-black tracking-tight text-foreground">{dayName}</h2>
          <span className="text-[13px] font-bold tabular-nums text-muted-foreground">{summary}</span>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              onBackToToday();
            }}
            aria-label="Back to today"
            className="flex h-11 shrink-0 items-center gap-1 rounded-full px-2 text-[13px] font-black text-primary transition-transform duration-150 ease-out active:scale-[0.96] [@media(hover:hover)]:hover:bg-primary/10"
          >
            <CalendarDays aria-hidden size={16} strokeWidth={2.5} />
            Today
          </button>
          {actions}
        </div>
      </div>

      {!loaded ? (
        <ul className="flex flex-col" aria-hidden>
          {[0, 1, 2].map((i) => (
            <li key={i} className="pb-3">
              <div className={cn('h-[74px] animate-pulse', TASK_CARD_SURFACE)} />
            </li>
          ))}
        </ul>
      ) : list.length === 0 && hiddenByFilters > 0 && onClearFilters ? (
        <FilteredEmptyState hidden={hiddenByFilters} onClearAll={onClearFilters} />
      ) : list.length === 0 ? (
        targetIndex !== null ? (
          <div className="pb-3">
            <div data-day-drop-slot={date} className={DROP_SLOT} style={{ height: gap - 12 }} />
          </div>
        ) : (
          <div className={cn('px-5 py-6 text-center', HOME_CARD_SURFACE)}>
            <p className="text-[15px] font-black text-foreground">
              {isPast ? 'Nothing was planned' : 'Nothing planned yet'}
            </p>
            <p className="mt-1 text-[13px] font-semibold text-muted-foreground">
              {isPast ? 'A quiet day.' : `${dayName} is wide open.`}
            </p>
          </div>
        )
      ) : (
        <ul
          data-day-list={date}
          className="relative flex flex-col"
          style={{ paddingBottom: !isSourceDay && !landed && targetIndex !== null ? gap : undefined }}
        >
          {list.map((task, i) => {
            const cardTags = (task.tags ?? [])
              .map((id) => tagById.get(id))
              .filter((t): t is TaskMetaTag => !!t);
            return (
              <PeekTaskCard
                key={task.id}
                task={task}
                // Keep the pressed button mounted so the browser continues
                // delivering touch moves to this list after a long press.
                onOpen={!sel?.active ? () => {
                  if (dayDrag?.store.get().session) return;
                  hapticSelect();
                  setDetailId(task.id);
                } : undefined}
                tags={cardTags}
                shift={shiftFor(i, task)}
                hole={isSourceDay && !landed && task.id === session?.task.id}
                collapsed={
                  !!groupIds && (task.id === session?.task.id || groupIds.indexOf(task.id) !== -1)
                }
                onGroupGrab={
                  dayDrag && sel?.active && !session && !task.completed
                    ? (x, y, el) => {
                        const r = el.getBoundingClientRect();
                        const group = list.filter(
                          (t) => t.id !== task.id && !t.completed && sel.isSelected(t.id),
                        );
                        dayDrag.grab({
                          task,
                          from: date,
                          fromIndex: i,
                          tags: cardTags,
                          x,
                          y,
                          rect: { left: r.left, top: r.top, width: r.width, height: r.height },
                          group,
                          onDrop: sel.exit,
                        });
                      }
                    : undefined
                }
                moving={!!session && !landed}
                onToggle={isPast && !session ? () => void togglePast(task) : undefined}
                fly={
                  paysFlies && !session && catchFly && registerFly
                    ? {
                        ref: (el) => registerFly(peekFlyKey(date, task.id), el),
                        onCatch: () => {
                          if (pendingRef.current.has(task.id)) return;
                          catchFly(peekFlyKey(date, task.id), () => togglePast(task, true));
                        },
                      }
                    : undefined
                }
                onGrab={
                  dayDrag && !sel?.active && !session && !task.completed && !lensOn
                    ? (x, y, el) => {
                        const r = el.getBoundingClientRect();
                        dayDrag.grab({
                          task,
                          from: date,
                          fromIndex: i,
                          tags: cardTags,
                          x,
                          y,
                          rect: { left: r.left, top: r.top, width: r.width, height: r.height },
                        });
                      }
                    : undefined
                }
              />
            );
          })}
        </ul>
      )}

      <TaskDetailSheet
          open={!!detail}
          onOpenChange={open => { if (!open) setDetailId(null); }}
          task={detail}
          tags={tags?.map(tag => ({ ...tag, color: tag.color ?? 'currentColor' }))}
          isCompleted={!!detail?.completed}
          isWeekly={detail?.type === 'weekly'}
          isPast={isPast}
          monthlyAnchorYmd={date}
          onEdit={detail ? () => setAction({ kind: 'edit', task: detail }) : undefined}
          onDelete={detail ? () => setAction({ kind: 'delete', task: detail }) : undefined}
          onComplete={isPast && detail ? () => void togglePast(detail) : undefined}
          onDuplicate={onDuplicate && detailId ? when => void onDuplicate(detailId, when).then(refreshBoard) : undefined}
          onUpdateDetails={async details => {
            if (!detailId) return;
            try {
              const res = await fetch('/api/tasks', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  taskId: detailId, date, details,
                  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                }),
              });
              if (!res.ok) throw new Error();
              refreshBoard();
            } catch {
              showNotification('Couldn’t save task details. Try again.');
            }
          }}
      />
      <EditTaskDialog
        open={action?.kind === 'edit' && pendingName === null}
        initialText={action?.task.text ?? ''}
        title={action?.task.type === 'weekly' ? 'Rename repeating task' : 'Edit task'}
        busy={saving}
        onClose={closeAction}
        onSave={text => action?.task.repeatGroupId ? setPendingName(text) : saveAction({ text })}
      />
      <EditScopeDialog
        open={pendingName !== null}
        onClose={closeAction}
        onChoose={scope => { if (pendingName) void saveAction({ text: pendingName, scope }); }}
      />
      <DeleteDialog
        open={action?.kind === 'delete'}
        variant={action?.task.type === 'weekly' && !isPast ? 'weekly' : 'regular'}
        itemLabel={action?.task.text}
        dayLabel={monthDay(date)}
        repeatMode={action?.task.repeatMode}
        busy={saving}
        onClose={closeAction}
        onDeleteToday={() => void saveAction({ deleteSeries: false })}
        onDeleteAll={() => void saveAction({ deleteSeries: true })}
      />
      {onAdd && !sel?.active && !isPast && loaded && (
        <div className={cn(list.length === 0 && 'mt-3')}>
          <AddTaskComposerRow
            hint={false}
            disabled={!!session}
            onClick={() => {
              hapticSelect();
              onAdd(date);
            }}
          />
        </div>
      )}
    </section>
  );
}
