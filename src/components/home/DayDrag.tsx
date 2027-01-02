'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useSWRConfig } from 'swr';
import {
  addDays,
  cmpYmd,
  relativeDayLabel,
  todayYmd,
  type Task,
} from '@/components/board/helpers';
import { MoveRepeatSheet, type MoveRepeatPrompt } from '@/components/board/MoveRepeatSheet';
import { blockKey, blockOf, type RangeResponse } from '@/components/home/dayRange';
import { sectionAfterDrop, slotIn, useDayCollapse, type DayPlace } from '@/components/home/daySections';
import { useNotification } from '@/components/providers/NotificationProvider';
import type { TaskMetaTag } from '@/components/ui/TaskMeta';
import { todayTasksKey, type TaskSection } from '@/hooks/useTaskData';
import { useBuddyState } from '@/hooks/useBuddyState';
import { useRivePause } from '@/hooks/useRivePause';
import { hapticImpact, hapticTick } from '@/lib/haptics';
import { beginMove } from '@/lib/pendingMoves';
import { captureListFlip, playListFlip } from '@/lib/taskEntrance';
import {
  describeRepeatMove,
  impliedGroupDays,
  planRuleMove,
  type RepeatMoveScope,
} from '@/lib/repeatMove';

export type DayDragSession = {
  task: Task;
  from: string;
  fromIndex: number;
  source: 'today' | 'peek';
  width: number;
  height: number;
  tags: TaskMetaTag[];
  group?: Task[];
  onDrop?: () => void;
  onReorderToday?: (anchor: string) => void;
};

type Target = { date: string; index: number; anchor?: string; place?: DayPlace };

export type DayDragState = {
  session: DayDragSession | null;
  hover: string | null;
  target: Target | null;
  leaving: boolean;
};

type GrabArgs = {
  task: Task;
  from: string;
  fromIndex: number;
  tags: TaskMetaTag[];
  x: number;
  y: number;
  rect: { left: number; top: number; width: number; height: number };
  group?: Task[];
  onDrop?: () => void;
  onReorderToday?: DayDragSession['onReorderToday'];
};

type Store = {
  get: () => DayDragState;
  set: (next: Partial<DayDragState>) => void;
  subscribe: (fn: () => void) => () => void;
};

type Api = {
  store: Store;
  follow: (args: GrabArgs) => void;
  grab: (args: GrabArgs) => void;
  release: () => boolean;
  cancel: () => void;
  setStrip: (el: HTMLDivElement | null) => void;
  setGhost: (el: HTMLDivElement | null) => void;
  setEdge: (el: HTMLDivElement | null) => void;
  landing: () => { left: number; top: number; tile?: boolean } | null;
  dropped: () => DroppedRow | null;
  overStrip: () => boolean;
};

export type DroppedRow = { id: string; top: number };

const EMPTY: DayDragState = { session: null, hover: null, target: null, leaving: false };
const SPRING_MS = 420;
const EDGE_PX = 40;
const EDGE_OUTSIDE_PX = 56;
const EDGE_MS = 420;
const EDGE_REPEAT_MS = 800;
const EDGE_BACK_PX = 24;
const SETTLE_MS = 230;
const SETTLE_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const DAY_ROW_GAP = 10;
const STRIP_SPEED = 420;
const SCROLL_SPEED = 1100;
const SCROLL_TOP_PX = 90;
const SCROLL_BOTTOM_PX = 140;
const SCROLL_RAMP_MS = 350;

function scrollStep<K extends string>(rest: Record<K, number>, key: K, distance: number) {
  const total = rest[key] + distance;
  const whole = Math.trunc(total);
  rest[key] = total - whole;
  return whole;
}

