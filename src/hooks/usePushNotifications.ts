'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Capacitor } from '@capacitor/core';
import { FirebaseMessaging } from '@capacitor-firebase/messaging';
import { LocalNotifications } from '@capacitor/local-notifications';
import { useFrogodoroStore } from '@/lib/frogodoroStore';
import { useFrogodoroUiStore } from '@/lib/frogodoroUiStore';
import { setLiveActivityControlToken, setTimerControlConfig } from '@/lib/liveTimer';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { refreshAdventure } from '@/hooks/useAdventure';
import { revalidateStreak } from '@/hooks/useLoginStreak';
import { onArrival, usePushGreeting } from '@/lib/notifications/pushGreeting';
import {
  notifyTaskSync,
  type TaskSyncDetail,
  type TaskSyncEventKind,
} from '@/lib/taskSyncClient';

function stringDataValue(data: Record<string, unknown>, key: string) {
  const value = data[key];
  return typeof value === 'string' ? value : undefined;
}

function isTaskSyncEventKind(
  value: string | undefined,
): value is TaskSyncEventKind {
  return (
    value === 'tasks-changed' ||
    value === 'task-completed' ||
    value === 'task-uncompleted' ||
    value === 'background-equipped' ||
    value === 'wardrobe-equipped' ||
    value === 'friend-updated'
  );
}

function taskSyncDetailFromData(
  data: Record<string, unknown>,
): Partial<TaskSyncDetail> {
  const completedValue = stringDataValue(data, 'completed');
  const eventKind = stringDataValue(data, 'eventKind');
  const itemId = stringDataValue(data, 'itemId');
  return {
    eventId: stringDataValue(data, 'eventId'),
    changedAt: stringDataValue(data, 'changedAt'),
    eventKind: isTaskSyncEventKind(eventKind) ? eventKind : undefined,
    taskId: stringDataValue(data, 'taskId'),
    completed:
      completedValue === 'true'
        ? true
        : completedValue === 'false'
          ? false
          : undefined,
    date: stringDataValue(data, 'date'),
    backgroundId: stringDataValue(data, 'backgroundId'),
    slot: stringDataValue(data, 'slot'),
    itemId: itemId === '' ? null : itemId,
  };
}

type Payload = Record<string, unknown>;
const timerKinds = new Set(['timer_complete', 'break_started', 'break_complete']);

export function usePushNotifications(userId: string | null | undefined) {
  const router = useRouter();
  const [pending, setPending] = useState<Payload | null>(null);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      const action = FirebaseMessaging.addListener('notificationActionPerformed', event => {
        const data = event.notification.data as Payload | undefined;
        if (data) setPending(data);
      });
      const local = LocalNotifications.addListener('localNotificationActionPerformed', event => {
        const data = event.notification.extra;
        if (timerKinds.has(data?.type)) setPending(data);
      });
      return () => {
        void action.then(handle => handle.remove());
        void local.then(handle => handle.remove());
      };
    }
    const readHash = () => {
      if (!location.hash.startsWith('#notification=')) return;
      const params = new URLSearchParams(location.hash.slice(1));
      setPending({ visit: params.get('notification'), path: location.pathname + location.search,
        type: params.get('kind') });
      history.replaceState(history.state, '', location.pathname + location.search);
    };
    readHash();
    window.addEventListener('hashchange', readHash);
    return () => window.removeEventListener('hashchange', readHash);
  }, []);

  useEffect(() => {
    if (!userId || !pending) return;
    let stopped = false;
    const open = async () => {
      let path = stringDataValue(pending, 'path') ?? '/';
      const visit = stringDataValue(pending, 'visit');
      if (visit) {
        const response = await fetch('/api/notifications/open', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ visit, platform: Capacitor.getPlatform() }),
        }).catch(() => null);
        const data = await response?.json().catch(() => null);
        if (stopped) return;
        if (typeof data?.path === 'string') path = data.path;
        if (path === '/') {
          const type = data?.type ?? 'updated';
          if (type === 'adventure_back' || type === 'train_ready') refreshAdventure();
          if (type === 'streak_saver') revalidateStreak();
          onArrival({ ...data, visit, type, at: Date.now() });
        }
      } else {
        const kind = stringDataValue(pending, 'type');
        if (path === '/timer' || (kind && timerKinds.has(kind))) {
          path = '/';
          const timer = useFrogodoroStore.getState();
          const ui = useFrogodoroUiStore.getState();
          if (timer.timerActive && !timer.awaitingDone && !ui.openSheets && !ui.wrapUpOpen) ui.openFocusLauncher();
          setPending(null);
          router.push(path);
          return;
        }
        if (kind && /^[a-z_]{1,40}$/.test(kind)) trackAnalyticsEvent('notification_opened', {
          notification_type: kind,
          variant: stringDataValue(pending, 'variant'),
          slot: stringDataValue(pending, 'slot'),
        });
      }
      if (path.startsWith('/') && !path.startsWith('//') && !path.includes('\\')) router.push(path);
      setPending(null);
    };
    void open();
    return () => { stopped = true; };
  }, [userId, pending, router]);

  useEffect(() => {
    usePushGreeting.setState({ greeting: null, arrival: null, detail: null });
    if (!userId || !Capacitor.isNativePlatform()) return;
    let stopped = false;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

    async function registerToken(token: string) {
      if (stopped || !token) return;
      // Stash it for the Live Activity Done/Pause/Stop intent to authenticate with.
      void setLiveActivityControlToken(token);
      void setTimerControlConfig(token);
      try {
        await fetch('/api/notifications/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
          fcmToken: token,
          timezone: tz,
          platform: Capacitor.getPlatform(),
        }),
        });
      } catch (err) {
        console.error('Failed to register FCM token:', err);
      }
    }

    const tokenListener = FirebaseMessaging.addListener('tokenReceived', event => void registerToken(event.token));
    const received = FirebaseMessaging.addListener('notificationReceived', event => {
      const data = event.notification.data as Payload | undefined;
      if (data?.type === 'task_sync') notifyTaskSync({
        reason: 'remote-message', ...taskSyncDetailFromData(data),
      });
    });
    void FirebaseMessaging.checkPermissions().then(async permission => {
      if (!stopped && permission.receive === 'granted') {
        const { token } = await FirebaseMessaging.getToken();
        await registerToken(token);
      }
    }).catch(() => console.error('Push notification setup failed'));
    return () => {
      stopped = true;
      for (const listener of [tokenListener, received]) void listener.then(handle => handle.remove());
    };
  }, [userId]);
}
