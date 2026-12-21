'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bell, BellRing, ChevronDown, Crown, Globe2, RefreshCw, Trophy, Users } from 'lucide-react';
import { useNotificationStatus } from '@/hooks/useNotificationStatus';
import type { FlyBoard } from '@/lib/flyChallenge';
import { GameError, postGame, useFlyData } from './flyClient';
import styles from './FlyCatchGame.module.css';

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
  return <span className="tabular-nums">Next swarm in {time}</span>;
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
    <div className={styles.reminder}>
      <button type="button" role="switch" aria-checked={board.reminder} disabled={busy} onClick={toggle}>
        {board.reminder ? <BellRing size={19} /> : <Bell size={19} />}
        <span>{board.reminder ? 'Daily reminder on' : 'Remind me if I haven’t played'}</span>
        <span className={styles.toggle} />
      </button>
      {error && <p role="alert">{error}</p>}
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
  return (
    <section className={styles.board} aria-label="Daily leaderboard">
      <h2 className="font-display"><Trophy size={29} fill="#ffce47" color="#ffec98" aria-hidden />Leaderboard</h2>
      <div className={styles.boardTitle}>
        <div className={styles.boardDay}>
          <select value={past ? 'past' : 'today'} onChange={e => setPast(e.target.value === 'past')} aria-label="Leaderboard day">
            <option value="today">Today</option>
            <option value="past">Yesterday</option>
          </select>
          <ChevronDown size={15} aria-hidden />
        </div>
        <button type="button" aria-label="Refresh standings" onClick={() => void mutate()} disabled={isValidating}>
          <RefreshCw size={16} className={isValidating ? 'motion-safe:animate-spin' : ''} />
        </button>
      </div>
      <div className={styles.filters} role="group" aria-label="Leaderboard audience">
        <button type="button" aria-pressed={!friends} onClick={() => setFriends(false)}><Globe2 size={17} /> Everyone</button>
        <button type="button" aria-pressed={friends} onClick={() => setFriends(true)}><Users size={17} /> Friends</button>
      </div>
      {error && <p role="status" className={styles.info}>Scores couldn’t refresh. <button type="button" onClick={() => void mutate()}>Retry</button></p>}
      {!data ? (!error && <p className={styles.info}>Checking scores…</p>) :
        !board ? <p className={styles.info}><Link href={login}>Sign in</Link> to see your friends.</p> : (
        <>
          {board.total > 0 && (
            <>
              <div className={styles.legend}>
                <span>{board.total} {board.total === 1 ? 'player' : 'players'}</span>
                <span>Combo</span><span>Points</span>
              </div>
              <ol>
                {board.leaders.map((entry, i) => (
                  <li key={i} data-me={entry.me} data-rank={entry.rank}>
                    <span className={styles.place}>
                      {entry.rank === 1 ? <Crown fill="#ffce47" color="#ffe791" aria-label="Rank 1" size={21} /> : '#' + entry.rank}
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5"><bdi className="truncate">{entry.name}</bdi>{entry.me && <small>You</small>}</span>
                    <span className={styles.combo}>{entry.maxCombo}×</span>
                    <strong>{entry.score}</strong>
                  </li>
                ))}
              </ol>
              <p className={styles.foot}>Best combo breaks a tie. Equal combos share a rank.</p>
            </>
          )}
          {(!board.total || (friends && board.total === 1 && board.rank)) && (
            <p className={styles.info}>{friends
              ? past ? 'No friends played yesterday.' : 'Your friends haven’t posted a score yet.'
              : past ? 'No scores yesterday.' : 'The first spot is up for grabs.'}</p>
          )}
        </>
      )}
    </section>
  );
}
