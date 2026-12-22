import { useEffect } from 'react';
import useSWR, { mutate } from 'swr';
import { auth } from '@/lib/firebase';
import { establishSessionCookie } from '@/lib/authCookie';
import type { FlyBoard, FlyStatus } from '@/lib/flyChallenge';
import { FLY_GAME_STORAGE_KEY, type FlyGameEvent, type FlyGameStats } from '@/lib/flyGame';

export type Run = {
  mode: 'practice' | 'daily';
  day: string;
  runId: string;
  seed: number;
  token: string;
  startsAt: number;
  events: FlyGameEvent[];
};

export class GameError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, body?: object, uid = auth?.currentUser?.uid): Promise<T> {
  const headers = new Headers();
  if (uid) headers.set('X-Fly-Player', uid);
  if (body) headers.set('Content-Type', 'application/json');
  const send = () => fetch(url, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    headers,
    ...(body && { body: JSON.stringify(body), keepalive: true }),
    signal: AbortSignal.timeout(10_000),
  });
  let res = await send();
  const user = auth?.currentUser;
  if (res.status === 401 && user && user.uid === uid) {
    await establishSessionCookie(user);
    if (auth.currentUser?.uid === uid) res = await send();
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new GameError(data?.error || 'The pond is offline. Try again.', res.status);
  return data;
}

export const postGame = <T,>(body: object) => request<T>('/api/fly-game', body);
export const submitRun = (run: Run) => postGame<{ result: FlyGameStats; reward: number }>({
  action: 'submit', token: run.token, runId: run.runId, events: run.events,
});

export function useFlyData<T extends FlyBoard | FlyStatus>(view: 'today' | 'yesterday' | 'status', uid?: string, active = true, poll = view !== 'status') {
  const data = useSWR<T>(active ? ['/api/fly-game', view, uid] : null,
    () => request<T>('/api/fly-game?' + (view === 'status' ? 'view=status' : 'day=' + view), undefined, uid),
    { refreshInterval: poll ? 60_000 : 0, dedupingInterval: 3000, errorRetryCount: 2 },
  );
  const { data: board, mutate: refresh } = data;
  useEffect(() => {
    if (!board) return;
    const timer = setTimeout(() => void refresh(), Math.max(1000, board.resetsAt - board.serverNow + 150));
    return () => clearTimeout(timer);
  }, [board, refresh]);
  return data;
}

export function refreshFlyStatus() {
  void mutate(key => Array.isArray(key) && key[0] === '/api/fly-game' && key[1] === 'status');
}

export function readLocal<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function saveLocal(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function saveReward(run: Run, score: number) {
  const { runId, token } = run;
  saveLocal(FLY_GAME_STORAGE_KEY, {
    ...readLocal<object>(FLY_GAME_STORAGE_KEY),
    pending: { runId, token, score },
  });
}
