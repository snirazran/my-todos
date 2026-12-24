import useSWR, { mutate } from 'swr';
import { useCallback, useState, useRef, useEffect } from 'react';
import { format } from 'date-fns';
import { useAuth } from '@/components/auth/AuthContext';
import { useNotification } from '@/components/providers/NotificationProvider';
import { useReminderScheduler } from '@/hooks/useReminderScheduler';
import { INVENTORY_KEY, INVENTORY_SUMMARY_KEY } from '@/hooks/useInventory';
import { SECTIONS_KEY } from '@/hooks/useSections';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { markFlyEarn } from '@/lib/flyEarn';
import { syncQuestProgress } from '@/lib/questClaims';
import Fly from '@/components/ui/fly';
import { useUIStore } from '@/lib/uiStore';
import { recordTaskCompleted } from '@/lib/widget/prompt';
import {
  beginToggle,
  endToggle,
  isLatestToggle,
  withCompletion,
  withPendingToggles,
} from '@/lib/pendingToggles';
import { syncLeapHop } from '@/components/leap/syncLeapHop';
import {
  applyAdventureResponse,
  countAdventureTask,
  refreshAdventure,
} from '@/hooks/useAdventure';
import type { AdventureResponse } from '@/lib/adventure/adventure';
import type { LeapHopResult } from '@/lib/leap/types';
import { HUNGER_FULL_SNAP_MS, TASK_HUNGER_REWARD_MS } from '@/lib/hungerLogic';

// --- Types ---
export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  text: string;
  completed: boolean;
  order?: number;
  type?: 'regular' | 'weekly' | 'backlog';
  origin?: 'regular' | 'weekly' | 'backlog';
  kind?: 'regular' | 'weekly' | 'backlog';
  tags?: string[];
  notes?: string;
  checklist?: ChecklistItem[];
  repeatMode?:
    | 'none'
    | 'daily'
    | 'weekdays'
    | 'weekend'
    | 'weekly'
    | 'monthly'
    | 'custom';
  repeatGroupId?: string;
  date?: string;
  completedDates?: string[];
  /** Consecutive-completion streak for a repeating task, as of today. */
  streak?: number;
  /** Flies ticking this row would pay right now, streak rate included. */
  flyWorth?: number;
  frogodoroSettings?: {
    focusDuration: number;
    breakDuration: number;
  };
  frogodoroSession?: {
    date: string;
    focusTime: number;
    breakTime: number;
  } | null;
  calendarEventId?: string;
  startTime?: string;
  endTime?: string;
  reminder?: string;
  isStarter?: boolean;
  sectionId?: string | null;
}

export interface TaskSection {
  id: string;
  name: string;
  order: number;
  collapsed: boolean;
  tagIds?: string[];
}

export type FlyStatus = {
  balance: number;
  earnedToday: number;
  limit: number;
  limitHit: boolean;
  justHitLimit?: boolean;
  isPremium?: boolean;
  payingCompletionsLeft?: number;
  plusLimit?: number;
  blockedReason?: 'backdated' | 'completions' | 'cap' | 'breaker';
};

export type MilestonePayout = {
  taskId: string;
  taskText: string;
  day: number;
  flies: number;
  giftItemId?: string;
  shields: number;
};

export type JarStatus = {
  pebbles: number;
  pebblesAdded: number;
  giftsEarned: number;
  giftItemId: string;
  pebblesToNextGift: number;
  weeklyGiftLocked: boolean;
};

export type HungerStatus = {
  hunger: number;
  stolenFlies: number;
  maxHunger: number;
};

interface TasksResponse {
  tasks: Task[];
  weeklyIds?: string[];
  sections?: TaskSection[];
  flyStatus: FlyStatus;
  hungerStatus?: HungerStatus;
  dailyTasksCount?: number;
}

type ExclusionSource = 'today' | 'backlog';

type FrogodoroSession = NonNullable<Task['frogodoroSession']>;

type FrogodoroProgressEvent = CustomEvent<{
  taskId: string;
  session: FrogodoroSession;
}>;

type UseTaskDataOptions = {
  includeBacklog?: boolean;
};

// --- Fetcher ---
const fetcher = (url: string) =>
  fetch(url, { cache: 'no-store' }).then((res) => res.json());

export const fetchTodayTasks = (url: string) =>
  fetcher(url).then(withPendingToggles);

/** SWR key for today's list. Shared so cache readers can't drift from it. */
export function todayTasksKey(dateStr: string, tz: string) {
  return `/api/tasks?date=${dateStr}&timezone=${encodeURIComponent(tz)}`;
}

// --- Helper for Optimistic Updates ---
const sortTasks = (ts: Task[]) => {
  return [...ts].sort((a, b) => {
    return (a.order ?? 0) - (b.order ?? 0);
  });
};

const NO_TAGS: { id: string; name: string; color: string }[] = [];
const NO_SECTIONS: TaskSection[] = [];

