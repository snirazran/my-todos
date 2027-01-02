'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import useSWR from 'swr';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import { useAuth } from '@/components/auth/AuthContext';
import { INVENTORY_SUMMARY_KEY } from '@/hooks/useInventory';
import { fetchTodayTasks, todayTasksKey } from '@/hooks/useTaskData';
import { streakKey } from '@/hooks/useLoginStreak';
import { TASK_SYNC_EVENT } from '@/lib/taskSyncClient';
import { useWidgetPinStore } from '@/lib/widget/pinStore';
import { requestQuickAdd } from '@/lib/widget/quickAdd';
import {
  PLEDGE_MADE_EVENT,
  TASK_COMPLETED_EVENT,
  readPromptState,
  recordPledgeAsk,
  shouldAskAfterPledge,
  shouldAskForWidget,
  type WidgetMoment,
} from '@/lib/widget/prompt';
import { useSheetStore } from '@/lib/sheetStore';
import {
  buildPayload,
  clientTimezone,
  flushWidgetQueue,
  signOutWidget,
  syncWidget,
  todayKey,
} from '@/lib/widget/sync';
import { whenScreenIsFree } from '@/lib/popupGate';
import { deferred } from '@/lib/deferred';

const WidgetPromptSheet = deferred(() => import('@/components/ui/WidgetPromptSheet').then((m) => m.WidgetPromptSheet));

type TasksResponse = {
  tasks?: { id: string; text: string; completed: boolean }[];
};

type StreakResponse = {
  view?: { goal?: { days: number } | null } | null;
};

const WIDGET_ASK_WAIT_MS = 30_000;
const WIDGET_ASK_DELAY_MS = 1600;
const DAY_DONE_WINDOW_MS = 10_000;
const PLEDGE_ASK_DELAY_MS = 350;

/**
 * Mirrors today's list into the home screen widget, and replays anything the
 * widget queued while the webview was closed.
 *
 * Everything here reads from SWR caches the app already fills — the widget
 * never causes a fetch of its own.
 */