function createStore(): Store {
  let state = EMPTY;
  const subs = new Set<() => void>();
  return {
    get: () => state,
    set: (next) => {
      const merged = { ...state, ...next };
      const t = merged.target;
      const prev = state.target;
      if (t && prev && t.date === prev.date && t.index === prev.index && t.anchor === prev.anchor)
        merged.target = prev;
      if (
        merged.session === state.session &&
        merged.hover === state.hover &&
        merged.leaving === state.leaving &&
        merged.target === state.target
      )
        return;
      state = merged;
      subs.forEach((fn) => fn());
    },
    subscribe: (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
  };
}

function findSortOverlay() {
  let el = document.querySelector<HTMLElement>('body > * [data-drag-lift]')?.parentElement ?? null;
  while (el && el !== document.body && el.style.position !== 'fixed') el = el.parentElement;
  return el && el !== document.body && el.style.left && el.style.top ? el : null;
}

const DayDragContext = createContext<Api | null>(null);
const NO_SUB = () => () => {};

export function useDayDrag() {
  return useContext(DayDragContext);
}

export function useDayDragValue<T>(select: (s: DayDragState) => T): T {
  const api = useContext(DayDragContext);
  return useSyncExternalStore(
    api ? api.store.subscribe : NO_SUB,
    () => select(api ? api.store.get() : EMPTY),
    () => select(EMPTY),
  );
}

function insertInto(list: Task[], tasks: Task[], place: DayPlace | undefined) {
  const ids = new Set(tasks.map((t) => t.id));
  const rest = list.filter((t) => !ids.has(t.id));
  const pos = slotIn(rest, place);
  const placed = tasks.map((t) => ({ ...t, sectionId: sectionAfterDrop(t, place) }));
  return { pos, list: [...rest.slice(0, pos), ...placed, ...rest.slice(pos)] };
}

function insertToday(list: Task[], tasks: Task[], place: DayPlace | undefined) {
  const ids = new Set(tasks.map((t) => t.id));
  const rest = list
    .filter((t) => !ids.has(t.id))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const pos = place ? slotIn(rest, place) : 0;
  const prev = rest[pos - 1]?.order;
  const next = rest[pos]?.order;
  const lo = prev ?? (next ?? 0) - tasks.length - 1;
  const hi = next ?? lo + tasks.length + 1;
  const step = (hi - lo) / (tasks.length + 1);
  const placed = tasks.map((t, i) => ({
    ...t,
    order: lo + step * (i + 1),
    sectionId: sectionAfterDrop(t, place),
  }));
  return { pos, list: [...rest.slice(0, pos), ...placed, ...rest.slice(pos)] };
}

function liftOf(node: HTMLElement | null) {
  return node?.querySelector<HTMLElement>('[data-drag-lift]') ?? null;
}

function settleLift(node: HTMLElement | null) {
  const lift = liftOf(node);
  lift?.removeAttribute('data-over-strip');
  lift?.setAttribute('data-dropping', 'true');
}

function pagesOffset(row: Element | null) {
  const track = row?.closest('[data-board-day]')?.parentElement;
  return track ? new DOMMatrixReadOnly(getComputedStyle(track).transform).m41 : 0;
}

export function DayDragProvider({
  view,
  onView,
  children,
}: {
  view: string;
  onView: (date: string) => void;
  children: ReactNode;
}) {
  const storeRef = useRef<Store | null>(null);
  if (!storeRef.current) storeRef.current = createStore();
  const store = storeRef.current;
  const viewRef = useRef(view);
  viewRef.current = view;
  const onViewRef = useRef(onView);
  onViewRef.current = onView;
  const { cache, mutate } = useSWRConfig();
  const { showNotification } = useNotification();
  const [everDragged, setEverDragged] = useState(false);
  const dragging = useSyncExternalStore(
    store.subscribe,
    () => !!store.get().session,
    () => false,
  );
  useRivePause(dragging);
  const buddy = useBuddyState(everDragged);
  const buddyRef = useRef(buddy);
  buddyRef.current = buddy;
  const [movePrompt, setMovePrompt] = useState<{
    prompt: MoveRepeatPrompt;
    choose: (scope: RepeatMoveScope) => void;
    cancel: () => void;
  } | null>(null);

  const rt = useRef({
    px: 0,
    py: 0,
    gx: 0,
    gy: 0,
    dx: 0,
    dy: 0,
    originX: 0,
    originY: 0,
    armedX: false,
    armedY: false,
    liftedIds: new Set<string>(),
    hoverSince: 0,
    edgeDir: 0,
    edgeSince: 0,
    edgeWait: EDGE_MS,
    edgeReach: 0,
    edge: null as HTMLDivElement | null,
    spring: null as string | null,
    lift: null as HTMLElement | null,
    dropped: null as DroppedRow | null,
    raf: 0,
    lastTick: 0,
    scrollSince: 0,
    scrollRest: 0,
    stripRest: 0,
    overlay: null as HTMLElement | null,
    strip: null as HTMLDivElement | null,
    ghost: null as HTMLDivElement | null,
    slot: null as { left: number; top: number; tile?: boolean } | null,
    cleanup: null as (() => void) | null,
    settling: false,
    landing: null as { left: number; top: number; tile?: boolean } | null,
    inStrip: false,
  });

  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);

  const listFor = useCallback(
    (date: string): Task[] => {
      const today = todayYmd();
      if (date === today) {
        const entry = cache.get(todayTasksKey(today, tz)) as { data?: { tasks?: Task[] } } | undefined;
        return entry?.data?.tasks ?? [];
      }
      const entry = cache.get(blockKey(today, blockOf(today, date))) as
        | { data?: RangeResponse }
        | undefined;
      return entry?.data?.byDate?.[date] ?? [];
    },
    [cache, tz],
  );

  const patchDay = useCallback(
    (date: string, fn: (list: Task[]) => Task[]) => {
      const today = todayYmd();
      if (date === today) {
        void mutate(
          todayTasksKey(today, tz),
          (cur?: { tasks?: Task[] }) => (cur ? { ...cur, tasks: fn(cur.tasks ?? []) } : cur),
          { revalidate: false },
        );
        return;
      }
      void mutate(
        blockKey(today, blockOf(today, date)),
        (cur?: RangeResponse) =>
          cur?.byDate ? { ...cur, byDate: { ...cur.byDate, [date]: fn(cur.byDate[date] ?? []) } } : cur,
        { revalidate: false },
      );
    },
    [mutate, tz],
  );

  const groupDaysOf = useCallback(
    (task: Task): number[] | null => {
      if (!task.repeatGroupId) return null;
      const implied = impliedGroupDays(task.repeatMode);
      if (implied) return implied;
      const today = todayYmd();
      const days: number[] = [];
      for (let i = 0; i < 7; i++) {
        for (const t of listFor(addDays(today, i))) {
          if (t.repeatGroupId !== task.repeatGroupId || t.movedFrom) continue;
          if (typeof t.dayOfWeek === 'number' && days.indexOf(t.dayOfWeek) === -1)
            days.push(t.dayOfWeek);
        }
      }
      return days.length ? days : null;
    },
    [listFor],
  );

  const sendMove = useCallback(
    async (taskId: string, from: string, to: string, atIndex: number | null) => {
      try {
        const res = await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bulk: {
              op: 'move',
              items: [{ taskId, fromDate: from }],
              date: to,
              ...(atIndex !== null ? { atIndex } : {}),
            },
            timezone: tz,
          }),
        });
        const json = await res.json();
        return {
          ok: res.ok && json.ok === true && !json.remainingIds?.length &&
            !json.blockedRepeats && !json.completedRepeats,
          blocked: !!json.blockedRepeats,
        };
      } catch {
        return { ok: false, blocked: false };
      }
    },
    [tz],
  );

  const sendFutureMove = useCallback(
    async (taskId: string, from: string, to: string, order: number) => {
      try {
        const res = await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            moveOccurrence: { taskId, from, to, scope: 'future', order },
            timezone: tz,
          }),
        });
        return res.ok;
      } catch {
        return false;
      }
    },
    [tz],
  );

  const sendSection = useCallback(
    async (tasks: Task[], from: string, place: DayPlace | undefined) => {
      const changed = tasks.filter((t) => sectionAfterDrop(t, place) !== (t.sectionId ?? null));
      if (!place || !changed.length) return;
      try {
        await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bulk: {
              op: 'section',
              sectionId: place.sectionId,
              scope: 'all',
              items: changed.map((t) => ({ taskId: t.id, fromDate: from })),
            },
            timezone: tz,
          }),
        });
      } catch {
        return;
      }
    },
    [tz],
  );

  const openSection = useCallback(
    (date: string, place: DayPlace | undefined) => {
      const sectionId = place?.sectionId;
      if (!sectionId) return;
      const today = todayYmd();
      if (date !== today) {
        useDayCollapse.getState().setCollapsed(date, sectionId, false);
        return;
      }
      const key = todayTasksKey(today, tz);
      const entry = cache.get(key) as { data?: { sections?: TaskSection[] } } | undefined;
      if (!entry?.data?.sections?.some((s) => s.id === sectionId && s.collapsed)) return;
      void mutate(
        key,
        (cur?: { sections?: TaskSection[] }) =>
          cur && {
            ...cur,
            sections: cur.sections?.map((s) => (s.id === sectionId ? { ...s, collapsed: false } : s)),
          },
        { revalidate: false },
      );
      void fetch('/api/sections', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionId, collapsed: false, timezone: tz }),
      }).catch(() => {});
    },
    [cache, mutate, tz],
  );

  const alreadyHas = useCallback(
    (task: Task, to: string) => {
      const day = relativeDayLabel(to);
      showNotification(`${day.charAt(0).toUpperCase()}${day.slice(1)} already has “${task.text}”`);
    },
    [showNotification],
  );

  const commitGroup = useCallback(
    (session: DayDragSession, to: string, index: number | null, place?: DayPlace) => {
      const { from, task } = session;
      const today = todayYmd();
      if (to === from || cmpYmd(to, today) < 0) return;
      const target = listFor(to);
      const all = [task, ...(session.group ?? [])].filter((t) => !t.completed);
      const movable = all.filter(
        (t) =>
          t.type !== 'weekly' ||
          !target.some(
            (x) =>
              x.type === 'weekly' &&
              (x.id === t.id || (!!t.repeatGroupId && x.repeatGroupId === t.repeatGroupId)),
          ),
      );
      const day = relativeDayLabel(to);
      const Day = `${day.charAt(0).toUpperCase()}${day.slice(1)}`;
      const plural = (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`;
      if (!movable.length) {
        showNotification(`${Day} already has ${all.length === 1 ? 'it' : 'them'}`);
        return;
      }
      const ids = movable.map((t) => t.id);
      const intoToday = to === today;
      const atIndex = intoToday
        ? insertToday(target, movable, place).pos
        : index === null ? null : insertInto(target, movable, place).pos;
      const change = (date: string, list: Task[]) =>
        date === from
          ? list.filter((t) => ids.indexOf(t.id) === -1)
          : date === to
            ? (intoToday ? insertToday : insertInto)(list, movable, place).list
            : list;
      const pending = beginMove(change);
      openSection(to, place);
      patchDay(from, (l) => change(from, l));
      patchDay(to, (l) => change(to, l));
      session.onDrop?.();
      void (async () => {
        let moved = 0;
        let ok = false;
        await sendSection(movable, from, place);
        try {
          const res = await fetch('/api/tasks', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bulk: {
                op: 'move',
                items: movable.map((t) => ({ taskId: t.id, fromDate: from })),
                date: to,
                ...(atIndex !== null ? { atIndex } : {}),
              },
              timezone: tz,
            }),
          });
          const json = await res.json();
          ok = res.ok && json.ok === true && Number.isInteger(json.affected);
          moved = json.affected;
        } catch {
          ok = false;
        }
        if (ok && moved === movable.length) pending.saved();
        else pending.drop();
        window.dispatchEvent(new Event('board-refresh'));
        if (!ok) {
          showNotification('Couldn’t move those tasks. Try again.');
          return;
        }
        const kept = all.length - moved;
        showNotification(
          kept > 0
            ? `Moved ${moved} of ${all.length} to ${day}. ${kept} stayed in place.`
            : `Moved ${plural(moved)} to ${day}`,
        );
      })();
    },
    [listFor, openSection, patchDay, sendSection, showNotification, tz],
  );

  const commit = useCallback(
    (
      session: DayDragSession,
      to: string,
      index: number | null,
      viaTile: boolean,
      place?: DayPlace,
    ) => {
      if (session.group) {
        commitGroup(session, to, index, place);
        return;
      }
      const { task, from } = session;
      const today = todayYmd();
      if (task.completed) return;
      if (to === from) {
        if (index === null || index === session.fromIndex || to === today) return;
        const items = listFor(to);
        if (!items.some(item => item.id === task.id)) return;
        const own = items.find((item) => item.id === task.id)?.sectionId ?? null;
        const next = insertInto(items, [task], place).list.map((item, i) => ({ ...item, order: i + 1 }));
        openSection(to, place);
        patchDay(to, () => next);
        // Reordering is allowed in history. Never reschedule an occurrence
        // just to change its position, even when it is part of a series.
        void fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dateKey: to,
            reorderOnly: true,
            tasks: next.map(({ id, sectionId }) =>
              id === task.id && (sectionId ?? null) !== own ? { id, sectionId } : { id },
            ),
            timezone: tz,
          }),
        }).then(async res => {
          if (!res.ok || !(await res.json()).ok) throw new Error();
          if (sectionAfterDrop(task, place) !== own) window.dispatchEvent(new Event('board-refresh'));
        }).catch(() => {
          showNotification('Couldn’t save that order. Try again.');
          window.dispatchEvent(new Event('board-refresh'));
        });
        return;
      }
      if (cmpYmd(to, today) < 0) return;
      const repeating = task.type === 'weekly';
      if (
        repeating &&
        to !== from &&
        listFor(to).some(
          (t) =>
            t.type === 'weekly' &&
            (t.id === task.id || (!!task.repeatGroupId && t.repeatGroupId === task.repeatGroupId)),
        )
      ) {
        alreadyHas(task, to);
        return;
      }

      const intoToday = to === today;
      const atIndex = intoToday
        ? insertToday(listFor(today), [task], place).pos
        : index === null ? null : insertInto(listFor(to), [task], place).pos;
      const fromList = listFor(from);
      const fromPos = Math.max(
        0,
        (from === today
          ? fromList.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          : fromList
        ).findIndex((t) => t.id === task.id),
      );
      const change = (date: string, list: Task[]) =>
        date === from
          ? list.filter((t) => t.id !== task.id)
          : date === to
            ? (intoToday ? insertToday : insertInto)(list, [task], place).list
            : list;
      const pending = beginMove(change);
      patchDay(from, (l) => change(from, l));
      patchDay(to, (l) => change(to, l));
      openSection(to, place);

      const run = async (scope: RepeatMoveScope, futureTitle?: string) => {
        await sendSection([task], from, place);
        if (scope === 'future') {
          const ok = await sendFutureMove(task.id, from, to, (atIndex ?? 0) + 1);
          if (ok) pending.saved();
          else pending.drop();
          window.dispatchEvent(new Event('board-refresh'));
          if (!ok) showNotification('Couldn’t move that repeat. Try again.');
          else if (futureTitle)
            showNotification(
              `“${task.text}” now repeats ${futureTitle.charAt(0).toLowerCase()}${futureTitle.slice(1)}`,
            );
          return;
        }
        const res = await sendMove(task.id, from, to, atIndex);
        if (res.ok) pending.saved();
        else pending.drop();
        window.dispatchEvent(new Event('board-refresh'));
        if (!res.ok) {
          if (res.blocked) alreadyHas(task, to);
          else showNotification('Couldn’t move that task. Try again.');
          return;
        }
        if (!viaTile) return;
        const canUndo = !repeating && cmpYmd(from, today) >= 0;
        showNotification(
          `Moved to ${relativeDayLabel(to)}`,
          canUndo
            ? async () => {
                const back = (date: string, list: Task[]) => {
                  if (date !== from && date !== to) return list;
                  const rest = list.filter((t) => t.id !== task.id);
                  if (date === from) rest.splice(fromPos, 0, task);
                  return rest;
                };
                const undoing = beginMove(back);
                patchDay(to, (l) => back(to, l));
                patchDay(from, (l) => back(from, l));
                const undone = await sendMove(task.id, to, from, fromPos);
                if (undone.ok) undoing.saved();
                else undoing.drop();
                window.dispatchEvent(new Event('board-refresh'));
              }
            : undefined,
        );
      };

      const plan =
        repeating && cmpYmd(from, today) >= 0 && !buddyRef.current[task.id]
          ? planRuleMove(task, from, to, today, groupDaysOf(task))
          : null;
      if (!plan) {
        void run('one');
        return;
      }
      const copy = describeRepeatMove(task, plan, from);
      hapticTick();
      setMovePrompt({
        prompt: {
          taskText: task.text,
          from,
          to,
          oneDetail: copy.oneDetail,
          futureTitle: copy.futureTitle ?? '',
          futureDetail: copy.futureDetail ?? '',
        },
        choose: (scope) => {
          setMovePrompt(null);
          void run(scope, copy.futureTitle);
        },
        cancel: () => {
          setMovePrompt(null);
          pending.drop();
          window.dispatchEvent(new Event('board-refresh'));
        },
      });
    },
    [
      alreadyHas, commitGroup, groupDaysOf, listFor, openSection, patchDay,
      sendFutureMove, sendMove, sendSection, showNotification, tz,
    ],
  );

  const stopLoop = useCallback(() => {
    const r = rt.current;
    cancelAnimationFrame(r.raf);
    r.cleanup?.();
    r.cleanup = null;
    if (r.strip) r.strip.style.scrollSnapType = '';
    if (r.edge) r.edge.style.opacity = '0';
    document.body.style.userSelect = '';
    document.body.style.touchAction = '';
  }, []);

  const tick = useCallback((frame: number | 'release') => {
    const releasing = frame === 'release';
    const r = rt.current;
    const st = store.get();
    const s = st.session;
    if (!s || r.settling) return;
    const { px, py } = r;
    const today = todayYmd();
    const view = viewRef.current;
    const now = performance.now();

    if (s.source === 'peek' && r.ghost) {
      r.ghost.style.transform = `translate3d(${px - r.dx}px, ${py - r.dy}px, 0)`;
    } else if (s.source === 'today' && !releasing) {
      if (!r.overlay?.isConnected) {
        r.overlay = findSortOverlay();
        r.lift = liftOf(r.overlay);
        if (r.lift) r.lift.style.transformOrigin = `${r.dx}px ${r.dy}px`;
      }
      const box = r.overlay?.style;
      if (box) {
        box.transform = `translate3d(${px - r.dx - parseFloat(box.left)}px, ${py - r.dy - parseFloat(box.top)}px, 0)`;
      }
    }
    if (!r.armedX && Math.abs(px - r.gx) > 16) r.armedX = true;
    if (!r.armedY && Math.abs(py - r.gy) > 12) r.armedY = true;

    let hover: string | null = null;
    let spring: string | null = null;
    let columnLeft = EDGE_PX;
    let columnRight = window.innerWidth - EDGE_PX;
    let inStrip = false;
    let stripV = 0;
    let slot: typeof r.slot = null;
    const strip = r.strip;
    if (strip) {
      const sr = strip.getBoundingClientRect();
      columnLeft = Math.max(columnLeft, sr.left - EDGE_OUTSIDE_PX);
      columnRight = Math.min(columnRight, sr.right + EDGE_OUTSIDE_PX);
      if (py >= sr.top - 12 && py <= sr.bottom + 12 && px >= sr.left && px <= sr.right) {
        inStrip = true;
        const tiles = strip.querySelectorAll<HTMLElement>('[data-date]');
        for (let i = 0; i < tiles.length; i++) {
          const tr = tiles[i].getBoundingClientRect();
          if (px >= tr.left - 3 && px <= tr.right + 3) {
            const d = tiles[i].dataset.date ?? '';
            if (d === s.from || (d && cmpYmd(d, today) >= 0)) {
              spring = d;
              if (d !== s.from) hover = d;
              if (hover || view !== d)
                slot = { left: tr.left + tr.width / 2, top: tr.top + tr.height / 2, tile: true };
            }
            break;
          }
        }
        if (px < sr.left + 40) stripV = -STRIP_SPEED;
        else if (px > sr.right - 40) stripV = STRIP_SPEED;
      }
    }

    if (spring !== r.spring) {
      r.spring = spring;
      r.hoverSince = now;
      if (spring && (hover || spring !== view)) hapticTick();
    } else if (!releasing && spring && spring !== view && now - r.hoverSince > SPRING_MS) {
      r.hoverSince = Infinity;
      onViewRef.current(spring);
    }
    if (strip && inStrip !== r.inStrip) {
      const lift = r.lift;
      lift?.style.setProperty('--strip-drop', `${strip.offsetHeight / 2 + 16 + r.dy * 0.5}px`);
      lift?.toggleAttribute('data-over-strip', inStrip);
    }

    let edge = 0;
    let edgeNext = view;
    if (!inStrip && r.armedX) {
      if (px < columnLeft) edge = -1;
      else if (px > columnRight) edge = 1;
    }
    if (edge) {
      const step = addDays(view, edge);
      edgeNext = edge > 0 && cmpYmd(step, today) < 0 ? today : step;
      if (cmpYmd(edgeNext, today) < 0) {
        edge = 0;
        edgeNext = view;
      }
    }
    if (edge !== r.edgeDir) {
      r.edgeDir = edge;
      r.edgeSince = now;
      r.edgeWait = EDGE_MS;
    } else if (!releasing && edge && now - r.edgeSince > r.edgeWait) {
      onViewRef.current(edgeNext);
      hapticTick();
      r.edgeSince = now;
      r.edgeWait = EDGE_REPEAT_MS;
    }
    const reach = px * edge;
    if (reach > r.edgeReach || edge !== r.edgeDir) r.edgeReach = reach;
    else if (r.edgeReach - reach > EDGE_BACK_PX) {
      r.edgeReach = reach;
      r.edgeSince = now;
    }
    if (r.edge) {
      const held = edge && !releasing ? Math.min(1, (now - r.edgeSince) / r.edgeWait) : 0;
      r.edge.style.opacity = String(held);
      if (edge) {
        const x = edge > 0 ? columnRight + EDGE_PX : columnLeft - EDGE_PX;
        r.edge.style.transform = `translate3d(${x}px, ${py}px, 0) translate(-50%, -50%) scale(${0.6 + held * 0.4})`;
      }
    }

    let target: Target | null = null;
    if (!hover && !inStrip) {
      if (view === today) {
        const local = s.from === today;
        if (s.source === 'peek' && (!local || (s.onReorderToday && r.armedY))) {
          const root = document.querySelector<HTMLElement>('[data-hint="task-list"]');
          // Include the lifted rows in measurement until their collapse ends.
          // Skipping them in the selector leaves their height in every row below.
          const rows = root
            ? root.querySelectorAll<HTMLElement>(
                '[data-row][data-task-id][data-is-active="true"], [data-section-header]')
            : null;
          // The measurements below remove the live gap. Compare the stack's
          // top against those midpoints so the gap centers under the stack.
          const probe = py - r.dy + (local ? 0 : s.height / 2);
          let shift = 0;
          let index = 0;
          let anchor: string | undefined;
          let last: { id: string; bottom: number; left: number } | null = null;
          const place: DayPlace = {
            sectionId: null,
            shownSections: Array.from(rows ?? []).flatMap((row) => row.dataset.sectionHeader ?? []),
          };
          if (rows) {
            for (let i = 0; i < rows.length; i++) {
              const row = rows[i];
              const cs = getComputedStyle(row);
              const mt = parseFloat(cs.marginTop) || 0;
              const mb = parseFloat(cs.marginBottom) || 0;
              const rr = row.getBoundingClientRect();
              const top = rr.top - shift - mt;
              shift += mt + mb;
              // A quick release may precede React marking the lifted rows.
              if (local && row.dataset.taskId && r.liftedIds.has(row.dataset.taskId)) {
                shift += rr.height;
                continue;
              }
              const id = row.dataset.taskId ?? `section:${row.dataset.sectionHeader}`;
              if (!anchor && probe <= top + rr.height / 2) {
                anchor = id;
                place.before = row.dataset.taskId;
                slot = { left: rr.left, top };
                break;
              }
              index++;
              place.sectionId = row.dataset.sectionHeader ?? place.sectionId;
              place.after = row.dataset.taskId;
              last = { id, bottom: top + rr.height, left: rr.left };
            }
          }
          if (!anchor && last) {
            anchor = `after:${last.id}`;
            slot = { left: last.left, top: last.bottom };
          }
          if (!local || anchor) target = { date: today, index, anchor, place };
          if (st.target && st.target.date === today && st.target.anchor !== anchor) hapticTick();
        }
      } else if (view === s.from ? !s.group : cmpYmd(view, today) >= 0) {
        const ul = document.querySelector<HTMLElement>(`[data-day-list="${view}"]`);
        if (!ul) {
          target = { date: view, index: 0 };
          const el = document.querySelector<HTMLElement>(`[data-day-drop-slot="${view}"]`);
          if (el) {
            const er = el.getBoundingClientRect();
            slot = { left: er.left, top: er.top };
          }
        } else {
          const ur = ul.getBoundingClientRect();
          const probe = py - r.dy + (view === s.from ? 0 : s.height / 2);
          const rows = Array.from(
            ul.querySelectorAll<HTMLElement>('[data-peek-row], [data-peek-section]'),
          );
          const stops: { row: HTMLElement; top: number }[] = [];
          let after = false;
          for (const row of rows) {
            if (row.dataset.source === 'true') {
              after = true;
              continue;
            }
            stops.push({ row, top: ur.top + row.offsetTop - (after ? s.height : 0) });
          }
          const isDone = (row: HTMLElement) => !!row.dataset.taskId && row.dataset.open !== 'true';
          let index = 0;
          while (index < stops.length && probe > stops[index].top + stops[index].row.offsetHeight / 2)
            index++;
          while (index > 0 && isDone(stops[index - 1].row)) index--;
          const last = stops[stops.length - 1];
          const slotTop = stops[index]?.top ?? (last ? last.top + last.row.offsetHeight : ur.top);
          const place: DayPlace = {
            sectionId: null,
            before: stops[index] && !isDone(stops[index].row) ? stops[index].row.dataset.taskId : undefined,
            after: stops[index - 1]?.row.dataset.taskId,
            shownSections: rows.flatMap((row) => row.dataset.peekSection ?? []),
          };
          for (let i = index - 1; i >= 0 && !place.sectionId; i--)
            place.sectionId = stops[i].row.dataset.peekSection ?? null;
          target = { date: view, index, place };
          slot = { left: ur.left, top: slotTop };
          if (st.target && st.target.date === view && st.target.index !== index) hapticTick();
        }
      }
    }
    r.slot = slot;
    r.inStrip = inStrip;
    store.set({ hover, target });

    // Once the destination is measured for release, keep it fixed through landing.
    if (releasing) return;
    const dt = Math.min(0.05, Math.max(0, (now - (r.lastTick || now)) / 1000));
    r.lastTick = now;
    if (strip && stripV) strip.scrollLeft += scrollStep(r, 'stripRest', stripV * dt);

    let pull = 0;
    const nearStrip = inStrip || (s.source === 'today' && !!strip && py <= strip.getBoundingClientRect().bottom + 48);
    if (r.armedY && !nearStrip) {
      const floor = window.innerHeight - SCROLL_BOTTOM_PX;
      if (py < SCROLL_TOP_PX) pull = -Math.min(1, (SCROLL_TOP_PX - py) / SCROLL_TOP_PX);
      else if (py > floor) pull = Math.min(1, (py - floor) / SCROLL_TOP_PX);
    }
    if (!pull) {
      r.scrollSince = 0;
      r.scrollRest = 0;
    } else {
      if (!r.scrollSince) r.scrollSince = now;
      const ramp = Math.min(1, (now - r.scrollSince) / SCROLL_RAMP_MS);
      const step = scrollStep(r, 'scrollRest', pull * ramp * SCROLL_SPEED * dt);
      const main = document.getElementById('main-scroll');
      if (step) {
        if (main && main.scrollHeight > main.clientHeight) main.scrollTop += step;
        else window.scrollBy(0, step);
      }
    }

    r.raf = requestAnimationFrame(tickRef.current);
  }, [store]);
  const tickRef = useRef(tick);
  tickRef.current = tick;

  const begin = useCallback(
    (args: GrabArgs, source: 'today' | 'peek') => {
      const r = rt.current;
      stopLoop();
      r.settling = false;
      r.px = r.gx = args.x;
      r.py = r.gy = args.y;
      r.dx = args.x - args.rect.left;
      r.dy = args.y - args.rect.top;
      r.originX = args.rect.left;
      r.originY = args.rect.top;
      r.armedX = false;
      r.armedY = false;
      r.liftedIds.clear();
      if (args.onReorderToday) {
        r.liftedIds.add(args.task.id);
        args.group?.forEach((task) => r.liftedIds.add(task.id));
      }
      r.edgeDir = 0;
      r.spring = null;
      r.inStrip = false;
      r.lift = null;
      r.dropped = null;
      r.landing = null;
      r.hoverSince = 0;
      r.lastTick = 0;
      r.overlay = null;
      r.scrollSince = 0;
      if (r.strip) r.strip.style.scrollSnapType = 'none';
      setEverDragged(true);
      store.set({
        session: {
          task: args.task,
          from: args.from,
          fromIndex: args.fromIndex,
          source,
          width: args.rect.width,
          height: args.rect.height,
          tags: args.tags,
          group: args.group,
          onDrop: args.onDrop,
          onReorderToday: args.onReorderToday,
        },
        hover: null,
        target: null,
        leaving: false,
      });

      const peek = source === 'peek';
      const onMove = (e: PointerEvent | TouchEvent) => {
        const p = 'touches' in e ? e.touches[0] : e;
        if (!p) return;
        r.px = p.clientX;
        r.py = p.clientY;
        if (peek && 'touches' in e && e.cancelable) e.preventDefault();
      };
      const onUp = (event: PointerEvent | TouchEvent) => {
        if (peek) {
          const point = 'changedTouches' in event ? event.changedTouches[0] : event;
          if (point) {
            r.px = point.clientX;
            r.py = point.clientY;
          }
        }
        apiRef.current.release();
      };
      const onMouseMove = (e: PointerEvent) => {
        if (e.pointerType === 'mouse' && e.buttons === 0) onUp(e);
      };
      const noNativeDrag = (e: DragEvent) => e.preventDefault();
      const onCancel = () => apiRef.current.cancel();
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onCancel();
      };
      window.addEventListener('pointermove', onMove, { passive: !peek });
      window.addEventListener('touchmove', onMove, { passive: !peek });
      if (peek) {
        document.body.style.userSelect = 'none';
        document.body.style.touchAction = 'none';
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
        window.addEventListener('pointermove', onMouseMove);
        window.addEventListener('dragstart', noNativeDrag, true);
        window.addEventListener('touchend', onUp);
        window.addEventListener('touchcancel', onCancel);
        window.addEventListener('blur', onCancel);
        window.addEventListener('keydown', onKey);
        hapticImpact();
      }
      r.cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('touchmove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('pointermove', onMouseMove);
        window.removeEventListener('dragstart', noNativeDrag, true);
        window.removeEventListener('touchend', onUp);
        window.removeEventListener('touchcancel', onCancel);
        window.removeEventListener('blur', onCancel);
        window.removeEventListener('keydown', onKey);
      };
      r.raf = requestAnimationFrame(tickRef.current);
    },
    [stopLoop, store],
  );

  const cancel = useCallback(() => {
    if (!store.get().session) return;
    stopLoop();
    rt.current.settling = false;
    store.set(EMPTY);
  }, [stopLoop, store]);

  const release = useCallback((): boolean => {
    const r = rt.current;
    const s = store.get().session;
    if (!s || r.settling) return false;
    // A fast release can arrive before the next frame reads the last move.
    if (s.source === 'peek') {
      tickRef.current('release');
    }
    const st = store.get();
    stopLoop();
    const today = todayYmd();
    const dest = st.hover
      ? {
          date: st.hover,
          index: null as number | null,
          tile: true,
          anchor: undefined as string | undefined,
          place: undefined as DayPlace | undefined,
        }
      : st.target
        ? {
            date: st.target.date,
            index: st.target.index as number | null,
            tile: false,
            anchor: st.target.anchor,
            place: st.target.place,
          }
        : null;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (r.slot && !r.slot.tile) {
      const page = document.querySelector('[data-board-day]:not([inert])');
      r.slot = { ...r.slot, left: r.slot.left - pagesOffset(page) };
    }
    const early = !!dest?.tile && !s.group;
    const land = () => {
      if (dest && !dest.tile && r.slot) r.dropped = { id: s.task.id, top: r.slot.top };
      if (dest && !early) commit(s, dest.date, dest.index, dest.tile, dest.place);
      if (dest?.tile && !reduced)
        r.strip
          ?.querySelector<HTMLElement>(`[data-date="${dest.date}"]`)
          ?.firstElementChild?.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.14)', offset: 0.35 }, { transform: 'scale(1)' }],
            { duration: 320, easing: 'ease-out' },
          );
    };
    if (s.source === 'today') {
      const handled = !!st.hover || viewRef.current !== today;
      if (!handled) {
        store.set(EMPTY);
        return false;
      }
      store.set({ leaving: !!dest });
      if (dest && early) commit(s, dest.date, dest.index, dest.tile, dest.place);
      if (reduced || !r.slot) {
        land();
        r.dropped = null;
        store.set(EMPTY);
        return true;
      }
      r.landing = r.slot;
      r.settling = true;
      window.setTimeout(() => {
        land();
        window.requestAnimationFrame(() => {
          r.settling = false;
          r.landing = null;
          r.dropped = null;
          store.set(EMPTY);
        });
      }, SETTLE_MS - 30);
      return true;
    }

    if (dest && early) commit(s, dest.date, dest.index, dest.tile, dest.place);
    const ghost = r.ghost;
    const slot = r.slot;
    const finish = () => {
      if (store.get().session !== s) return;
      if (s.onReorderToday && dest?.date === s.from && dest.anchor && slot) {
        // Lifted rows are zero-height at their old indices. Animate from the
        // stack instead, and exchange the gap for the new order in one paint.
        const list = document.querySelector<HTMLElement>('[data-hint="task-list"]');
        const snap = captureListFlip(list);
        const stack: HTMLElement[] = [];
        snap.forEach((_, row) => {
          if (row.hasAttribute('data-lifted')) {
            snap.set(row, slot.top);
            stack.push(row);
          }
        });
        const reorder = s.onReorderToday;
        const anchor = dest.anchor;
        flushSync(() => {
          reorder(anchor);
          r.settling = false;
          store.set(EMPTY);
        });
        if (!reduced) {
          playListFlip(snap, { duration: 230, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
          for (const row of stack.slice(1)) {
            row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 145, easing: 'ease-out' });
          }
        }
        return;
      }
      land();
      window.requestAnimationFrame(() => {
        r.settling = false;
        r.dropped = null;
        store.set(EMPTY);
      });
    };
    if (!ghost || reduced) {
      r.settling = true;
      finish();
      return true;
    }
    r.settling = true;
    ghost.style.transition = `transform ${SETTLE_MS}ms ${SETTLE_EASE}, opacity ${SETTLE_MS}ms ease-out`;
    settleLift(ghost);
    if (slot?.tile) {
      ghost.style.transform = `translate3d(${slot.left - s.width / 2}px, ${slot.top - s.height / 2}px, 0) scale(0.2)`;
      ghost.style.opacity = '0';
    } else if (dest && slot) {
      ghost.style.transform = `translate3d(${slot.left}px, ${slot.top}px, 0)`;
    } else {
      ghost.style.transform = `translate3d(${r.originX}px, ${r.originY}px, 0)`;
    }
    window.setTimeout(finish, SETTLE_MS);
    return true;
  }, [commit, stopLoop, store]);

  const api = useMemo<Api>(
    () => ({
      store,
      follow: (args) => begin(args, 'today'),
      grab: (args) => begin(args, 'peek'),
      release: () => apiRef.current.release(),
      cancel: () => apiRef.current.cancel(),
      setStrip: (el) => {
        rt.current.strip = el;
      },
      setEdge: (el) => {
        rt.current.edge = el;
      },
      landing: () => rt.current.landing,
      dropped: () => rt.current.dropped,
      overStrip: () => rt.current.inStrip,
      setGhost: (el) => {
        const r = rt.current;
        r.ghost = el;
        if (!el) return;
        r.lift = liftOf(el);
        const session = store.get().session;
        // An expanded checklist can be much taller than the floating card.
        // Keep the grab point and the space in the list relative to the card.
        if (session?.onReorderToday) {
          const height = el.querySelector<HTMLElement>('[data-drag-lift]')?.offsetHeight;
          if (height && height !== session.height) {
            r.dy *= height / session.height;
            store.set({ session: { ...session, height } });
          }
        }
        if (r.lift) r.lift.style.transformOrigin = `${r.dx}px ${r.dy}px`;
        el.style.transform = `translate3d(${r.px - r.dx}px, ${r.py - r.dy}px, 0)`;
      },
    }),
    [begin, store],
  );
  const apiRef = useRef({ release, cancel });
  apiRef.current = { release, cancel };

  useEffect(() => () => stopLoop(), [stopLoop]);

  return (
    <DayDragContext.Provider value={api}>
      {children}
      {dragging && <DayEdgeHint attach={api.setEdge} />}
      <MoveRepeatSheet
        prompt={movePrompt?.prompt ?? null}
        onChoose={(scope) => movePrompt?.choose(scope)}
        onCancel={() => movePrompt?.cancel()}
      />
    </DayDragContext.Provider>
  );
}

function DayEdgeHint({ attach }: { attach: (el: HTMLDivElement | null) => void }) {
  return createPortal(
    <div
      ref={attach}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[65] h-[420px] w-40 bg-[radial-gradient(closest-side,hsl(var(--primary)/0.6),transparent)] opacity-0"
    />,
    document.body,
  );
}

export function useTodayDropGap(taskId: string) {
  return useDayDragValue((s) => {
    if (!s.session || s.session.source !== 'peek' || s.target?.date !== todayYmd()) return 0;
    const anchor = s.target.anchor;
    const gap = s.session.height + (s.session.onReorderToday ? DAY_ROW_GAP : 0);
    if (anchor === taskId) return gap;
    if (anchor === `after:${taskId}`) return -gap;
    return 0;
  });
}

export function useDraggingFromDay() {
  return useDayDragValue((s) => s.session?.source === 'peek');
}

export function landOverlay(
  node: HTMLElement,
  slot: { left: number; top: number; tile?: boolean },
): Promise<void> {
  settleLift(node);
  const cur = node.getBoundingClientRect();
  const computed = getComputedStyle(node).transform;
  const base = computed && computed !== 'none' ? computed : '';
  const shift = slot.tile
    ? `translate(${slot.left - (cur.left + cur.width / 2)}px, ${slot.top - (cur.top + cur.height / 2)}px)`
    : `translate(${slot.left - cur.left}px, ${slot.top - cur.top}px)`;
  const anim = node.animate(
    [
      { transform: base || 'none', opacity: 1 },
      { transform: `${shift} ${base}${slot.tile ? ' scale(0.2)' : ''}`, opacity: slot.tile ? 0 : 1 },
    ],
    { duration: SETTLE_MS, easing: SETTLE_EASE, fill: 'forwards' },
  );
  return anim.finished.then(
    () => undefined,
    () => undefined,
  );
}

export function useDropLanded(taskIds: string[]) {
  const id = useDayDragValue((s) =>
    s.session?.source === 'peek' && s.session.from !== todayYmd() ? s.session.task.id : null,
  );
  return !!id && taskIds.indexOf(id) !== -1;
}

export type GrabHandler = (x: number, y: number, el: HTMLElement) => void;

export function startPeekGrab(
  e: ReactPointerEvent<HTMLElement>,
  onGrab: GrabHandler,
  opts: { mouseNeedsMove?: boolean; touchMs?: number; dragOnMove?: boolean } = {},
) {
  if (e.button !== 0 || !e.isPrimary) return;
  const el = e.currentTarget;
  const sx = e.clientX;
  const sy = e.clientY;
  const mouse = e.pointerType === 'mouse';
  let done = false;
  let timer = 0;
  const stop = () => {
    done = true;
    window.clearTimeout(timer);
    window.removeEventListener('pointermove', move, true);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
  };
  const fire = (x: number, y: number) => {
    if (done) return;
    stop();
    window.getSelection()?.removeAllRanges();
    onGrab(x, y, el);
  };
  const move = (ev: PointerEvent) => {
    const dx = Math.abs(ev.clientX - sx);
    const dy = Math.abs(ev.clientY - sy);
    // Preserve the original grab offset, including a fast first pointer move.
    if ((mouse || opts.dragOnMove) && (dx > 5 || dy > 5)) fire(sx, sy);
    else if (!mouse && (dx > 8 || dy > 8)) stop();
  };
  if (!opts.dragOnMove && !(mouse && opts.mouseNeedsMove))
    timer = window.setTimeout(() => fire(sx, sy), mouse ? 150 : opts.touchMs ?? 260);
  // Start in capture so the new drag's bubble listener receives this move too.
  window.addEventListener('pointermove', move, { passive: true, capture: true });
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
}