export function useTaskData({
  includeBacklog = true,
}: UseTaskDataOptions = {}) {
  const { user } = useAuth();
  const { showNotification, hideNotification } = useNotification();
  const { cancelNotification } = useReminderScheduler();

  const today = new Date();
  const dateStr = format(today, 'yyyy-MM-dd');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  // Map<TaskId, SourceList>
  // Tracks where a task should be HIDDEN from until it appears in destination
  const [pendingExclusions, setPendingExclusions] = useState(
    new Map<string, ExclusionSource>(),
  );

  // Track pending moves for loading indicators (count only)
  const [pendingToBacklog, setPendingToBacklog] = useState(0);
  const [pendingToToday, setPendingToToday] = useState(0);

  // --- SWR Keys ---
  const todayKey = user ? todayTasksKey(dateStr, tz) : null;
  const backlogKey =
    user && includeBacklog ? `/api/tasks?view=board&day=-1` : null;

  // --- Data Fetching ---
  const {
    data: todayData,
    mutate: mutateToday,
    isLoading: isLoadingToday,
  } = useSWR<TasksResponse>(todayKey, fetchTodayTasks, {
    refreshInterval: 0,
    revalidateOnFocus: false,
  });

  const {
    data: backlogData,
    mutate: mutateBacklog,
    isLoading: isLoadingBacklog,
  } = useSWR<Task[]>(backlogKey, fetcher, {
    refreshInterval: 0,
    revalidateOnFocus: false,
  });

  // Wallet balance lives in the inventory summary cache, which every
  // fly-granting flow (task rewards, quest claims, shop, friends) patches;
  // todayData's flyStatus only refreshes on task fetches and goes stale when
  // flies arrive from elsewhere.
  const { data: inventorySummary } = useSWR<{
    wardrobe?: { flies?: number };
  }>(user ? INVENTORY_SUMMARY_KEY : null, bootstrapFetcher, {
    revalidateOnFocus: false,
  });

  const todayDataRef = useRef(todayData);
  todayDataRef.current = todayData;

  // --- External Event Listeners ---
  useEffect(() => {
    const handleUpdate = () => {
      mutateToday();
      if (includeBacklog) mutateBacklog();
    };

    window.addEventListener('tags-updated', handleUpdate);
    window.addEventListener('board-refresh', handleUpdate);

    return () => {
      window.removeEventListener('tags-updated', handleUpdate);
      window.removeEventListener('board-refresh', handleUpdate);
    };
  }, [includeBacklog, mutateToday, mutateBacklog]);

  useEffect(() => {
    const handleFrogodoroProgress = (event: Event) => {
      const { taskId, session } = (event as FrogodoroProgressEvent).detail ?? {};
      if (!taskId || !session) return;

      mutateToday((current) => {
        if (!current) return current;
        return {
          ...current,
          tasks: current.tasks.map((task) => {
            if (task.id !== taskId) return task;
            const existing = task.frogodoroSession;
            return {
              ...task,
              frogodoroSession: {
                date: session.date,
                focusTime: (existing?.focusTime ?? 0) + (session.focusTime ?? 0),
                breakTime: (existing?.breakTime ?? 0) + (session.breakTime ?? 0),
              },
            };
          }),
        };
      }, { revalidate: false });
    };

    window.addEventListener('frogodoro-progress-saved', handleFrogodoroProgress);
    return () => {
      window.removeEventListener('frogodoro-progress-saved', handleFrogodoroProgress);
    };
  }, [mutateToday]);

  // --- Cleanup Effect ---
  // Remove exclusions when task is confirmed gone from source list
  useEffect(() => {
    if (pendingExclusions.size === 0) return;

    setPendingExclusions((prev) => {
      const next = new Map(prev);
      let changed = false;

      const effectiveToday = todayData?.tasks || [];
      const effectiveBacklog = backlogData || [];

      // Only cleanup if we actually have data loaded for the check
      if (!todayData && !backlogData) return prev;

      // Check each pending exclusion
      Array.from(next.entries()).forEach(([id, source]) => {
        if (source === 'today') {
          // If excluded from Today, wait until it's actually GONE from Today
          const inToday = effectiveToday.some((t) => t.id === id);
          if (!inToday && todayData) {
            next.delete(id);
            changed = true;
          }
        } else if (source === 'backlog') {
          // If excluded from Backlog, wait until gone from Backlog
          const inBacklog = effectiveBacklog.some((t) => t.id === id);
          if (!inBacklog && backlogData) {
            next.delete(id);
            changed = true;
          }
        }
      });

      return changed ? next : prev;
    });
  }, [todayData, backlogData]);

  // --- Derived State ---
  // Filter Today: Hide if excluded from 'today'
  const tasks = (todayData?.tasks || []).filter(
    (t) => pendingExclusions.get(t.id) !== 'today',
  );

  const weeklyIds = new Set(todayData?.weeklyIds || []);
  const summaryFlies = inventorySummary?.wardrobe?.flies;
  const baseFlyStatus = todayData?.flyStatus || {
    balance: 0,
    earnedToday: 0,
    limit: 50,
    limitHit: false,
  };
  const flyStatus =
    typeof summaryFlies === 'number' && Number.isFinite(summaryFlies)
      ? { ...baseFlyStatus, balance: summaryFlies }
      : baseFlyStatus;
  const hungerStatus = todayData?.hungerStatus || {
    hunger: 0,
    stolenFlies: 0,
    maxHunger: 0,
  };
  // Filter Backlog: Hide if excluded from 'backlog'
  const backlogTasks = (Array.isArray(backlogData) ? backlogData : []).filter(
    (t) => pendingExclusions.get(t.id) !== 'backlog',
  );

  // --- Actions ---

  /**
   * Toggle Task Completion
   */
  const toggleTask = useCallback(
    async (taskId: string, forceState?: boolean) => {
      const latest = todayDataRef.current;
      if (!latest || (includeBacklog && !backlogData)) return;
      const task = (latest.tasks || []).find((t) => t.id === taskId);
      if (!task) return;

      const nextCompleted = forceState ?? !task.completed;
      // Skip if no change
      if (nextCompleted === task.completed) return;

      const toggle = beginToggle(taskId, nextCompleted);
      let hungerBefore: HungerStatus | undefined;
      let optimisticHunger: HungerStatus | undefined;

      // Revalidate: false to prevent immediate fetch override
      mutateToday(
        (curr) => {
          if (!curr) return curr;
          hungerBefore = curr.hungerStatus;
          optimisticHunger = hungerBefore;
          if (nextCompleted && hungerBefore && hungerBefore.maxHunger > 0) {
            const fed = Math.min(
              hungerBefore.maxHunger,
              Math.max(0, hungerBefore.hunger) + TASK_HUNGER_REWARD_MS,
            );
            optimisticHunger = {
              ...hungerBefore,
              hunger:
                hungerBefore.maxHunger - fed <= HUNGER_FULL_SNAP_MS
                  ? hungerBefore.maxHunger
                  : fed,
            };
          }
          return {
            ...curr,
            tasks: sortTasks(
              curr.tasks.map((t) =>
                t.id === taskId ? withCompletion(t, nextCompleted) : t,
              ),
            ),
            hungerStatus: optimisticHunger,
          };
        },
        { revalidate: false },
      );
      const releaseEnergy = nextCompleted ? countAdventureTask(taskId, dateStr) : undefined;

      try {
        const res = await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: dateStr,
            taskId,
            completed: nextCompleted,
            timezone: tz,
          }),
        });

        const json = await res.json();

        if (json.ok) {
          if (nextCompleted && !task.isStarter) recordTaskCompleted();
          void syncQuestProgress();
          if (json.adventure) applyAdventureResponse(json.adventure as AdventureResponse);
          else if (nextCompleted) refreshAdventure();
          // Update Fly/Hunger status if returned
          // We use a functional update to ensure we're modifying the LATEST state (which might include the optimistic change)
          if (json.flyStatus || json.hungerStatus) {
            const newFlyStatus = json.flyStatus as FlyStatus | undefined;

            // Push the new fly balance into the inventory caches so the
            // header's fly counter updates instantly — without this, the
            // header reads from /api/skins/inventory and only refreshes
            // after a page reload.
            if (newFlyStatus) {
              if (nextCompleted) markFlyEarn();
              const nextBalance = newFlyStatus.balance;
              const patch = (curr: any) => {
                if (!curr?.wardrobe) return curr;
                if (curr.wardrobe.flies === nextBalance) return curr;
                return {
                  ...curr,
                  wardrobe: { ...curr.wardrobe, flies: nextBalance },
                };
              };
              mutate(INVENTORY_KEY, patch, { revalidate: false });
              mutate(INVENTORY_SUMMARY_KEY, patch, { revalidate: false });
            }

            // NOTIFICATIONS
            if (newFlyStatus) {
              if (newFlyStatus.justHitLimit) {
                // The Plus pitch only makes sense while Plus actually buys a
                // bigger day; the caps are admin-tunable and can be equal.
                if (
                  newFlyStatus.isPremium ||
                  !newFlyStatus.plusLimit ||
                  newFlyStatus.plusLimit <= newFlyStatus.limit
                ) {
                  showNotification(
                    <div className="flex w-full items-center gap-3">
                      <div className="grid h-12 w-12 shrink-0 place-items-center">
                        <Fly size={44} y={-2} />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="text-[14px] font-black text-foreground">
                          Daily max reached — {newFlyStatus.limit} flies!
                        </span>
                        <span className="mt-0.5 text-[13px] font-bold text-muted-foreground">
                          Incredible focus today
                        </span>
                      </div>
                    </div>,
                    undefined,
                    { durationMs: 5000 },
                  );
                } else {
                  showNotification(
                    <button
                      type="button"
                      onClick={() => {
                        useUIStore.getState().setPremiumModalOpen(true, 'daily_fly_limit');
                        hideNotification();
                      }}
                      className="flex w-full items-center gap-3 text-left"
                    >
                      <div className="grid h-12 w-12 shrink-0 place-items-center">
                        <Fly size={44} y={-2} />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="text-[14px] font-black text-foreground">
                          Daily limit reached — {newFlyStatus.limit} flies
                        </span>
                        <span className="mt-0.5 text-[12px] font-bold text-primary">
                          Go Premium for up to {newFlyStatus.plusLimit} flies a
                          day →
                        </span>
                      </div>
                    </button>,
                    undefined,
                    { durationMs: 8000 },
                  );
                }
              }
            }

            const milestone = json.milestone as MilestonePayout | undefined;
            if (milestone) {
              const extras = [
                milestone.giftItemId ? 'a gift' : null,
                milestone.shields ? 'a Lily Pad' : null,
              ].filter(Boolean);
              showNotification(
                <div className="flex w-full items-center gap-3">
                  <div className="grid h-12 w-12 shrink-0 place-items-center">
                    <Fly size={44} y={-2} />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className="text-[14px] font-black text-foreground">
                      {milestone.day}-day streak — +{milestone.flies} flies
                    </span>
                    <span className="mt-0.5 truncate text-[13px] font-bold text-muted-foreground">
                      {milestone.taskText}
                      {extras.length ? ` · ${extras.join(' + ')}` : ''}
                    </span>
                  </div>
                </div>,
                undefined,
                { durationMs: 7000 },
              );
            }

            const jar = json.jar as JarStatus | undefined;
            if (nextCompleted && jar?.giftsEarned) {
              showNotification(
                <div className="flex w-full flex-col leading-tight">
                  <span className="text-[14px] font-black text-foreground">
                    The jar filled — a gift is waiting
                  </span>
                  <span className="mt-0.5 text-[13px] font-bold text-muted-foreground">
                    Everything you finished past the daily catch
                  </span>
                </div>,
                undefined,
                { durationMs: 6000 },
              );
            } else if (nextCompleted && jar?.pebblesAdded) {
              showNotification(
                <div className="flex w-full flex-col leading-tight">
                  <span className="text-[14px] font-black text-foreground">
                    Pebble in the jar — {jar.pebblesToNextGift} to a gift
                  </span>
                  <span className="mt-0.5 text-[13px] font-bold text-muted-foreground">
                    Today&apos;s flies are all caught
                  </span>
                </div>,
                undefined,
                { durationMs: 5000 },
              );
            } else if (
              nextCompleted &&
              newFlyStatus?.blockedReason === 'backdated'
            ) {
              showNotification(
                <span>Logged for that day — too old to earn flies.</span>,
                undefined,
                { durationMs: 5000 },
              );
            }

            if (json.lateForStreak) {
              showNotification(
                <span>
                  Logged for that day — too late to count toward the streak.
                </span>,
                undefined,
                { durationMs: 6000 },
              );
            }

            mutateToday(
              (curr) => {
                if (!curr) return curr;

                // Check if values actually changed to avoid re-render if identical
                const flyChanged =
                  JSON.stringify(curr.flyStatus) !==
                  JSON.stringify(json.flyStatus);
                const hungerChanged =
                  JSON.stringify(curr.hungerStatus) !==
                  JSON.stringify(json.hungerStatus);
                const tasksCountChanged =
                  curr.dailyTasksCount !== json.dailyTasksCount;

                if (!flyChanged && !hungerChanged && !tasksCountChanged)
                  return curr;

                return {
                  ...curr,
                  flyStatus: json.flyStatus || curr.flyStatus,
                  hungerStatus: json.hungerStatus || curr.hungerStatus,
                  dailyTasksCount: json.dailyTasksCount ?? curr.dailyTasksCount,
                };
              },
              { revalidate: false },
            );
          }
          if (nextCompleted) {
            syncLeapHop(json.leap as LeapHopResult | undefined);
          }
        } else {
          throw new Error(json.error || 'Failed to toggle');
        }
      } catch (e) {
        console.error('Toggle failed', e);
        if (isLatestToggle(toggle)) {
          mutateToday(
            (curr) =>
              curr && {
                ...curr,
                tasks: curr.tasks.map((t) =>
                  t.id === taskId ? withCompletion(t, !nextCompleted) : t,
                ),
                hungerStatus:
                  curr.hungerStatus === optimisticHunger
                    ? hungerBefore
                    : curr.hungerStatus,
              },
            { revalidate: false },
          );
        }
        if (nextCompleted) refreshAdventure();
      } finally {
        endToggle(toggle);
        releaseEnergy?.();
      }
    },
    [dateStr, backlogData, includeBacklog, mutateToday, tz, sortTasks],
  );

  /**
   * Move Task: Today -> Backlog
   */
  const moveTaskToBacklog = useCallback(
    async (taskIdOrTask: string | Task) => {
      if (!todayData || !backlogData) return;
      const taskId =
        typeof taskIdOrTask === 'string' ? taskIdOrTask : taskIdOrTask.id;
      const task = tasks.find((t) => t.id === taskId);
      if (!task) return;

      // Snapshot for rollback
      const prevToday = todayData;
      const prevBacklog = backlogData;

      // 1. Manual Optimistic Update (No Revalidate)
      // Remove from Today
      mutateToday(
        {
          ...todayData,
          tasks: todayData.tasks.filter((t) => t.id !== taskId),
        },
        { revalidate: false },
      );

      // Add to Backlog (Append)
      mutateBacklog(
        [
          ...backlogData,
          { ...task, type: 'backlog', origin: 'regular', order: 9999 }, // provisional order
        ],
        { revalidate: false },
      );

      try {
        await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            taskId,
            move: { type: 'backlog' },
            timezone: tz,
          }),
        });

        showNotification('Moved to Saved Tasks', async () => {
          // UNDO Logic: Reverse Manual Update

          // Re-add to Today
          mutateToday(
            (curr) =>
              curr
                ? {
                    ...curr,
                    tasks: sortTasks([...curr.tasks, task]), // approximate sort
                  }
                : curr,
            { revalidate: false },
          );

          // Remove from Backlog
          mutateBacklog((curr) => (curr || []).filter((t) => t.id !== taskId), {
            revalidate: false,
          });

          // API Reverse
          await fetch('/api/tasks', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              taskId,
              move: { type: 'regular', date: dateStr },
              timezone: tz,
            }),
          });
        });
        void syncQuestProgress();
      } catch (e) {
        console.error('Move to backlog failed', e);
        // Rollback
        mutateToday(prevToday, { revalidate: false });
        mutateBacklog(prevBacklog, { revalidate: false });
      }
    },
    [
      todayData,
      backlogData,
      tasks,
      mutateToday,
      mutateBacklog,
      dateStr,
      showNotification,
      tz,
      sortTasks,
    ],
  );

  /**
   * Move Task: Backlog -> Today
   */
  const moveTaskToToday = useCallback(
    async (item: {
      id: string;
      text: string;
      type?: 'regular' | 'weekly' | 'backlog';
      tags?: string[];
    }) => {
      if (!todayData || !backlogData) return;

      // Snapshot
      const prevToday = todayData;
      const prevBacklog = backlogData;

      // 1. Manual Optimistic Update (No Revalidate)
      // Remove from Backlog
      mutateBacklog(
        backlogData.filter((t) => t.id !== item.id),
        { revalidate: false },
      );

      // Add to Today
      mutateToday(
        {
          ...todayData,
          tasks: [
            ...todayData.tasks,
            {
              ...item,
              id: item.id,
              completed: false,
              type: 'regular',
              order: 9999,
            } as Task,
          ],
        },
        { revalidate: false },
      );

      try {
        await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            taskId: item.id,
            move: { type: 'regular', date: dateStr },
            timezone: tz,
          }),
        });

        showNotification('Moved to Today', async () => {
          // UNDO Logic: Reverse Manual Update
          // Remove from Today
          mutateToday(
            (curr) =>
              curr
                ? {
                    ...curr,
                    tasks: curr.tasks.filter((t) => t.id !== item.id),
                  }
                : curr,
            { revalidate: false },
          );

          // Add back to Backlog
          mutateBacklog(
            (curr) => [
              ...(curr || []),
              {
                ...item,
                id: item.id,
                completed: false,
                type: 'backlog',
              } as Task,
            ],
            { revalidate: false },
          );

          // Reverse move: Today -> Backlog
          await fetch('/api/tasks', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              taskId: item.id,
              move: { type: 'backlog' },
              timezone: tz,
            }),
          });
        });
      } catch (e) {
        console.error('Move to today failed', e);
        // Rollback
        mutateToday(prevToday, { revalidate: false });
        mutateBacklog(prevBacklog, { revalidate: false });
      }
    },
    [
      todayData,
      backlogData,
      tasks,
      mutateToday,
      mutateBacklog,
      dateStr,
      showNotification,
      tz,
    ],
  );

  /**
   * Delete Task (Today)
   */
  /**
   * Delete Task (Today)
   */
  const deleteTask = useCallback(
    async (taskId: string, forcePermanent?: boolean) => {
      setPendingExclusions((prev) => new Map(prev).set(taskId, 'today'));
      const prevToday = todayData;

      // Optimistic
      if (todayData) {
        mutateToday(
          {
            ...todayData,
            tasks: todayData.tasks.filter((t) => t.id !== taskId),
          },
          { revalidate: false },
        );
      }

      try {
        await fetch('/api/tasks', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: dateStr,
            taskId,
            permanent: forcePermanent,
            timezone: tz,
          }),
        });
        cancelNotification(taskId);
        void syncQuestProgress();
      } catch (e) {
        console.error('Delete failed', e);
        // Rollback
        if (prevToday) mutateToday(prevToday, { revalidate: false });
        setPendingExclusions((prev) => {
          const next = new Map(prev);
          next.delete(taskId);
          return next;
        });
      }
    },
    [todayData, tasks, mutateToday, dateStr, showNotification, tz],
  );

  /**
   * Duplicate a task onto today or tomorrow as a fresh, uncompleted task.
   */
  const duplicateTask = useCallback(
    async (taskId: string, when: 'today' | 'tomorrow') => {
      const d = new Date();
      if (when === 'tomorrow') d.setDate(d.getDate() + 1);
      const dateKey = format(d, 'yyyy-MM-dd');
      try {
        const res = await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ duplicateFrom: taskId, date: dateKey, timezone: tz }),
        });
        const data = await res.json();
        if (when === 'today' && data?.tasks?.[0] && todayData) {
          mutateToday(
            { ...todayData, tasks: sortTasks([...todayData.tasks, data.tasks[0]]) },
            { revalidate: false },
          );
        }
      } catch (e) {
        console.error('Duplicate failed', e);
      } finally {
        mutateToday();
        if (includeBacklog) mutateBacklog();
      }
    },
    [todayData, mutateToday, mutateBacklog, tz, includeBacklog, sortTasks],
  );

  /**
   * Delete an entire repeat series — the linked group (daily/weekdays) or a
   * lone weekly task across all weeks.
   */
  const deleteTaskSeries = useCallback(
    async (taskId: string) => {
      const prevToday = todayData;
      const prevBacklog = backlogData;
      const groupId =
        todayData?.tasks.find((t) => t.id === taskId)?.repeatGroupId ??
        (Array.isArray(backlogData)
          ? backlogData.find((t) => t.id === taskId)?.repeatGroupId
          : undefined);
      const matches = (t: Task) =>
        groupId ? t.repeatGroupId === groupId : t.id === taskId;

      if (todayData) {
        mutateToday(
          { ...todayData, tasks: todayData.tasks.filter((t) => !matches(t)) },
          { revalidate: false },
        );
      }
      if (Array.isArray(backlogData)) {
        mutateBacklog(backlogData.filter((t) => !matches(t)), {
          revalidate: false,
        });
      }

      try {
        await fetch('/api/tasks', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId, deleteSeries: true, timezone: tz }),
        });
        cancelNotification(taskId);
        void syncQuestProgress();
      } catch (e) {
        console.error('Delete series failed', e);
        if (prevToday) mutateToday(prevToday, { revalidate: false });
        if (prevBacklog) mutateBacklog(prevBacklog, { revalidate: false });
      }
    },
    [
      todayData,
      backlogData,
      mutateToday,
      mutateBacklog,
      tz,
      cancelNotification,
      showNotification,
    ],
  );

  /**
   * Delete Task (Backlog)
   */
  const deleteBacklogTask = useCallback(
    async (taskId: string) => {
      setPendingExclusions((prev) => new Map(prev).set(taskId, 'backlog'));
      const prevBacklog = backlogData;

      // Optimistic
      if (backlogData) {
        mutateBacklog(
          backlogData.filter((t) => t.id !== taskId),
          { revalidate: false },
        );
      }

      try {
        await fetch('/api/tasks?view=board', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ day: -1, taskId, timezone: tz }),
        });
      } catch (e) {
        console.error('Backlog delete failed', e);
        // Rollback
        if (prevBacklog) mutateBacklog(prevBacklog, { revalidate: false });
        setPendingExclusions((prev) => {
          const next = new Map(prev);
          next.delete(taskId);
          return next;
        });
      }
    },
    [backlogData, mutateBacklog, tz],
  );

  /**
   * Reorder Tasks (Today)
   */
  const reorderTasks = useCallback(
    async (newTasks: Task[]) => {
      const sectionsToExpand: string[] = [];
      const previousTasks = new Map(todayData?.tasks.map((t) => [t.id, t]));

      // Optimistic
      if (todayData) {
        // CRITICAL: We must update the 'order' property on the tasks themselves,
        // because TaskList now explicitly sorts by 'order'.
        const reorderedOptimistic = newTasks.map((t, i) => ({
          ...t,
          order: i,
        }));

        const reorderedIds = new Set(newTasks.map((t) => t.id));
        const otherTasks = todayData.tasks.filter(
          (t) => !reorderedIds.has(t.id),
        );
        const movedIntoSectionIds = new Set<string>();

        for (const task of newTasks) {
          const previousSectionId =
            previousTasks.get(task.id)?.sectionId ?? null;
          const nextSectionId = task.sectionId ?? null;
          if (nextSectionId && nextSectionId !== previousSectionId) {
            movedIntoSectionIds.add(nextSectionId);
          }
        }

        for (const section of todayData.sections ?? []) {
          if (section.collapsed && movedIntoSectionIds.has(section.id)) {
            sectionsToExpand.push(section.id);
          }
        }
        const expandingSectionIds = new Set(sectionsToExpand);

        await mutateToday(
          {
            ...todayData,
            tasks: [...reorderedOptimistic, ...otherTasks],
            sections: (todayData.sections ?? []).map((section) =>
              expandingSectionIds.has(section.id)
                ? { ...section, collapsed: false }
                : section,
            ),
          },
          { revalidate: false },
        );
      }

      try {
        const results = await Promise.all([
          fetch('/api/tasks?view=board', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              dateKey: dateStr,
              timezone: tz,
              reorderOnly: true,
              tasks: newTasks.map((t) => {
                const sectionId = t.sectionId ?? null;
                const changed = (previousTasks.get(t.id)?.sectionId ?? null) !== sectionId;
                return changed ? { id: t.id, sectionId } : { id: t.id };
              }),
            }),
          }),
          ...sectionsToExpand.map((sectionId) =>
            fetch('/api/sections', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sectionId, collapsed: false }),
            }),
          ),
        ]);
        if (results.some((response) => !response.ok)) throw new Error('Order not saved');
      } catch {
        showNotification('Couldn’t save the new order. Try again.');
        await mutateToday(todayData, { revalidate: true });
      }
    },
    [todayData, mutateToday, dateStr, tz, showNotification],
  );

  const mutateSections = useCallback(
    (updater: (cur: TaskSection[]) => TaskSection[]) => {
      if (!todayData) return;
      mutateToday(
        { ...todayData, sections: updater(todayData.sections ?? []) },
        { revalidate: false },
      );
    },
    [todayData, mutateToday],
  );

  const adoptTaggedTasksLocally = useCallback(
    (sectionId: string, tagIds: string[]) => {
      if (tagIds.length === 0) return;
      mutateToday(
        (cur) => {
          if (!cur) return cur;
          const rules = new Map(
            (cur.sections ?? []).map((sec) => [
              sec.id,
              sec.id === sectionId
                ? tagIds
                : (sec.tagIds ?? []).filter((id) => !tagIds.includes(id)),
            ]),
          );
          return {
            ...cur,
            tasks: cur.tasks.map((task) => {
              const tags = task.tags ?? [];
              if (task.sectionId === sectionId) return task;
              if (!tags.some((id) => tagIds.includes(id))) return task;
              const own = task.sectionId ? rules.get(task.sectionId) : undefined;
              if (own && own.some((id) => tags.includes(id))) return task;
              return { ...task, sectionId };
            }),
          };
        },
        { revalidate: false },
      );
    },
    [mutateToday],
  );

  const createSection = useCallback(
    async (name: string, tagIds: string[] = []) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const id = crypto.randomUUID?.() ?? `sec_${Date.now()}`;
      mutateSections((cur) => [
        ...cur,
        {
          id,
          name: trimmed,
          order: (cur[cur.length - 1]?.order ?? 0) + 1,
          collapsed: false,
          tagIds,
        },
      ]);
      adoptTaggedTasksLocally(id, tagIds);
      try {
        await fetch('/api/sections', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, name: trimmed, tagIds }),
        });
        mutate(SECTIONS_KEY);
        if (tagIds.length > 0) mutateToday();
      } catch (e) {
        console.error('Create section failed', e);
        mutateToday();
      }
    },
    [mutateSections, mutateToday, adoptTaggedTasksLocally],
  );

  const updateSection = useCallback(
    async (sectionId: string, patch: { name?: string; tagIds?: string[] }) => {
      const trimmed = patch.name?.trim();
      if (patch.name !== undefined && !trimmed) return;
      const previousTagIds =
        todayData?.sections?.find((s) => s.id === sectionId)?.tagIds ?? [];
      const addedTagIds = (patch.tagIds ?? []).filter(
        (id) => !previousTagIds.includes(id),
      );
      mutateSections((cur) =>
        cur.map((s) =>
          s.id === sectionId
            ? {
                ...s,
                ...(trimmed ? { name: trimmed } : {}),
                ...(patch.tagIds ? { tagIds: patch.tagIds } : {}),
              }
            : s,
        ),
      );
      adoptTaggedTasksLocally(sectionId, addedTagIds);
      try {
        await fetch('/api/sections', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sectionId,
            ...(trimmed ? { name: trimmed } : {}),
            ...(patch.tagIds ? { tagIds: patch.tagIds } : {}),
          }),
        });
        mutate(SECTIONS_KEY);
        if (addedTagIds.length > 0) mutateToday();
      } catch (e) {
        console.error('Update section failed', e);
        mutateToday();
      }
    },
    [todayData, mutateSections, mutateToday, adoptTaggedTasksLocally],
  );

  const setSectionCollapsed = useCallback(
    async (sectionId: string, collapsed: boolean) => {
      mutateSections((cur) =>
        cur.map((s) => (s.id === sectionId ? { ...s, collapsed } : s)),
      );
      try {
        await fetch('/api/sections', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sectionId, collapsed, timezone: tz }),
        });
      } catch (e) {
        console.error('Collapse section failed', e);
      }
    },
    [mutateSections, tz],
  );

  const deleteSection = useCallback(
    async (sectionId: string) => {
      if (todayData) {
        mutateToday(
          {
            ...todayData,
            sections: (todayData.sections ?? []).filter(
              (s) => s.id !== sectionId,
            ),
            tasks: todayData.tasks.map((t) =>
              t.sectionId === sectionId ? { ...t, sectionId: null } : t,
            ),
          },
          { revalidate: false },
        );
      }
      try {
        await fetch(`/api/sections?sectionId=${encodeURIComponent(sectionId)}`, {
          method: 'DELETE',
        });
        mutate(SECTIONS_KEY);
      } catch (e) {
        console.error('Delete section failed', e);
        mutateToday();
      }
    },
    [todayData, mutateToday],
  );

  const reorderSections = useCallback(
    async (orderedIds: string[]) => {
      mutateSections((cur) => {
        const byId = new Map(cur.map((s) => [s.id, s]));
        const next: TaskSection[] = [];
        orderedIds.forEach((id, i) => {
          const s = byId.get(id);
          if (s) next.push({ ...s, order: i + 1 });
        });
        for (const s of cur) if (!orderedIds.includes(s.id)) next.push(s);
        return next;
      });
      try {
        await fetch('/api/sections', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: orderedIds }),
        });
      } catch (e) {
        console.error('Reorder sections failed', e);
        mutateToday();
      }
    },
    [mutateSections, mutateToday],
  );

  /**
   * Edit Task Text
   */
  /**
   * Toggle Repeat (Weekly <-> Regular)
   */
  const toggleRepeat = useCallback(
    async (taskId: string) => {
      if (!todayData) return;
      const task = tasks.find((t) => t.id === taskId);
      if (!task) return;

      const prevToday = todayData;

      // Optimistic
      const isWeekly =
        task.type === 'weekly' || (todayData.weeklyIds || []).includes(taskId);
      const newType: 'regular' | 'weekly' = isWeekly ? 'regular' : 'weekly';

      const updatedTasks = todayData.tasks.map((t) =>
        t.id === taskId ? ({ ...t, type: newType } as Task) : t,
      );

      let newWeeklyIds = todayData.weeklyIds || [];
      if (newType === 'weekly') {
        if (!newWeeklyIds.includes(taskId))
          newWeeklyIds = [...newWeeklyIds, taskId];
      } else {
        newWeeklyIds = newWeeklyIds.filter((id) => id !== taskId);
      }

      mutateToday(
        {
          ...todayData,
          tasks: updatedTasks,
          weeklyIds: newWeeklyIds,
        },
        { revalidate: false },
      );

      try {
        await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: dateStr,
            taskId,
            toggleType: true,
            timezone: tz,
          }),
        });
      } catch (e) {
        console.error('Toggle repeat failed', e);
        mutateToday(prevToday, { revalidate: false });
      }
    },
    [todayData, tasks, mutateToday, dateStr, tz],
  );

  /**
   * Edit Task Text
   */
  const editTask = useCallback(
    async (
      taskId: string,
      newText: string,
      isBacklog: boolean,
      scope: 'one' | 'all' = 'one',
    ) => {
      const prevToday = todayData;
      const prevBacklog = backlogData;

      const groupId =
        todayData?.tasks.find((t) => t.id === taskId)?.repeatGroupId ??
        (Array.isArray(backlogData)
          ? backlogData.find((t) => t.id === taskId)?.repeatGroupId
          : undefined);
      const matches = (t: Task) =>
        scope === 'all' && groupId ? t.repeatGroupId === groupId : t.id === taskId;

      // Optimistic Update
      if (isBacklog && backlogData) {
        const updated = backlogData.map((t) =>
          matches(t) ? { ...t, text: newText } : t,
        );
        mutateBacklog(updated, { revalidate: false });
      } else if (!isBacklog && todayData) {
        const updated = todayData.tasks.map((t) =>
          matches(t) ? { ...t, text: newText } : t,
        );
        mutateToday({ ...todayData, tasks: updated }, { revalidate: false });
      }

      try {
        await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId, text: newText, scope, timezone: tz }),
        });
        if (scope === 'all') {
          void mutate(
            (key) => typeof key === 'string' && key.startsWith('/api/leap'),
          );
        }
      } catch (e) {
        console.error('Edit failed', e);
        // Rollback
        if (isBacklog && prevBacklog)
          mutateBacklog(prevBacklog, { revalidate: false });
        else if (!isBacklog && prevToday)
          mutateToday(prevToday, { revalidate: false });
      }
    },
    [backlogData, todayData, tasks, mutateBacklog, mutateToday, tz],
  );

  const scheduleTask = useCallback(
    async (
      taskId: string,
      data: { startTime: string; endTime: string; reminder: string },
      scope: 'one' | 'all' = 'one',
    ) => {
      const prevToday = todayData;

      const groupId = todayData?.tasks.find((t) => t.id === taskId)?.repeatGroupId;
      const matches = (t: Task) =>
        scope === 'all' && groupId ? t.repeatGroupId === groupId : t.id === taskId;

      // Optimistic update
      if (todayData) {
        const updated = todayData.tasks.map((t) => {
          if (matches(t)) {
            return {
              ...t,
              startTime: data.startTime || undefined,
              endTime: data.endTime || undefined,
              reminder: data.reminder || undefined,
            };
          }
          return t;
        });
        mutateToday({ ...todayData, tasks: updated }, { revalidate: false });
      }

      try {
        await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId, schedule: data, scope, timezone: tz }),
        });

        // Scheduled task reminders are sent by the server cron so they work
        // even when every client app is closed.
        cancelNotification(taskId);
      } catch (e) {
        console.error('Schedule failed', e);
        if (prevToday) mutateToday(prevToday, { revalidate: false });
      }
    },
    [todayData, mutateToday, tz, cancelNotification],
  );

  /**
   * Update task details (notes + checklist) — the Trello-like card.
   * Optimistically patches whichever list holds the task, then persists.
   */
  const updateTaskDetails = useCallback(
    async (
      taskId: string,
      details: { notes?: string; checklist?: ChecklistItem[] },
    ) => {
      const prevToday = todayData;
      const prevBacklog = backlogData;

      const patch = (t: Task): Task =>
        t.id === taskId
          ? {
              ...t,
              ...(details.notes !== undefined ? { notes: details.notes } : {}),
              ...(details.checklist !== undefined
                ? { checklist: details.checklist }
                : {}),
            }
          : t;

      if (todayData?.tasks.some((t) => t.id === taskId)) {
        mutateToday(
          { ...todayData, tasks: todayData.tasks.map(patch) },
          { revalidate: false },
        );
      }
      if (Array.isArray(backlogData) && backlogData.some((t) => t.id === taskId)) {
        mutateBacklog(backlogData.map(patch), { revalidate: false });
      }

      try {
        const res = await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId, details, date: dateStr, timezone: tz }),
        });
        // Passing a checklist reward pays out on the spot, so the header's fly
        // counter has to move without waiting for the next task fetch.
        const json = await res.json().catch(() => null);
        const newFlyStatus = json?.flyStatus as FlyStatus | undefined;
        if (newFlyStatus) {
          markFlyEarn();
          void syncQuestProgress();
          const nextBalance = newFlyStatus.balance;
          const patch = (curr: any) => {
            if (!curr?.wardrobe) return curr;
            if (curr.wardrobe.flies === nextBalance) return curr;
            return {
              ...curr,
              wardrobe: { ...curr.wardrobe, flies: nextBalance },
            };
          };
          mutate(INVENTORY_KEY, patch, { revalidate: false });
          mutate(INVENTORY_SUMMARY_KEY, patch, { revalidate: false });
          mutateToday(
            (curr) =>
              curr
                ? {
                    ...curr,
                    flyStatus: newFlyStatus,
                    hungerStatus: json.hungerStatus || curr.hungerStatus,
                  }
                : curr,
            { revalidate: false },
          );
        }
      } catch (e) {
        console.error('Update task details failed', e);
        if (prevToday) mutateToday(prevToday, { revalidate: false });
        if (prevBacklog) mutateBacklog(prevBacklog, { revalidate: false });
      }
    },
    [
      todayData,
      backlogData,
      mutateToday,
      mutateBacklog,
      tz,
      dateStr,
      showNotification,
    ],
  );

  /**
   * Set a task's repeat schedule from the detail card, using the same modes as
   * QuickAdd (none / daily / weekdays / weekly). A single task can only live on
   * one weekday, so daily/weekdays additionally create sibling weekly tasks for
   * the other days (mirroring how QuickAdd creates a repeating task).
   */
  const setTaskRepeat = useCallback(
    async (
      taskId: string,
      mode:
        | 'none'
        | 'daily'
        | 'weekdays'
        | 'weekend'
        | 'weekly'
        | 'monthly'
        | 'custom',
      dayOfWeek?: number,
      endDate?: string | null,
      rule?: import('@/components/ui/quick-add/utils').RepeatRule | null,
    ) => {
      // Optimistically reflect the chosen mode so the picker/chip updates
      // instantly; the server then expands daily/weekdays into siblings.
      const optimisticType = mode === 'none' ? 'regular' : 'weekly';
      if (todayData?.tasks.some((t) => t.id === taskId)) {
        mutateToday(
          {
            ...todayData,
            tasks: todayData.tasks.map((t) =>
              t.id === taskId
                ? ({
                    ...t,
                    repeatMode: mode,
                    type: optimisticType,
                    repeatEndDate:
                      mode === 'none' ? undefined : endDate ?? undefined,
                  } as Task)
                : t,
            ),
            weeklyIds:
              mode === 'none'
                ? (todayData.weeklyIds ?? []).filter((id) => id !== taskId)
                : Array.from(
                    new Set([...(todayData.weeklyIds ?? []), taskId]),
                  ),
          },
          { revalidate: false },
        );
      }

      const setRepeat = {
        mode,
        dayOfWeek,
        endDate: endDate ?? null,
        rule: rule ?? null,
      };
      try {
        const res = await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId, date: dateStr, setRepeat, timezone: tz }),
        });
        // A shared buddy task's schedule can only change by mutual approval.
        if (res.status === 409) {
          const body = await res.json().catch(() => null);
          if (body?.error === 'buddy_repeat_needs_approval' && body.bondId) {
            await fetch(`/api/buddy/${body.bondId}/repeat-request`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ setRepeat, date: dateStr, timezone: tz }),
            });
            mutateFriendsCaches();
            showNotification(
              'Change requested — waiting for your buddy to approve',
            );
          }
        }
      } catch (e) {
        console.error('Set repeat failed', e);
      } finally {
        mutateToday();
        if (includeBacklog) mutateBacklog();
      }
    },
    [
      todayData,
      mutateToday,
      mutateBacklog,
      dateStr,
      tz,
      includeBacklog,
      showNotification,
    ],
  );

  /**
   * Update a task's tags optimistically (and across its repeat group when
   * scope is 'all'), then persist.
   */
  const updateTaskTags = useCallback(
    async (taskId: string, tags: string[], scope: 'one' | 'all' = 'one') => {
      const prevToday = todayData;
      const prevBacklog = backlogData;

      const groupId =
        todayData?.tasks.find((t) => t.id === taskId)?.repeatGroupId ??
        (Array.isArray(backlogData)
          ? backlogData.find((t) => t.id === taskId)?.repeatGroupId
          : undefined);
      const matches = (t: Task) =>
        scope === 'all' && groupId ? t.repeatGroupId === groupId : t.id === taskId;

      if (todayData?.tasks.some(matches)) {
        mutateToday(
          { ...todayData, tasks: todayData.tasks.map((t) => (matches(t) ? { ...t, tags } : t)) },
          { revalidate: false },
        );
      }
      if (Array.isArray(backlogData) && backlogData.some(matches)) {
        mutateBacklog(
          backlogData.map((t) => (matches(t) ? { ...t, tags } : t)),
          { revalidate: false },
        );
      }

      try {
        await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId, tags, scope, timezone: tz }),
        });
      } catch (e) {
        console.error('Update tags failed', e);
        if (prevToday) mutateToday(prevToday, { revalidate: false });
        if (prevBacklog) mutateBacklog(prevBacklog, { revalidate: false });
      }
    },
    [todayData, backlogData, mutateToday, mutateBacklog, tz],
  );

  const { data: tagsData, mutate: mutateTags } = useSWR<{
    tags: { id: string; name: string; color: string }[];
  }>(user ? '/api/tags' : null, fetcher, {
    revalidateOnFocus: false,
  });

  const tags = tagsData?.tags ?? NO_TAGS;

  const sections = todayData?.sections ?? NO_SECTIONS;

  return {
    tasks,
    backlogTasks,
    pendingToBacklog,
    pendingToToday,
    flyStatus,
    hungerStatus,
    weeklyIds,
    sections,
    tags,
    isLoading: isLoadingToday || isLoadingBacklog,

    mutateToday,
    mutateBacklog,
    mutateTags,
    toggleTask,
    moveTaskToBacklog,
    moveTaskToToday,
    deleteTask,
    deleteBacklogTask,
    reorderTasks,
    editTask,
    scheduleTask,
    toggleRepeat,
    updateTaskDetails,
    setTaskRepeat,
    updateTaskTags,
    deleteTaskSeries,
    duplicateTask,
    createSection,
    updateSection,
    setSectionCollapsed,
    deleteSection,
    reorderSections,
  };
}
