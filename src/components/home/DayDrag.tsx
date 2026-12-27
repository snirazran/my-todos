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
import { flushSync } from 'react-dom';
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
import { todayTasksKey } from '@/hooks/useTaskData';
import { useBuddyState } from '@/hooks/useBuddyState';
import { useRivePause } from '@/hooks/useRivePause';
import { hapticImpact, hapticTick } from '@/lib/haptics';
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
  landing: () => { left: number; top: number; tile?: boolean } | null;
};

const EMPTY: DayDragState = { session: null, hover: null, target: null };
const SPRING_MS = 480;
const EDGE_PX = 34;
const EDGE_MS = 520;
const SETTLE_MS = 190;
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

function todayPlacement(list: Task[], task: Task, anchor: string | undefined) {
  const rest = list
    .filter((t) => t.id !== task.id)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  let pos = 0;
  if (anchor) {
    const after = anchor.indexOf('after:') === 0;
    const id = after ? anchor.slice(6) : anchor;
    const i = rest.findIndex((t) => t.id === id);
    pos = i === -1 ? 0 : after ? i + 1 : i;
  }
  const prev = rest[pos - 1]?.order;
  const next = rest[pos]?.order;
  const order =
    prev === undefined ? (next ?? 0) - 1 : next === undefined ? prev + 1 : (prev + next) / 2;
  return { pos, list: [...rest.slice(0, pos), { ...task, order }, ...rest.slice(pos)] };
}

