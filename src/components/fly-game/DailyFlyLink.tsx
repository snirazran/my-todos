'use client';

import Link from 'next/link';
import { Play, Trophy } from 'lucide-react';
import { ActivityRow } from '@/components/home/ActivityRow';
import { useAuth } from '@/components/auth/AuthContext';
import { useNotification } from '@/components/providers/NotificationProvider';
import type { FlyStatus } from '@/lib/flyChallenge';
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

export function TodayFlyCatch({ paused }: { paused: boolean }) {
  const { user, loading } = useAuth();
  const { showNotification } = useNotification();
  const { hidden, setHidden } = useFlyBanner(user?.uid);
  const { data, error } = useFlyData<FlyStatus>('status', user?.uid, !!user && !loading && !hidden);
  if (paused || hidden || loading || (user && !data && !error)) return null;

  const played = data?.attempted;
  const score = typeof data?.score === 'number'
    ? `${data.score} ${data.score === 1 ? 'point' : 'points'}`
    : 'Played today';
  return (
    <ActivityRow
      href="/fly-catch?from=today"
      art={<span className="size-full bg-[url(/quest-bonus-fly.svg)] bg-contain bg-center bg-no-repeat" />}
      title="Daily Fly Catch"
      detail={played ? score : '30-second challenge'}
      action={played ? 'Rankings' : <><Play size={12} fill="currentColor" aria-hidden /> Play</>}
      dismissLabel="Hide Daily Fly Catch for today"
      onDismiss={() => {
        setHidden(true);
        showNotification('Fly Catch hidden for today', () => setHidden(false));
      }}
    />
  );
}
