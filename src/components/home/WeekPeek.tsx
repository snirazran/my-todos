'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useSWR, { useSWRConfig } from 'swr';
import { Check } from 'lucide-react';
import {
  addDays,
  cmpYmd,
  parseYmd,
  todayYmd,
  type Task,
} from '@/components/board/helpers';
import Fly from '@/components/ui/fly';
import { TaskMetaLine, type TaskMetaTag } from '@/components/ui/TaskMeta';
import {
  HOME_CARD_SURFACE,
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

const PUSH = { duration: 380, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };

function currentShiftPx(el: HTMLElement | null) {
  if (!el) return 0;
  const t = getComputedStyle(el).transform;
  if (!t || t === 'none') return 0;
  return new DOMMatrixReadOnly(t).m41;
}

type Leaving = { id: number; date: string | null; dir: number; fromPx: number; fromH: number };
type Preview = { date: string | null; dir: 1 | -1 };
type Neighbour = string | null | undefined;
type Swipe = {
  id: number;
  sx: number;
  sy: number;
  locked: boolean;
  shift: number;
  lastX: number;
  lastT: number;
  v: number;
  dir: 0 | 1 | -1;
  to: Neighbour;
  width: number;
};

const SWIPE_LOCK_PX = 10;
const SWIPE_COMMIT_RATIO = 0.25;
const SWIPE_FLICK_PX_MS = 0.35;
const SWIPE_FLICK_MIN_PX = 24;
const WHEEL_STEP = 50;
const WHEEL_IDLE_MS = 220;
const SNAP_BACK = { duration: 300, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };
const SWIPE_BLOCKERS =
  '[data-card-swipe], input, textarea, select, [contenteditable="true"], [data-no-day-swipe]';

export function stripNeighbour(from: string | null, dir: 1 | -1): Neighbour {
  const today = todayYmd();
  const next = addDays(from ?? today, dir);
  const offset = daysBetween(today, next);
  if (offset < -(PAST_BLOCKS * 7 + HALF_WEEK) || offset > FUTURE_BLOCKS * 7 + HALF_WEEK) {
    return undefined;
  }
  return next === today ? null : next;
}

function swipeBlockedAt(target: EventTarget | null, root: HTMLElement) {
  let el = target instanceof Element ? target : null;
  while (el && el !== root) {
    if (el.matches(SWIPE_BLOCKERS)) return true;
    if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 1) {
      const overflow = getComputedStyle(el).overflowX;
      if (overflow === 'auto' || overflow === 'scroll') return true;
    }
    el = el.parentElement;
  }
  return false;
}