function insertInto(list: Task[], tasks: Task[], place: DayPlace | undefined) {
  const ids = new Set(tasks.map((t) => t.id));
  const rest = list.filter((t) => !ids.has(t.id));
  const pos = slotIn(rest, place);
  const placed = tasks.map((t) => ({ ...t, sectionId: sectionAfterDrop(t, place) }));
  return { pos, list: [...rest.slice(0, pos), ...placed, ...rest.slice(pos)] };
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

  const openSection = useCallback((date: string, place: DayPlace | undefined) => {
    if (place?.sectionId) useDayCollapse.getState().setCollapsed(date, place.sectionId, false);
  }, []);

  const alreadyHas = useCallback(
    (task: Task, to: string) => {
      const day = relativeDayLabel(to);
      showNotification(`${day.charAt(0).toUpperCase()}${day.slice(1)} already has “${task.text}”`);
    },
    [showNotification],
  );

  const commitGroup = useCallback(
    (session: DayDragSession, to: string, index: number | null, anchor?: string, place?: DayPlace) => {
      const { task, from } = session;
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
        ? todayPlacement(target, task, anchor).pos
        : index === null ? null : insertInto(target, movable, place).pos;
      openSection(to, place);
      patchDay(from, (l) => l.filter((t) => ids.indexOf(t.id) === -1));
      patchDay(to, (l) => {
        const rest = l.filter((t) => ids.indexOf(t.id) === -1);
        if (intoToday) {
          const sorted = rest.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          const pos = Math.min(atIndex ?? 0, sorted.length);
          const prev = sorted[pos - 1]?.order;
          const next = sorted[pos]?.order;
          const lo = prev ?? (next ?? 0) - movable.length - 1;
          const hi = next ?? lo + movable.length + 1;
          const step = (hi - lo) / (movable.length + 1);
          const placed = movable.map((t, k) => ({ ...t, order: lo + step * (k + 1) }));
          return [...sorted.slice(0, pos), ...placed, ...sorted.slice(pos)];
        }
        return insertInto(l, movable, place).list;
      });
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
      anchor?: string,
      place?: DayPlace,
    ) => {
      if (session.group) {
        commitGroup(session, to, index, anchor, place);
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
      const placed = intoToday ? todayPlacement(listFor(today), task, anchor) : null;
      const atIndex = placed
        ? placed.pos
        : index === null ? null : insertInto(listFor(to), [task], place).pos;
      const fromPos = Math.max(0, listFor(from).findIndex((t) => t.id === task.id));
      if (from !== to) patchDay(from, (l) => l.filter((t) => t.id !== task.id));
      patchDay(to, (l) =>
        intoToday ? todayPlacement(l, task, anchor).list : insertInto(l, [task], place).list,
      );
      openSection(to, place);

      const run = async (scope: RepeatMoveScope, futureTitle?: string) => {
        await sendSection([task], from, place);
        if (scope === 'future') {
          const ok = await sendFutureMove(task.id, from, to, (atIndex ?? 0) + 1);
          window.dispatchEvent(new Event('board-refresh'));
          if (!ok) showNotification('Couldn’t move that repeat. Try again.');
          else if (futureTitle)
            showNotification(
              `“${task.text}” now repeats ${futureTitle.charAt(0).toLowerCase()}${futureTitle.slice(1)}`,
            );
          return;
        }
        const res = await sendMove(task.id, from, to, atIndex);
        window.dispatchEvent(new Event('board-refresh'));
        if (!res.ok) {
          if (res.blocked) alreadyHas(task, to);
          else showNotification('Couldn’t move that task. Try again.');
          return;
        }
        if (!viaTile || from === to) return;
        const canUndo = !repeating && cmpYmd(from, today) >= 0;
        showNotification(
          `Moved to ${relativeDayLabel(to)}`,
          canUndo
            ? async () => {
                await sendMove(task.id, to, from, from === today ? 0 : fromPos);
                window.dispatchEvent(new Event('board-refresh'));
              }
            : undefined,
        );
      };

      const plan =
        repeating && from !== to && cmpYmd(from, today) >= 0 && !buddyRef.current[task.id]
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
      if (!r.overlay?.isConnected) r.overlay = findSortOverlay();
      const box = r.overlay?.style;
      if (box) {
        box.transform = `translate3d(${px - r.dx - parseFloat(box.left)}px, ${py - r.dy - parseFloat(box.top)}px, 0)`;
      }
    }
    if (!r.armedX && Math.abs(px - r.gx) > 16) r.armedX = true;
    if (!r.armedY && Math.abs(py - r.gy) > 12) r.armedY = true;

    let hover: string | null = null;
    let inStrip = false;
    let stripV = 0;
    let slot: typeof r.slot = null;
    const strip = r.strip;
    if (strip) {
      const sr = strip.getBoundingClientRect();
      if (py >= sr.top - 12 && py <= sr.bottom + 12 && px >= sr.left && px <= sr.right) {
        inStrip = true;
        const tiles = strip.querySelectorAll<HTMLElement>('[data-date]');
        for (let i = 0; i < tiles.length; i++) {
          const tr = tiles[i].getBoundingClientRect();
          if (px >= tr.left - 3 && px <= tr.right + 3) {
            const d = tiles[i].dataset.date ?? '';
            if (d && cmpYmd(d, today) >= 0 && d !== s.from) {
              hover = d;
              slot = { left: tr.left + tr.width / 2, top: tr.top + tr.height / 2, tile: true };
            }
            break;
          }
        }
        if (px < sr.left + 40) stripV = -STRIP_SPEED;
        else if (px > sr.right - 40) stripV = STRIP_SPEED;
      }
    }

    if (hover !== st.hover) {
      r.hoverSince = now;
      if (hover) hapticTick();
    } else if (!releasing && hover && hover !== view && now - r.hoverSince > SPRING_MS) {
      r.hoverSince = Infinity;
      onViewRef.current(hover);
    }

    let edge = 0;
    if (!inStrip && r.armedX) {
      if (px < EDGE_PX) edge = -1;
      else if (px > window.innerWidth - EDGE_PX) edge = 1;
    }
    if (edge !== r.edgeDir) {
      r.edgeDir = edge;
      r.edgeSince = now;
    } else if (!releasing && edge && now - r.edgeSince > EDGE_MS) {
      const step = addDays(view, edge);
      const next = edge > 0 && cmpYmd(step, today) < 0 ? today : step;
      if (cmpYmd(next, today) >= 0 && next !== view) {
        onViewRef.current(next);
        hapticTick();
      }
      r.edgeSince = now;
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
            ? root.querySelectorAll<HTMLElement>(local
                ? '[data-row][data-task-id][data-is-active="true"], [data-section-header]'
                : '[data-row][data-task-id][data-is-active="true"]')
            : null;
          // The measurements below remove the live gap. Compare the stack's
          // top against those midpoints so the gap centers under the stack.
          const probe = py - r.dy + (local ? 0 : s.height / 2);
          let shift = 0;
          let index = 0;
          let anchor: string | undefined;
          let last: { id: string; bottom: number; left: number } | null = null;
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
                slot = { left: rr.left, top };
                break;
              }
              index++;
              last = { id, bottom: top + rr.height, left: rr.left };
            }
          }
          if (!anchor && last) {
            anchor = `after:${last.id}`;
            slot = { left: last.left, top: last.bottom };
          }
          if (!local || anchor) target = { date: today, index, anchor };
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
    if (s.source === 'today') {
      const handled = !!st.hover || viewRef.current !== today;
      if (!handled || !dest) {
        store.set(EMPTY);
        return handled;
      }
      if (reduced || !r.slot) {
        commit(s, dest.date, dest.index, dest.tile, dest.anchor, dest.place);
        store.set(EMPTY);
        return true;
      }
      r.landing = r.slot;
      r.settling = true;
      window.setTimeout(() => {
        commit(s, dest.date, dest.index, dest.tile, dest.anchor, dest.place);
        window.requestAnimationFrame(() => {
          r.settling = false;
          r.landing = null;
          store.set(EMPTY);
        });
      }, SETTLE_MS - 30);
      return true;
    }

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
      if (dest) commit(s, dest.date, dest.index, dest.tile, dest.anchor, dest.place);
      window.requestAnimationFrame(() => {
        r.settling = false;
        store.set(EMPTY);
      });
    };
    if (!ghost || reduced) {
      r.settling = true;
      finish();
      return true;
    }
    r.settling = true;
    ghost.style.transition = `transform ${SETTLE_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${SETTLE_MS}ms ease-out`;
    ghost.querySelector<HTMLElement>('[data-drag-lift]')?.setAttribute('data-dropping', 'true');
    if (dest && slot?.tile) {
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
      landing: () => rt.current.landing,
      setGhost: (el) => {
        const r = rt.current;
        r.ghost = el;
        if (!el) return;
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
      <MoveRepeatSheet
        prompt={movePrompt?.prompt ?? null}
        onChoose={(scope) => movePrompt?.choose(scope)}
        onCancel={() => movePrompt?.cancel()}
      />
    </DayDragContext.Provider>
  );
}

export function useTodayDropGap(taskId: string) {
  return useDayDragValue((s) => {
    if (!s.session || s.session.source !== 'peek' || s.target?.date !== todayYmd()) return 0;
    const anchor = s.target.anchor;
    const gap = s.session.height + (s.session.onReorderToday ? 10 : 0);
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
    { duration: SETTLE_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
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
