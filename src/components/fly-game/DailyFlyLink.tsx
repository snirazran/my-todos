'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { Play, Trophy } from 'lucide-react';
import { ActivityCard } from '@/components/home/ActivityCard';
import { ThornHopScene } from '@/components/home/ActivityScenes';
import { useAuth } from '@/components/auth/AuthContext';
import { useNotification } from '@/components/providers/NotificationProvider';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import type { FlyBoard, FlyStatus } from '@/lib/flyChallenge';
import { raceCall, raceRows } from '@/lib/flyRace';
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

function challenge(status?: FlyStatus, board?: FlyBoard) {
  const best = status?.attempted ? status.score ?? 0 : 0;
  const call = raceCall(board, best);
  if (!call?.rival) {
    return { text: best ? <>Your best today is <strong>{best}</strong>.</> : 'Eat the flies, dodge the thorns and set the score to beat.' };
  }
  const { rows } = raceRows(board, best, undefined);
  const above = best > 0 ? rows[rows.findIndex(row => row.me) - 1] : undefined;
  const { title, detail, tone } = call;
  return {
    rival: tone === 'lead' ? { name: 'You', score: best } : above ?? call.rival,
    text: <><strong>{title}</strong>{detail && (title.endsWith('!') ? ' ' : '. ') + detail + (detail.endsWith('?') ? '' : '.')}</>,
  };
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

  const { rival, text } = challenge(data, board);
  return (
    <ActivityCard
      look="game"
      href="/fly-catch?from=today"
      scene={() => <ThornHopScene indices={resolvedIndices} rival={rival} />}
      title="Thorn Hop"
      detail={text}
      onSeen={onSeen}
      action={<><Play size={15} fill="currentColor" aria-hidden /> {data?.attempted ? 'Play again' : 'Play'}</>}
      dismissLabel="Hide Thorn Hop for today"
      onDismiss={() => {
        setHidden(true);
        showNotification('Thorn Hop hidden for today', () => setHidden(false));
      }}
    />
  );
}