function rubberBand(dx: number) {
  return (dx * 0.25) / (1 + Math.abs(dx) / 400);
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function DaySlider({
  target,
  todayContent,
  renderDay,
  onNavigate,
}: {
  target: string | null;
  todayContent: React.ReactNode;
  renderDay: (date: string) => React.ReactNode;
  onNavigate?: (date: string | null) => void;
}) {
  const [shown, setShown] = useState<string | null>(target);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const leavingRef = useRef(leaving);
  leavingRef.current = leaving;
  const onNavigateRef = useRef(onNavigate);
  onNavigateRef.current = onNavigate;
  const leaveRef = useRef<HTMLDivElement>(null);
  const dayRef = useRef<HTMLDivElement>(null);
  const todayRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const swipe = useRef<Swipe | null>(null);
  const suppressClick = useRef(false);
  const dayDrag = useDayDrag();

  const slideTo = useCallback((to: string | null, fromPx: number) => {
    const from = shownRef.current;
    if (to === from) return;
    if (prefersReducedMotion()) {
      setLeaving(null);
      setShown(to);
      return;
    }
    const today = todayYmd();
    const dir = cmpYmd(to ?? today, from ?? today) >= 0 ? 1 : -1;
    const fromH = boxRef.current?.getBoundingClientRect().height ?? 0;
    seq.current += 1;
    setLeaving({ id: seq.current, date: from, dir, fromPx, fromH });
    setShown(to);
  }, []);

  useEffect(() => {
    if (target === shownRef.current) return;
    slideTo(target, currentShiftPx(shownRef.current ? dayRef.current : todayRef.current));
  }, [target, slideTo]);

  const currentEl = () => (shownRef.current ? dayRef.current : todayRef.current);
  const previewEl = (to: Neighbour) =>
    to === undefined ? null : to === null ? todayRef.current : previewRef.current;

  const place = (s: Swipe) => {
    const cur = currentEl();
    if (cur) cur.style.transform = `translate3d(${s.shift}px,0,0)`;
    const next = previewEl(s.to);
    if (next && next !== cur) {
      next.style.transform = `translate3d(calc(${s.dir * 100}% + ${s.shift}px),0,0)`;
    }
  };

  useLayoutEffect(() => {
    const s = swipe.current;
    if (s?.locked) place(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview]);

  const clearShift = (s: Swipe) => {
    const cur = currentEl();
    if (cur) cur.style.transform = '';
    const next = previewEl(s.to);
    if (next) next.style.transform = '';
  };

  const snapBack = (s: Swipe) => {
    const cur = currentEl();
    const next = previewEl(s.to);
    const finish = () => {
      if (swipe.current?.locked) return;
      clearShift(s);
      setPreview(null);
    };
    if (!cur || prefersReducedMotion()) {
      finish();
      return;
    }
    const anim = cur.animate(
      [{ transform: `translate3d(${s.shift}px,0,0)` }, { transform: 'translate3d(0,0,0)' }],
      SNAP_BACK,
    );
    cur.style.transform = '';
    if (next && next !== cur) {
      next.animate(
        [
          { transform: `translate3d(calc(${s.dir * 100}% + ${s.shift}px),0,0)` },
          { transform: `translate3d(${s.dir * 100}%,0,0)` },
        ],
        SNAP_BACK,
      );
      next.style.transform = `translate3d(${s.dir * 100}%,0,0)`;
    }
    anim.onfinish = finish;
  };

  const commit = (s: Swipe) => {
    const to = s.to as string | null;
    hapticSelect();
    if (prefersReducedMotion()) clearShift(s);
    slideTo(to, s.shift);
    setPreview(null);
    onNavigateRef.current?.(to);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    suppressClick.current = false;
    if (!onNavigateRef.current || e.pointerType === 'mouse' || !e.isPrimary) return;
    if (leavingRef.current || swipeBlockedAt(e.target, e.currentTarget)) return;
    swipe.current = {
      id: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      locked: false,
      shift: 0,
      lastX: e.clientX,
      lastT: e.timeStamp,
      v: 0,
      dir: 0,
      to: undefined,
      width: e.currentTarget.getBoundingClientRect().width || 1,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.sx;
    const dy = e.clientY - s.sy;
    const grabbed = !!dayDrag?.store.get().session;
    if (!s.locked) {
      if (Math.abs(dx) < SWIPE_LOCK_PX && Math.abs(dy) < SWIPE_LOCK_PX) return;
      if (grabbed || Math.abs(dx) <= Math.abs(dy) * 1.2) {
        swipe.current = null;
        return;
      }
      s.locked = true;
      currentEl()?.getAnimations().forEach((a) => a.cancel());
      previewRef.current?.getAnimations().forEach((a) => a.cancel());
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    } else if (grabbed) {
      swipe.current = null;
      snapBack(s);
      return;
    }
    const dt = e.timeStamp - s.lastT;
    if (dt > 0) s.v = 0.8 * ((e.clientX - s.lastX) / dt) + 0.2 * s.v;
    s.lastX = e.clientX;
    s.lastT = e.timeStamp;
    const dir = dx < 0 ? 1 : -1;
    if (dir !== s.dir) {
      const old = previewEl(s.to);
      if (old && old !== currentEl()) {
        old.getAnimations().forEach((a) => a.cancel());
        old.style.transform = '';
      }
      s.dir = dir;
      s.to = stripNeighbour(shownRef.current, dir);
      setPreview(s.to === undefined ? null : { date: s.to, dir });
    }
    s.shift = s.to === undefined ? rubberBand(dx) : dx;
    place(s);
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    swipe.current = null;
    if (!s.locked) return;
    suppressClick.current = true;
    const toward = s.shift !== 0 && Math.sign(s.shift) === -s.dir;
    const far = Math.abs(s.shift) > s.width * SWIPE_COMMIT_RATIO;
    const flick =
      Math.abs(s.v) > SWIPE_FLICK_PX_MS &&
      Math.sign(s.v) === -s.dir &&
      Math.abs(s.shift) > SWIPE_FLICK_MIN_PX;
    if (e.type === 'pointerup' && s.to !== undefined && toward && (far || flick)) commit(s);
    else snapBack(s);
  };

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const wheel = { acc: 0, last: 0, locked: false };
    const onWheel = (e: WheelEvent) => {
      if (!onNavigateRef.current || e.ctrlKey) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      if (swipeBlockedAt(e.target, box)) return;
      e.preventDefault();
      const now = performance.now();
      if (now - wheel.last > WHEEL_IDLE_MS) {
        wheel.acc = 0;
        wheel.locked = false;
      }
      wheel.last = now;
      if (wheel.locked) return;
      wheel.acc += e.deltaX;
      if (Math.abs(wheel.acc) < WHEEL_STEP) return;
      wheel.locked = true;
      const to = stripNeighbour(shownRef.current, wheel.acc > 0 ? 1 : -1);
      if (to === undefined) return;
      hapticSelect();
      onNavigateRef.current(to);
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, []);

  useLayoutEffect(() => {
    if (!leaving) return;
    const enterEl = shown ? dayRef.current : todayRef.current;
    const leaveEl = leaving.date ? leaveRef.current : todayRef.current;
    if (!enterEl || !leaveEl) {
      setLeaving(null);
      return;
    }
    enterEl.getAnimations().forEach((a) => a.cancel());
    leaveEl.getAnimations().forEach((a) => a.cancel());
    enterEl.style.transform = '';
    leaveEl.style.transform = '';
    const box = boxRef.current;
    if (box) {
      box.getAnimations().forEach((a) => a.cancel());
      const toH = box.getBoundingClientRect().height;
      if (leaving.fromH && Math.abs(toH - leaving.fromH) > 1) {
        box.animate([{ height: `${leaving.fromH}px` }, { height: `${toH}px` }], PUSH);
      }
    }
    const width = enterEl.getBoundingClientRect().width || 1;
    const fromPct = (leaving.fromPx / width) * 100;
    leaveEl.animate(
      [
        { transform: `translate3d(${fromPct}%,0,0)` },
        { transform: `translate3d(${-leaving.dir * 100}%,0,0)` },
      ],
      { ...PUSH, fill: 'forwards' },
    );
    const enter = enterEl.animate(
      [
        { transform: `translate3d(${leaving.dir * 100 + fromPct}%,0,0)` },
        { transform: 'translate3d(0,0,0)' },
      ],
      PUSH,
    );
    const id = leaving.id;
    enter.onfinish = () => {
      setLeaving((cur) => (cur && cur.id === id ? null : cur));
    };
  }, [leaving, shown]);

  useEffect(() => {
    if (leaving) return;
    todayRef.current?.getAnimations().forEach((a) => a.cancel());
  }, [leaving]);

  const todayIsLeaving = !!leaving && leaving.date === null;
  const todayIsPreview = !!shown && preview?.date === null;
  const todayAside = todayIsLeaving || todayIsPreview;

  return (
    <div
      ref={boxRef}
      className={cn('relative', (leaving || preview) && 'overflow-clip')}
      style={onNavigate ? { touchAction: 'pan-y' } : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClickCapture={(e) => {
        if (!suppressClick.current) return;
        suppressClick.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {leaving && leaving.date && (
        <div
          key={`leave-${leaving.id}`}
          ref={leaveRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0"
        >
          {renderDay(leaving.date)}
        </div>
      )}
      {preview && preview.date !== null && (
        <div
          key={`preview-${preview.date}`}
          ref={previewRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0"
          style={{ transform: `translate3d(${preview.dir * 100}%,0,0)` }}
        >
          {renderDay(preview.date)}
        </div>
      )}
      {shown && (
        <div key={`day-${shown}`} ref={dayRef}>
          {renderDay(shown)}
        </div>
      )}
      <div
        ref={todayRef}
        aria-hidden={todayAside || undefined}
        className={cn(
          todayAside && 'pointer-events-none absolute inset-x-0 top-0',
          shown && !todayAside && 'hidden',
        )}
      >
        {todayContent}
      </div>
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

const TILE_BASE =
  'relative flex h-[54px] shrink-0 snap-start flex-col items-center justify-center gap-[6px] rounded-[15px] outline-none transition-[transform,box-shadow,background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--board-list))] active:translate-y-[2px]';
const TILE_RAISED =
  'bg-[hsl(var(--card-raised))] shadow-[0_0_0_1px_rgba(15,23,42,0.04),0_3px_0_0_rgba(15,23,42,0.08)] active:shadow-[0_0_0_1px_rgba(15,23,42,0.04),0_1px_0_0_rgba(15,23,42,0.08)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_3px_0_0_rgba(0,0,0,0.4)] dark:active:shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_1px_0_0_rgba(0,0,0,0.4)]';
const TILE_WIDTH = { width: 'max(48px, calc((100% - 7 * 6px) / 7.5))' };
const SELECTED_INK = 'color 160ms ease-out 110ms';

export function HomeWeekStrip({
  enabled,
  selected,
  onSelect,
  todayOpenCount,
  className,
}: {
  enabled: boolean;
  selected: string;
  onSelect: (date: string) => void;
  todayOpenCount: number;
  className?: string;
}) {
  const today = todayYmd();
  useRangeRefresh(enabled);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<HTMLDivElement>(null);
  const markerAt = useRef<number | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const mouse = useRef({ active: false, moved: false, x: 0, left: 0 });
  const [seenPast, setSeenPast] = useState<number[]>([]);
  const [pastData, setPastData] = useState<Record<string, Task[]>>({});
  const { byDate: currentWeek } = useBlock(today, 0, enabled);
  const dayDrag = useDayDrag();
  const dragHover = useDayDragValue((s) => s.hover);
  const dragging = useDayDragValue((s) => !!s.session);

  useEffect(() => {
    if (!dayDrag) return;
    dayDrag.setStrip(enabled ? scrollerRef.current : null);
    return () => dayDrag.setStrip(null);
  }, [dayDrag, enabled]);

  const first = addDays(today, -PAST_BLOCKS * 7 - HALF_WEEK);
  const last = addDays(today, FUTURE_BLOCKS * 7 + HALF_WEEK);
  const dates = useMemo(() => {
    const list: string[] = [];
    for (let d = first; cmpYmd(d, last) <= 0; d = addDays(d, 1)) list.push(d);
    return list;
  }, [first, last]);

  const mergePast = useMemo(
    () => (byDate: Record<string, Task[]>) => setPastData((prev) => ({ ...prev, ...byDate })),
    [],
  );

  const scrollToDay = (date: string, smooth: boolean, align: 'start' | 'center') => {
    const scroller = scrollerRef.current;
    const tile = scroller?.querySelector<HTMLElement>(`[data-date="${date}"]`);
    if (!scroller || !tile) return;
    const left =
      align === 'start'
        ? tile.offsetLeft
        : tile.offsetLeft + tile.offsetWidth / 2 - scroller.clientWidth / 2;
    scroller.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
  };

  useLayoutEffect(() => {
    if (enabled) scrollToDay(today, false, 'start');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, today]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const tile = scroller?.querySelector<HTMLElement>(`[data-date="${selected}"]`);
    if (!scroller || !tile) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (selected === today) {
      scrollToDay(today, !reduce, 'start');
      return;
    }
    const start = tile.offsetLeft;
    const end = start + tile.offsetWidth;
    if (start < scroller.scrollLeft || end > scroller.scrollLeft + scroller.clientWidth) {
      scrollToDay(selected, !reduce, 'center');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  useLayoutEffect(() => {
    const marker = markerRef.current;
    const tile = scrollerRef.current?.querySelector<HTMLElement>(`[data-date="${selected}"]`);
    if (!enabled || !marker || !tile) return;
    const x = tile.offsetLeft;
    const prev = markerAt.current;
    const from = marker.getAnimations().length ? currentShiftPx(marker) : prev;
    marker.getAnimations().forEach((a) => a.cancel());
    marker.style.width = `${tile.offsetWidth}px`;
    marker.style.transform = `translate3d(${x}px,0,0)`;
    markerAt.current = x;
    if (from === null || from === x) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    marker.animate(
      [{ transform: `translate3d(${from}px,0,0)` }, { transform: `translate3d(${x}px,0,0)` }],
      PUSH,
    );
  }, [enabled, selected]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const marker = markerRef.current;
    if (!enabled || !scroller || !marker) return;
    const ro = new ResizeObserver(() => {
      const tile = scroller.querySelector<HTMLElement>(`[data-date="${selectedRef.current}"]`);
      if (!tile || marker.getAnimations().length) return;
      marker.style.width = `${tile.offsetWidth}px`;
      marker.style.transform = `translate3d(${tile.offsetLeft}px,0,0)`;
      markerAt.current = tile.offsetLeft;
    });
    ro.observe(scroller);
    return () => ro.disconnect();
  }, [enabled]);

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
  }, [enabled, dates]);

  if (!enabled) return null;

  return (
    <div className={cn('relative w-full', className)}>
      {seenPast.map((b) => (
        <PastBlockLoader key={b} today={today} block={b} onData={mergePast} />
      ))}
      <div
        ref={scrollerRef}
        role="group"
        aria-label="Days"
        onMouseDown={(e) => {
          const el = scrollerRef.current;
          if (!el || e.button !== 0) return;
          mouse.current = { active: true, moved: false, x: e.clientX, left: el.scrollLeft };
          const onMove = (ev: MouseEvent) => {
            const m = mouse.current;
            if (!m.active) return;
            const dx = ev.clientX - m.x;
            if (!m.moved && Math.abs(dx) > 4) {
              m.moved = true;
              el.style.scrollSnapType = 'none';
            }
            if (m.moved) el.scrollLeft = m.left - dx;
          };
          const onUp = () => {
            mouse.current.active = false;
            el.style.scrollSnapType = '';
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        }}
        onClickCapture={(e) => {
          if (!mouse.current.moved) return;
          mouse.current.moved = false;
          e.preventDefault();
          e.stopPropagation();
        }}
        onDragStart={(e) => e.preventDefault()}
        className="relative -my-2 flex snap-x snap-mandatory gap-1.5 overflow-x-auto overscroll-x-contain py-2 [scrollbar-width:none] md:cursor-grab md:select-none md:active:cursor-grabbing [&::-webkit-scrollbar]:hidden"
      >
        <div
          ref={markerRef}
          aria-hidden
          className="pointer-events-none absolute left-0 top-2 z-[1] h-[54px] rounded-[15px] bg-primary shadow-[0_3px_0_0_#34631f] dark:shadow-[0_3px_0_0_#1f3d18]"
        />
        {dates.map((d) => {
          const block = blockOf(today, d);
          const isToday = d === today;
          const isSelected = d === selected;
          const isPast = cmpYmd(d, today) < 0;
          const list = (block === 0 ? currentWeek?.[d] : pastData[d]) ?? [];
          const open = isToday ? todayOpenCount : list.filter((t) => !t.completed).length;
          const allDone = isPast && list.length > 0 && open === 0;
          return (
            <button
              key={d}
              type="button"
              data-date={d}
              data-block={block}
              aria-pressed={isSelected}
              aria-label={`${weekdayLong(d)}, ${monthDay(d)}${isToday ? ', today' : ''}${allDone ? ', all done' : ''}`}
              onClick={() => {
                if (isSelected) return;
                hapticSelect();
                onSelect(d);
              }}
              style={isSelected ? { ...TILE_WIDTH, transition: SELECTED_INK } : TILE_WIDTH}
              className={cn(
                TILE_BASE,
                isSelected
                  ? 'z-[2] text-primary-foreground active:translate-y-0'
                  : isPast
                    ? allDone
                      ? 'bg-primary/[0.12] text-primary active:bg-primary/20 dark:bg-primary/20 [@media(hover:hover)]:hover:bg-primary/[0.16]'
                      : 'text-muted-foreground/70 active:bg-foreground/[0.04] [@media(hover:hover)]:hover:bg-foreground/[0.03]'
                    : cn(TILE_RAISED, isToday ? 'text-primary' : 'text-foreground'),
                dragging && isPast && 'opacity-40',
                dragHover === d &&
                  'scale-[1.08] ring-2 ring-primary ring-offset-2 ring-offset-[hsl(var(--board-list))]',
              )}
            >
              <span
                style={isSelected ? { transition: SELECTED_INK } : undefined}
                className={cn(
                  'text-[10px] font-bold uppercase leading-none tracking-[0.06em]',
                  isSelected
                    ? 'text-primary-foreground/80'
                    : isToday
                      ? 'text-primary'
                      : isPast
                        ? allDone
                          ? 'text-primary/75'
                          : 'text-muted-foreground/60'
                        : 'text-muted-foreground',
                )}
              >
                {parseYmd(d).getDate() === 1 && !isSelected
                  ? parseYmd(d).toLocaleDateString('en-US', { month: 'short' })
                  : parseYmd(d).toLocaleDateString('en-US', { weekday: 'short' })}
              </span>
              <span className="text-[18px] font-extrabold leading-none tabular-nums">
                {parseYmd(d).getDate()}
              </span>
            </button>
          );
        })}
      </div>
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
  tags,
  lift,
  onToggle,
  fly,
}: {
  task: Task;
  tags: TaskMetaTag[];
  lift?: boolean;
  onToggle?: () => void;
  fly?: PeekFly;
}) {
  const done = !!task.completed;
  return (
    <div
      data-drag-lift={lift ? '' : undefined}
      data-tilt={lift ? '' : undefined}
      className={cn(
        'relative flex items-center gap-3 py-[15px] pl-3.5 pr-2.5 md:pl-4 md:pr-3',
        TASK_CARD_SURFACE,
      )}
    >
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'line-clamp-2 break-words text-[17px] font-semibold leading-snug md:text-[17.5px]',
            done
              ? 'text-muted-foreground line-through decoration-muted-foreground/40'
              : 'text-foreground',
          )}
        >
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
      {fly && !done ? (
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
            'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 md:h-12 md:w-12',
            TASK_FLY_SLOT,
          )}
          data-fly-slot
        >
          <Fly size={40} y={-3} x={0} interactive={false} />
          <FlyValueBadge value={taskFlyWorthNow({ checklist: task.checklist })} />
        </button>
      ) : onToggle ? (
        <button
          type="button"
          aria-pressed={done}
          aria-label={done ? `Mark “${task.text}” not done` : `Mark “${task.text}” done`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className={cn(
            'grid h-11 w-11 shrink-0 place-items-center rounded-full transition-[transform,background-color,color,border-color] duration-150 ease-out active:scale-[0.9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 md:h-12 md:w-12',
            done
              ? 'bg-primary/[0.1] text-primary dark:bg-primary/[0.14]'
              : 'border-2 border-foreground/[0.14] text-foreground/25 dark:border-white/[0.16] dark:text-white/30 [@media(hover:hover)]:hover:border-primary/60 [@media(hover:hover)]:hover:text-primary',
          )}
        >
          <Check className="h-5 w-5" strokeWidth={3.5} />
        </button>
      ) : done ? (
        <span
          aria-label="Done"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/[0.1] text-primary dark:bg-primary/[0.14] md:h-12 md:w-12"
        >
          <Check className="h-5 w-5" strokeWidth={3.5} />
        </span>
      ) : (
        <span
          aria-hidden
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
      data-open={task.completed ? undefined : 'true'}
      data-source={hole ? 'true' : undefined}
      onPointerDown={onGrab ? (e) => startPeekGrab(e, onGrab) : undefined}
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
      <PeekCardBody task={task} tags={tags} onToggle={onToggle} fly={fly} />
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
        <PeekCardBody task={session.task} tags={session.tags} lift />
        {session.group?.length ? (
          <span className="absolute -right-1.5 -top-1.5 z-10 grid h-7 min-w-7 place-items-center rounded-full bg-primary px-2 text-[13px] font-black tabular-nums text-primary-foreground ring-2 ring-card dark:bg-[#447d3f] dark:text-white">
            {session.group.length + 1}
          </span>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export function DayPeek({
  date,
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
      if (next) hapticSuccess();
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
  const dayName = isTomorrow ? 'Tomorrow' : weekdayLong(date);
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
            className="flex h-9 shrink-0 items-center rounded-full px-3 text-[13px] font-black text-primary transition-transform duration-150 ease-out active:scale-[0.96] [@media(hover:hover)]:hover:bg-primary/10"
          >
            Back to today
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
                  dayDrag && !session && !task.completed && !lensOn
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

      {onAdd && !isPast && loaded && (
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
