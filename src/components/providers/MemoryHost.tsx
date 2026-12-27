'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import useSWR from 'swr';
import { useAuth } from '@/components/auth/AuthContext';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import type { FriendSummary } from '@/lib/friends/indices';
import { markMemoriesSeen, useMemoryAlbum } from '@/lib/friends/memoryAlbum';
import type { EarnedKeepsake } from '@/lib/friends/social';
import { useFrogodoroStore } from '@/lib/frogodoroStore';
import { holdAutoPopups, useAutoPopupHold, whenScreenIsFree } from '@/lib/popupGate';
import { deferred } from '@/lib/deferred';

const MemoryBook = deferred(() => import('@/components/ui/memories/MemoryBook').then((m) => m.MemoryBook), { host: true });
const MemoryMoment = deferred(() => import('@/components/ui/memories/MemoryMoment').then((m) => m.MemoryMoment), { priority: 4 });

const MEMORY_HOLD = 'friend-memory';
const SEEN_KEY = 'frogress:memories-seen:';
const SEEN_LIMIT = 60;
const OPEN_DELAY_MS = 2600;

function readSeen(uid: string): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(SEEN_KEY + uid) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function MemoryHost() {
  const { user } = useAuth();
  const pathname = usePathname();
  if (!user) return null;
  return <>
    <MemoryBook key={'book:' + user.uid} />
    {(pathname === '/' || pathname === '/friends') && <NewMemory key={user.uid} uid={user.uid} />}
  </>;
}

function NewMemory({ uid }: { uid: string }) {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { data } = useSWR<{ friends?: FriendSummary[]; freshMemories?: EarnedKeepsake[] }>(
    `/api/friends?tz=${encodeURIComponent(timezone)}`, bootstrapFetcher, { revalidateOnFocus: false },
  );
  const [seen, setSeen] = useState(() => readSeen(uid));
  const [shown, setShown] = useState<{ item: EarnedKeepsake; more: number }>();
  const focusing = useFrogodoroStore((state) => state.timerActive && state.isRunning && state.phase === 'focus');
  const fresh = data?.freshMemories ?? [];
  const next = focusing ? undefined : fresh.find((item) => !seen.includes(item.id));
  const seenRef = useRef(seen);
  seenRef.current = seen;
  const latest = useRef({ next, fresh });
  latest.current = { next, fresh };
  const nextId = next?.id;
  const unsaved = fresh.filter(({ id }) => seen.includes(id)).map(({ id }) => id).join();

  useEffect(() => {
    if (unsaved) void markMemoriesSeen(unsaved.split(','));
  }, [unsaved]);

  useEffect(() => {
    if (shown || !nextId) return;
    return whenScreenIsFree(() => {
      const { next: item, fresh: batch } = latest.current;
      if (!item) return;
      const stored = readSeen(uid);
      if (stored.includes(item.id)) {
        setSeen((current) => Array.from(new Set([...stored, ...current])));
        return;
      }
      holdAutoPopups(MEMORY_HOLD);
      setShown({ item, more: batch.filter(({ id }) => !seenRef.current.includes(id)).length - 1 });
      setSeen((current) => {
        const ids = Array.from(new Set([...batch.map(({ id }) => id), ...current])).slice(0, SEEN_LIMIT);
        try {
          localStorage.setItem(SEEN_KEY + uid, JSON.stringify(ids));
        } catch {}
        return ids;
      });
    }, { initialDelayMs: OPEN_DELAY_MS });
  }, [shown, nextId, uid]);

  useAutoPopupHold(MEMORY_HOLD, !!shown);

  if (!shown) return null;
  const partner = data?.friends?.find((friend) => friend.userId === shown.item.partnerId);
  return (
    <MemoryMoment fresh memory={shown.item} more={shown.more} partner={partner}
      onAlbum={() => useMemoryAlbum.setState({ open: true })}
      onClose={() => setShown(undefined)} />
  );
}
