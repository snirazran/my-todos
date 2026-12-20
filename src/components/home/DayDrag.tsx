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
import { useNotification } from '@/components/providers/NotificationProvider';
import type { TaskMetaTag } from '@/components/ui/TaskMeta';
import { todayTasksKey } from '@/hooks/useTaskData';
import { useBuddyState } from '@/hooks/useBuddyState';
import { hapticImpact, hapticTick } from '@/lib/haptics';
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
};

type Target = { date: string; index: number; anchor?: string };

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
  overStrip: () => boolean;
};

const EMPTY: DayDragState = { session: null, hover: null, target: null };
const SPRING_MS = 480;
const EDGE_PX = 34;
const EDGE_MS = 520;
const SETTLE_MS = 190;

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

function insertInto(list: Task[], task: Task, index: number | null) {
  const rest = list.filter((t) => t.id !== task.id);
  const opens = rest.filter((t) => !t.completed);
  const anchor = index === null ? undefined : opens[index];
  let pos = anchor ? rest.indexOf(anchor) : rest.findIndex((t) => t.completed);
  if (pos === -1) pos = rest.length;
  const next = rest.slice();
  next.splice(pos, 0, task);
  return next;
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
    hoverSince: 0,
    edgeDir: 0,
    edgeSince: 0,
    raf: 0,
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
        const json = (await res.json().catch(() => ({}))) as { blockedRepeats?: number };
        return { ok: res.ok && !json.blockedRepeats, blocked: !!json.blockedRepeats };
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

  const alreadyHas = useCallback(
    (task: Task, to: string) => {
      const day = relativeDayLabel(to);
      showNotification(`${day.charAt(0).toUpperCase()}${day.slice(1)} already has “${task.text}”`);
    },
    [showNotification],
  );

  const commitGroup = useCallback(
    (session: DayDragSession, to: string, index: number | null, anchor?: string) => {
      const { task, from } = session;
      const today = todayYmd();
      if (cmpYmd(to, today) < 0 || to === from) return;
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
        session.onDrop?.();
        return;
      }
      const ids = movable.map((t) => t.id);
      const intoToday = to === today;
      const atIndex = intoToday ? todayPlacement(target, task, anchor).pos : index;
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
        const opens = rest.filter((t) => !t.completed);
        const at = index === null ? undefined : opens[index];
        let pos = at ? rest.indexOf(at) : rest.findIndex((t) => t.completed);
        if (pos === -1) pos = rest.length;
        const out = rest.slice();
        out.splice(pos, 0, ...movable);
        return out;
      });
      session.onDrop?.();
      void (async () => {
        let blocked = 0;
        let ok = false;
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
          const json = (await res.json().catch(() => ({}))) as { blockedRepeats?: number };
          ok = res.ok;
          blocked = Number(json.blockedRepeats ?? 0);
        } catch {
          ok = false;
        }
        window.dispatchEvent(new Event('board-refresh'));
        if (!ok) {
          showNotification('Couldn’t move those tasks. Try again.');
          return;
        }
        const kept = blocked + (all.length - movable.length);
        const moved = movable.length - blocked;
        showNotification(
          kept > 0
            ? `Moved ${plural(moved)} to ${day}. ${Day} already had ${kept === 1 ? '1 repeating task' : `${kept} repeating tasks`}.`
            : `Moved ${plural(moved)} to ${day}`,
        );
      })();
    },
    [listFor, patchDay, showNotification, tz],
  );

  const commit = useCallback(
    (
      session: DayDragSession,
      to: string,
      index: number | null,
      viaTile: boolean,
      anchor?: string,
    ) => {
      if (session.group) {
        commitGroup(session, to, index, anchor);
        return;
      }
      const { task, from } = session;
      const today = todayYmd();
      if (cmpYmd(to, today) < 0 || task.completed) return;
      if (to === from && (index === null || index === session.fromIndex)) return;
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
      if (from !== to) patchDay(from, (l) => l.filter((t) => t.id !== task.id));
      patchDay(to, (l) =>
        intoToday ? todayPlacement(l, task, anchor).list : insertInto(l, task, index),
      );
      const atIndex = placed ? placed.pos : index;

      const run = async (scope: RepeatMoveScope, futureTitle?: string) => {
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
                await sendMove(task.id, to, from, from === today ? 0 : Math.max(0, session.fromIndex));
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
    [alreadyHas, commitGroup, groupDaysOf, listFor, patchDay, sendFutureMove, sendMove, showNotification],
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

  const tick = useCallback(() => {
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
        if (px < sr.left + 40) stripV = -7;
        else if (px > sr.right - 40) stripV = 7;
      }
    }

    if (hover !== st.hover) {
      r.hoverSince = now;
      if (hover) hapticTick();
    } else if (hover && hover !== view && now - r.hoverSince > SPRING_MS) {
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
    } else if (edge && now - r.edgeSince > EDGE_MS) {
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
        if (s.source === 'peek' && !(s.group && s.from === today)) {
          const root = document.querySelector<HTMLElement>('[data-hint="task-list"]');
          const rows = root
            ? root.querySelectorAll<HTMLElement>('[data-row][data-task-id][data-is-active="true"]')
            : null;
          const probe = py - r.dy + s.height / 2;
          let shift = 0;
          let index = 0;
          let anchor: string | undefined;
          let anchorTop = 0;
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
              const id = row.dataset.taskId ?? '';
              if (!anchor && probe <= top + rr.height / 2) {
                anchor = id;
                anchorTop = top;
                slot = { left: rr.left, top };
              }
              if (!anchor) index++;
              last = { id, bottom: top + rr.height, left: rr.left };
            }
          }
          if (!anchor && last) {
            anchor = `after:${last.id}`;
            slot = { left: last.left, top: last.bottom };
          }
          if (anchorTop && slot && !slot.tile) slot = { left: slot.left, top: anchorTop };
          target = { date: today, index, anchor };
          if (st.target && st.target.date === today && st.target.anchor !== anchor) hapticTick();
        }
      } else if (cmpYmd(view, today) >= 0 && !(s.group && view === s.from)) {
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
          const probe = py - r.dy + s.height / 2;
          const rows = ul.querySelectorAll<HTMLElement>('[data-peek-row]');
          const tops: number[] = [];
          let after = false;
          let end = ur.top;
          for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (row.dataset.source === 'true') {
              after = true;
              continue;
            }
            if (row.dataset.open !== 'true') break;
            const top = ur.top + row.offsetTop - (after ? s.height : 0);
            tops.push(top + row.offsetHeight / 2);
            end = top + row.offsetHeight;
          }
          let index = 0;
          while (index < tops.length && probe > tops[index]) index++;
          const slotTop =
            index < tops.length
              ? (() => {
                  let seen = -1;
                  let afterSrc = false;
                  for (let i = 0; i < rows.length; i++) {
                    const row = rows[i];
                    if (row.dataset.source === 'true') {
                      afterSrc = true;
                      continue;
                    }
                    seen++;
                    if (seen === index) return ur.top + row.offsetTop - (afterSrc ? s.height : 0);
                  }
                  return end;
                })()
              : end;
          target = { date: view, index };
          slot = { left: ur.left, top: slotTop };
          if (st.target && st.target.date === view && st.target.index !== index) hapticTick();
        }
      }
    }
    r.slot = slot;
    r.inStrip = inStrip;
    store.set({ hover, target });

    let scrollV = 0;
    if (s.source === 'peek' && r.armedY && !inStrip) {
      const vh = window.innerHeight;
      if (py < 90) scrollV = -Math.min(22, Math.ceil((90 - py) / 4));
      else if (py > vh - 140) scrollV = Math.min(22, Math.ceil((py - (vh - 140)) / 4));
    }
    if (strip && stripV) strip.scrollLeft += stripV;
    if (scrollV) {
      const main = document.getElementById('main-scroll');
      if (main && main.scrollHeight > main.clientHeight) main.scrollTop += scrollV;
      else window.scrollBy(0, scrollV);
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
      r.edgeDir = 0;
      r.hoverSince = 0;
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
      const onUp = () => apiRef.current.release();
      const onMouseMove = (e: PointerEvent) => {
        if (e.pointerType === 'mouse' && e.buttons === 0) onUp();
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
        window.addEventListener('pointercancel', onUp);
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
        window.removeEventListener('pointercancel', onUp);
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
    const st = store.get();
    const s = st.session;
    if (!s || r.settling) return false;
    stopLoop();
    const today = todayYmd();
    const dest = st.hover
      ? { date: st.hover, index: null as number | null, tile: true, anchor: undefined as string | undefined }
      : st.target
        ? {
            date: st.target.date,
            index: st.target.index as number | null,
            tile: false,
            anchor: st.target.anchor,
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
        commit(s, dest.date, dest.index, dest.tile, dest.anchor);
        store.set(EMPTY);
        return true;
      }
      r.landing = r.slot;
      r.settling = true;
      window.setTimeout(() => {
        commit(s, dest.date, dest.index, dest.tile, dest.anchor);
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
      if (dest) commit(s, dest.date, dest.index, dest.tile, dest.anchor);
      window.requestAnimationFrame(() => {
        r.settling = false;
        store.set(EMPTY);
      });
    };
    if (!ghost || reduced) {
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
      overStrip: () => {
        const r = rt.current;
        if (!store.get().session || !r.strip) return false;
        const sr = r.strip.getBoundingClientRect();
        return r.py <= sr.bottom + 48;
      },
      setGhost: (el) => {
        const r = rt.current;
        r.ghost = el;
        if (el) el.style.transform = `translate3d(${r.px - r.dx}px, ${r.py - r.dy}px, 0)`;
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
    if (anchor === taskId) return s.session.height;
    if (anchor === `after:${taskId}`) return -s.session.height;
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
  const id = useDayDragValue((s) => (s.session?.source === 'peek' ? s.session.task.id : null));
  return !!id && taskIds.indexOf(id) !== -1;
}

export type GrabHandler = (x: number, y: number, el: HTMLElement) => void;

export function startPeekGrab(
  e: ReactPointerEvent<HTMLElement>,
  onGrab: GrabHandler,
  opts: { mouseNeedsMove?: boolean; touchMs?: number } = {},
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
    window.removeEventListener('pointermove', move);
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
    if (mouse && (dx > 5 || dy > 5)) fire(ev.clientX, ev.clientY);
    else if (!mouse && (dx > 8 || dy > 8)) stop();
  };
  if (!(mouse && opts.mouseNeedsMove))
    timer = window.setTimeout(() => fire(sx, sy), mouse ? 150 : opts.touchMs ?? 260);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
}