export function WidgetSyncProvider() {
  const { user, loading } = useAuth();
  const native = Capacitor.isNativePlatform();
  const enabled = native && !loading && Boolean(user);

  const uid = user?.uid ?? '';
  const guest = user?.isAnonymous ?? false;

  const [day, setDay] = useState(() => todayKey());
  const tasksKey = enabled ? todayTasksKey(day, clientTimezone()) : null;

  // revalidateOnMount:false — read whatever the app already fetched rather than
  // firing a request just to feed the widget. The tasks key keeps a real
  // fetcher so the task-sync listener below can refresh it on demand; the
  // streak key is a pure cache mirror, read only by the widget ask.
  const shared = { revalidateOnMount: false, revalidateOnFocus: false };
  const { data: tasksData, mutate: refreshTasks } = useSWR<TasksResponse>(
    tasksKey,
    fetchTodayTasks,
    shared,
  );
  const { data: streakData } = useSWR<StreakResponse>(
    enabled ? streakKey() : null,
    null,
    shared,
  );

  const pinState = useWidgetPinStore((s) => s.pinState);
  const refreshPinState = useWidgetPinStore((s) => s.refreshPinState);
  const promptRequested = useWidgetPinStore((s) => s.promptRequested);
  const clearPromptRequest = useWidgetPinStore((s) => s.clearPromptRequest);
  const [promptOpen, setPromptOpen] = useState(false);
  const [moment, setMoment] = useState<WidgetMoment>('menu');
  const [pledgeAskPending, setPledgeAskPending] = useState(false);
  const sheetOpen = useSheetStore((s) => s.count > 0);
  const wasSignedIn = useRef(false);

  const promiseDays = streakData?.view?.goal?.days ?? null;

  // --- push state out ---------------------------------------------------
  useEffect(() => {
    if (!enabled || !tasksData?.tasks) return;
    void syncWidget(buildPayload({ uid, guest, tasks: tasksData.tasks }));
  }, [enabled, tasksData, uid, guest]);

  // --- sign-out wipes the widget ---------------------------------------
  useEffect(() => {
    if (!native) return;
    if (user) {
      wasSignedIn.current = true;
      return;
    }
    if (loading || !wasSignedIn.current) return;
    wasSignedIn.current = false;
    // Never leave the previous account's task titles on the home screen.
    void signOutWidget();
  }, [native, user, loading]);

  // --- replay the native queue -----------------------------------------
  const drain = useCallback(() => {
    if (!enabled || !uid) return;
    void flushWidgetQueue(uid).then(async (res) => {
      if (res.added > 0 || res.toggled > 0) {
        // Cheapest correct refresh: let SWR refetch the keys the app owns.
        const { mutate } = await import('swr');
        await mutate(
          (key) => typeof key === 'string' && key.startsWith('/api/tasks'),
        );
        void mutate(INVENTORY_SUMMARY_KEY);
      }
      // The widget's add button, honoured once today's list is current.
      if (res.quickAdd) requestQuickAdd();
    });
  }, [enabled, uid]);

  useEffect(() => {
    if (!enabled) return;
    drain();

    let handle: PluginListenerHandle | undefined;
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        setDay(todayKey());
        drain();
        void refreshPinState();
      }
    }).then((h) => {
      handle = h;
    });

    return () => {
      void handle?.remove();
    };
  }, [enabled, drain, refreshPinState]);

  // --- follow the app's own task-change broadcast ------------------------
  // Fires on every successful task mutation (add, tick, edit, delete) plus on
  // resume, so the widget never sits on a stale list.
  useEffect(() => {
    if (!enabled) return;
    const onTaskSync = () => {
      const today = todayKey();
      if (today !== day) setDay(today);
      else void refreshTasks();
    };
    window.addEventListener(TASK_SYNC_EVENT, onTaskSync);
    return () => window.removeEventListener(TASK_SYNC_EVENT, onTaskSync);
  }, [enabled, refreshTasks, day]);

  // --- the ask ----------------------------------------------------------
  useEffect(() => {
    if (!enabled) return;
    void refreshPinState();
  }, [enabled, refreshPinState]);

  const showPrompt = useCallback((next: WidgetMoment) => {
    setMoment(next);
    setPromptOpen(true);
  }, []);

  useEffect(() => {
    if (!promptRequested) return;
    clearPromptRequest();
    if (!enabled) return;
    if (
      promptRequested !== 'menu' &&
      promptRequested !== 'promise' &&
      !shouldAskForWidget({ moment: promptRequested, pinState })
    ) {
      return;
    }
    showPrompt(promptRequested);
  }, [promptRequested, clearPromptRequest, enabled, pinState, showPrompt]);

  const cancelAsk = useRef<(() => void) | null>(null);
  const askAfterWin = useCallback(
    (next: 'firstWin' | 'dayDone') => {
      const allowed = () =>
        shouldAskForWidget({ moment: next, pinState: useWidgetPinStore.getState().pinState });
      if (!allowed()) return;
      cancelAsk.current?.();
      cancelAsk.current = whenScreenIsFree(
        () => {
          cancelAsk.current = null;
          if (allowed()) showPrompt(next);
        },
        { initialDelayMs: WIDGET_ASK_DELAY_MS, dropAfterMs: WIDGET_ASK_WAIT_MS },
      );
    },
    [showPrompt],
  );

  const lastCompletedAt = useRef(0);
  useEffect(() => {
    if (!enabled) return;
    const onCompleted = () => {
      lastCompletedAt.current = Date.now();
      if (readPromptState().asks === 0) askAfterWin('firstWin');
    };
    window.addEventListener(TASK_COMPLETED_EVENT, onCompleted);
    return () => {
      window.removeEventListener(TASK_COMPLETED_EVENT, onCompleted);
      cancelAsk.current?.();
      cancelAsk.current = null;
    };
  }, [enabled, askAfterWin]);

  const dayDone =
    !!tasksData?.tasks?.length && tasksData.tasks.every((task) => task.completed);
  useEffect(() => {
    if (!enabled || !dayDone) return;
    if (Date.now() - lastCompletedAt.current > DAY_DONE_WINDOW_MS) return;
    askAfterWin('dayDone');
  }, [enabled, dayDone, askAfterWin]);

  useEffect(() => {
    if (!enabled) return;
    const onPledge = () => setPledgeAskPending(true);
    window.addEventListener(PLEDGE_MADE_EVENT, onPledge);
    return () => window.removeEventListener(PLEDGE_MADE_EVENT, onPledge);
  }, [enabled]);

  useEffect(() => {
    if (!pledgeAskPending || sheetOpen) return;
    const timer = window.setTimeout(() => {
      setPledgeAskPending(false);
      if (!shouldAskAfterPledge({ pinState, uid })) return;
      recordPledgeAsk(uid);
      showPrompt('promise');
    }, PLEDGE_ASK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pledgeAskPending, sheetOpen, pinState, uid, showPrompt]);

  if (!native) return null;

  return (
    <WidgetPromptSheet
      open={promptOpen}
      onOpenChange={setPromptOpen}
      moment={moment}
      promiseDays={promiseDays}
      tasks={tasksData?.tasks ?? []}
    />
  );
}
