'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bell, BellRing, ChevronRight, Crown, Globe2, Users } from 'lucide-react';
import { useNotificationStatus } from '@/hooks/useNotificationStatus';
import type { FlyBoard, FlyPlayer } from '@/lib/flyChallenge';
import type { FrogRef } from '@/lib/friends/profile';
import { beatenShare, fieldSize, placeOf, raceCall, rankText } from '@/lib/flyRace';
import { Face } from './Race';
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

function gapText(score: number, mine: number | undefined) {
  if (mine === undefined) return null;
  const gap = score - mine;
  return gap ? Math.abs(gap) + (gap > 0 ? ' ahead of you' : ' behind you') : 'Tied with you';
}

type Visit = (frog: FrogRef) => void;

function PlayerRow({ player, mine, onVisit }: { player: FlyPlayer; mine: number | undefined; onVisit: Visit }) {
  const { score, rank, me, userId, friend, name, indices } = player;
  const Row = userId ? 'button' : 'div';
  const gap = me || score === null ? null : gapText(score, mine);
  return (
    <li>
      <Row {...(userId && { type: 'button', onClick: () => onVisit({ userId, friend, name, indices }) })}
        className={cn('flex min-h-[60px] w-full items-center gap-3 rounded-2xl px-3 text-left',
          userId && 'touch-manipulation transition-colors [-webkit-tap-highlight-color:transparent] active:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary [@media(hover:hover)]:hover:bg-primary/[0.06]',
          me && 'bg-primary/10 ring-2 ring-inset ring-primary/40', score === null && 'opacity-60')}>
        <span className="grid w-9 shrink-0 place-items-center text-[13px] font-black tabular-nums text-muted-foreground">
          {rank === 1 ? <Crown size={22} fill="#ffce47" color="#d99a1c" aria-label="First place" /> : rank?.toLocaleString('en-US')}
        </span>
        <Face indices={player.indices} size={42} />
        <span className="min-w-0 flex-1">
          <bdi className="block truncate text-[15px] font-bold">{me ? 'You' : player.name}</bdi>
          {score === null ? <span className="block text-[13px] font-semibold text-muted-foreground">Hasn’t played yet</span>
            : gap && <span className={cn('block text-[13px] font-semibold', score > mine! ? 'text-[#b4531a] dark:text-[#f2a56f]' : 'text-primary')}>{gap}</span>}
        </span>
        {score !== null && <strong className="font-display text-2xl font-normal tabular-nums">{score}</strong>}
        <ChevronRight aria-hidden strokeWidth={3} className={cn('-ml-1.5 -mr-1 size-4 shrink-0 text-muted-foreground/50', !userId && 'invisible')} />
      </Row>
    </li>
  );
}

export function FlyStandings({ today, uid, best, indices, login, onVisit }: {
  today: Data;
  uid?: string;
  best: number;
  indices?: FlyPlayer['indices'];
  login: string;
  onVisit: Visit;
}) {
  const [past, setPast] = useState(false);
  const [choice, setChoice] = useState<'friends' | 'everyone' | null>(null);
  const yesterday = useFlyData<FlyBoard>('yesterday', uid, past);
  const { data, error, isValidating, mutate } = past ? yesterday : today;
  const friends = choice ? choice === 'friends' : !!data?.friends && data.friends.some(friend => !friend.me);
  const mine = past ? data?.result?.score : best > 0 || data?.attempted ? best : undefined;
  const share = data && mine !== undefined ? beatenShare(data.ladder, mine) : null;
  const call = past ? null : raceCall(data, best);
  const info = 'px-3 py-8 text-center text-sm font-semibold text-muted-foreground';
  const pill = (on: boolean) => cn(
    'flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-black transition-colors',
    on ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground',
  );
  const self = (player: FlyPlayer) => player.me ? { ...player, indices: player.indices ?? indices } : player;
  const lonely = data?.friends && !data.friends.some(friend => !friend.me);
  return (
    <section aria-label="Daily scores">
      <div className="flex items-baseline gap-3 pr-10">
        <h2 className="text-xl font-black tracking-tight">{past ? 'Yesterday' : 'Today'}</h2>
        <button type="button" className="min-h-9 text-sm font-bold text-primary" onClick={() => setPast(!past)}>
          {past ? 'Back to today' : 'See yesterday'}
        </button>
      </div>
      {data && mine !== undefined && data.ladder.length > 0 && (
        <div className="mt-2 flex items-center gap-3 rounded-[22px] bg-primary/10 p-3">
          <Face indices={indices} size={54} />
          <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-muted-foreground">
            <b className="font-display block text-[26px] font-normal leading-none text-foreground">
              {rankText(placeOf(data.ladder, mine))} <span className="text-[15px]">of {(fieldSize(data.ladder) + 1).toLocaleString('en-US')}</span>
            </b>
            <span className="mt-1 block">{call ? [call.title, call.detail].filter(Boolean).join(' · ') : share !== null && 'You were ahead of ' + share + '% of players.'}</span>
          </p>
          <strong className="font-display pr-1 text-4xl font-normal tabular-nums text-primary">{mine}</strong>
        </div>
      )}
      <div className="mt-3 flex gap-1 rounded-2xl bg-muted p-1" role="group" aria-label="Whose scores">
        <button type="button" className={pill(friends)} aria-pressed={friends} onClick={() => setChoice('friends')}><Users size={16} /> Friends</button>
        <button type="button" className={pill(!friends)} aria-pressed={!friends} onClick={() => setChoice('everyone')}><Globe2 size={16} /> Everyone</button>
      </div>
      {error && <p role="status" className={info}>Scores couldn’t refresh. <button type="button" className="font-black text-primary" disabled={isValidating} onClick={() => void mutate()}>Retry</button></p>}
      {!data ? (!error && <p className={info}>Checking scores…</p>)
        : friends && !data.friends ? <p className={info}><Link className="font-black text-primary" href={login}>Sign in</Link> to race your friends.</p>
        : friends ? (
          <>
            <ol className="mt-3 space-y-1">
              {data.friends!.map((player, i) => <PlayerRow key={i} player={self(player)} mine={mine} onVisit={onVisit} />)}
            </ol>
            {lonely && (
              <p className={info}>Racing friends is the best part. <Link className="font-black text-primary" href="/friends">Add a friend</Link></p>
            )}
          </>
        ) : (
          <>
            <ol className="mt-3 space-y-1">
              {data.leaders.map((player, i) => <PlayerRow key={i} player={self(player)} mine={mine} onVisit={onVisit} />)}
              {data.near.length > 0 && data.near[0].rank !== data.leaders.at(-1)!.rank! + 1 && (
                <li className="py-1 text-center text-lg font-black leading-none tracking-[.3em] text-muted-foreground" aria-hidden>···</li>
              )}
              {data.near.map((player, i) => <PlayerRow key={'near' + i} player={self(player)} mine={mine} onVisit={onVisit} />)}
            </ol>
            {!data.total && <p className={info}>{past ? 'No scores yesterday.' : 'First place is open.'}</p>}
          </>
        )}
    </section>
  );
}
