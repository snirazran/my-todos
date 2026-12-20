'use client';

import { useCallback, useEffect, useState } from 'react';
import useSWR, { mutate } from 'swr';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import {
  ADVENTURE_ENERGY_MAX,
  phaseAt,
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
  void mutate(adventureKey(), next, { revalidate: false });
}

export function countAdventureTask(taskId: string) {
  void mutate(
    adventureKey(),
    (curr: AdventureResponse | undefined) => {
      if (!curr?.enabled || curr.phase !== 'charging' || curr.counted.includes(taskId)) return curr;
      const counted = [...curr.counted, taskId];
      const energy = Math.min(ADVENTURE_ENERGY_MAX, counted.length);
      return { ...curr, counted, energy };
    },
    { revalidate: false },
  );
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
  if (action !== 'start-seen') applyAdventureResponse(next);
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
  const status = data?.enabled ? data : null;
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

export function answerAdventureTalk(choice: StoryChoiceId, startedAt: number | null) {
  void mutate(
    adventureKey(),
    (curr: AdventureResponse | undefined) =>
      curr?.enabled && curr.talk && curr.startedAt === startedAt
        ? { ...curr, talk: null, tickets: curr.tickets + 1, returnSeen: true, startSeen: true }
        : curr,
    { revalidate: false },
  );
  return postAction('talk-answer', { choice, startedAt });
}

export function runAdventureDebug(action: 'debug-start' | 'debug-end' | 'debug-reset') {
  return postAction(action);
}
