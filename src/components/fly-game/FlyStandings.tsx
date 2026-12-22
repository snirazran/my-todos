'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bell, BellRing, Crown, Globe2, Users } from 'lucide-react';
import { useNotificationStatus } from '@/hooks/useNotificationStatus';
import type { FlyBoard } from '@/lib/flyChallenge';
import { GameError, postGame, useFlyData } from './flyClient';
import { cn } from '@/lib/utils';

export function ResetClock({ board }: { board: FlyBoard }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const deadline = Date.now() + board.resetsAt - board.serverNow;
    const tick = () => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [board]);
  const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
  return <span className="tabular-nums">New thorns in {time}</span>;
}

export function FlyReminder({ board, onChange }: { board: FlyBoard; onChange: (value: boolean) => void }) {
  const { isNative, isWeb, isEnabled, requestEnable, openSettings, permission } = useNotificationStatus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!board.eligible || (!isWeb && !isNative && !board.reminder)) return null;

  async function toggle() {
    setBusy(true);
    setError('');
    try {
      const enable = !board.reminder;
      if (enable && !isEnabled) {
        if (isNative && permission === 'denied') {
          await openSettings();
          setError('Allow notifications, then tap again.');
          return;
        }
        if (await requestEnable() !== 'granted') {
          setError('Allow Frogress notifications on this device to get reminders.');
          return;
        }
      }
      const result = await postGame<{ reminder: boolean }>({ action: 'reminder', enabled: enable });
      onChange(result.reminder);
    } catch (e) {
      setError(e instanceof GameError ? e.message : 'Couldn’t change reminders. Try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3">
      <button type="button" role="switch" aria-checked={board.reminder} disabled={busy} onClick={toggle}
        className="flex min-h-12 w-full items-center gap-2.5 rounded-2xl bg-muted px-4 text-left text-sm font-bold disabled:opacity-60">
        {board.reminder ? <BellRing size={18} className="text-primary" /> : <Bell size={18} className="text-muted-foreground" />}
        <span className="flex-1">Remind me if I haven’t played</span>
        <span className={cn('h-6 w-10 shrink-0 rounded-full p-0.5 transition-colors', board.reminder ? 'bg-primary' : 'bg-foreground/20')}>
          <span className={cn('block size-5 rounded-full bg-white shadow-sm transition-transform', board.reminder && 'translate-x-4')} />
        </span>
      </button>
      {error && <p role="alert" className="mt-2 text-[13px] font-semibold text-destructive">{error}</p>}
    </div>
  );
}

type Data = ReturnType<typeof useFlyData<FlyBoard>>;

export function FlyStandings({ today, uid, startWithFriends, login }: {
  today: Data;
  uid?: string;
  startWithFriends: boolean;
  login: string;
}) {
  const [past, setPast] = useState(false);
  const [friends, setFriends] = useState(startWithFriends);
  const yesterday = useFlyData<FlyBoard>('yesterday', uid, past);
  const { data, error, isValidating, mutate } = past ? yesterday : today;
  const board = friends ? data?.friends : data?.everyone;
  const info = 'px-3 py-10 text-center text-sm font-semibold text-muted-foreground';
  const pill = (on: boolean) => cn(
    'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-black transition-colors',
    on ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground',
  );
  return (
    <section aria-label="Daily scores">
      <div className="flex items-baseline gap-3 pr-10">
        <h2 className="text-xl font-black tracking-tight">{past ? 'Yesterday' : 'Today'}</h2>
        <button type="button" className="min-h-9 text-sm font-bold text-primary" onClick={() => setPast(!past)}>
          {past ? 'Back to today' : 'See yesterday'}
        </button>
      </div>
      <div className="mt-3 flex gap-1 rounded-2xl bg-muted p-1" role="group" aria-label="Whose scores">
        <button type="button" className={pill(!friends)} aria-pressed={!friends} onClick={() => setFriends(false)}><Globe2 size={16} /> Everyone</button>
        <button type="button" className={pill(friends)} aria-pressed={friends} onClick={() => setFriends(true)}><Users size={16} /> Friends</button>
      </div>
      {error && <p role="status" className={info}>Scores couldn’t refresh. <button type="button" className="font-black text-primary" disabled={isValidating} onClick={() => void mutate()}>Retry</button></p>}
      {!data ? (!error && <p className={info}>Checking scores…</p>) :
        !board ? <p className={info}><Link className="font-black text-primary" href={login}>Sign in</Link> to see your friends.</p> : (
        <>
          <ol className="mt-3 space-y-1">
            {board.leaders.map((entry, i) => (
              <li key={i} className={cn('flex min-h-12 items-center gap-3 rounded-2xl px-3 text-[15px] font-bold', entry.me && 'bg-primary/10')}>
                <span className="grid w-8 shrink-0 place-items-center text-sm font-black tabular-nums text-muted-foreground">
                  {entry.rank === 1 ? <Crown size={20} fill="#ffce47" color="#d99a1c" aria-label="First place" /> : entry.rank}
                </span>
                <bdi className="min-w-0 truncate">{entry.name}</bdi>
                {entry.me && <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-black text-primary-foreground">You</span>}
                <strong className="font-display ml-auto text-xl font-normal tabular-nums">{entry.score}</strong>
              </li>
            ))}
          </ol>
          {(!board.total || (friends && board.total === 1 && board.rank)) && (
            <p className={info}>{friends
              ? past ? 'No friends played yesterday.' : 'Your friends haven’t played yet today.'
              : past ? 'No scores yesterday.' : 'First place is open.'}</p>
          )}
        </>
      )}
    </section>
  );
}
