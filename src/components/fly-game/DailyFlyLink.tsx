'use client';

import Link from 'next/link';
import { Play, Trophy } from 'lucide-react';
import { ActivityCard } from '@/components/home/ActivityCard';
import { FlyCatchScene } from '@/components/home/ActivityScenes';
import { useAuth } from '@/components/auth/AuthContext';
import { useNotification } from '@/components/providers/NotificationProvider';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import type { FlyBoard, FlyStatus } from '@/lib/flyChallenge';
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
      Fly Catch {data?.attempted ? <Trophy size={15} /> : <Play size={13} fill="currentColor" />}
    </Link>
  );
}

function TodayScore({ status, uid, seen }: { status?: FlyStatus; uid?: string; seen: boolean }) {
  const { data: board } = useFlyData<FlyBoard>('today', uid, !!status && seen, false);
  if (status?.attempted) {
    const points = typeof status.score === 'number'
      ? `${status.score} ${status.score === 1 ? 'point' : 'points'}` : 'Played today';
    const rank = board?.everyone.rank;
    return <>{points}. {rank ? `You’re #${rank} today.` : 'New round tomorrow.'}</>;
  }
  const rival = board?.friends?.leaders[0] ?? board?.everyone.leaders[0];
  return rival?.score ? <>Score to beat today: <strong>{rival.score}</strong></> : '30 seconds. One shot a day.';
}

export function TodayFlyCatch() {
  const { user, loading } = useAuth();
  const { showNotification } = useNotification();
  const { hidden, setHidden } = useFlyBanner(user?.uid);
  const { resolvedIndices } = useWardrobeIndices(!!user);
  const { data, error } = useFlyData<FlyStatus>('status', user?.uid, !!user && !loading && !hidden);
  if (hidden || loading || (user && !data && !error)) return null;

  const played = data?.attempted;
  return (
    <ActivityCard
      look="game"
      href="/fly-catch?from=today"
      scene={live => <FlyCatchScene indices={resolvedIndices} live={live} />}
      title="Daily Fly Catch"
      detail={seen => <TodayScore status={data} uid={user?.uid} seen={seen} />}
      action={played ? <><Trophy size={16} strokeWidth={2.6} aria-hidden /> Rankings</>
        : <><Play size={15} fill="currentColor" aria-hidden /> Play</>}
      dismissLabel="Hide Daily Fly Catch for today"
      onDismiss={() => {
        setHidden(true);
        showNotification('Fly Catch hidden for today', () => setHidden(false));
      }}
    />
  );
}
