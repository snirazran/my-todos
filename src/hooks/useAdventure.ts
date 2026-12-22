'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import useSWR, { mutate } from 'swr';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import {
  addTicketToCard,
  phaseAt,
  reconcileTaskAdventure,
  withPendingEnergy,
  type AdventurePayout,
  type AdventurePhase,
  type AdventureResponse,
  type AdventureStatus,
} from '@/lib/adventure/adventure';
import type { StoryChoiceId } from '@/lib/adventure/story';

const TICK_MS = 15_000;

const clientTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const adventureKey = () =>
  `/api/adventure?timezone=${encodeURIComponent(clientTimezone())}`;

export function applyAdventureResponse(next: AdventureResponse | undefined) {
  if (!next) return;
  void mutate(adventureKey(), (curr: AdventureResponse | undefined) =>
    reconcileTaskAdventure(curr, next), { revalidate: false });
}

const pendingKey = (day: string) => ['adventure-pending', clientTimezone(), day];

export function countAdventureTask(taskId: string, day: string) {
  const key = pendingKey(day);
  void mutate(key, (ids: string[] = []) => [...ids, taskId], { revalidate: false });
  // Release just this request, even if another save for the same task is pending.
  return () => {
    void mutate(key, (ids: string[] = []) => {
      const index = ids.indexOf(taskId);
      return index < 0 ? ids : [...ids.slice(0, index), ...ids.slice(index + 1)];
    }, { revalidate: false });
  };
}

export function refreshAdventure() {
  void mutate(adventureKey());
}

async function postAction(action: string, extra?: Record<string, unknown>) {
  const res = await fetch('/api/adventure', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ action, timezone: clientTimezone(), ...extra }),
  });
  if (!res.ok) throw new Error('Adventure action failed');
  const next = (await res.json()) as AdventureResponse;
  // The acknowledgement is already optimistic. Its response may predate
  // a boost (or even a return) that landed while the request was in flight.
  if (action !== 'start-seen') void mutate(adventureKey(), next, { revalidate: false });
  return next;
}

export function useAdventure(enabled: boolean): {
  status: AdventureStatus | null;
  phase: AdventurePhase | null;
  now: number;
  markStartSeen: () => void;
  markReturnSeen: () => void;
} {
  const { data } = useSWR<AdventureResponse>(
    enabled ? adventureKey() : null,
    bootstrapFetcher,
    { revalidateOnFocus: true },
  );
  const { data: pending } = useSWR<string[]>(data?.enabled ? pendingKey(data.day) : null, null);
  const status = useMemo(() => data?.enabled ? withPendingEnergy(data, pending) : null, [data, pending]);
  const [now, setNow] = useState(() => Date.now());

  // A screen left open overnight won't get SWR's focus refresh.
  useEffect(() => {
    if (!enabled) return;
    let timer: number;
    const schedule = () => {
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 250);
      timer = window.setTimeout(() => {
        refreshAdventure();
        schedule();
      }, midnight.getTime() - Date.now());
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [enabled]);

  useEffect(() => {
    if (!status || status.endsAt === null) return;
    const initial = window.setTimeout(() => setNow(Date.now()), 0);
    const interval = window.setInterval(() => setNow(Date.now()), TICK_MS);
    const untilEnd = status.endsAt - Date.now();
    const flip =
      untilEnd > 0 && untilEnd < 2 ** 31 - 1
        ? window.setTimeout(() => setNow(Date.now()), untilEnd + 50)
        : 0;
    const onVisible = () => {
      if (!document.hidden) setNow(Date.now());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      window.clearTimeout(flip);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [status]);

  const startedAt = status?.startedAt;
  const markStartSeen = useCallback(() => {
    if (startedAt == null) return;
    void mutate(
      adventureKey(),
      (curr: AdventureResponse | undefined) =>
        curr?.enabled && curr.startedAt === startedAt ? { ...curr, startSeen: true } : curr,
      { revalidate: false },
    );
    void postAction('start-seen', { startedAt }).catch(() => {
      // SWR revalidates on reconnect or focus. Don't loop on a failed POST.
    });
  }, [startedAt]);

  const markReturnSeen = useCallback(() => {
    if (startedAt == null) return;
    void mutate(
      adventureKey(),
      (curr: AdventureResponse | undefined) =>
        curr?.enabled && curr.startedAt === startedAt
          ? { ...curr, returnSeen: true, startSeen: true }
          : curr,
      { revalidate: false },
    );
    void postAction('return-seen', { startedAt }).catch(() => {
      // Reconcile on reconnect or focus, as with departure.
    });
  }, [startedAt]);

  return {
    status,
    phase: status ? phaseAt(status, now) : null,
    now,
    markStartSeen,
    markReturnSeen,
  };
}

export async function answerAdventureTalk(
  choice: StoryChoiceId,
  startedAt: number | null,
): Promise<AdventurePayout | null> {
  void mutate(
    adventureKey(),
    (curr: AdventureResponse | undefined) =>
      curr?.enabled && curr.talk && curr.startedAt === startedAt
        ? { ...curr, talk: null, card: addTicketToCard(curr.card, true).card, returnSeen: true, startSeen: true }
        : curr,
    { revalidate: false },
  );
  const next = await postAction('talk-answer', { choice, startedAt });
  return next.enabled ? next.payout ?? null : null;
}

export function runAdventureDebug(action: 'debug-start' | 'debug-end' | 'debug-reset') {
  return postAction(action);
}
