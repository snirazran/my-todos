'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { Play, Trophy } from 'lucide-react';
import { ActivityCard, ActivityRow } from '@/components/home/ActivityCard';
import { NutBoat, ThornHopScene } from '@/components/home/ActivityScenes';
import { useAuth } from '@/components/auth/AuthContext';
import { useNotification } from '@/components/providers/NotificationProvider';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import type { FlyBoard, FlyStatus } from '@/lib/flyChallenge';
import { raceCall } from '@/lib/flyRace';
import { useFlyData } from './flyClient';
import { useFlyBanner } from './useFlyBanner';

export function FriendsFlyLink() {
  const { user, loading } = useAuth();
  const { data } = useFlyData<FlyStatus>('status', user?.uid, !!user && !loading);
  if (loading) return null;
  return (
    <Link href="/fly-catch?from=friends" prefetch={false}
      className="flex h-10 items-center gap-1.5 rounded-full bg-card px-3 text-[13px] font-black shadow-sm active:opacity-80">
      <span aria-hidden className="size-7 bg-[url(/quest-bonus-fly.svg)] bg-contain bg-no-repeat" />
      Thorn Hop {data?.attempted ? <Trophy size={15} /> : <Play size={13} fill="currentColor" />}
    </Link>
  );
}

export function TodayFlyCatch() {
  const { user, loading } = useAuth();
  const { showNotification } = useNotification();
  const { hidden, setHidden } = useFlyBanner(user?.uid);
  const { resolvedIndices } = useWardrobeIndices(!!user);
  const { data, error } = useFlyData<FlyStatus>('status', user?.uid, !!user && !loading && !hidden);
  const [seen, setSeen] = useState(false);
  const onSeen = useCallback(() => setSeen(true), []);
  const { data: board } = useFlyData<FlyBoard>('today', user?.uid, !!data && seen, false);
  if (hidden || loading || (user && !data && !error)) return null;

  const best = data?.attempted ? data.score ?? 0 : 0;
  const call = raceCall(board, best);
  if (data?.attempted) {
    return (
      <ActivityRow
        href="/fly-catch?from=today"
        thumb={<NutBoat indices={resolvedIndices} />}
        title="Thorn Hop"
        badge={<><Trophy size={12} strokeWidth={2.8} aria-hidden /> {best}</>}
        detail={call?.title ?? 'Your best today'}
        action="Play again"
        onSeen={onSeen}
      />
    );
  }

  return (
    <ActivityCard
      look="game"
      href="/fly-catch?from=today"
      scene={<ThornHopScene indices={resolvedIndices} rival={call?.rival} />}
      title="Thorn Hop"
      detail={call?.rival ? <><strong>{call.title}.</strong> {call.detail}</> : 'Eat the flies, dodge the thorns and set the score to beat.'}
      onSeen={onSeen}
      action={<><Play size={15} fill="currentColor" aria-hidden /> Play</>}
      dismissLabel="Hide Thorn Hop for today"
      onDismiss={() => {
        setHidden(true);
        showNotification('Thorn Hop hidden for today', () => setHidden(false));
      }}
    />
  );
}
