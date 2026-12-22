'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Flame, Pencil, Play, RotateCcw, Share2, Trophy, Volume2, VolumeX } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { useAuth } from '@/components/auth/AuthContext';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { playCelebrate, primeCatchSounds, useCatchSoundsEnabled } from '@/lib/catchSounds';
import { sanitizeFlyGameName } from '@/lib/flyGame';
import { hapticCelebrate } from '@/lib/haptics';
import { containsProfanity } from '@/lib/profanity';
import { shareLink } from '@/lib/share';
import { cn } from '@/lib/utils';
import type { FlyBoard } from '@/lib/flyChallenge';
import type { HopStats } from '@/lib/thornHop';
import { HopArena, type Goal } from './HopArena';
import { SKIES } from './skies';
import { FlyReminder, FlyStandings, ResetClock } from './FlyStandings';
import { readLocal, saveLocal } from './flyClient';
import { useFlyBanner } from './useFlyBanner';
import { useHopDay, type HopResult } from './useHopDay';
import styles from './ThornHop.module.css';

const ROUND_BUTTON = 'grid size-11 place-items-center rounded-full bg-card/95 text-foreground shadow-[0_2px_0_rgba(34,58,42,.35)] transition-transform active:translate-y-0.5 active:shadow-none';
const PRIMARY = 'flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#447d3f] text-lg font-black tracking-tight text-white shadow-[0_4px_0_#2c511a] transition-[transform,box-shadow] active:translate-y-1 active:shadow-none disabled:opacity-60';
const QUIET = 'flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#e2f2d7] text-[15px] font-black text-[#34622e] shadow-[0_3px_0_#c1dbaf] transition-[transform,box-shadow] active:translate-y-0.5 active:shadow-none dark:bg-[#28472d] dark:text-[#c5ebae] dark:shadow-[0_3px_0_#172f1b]';

type Target = { score: number; text: string; passed: string };

function targetsFor(board: FlyBoard | undefined, allTime: number, rival: number): Target[] {
  const people = new Map<string, number>();
  for (const group of [board?.friends, board?.everyone]) {
    if (!group) continue;
    for (const row of [...group.leaders.filter(leader => !leader.me), ...(group.next ? [group.next] : [])]) {
      people.set(row.name, Math.max(row.score, people.get(row.name) ?? 0));
    }
  }
  return [
    ...Array.from(people, ([name, score]) => ({ score, text: 'to pass ' + name, passed: 'Passed ' + name + '!' })),
    ...(rival ? [{ score: rival, text: 'to beat your friend', passed: 'Challenge beaten!' }] : []),
    ...(allTime ? [{ score: allTime, text: 'for a new record', passed: 'New record!' }] : []),
  ].sort((a, b) => a.score - b.score);
}

function nextGoal(score: number, targets: Target[]) {
  const target = targets.find(item => item.score >= score);
  const sky = SKIES.find(item => item.at > score);
  const options = [
    ...(target ? [{ at: target.score + 1, text: target.text }] : []),
    ...(sky ? [{ at: sky.at, text: 'to see ' + sky.name.toLowerCase() }] : []),
  ].sort((a, b) => a.at - b.at);
  return options[0];
}

function ShareScore({ score, day }: { score: number; day: string }) {
  const [state, setState] = useState('');
  async function share() {
    const outcome = await shareLink({
      title: 'Thorn Hop',
      text: 'Thorn Hop · ' + day + '\nI got ' + score + '. Same thorns for you. Can you beat it?',
      url: window.location.origin + '/fly-catch?challenge=' + score + '&day=' + day,
      dialogTitle: 'Challenge a friend',
      copyWithText: true,
    });
    if (outcome === 'shared' || outcome === 'copied') {
      trackAnalyticsEvent('fly_game_shared', { score, method: outcome });
    }
    setState(outcome);
  }
  return (
    <button type="button" className={QUIET} onClick={share}>
      {state === 'copied' ? <><Check size={18} /> Copied</> : state === 'failed' ? 'Try again' : <><Share2 size={17} strokeWidth={2.6} /> Challenge</>}
    </button>
  );
}

function ResultCard({ result, best, tries, targets, rank, day, onAgain, onBoard, children }: {
  result: HopResult;
  best: number;
  tries: number;
  targets: Target[];
  rank: number | null | undefined;
  day: string;
  onAgain: () => void;
  onBoard: () => void;
  children?: React.ReactNode;
}) {
  const { score, trees, flies } = result.stats;
  const goal = nextGoal(score, targets.filter(target => target.passed !== 'New record!' || target.score > score));
  const missing = goal ? goal.at - score : 0;
  return (
    <section className={cn(styles.result, 'rounded-[28px] bg-card p-4 text-center text-foreground shadow-[0_6px_0_rgba(34,58,42,.35)]')} aria-live="polite">
      <p className={cn('text-sm font-black', result.dayBest ? 'text-primary' : 'text-muted-foreground')}>
        {result.record ? 'New record!' : result.dayBest && result.previous > 0 ? 'New best today!' : 'Try ' + tries}
      </p>
      <strong className="font-display mt-2 block h-[58px] text-[68px] font-normal leading-none">{score}</strong>
      <p className="mt-1 text-[13px] font-semibold text-muted-foreground">
        {trees} {trees === 1 ? 'tree' : 'trees'} · {flies} {flies === 1 ? 'fly' : 'flies'}
        {!result.dayBest && ' · Best today ' + best}
        {rank ? ' · #' + rank : ''}
      </p>
      {goal && (
        <div className="mt-3 rounded-2xl bg-primary/10 px-4 py-2.5">
          <p className="text-[15px] font-bold"><b className="text-primary">{missing} more</b> {goal.text}</p>
          <span className="mt-2 block h-2.5 overflow-hidden rounded-full bg-primary/15">
            <span className="block h-full rounded-full bg-gradient-to-b from-[#82cf56] to-[#419146]" style={{ width: Math.max(5, 100 * score / goal.at) + '%' }} />
          </span>
        </div>
      )}
      <button type="button" className={cn(PRIMARY, 'mt-3.5')} onClick={onAgain}><RotateCcw size={20} strokeWidth={3} /> Again</button>
      <div className="mt-3 flex gap-2.5">
        <button type="button" className={QUIET} onClick={onBoard}><Trophy size={18} strokeWidth={2.6} /> Scores</button>
        <ShareScore score={best} day={day} />
      </div>
      {children}
    </section>
  );
}

type Props = { embedded?: boolean; visible?: boolean; onExit?: (href?: string) => void };

export default function ThornHop(props: Props = {}) {
  const { user } = useAuth();
  return <Player key={user?.uid ?? 'visitor'} {...props} />;
}

function Player({ embedded = false, visible = true, onExit }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const from = params.get('from');
  const friends = from === 'friends';
  const source = params.has('challenge') ? 'shared_challenge' : from || 'app';
  const [phase, setPhase] = useState<'lobby' | 'play' | 'over'>('lobby');
  const [flying, setFlying] = useState(false);
  const daily = useHopDay(source, flying);
  const { user, uid, today, board, best, allTime, tries } = daily;
  const { indices } = useWardrobeIndices(!!user);
  const banner = useFlyBanner(uid);
  const frog = useRef<FrogHandle>(null);
  const run = useRef(daily.begin);
  const [course, setCourse] = useState(() => ({ day: daily.day, seed: 0, best: 0, round: 0 }));
  const [result, setResult] = useState<HopResult | null>(null);
  const [goals, setGoals] = useState<Target[]>([]);
  const [boardOpen, setBoardOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const soundsEnabled = useCatchSoundsEnabled();
  const [sound, setSound] = useState(true);
  const nameKey = 'frogress.fly-name.' + uid;
  const [alias, setAlias] = useState(() => readLocal<string>(nameKey));
  const nickname = alias ?? board?.playerName ?? 'Tiny Frog';
  const invalidName = !nickname.trim() || containsProfanity(nickname) || /[<>]/.test(nickname);
  const login = '/login?next=%2Ffly-catch';
  const challenge = Number(params.get('challenge'));
  const pastLink = !!params.get('day') && params.get('day') !== daily.day;
  const rival = !pastLink && challenge > 0 && Number.isSafeInteger(challenge) && challenge < 1000 ? challenge : 0;
  const rank = friends ? board?.friends?.rank : board?.everyone.rank;
  const targets = useMemo(() => targetsFor(board, allTime, rival), [board, allTime, rival]);

  useEffect(() => {
    run.current = daily.begin;
  });

  useEffect(() => {
    if (visible) trackAnalyticsEvent('fly_game_viewed', { source, challenge_score: rival });
  }, [source, visible, rival]);

  useEffect(() => {
    if (!visible || phase !== 'lobby') return;
    const timer = window.setTimeout(() => frog.current?.fireEmote('hop'), 700);
    return () => window.clearTimeout(timer);
  }, [visible, phase]);

  const again = () => {
    primeCatchSounds();
    const next = run.current();
    setGoals(targets);
    setCourse(value => ({ ...next, round: value.round + 1 }));
    setPhase('play');
  };

  useEffect(() => {
    if (phase !== 'over' || boardOpen) return;
    const opened = performance.now();
    const key = (event: KeyboardEvent) => {
      if (event.repeat || event.code !== 'Space' || performance.now() - opened < 350) return;
      event.preventDefault();
      again();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  function finish(stats: HopStats, taps: number[]) {
    const name = sanitizeFlyGameName(nickname);
    const done = daily.finish(course, stats, taps, name);
    setFlying(false);
    setResult(done);
    setPhase('over');
    if (done.dayBest && done.previous > 0) {
      if (sound && soundsEnabled) playCelebrate();
      hapticCelebrate();
    }
  }

  function saveName() {
    if (invalidName) return;
    saveLocal(nameKey, sanitizeFlyGameName(nickname));
    setEditing(false);
  }

  const back = () => {
    if (embedded) onExit?.();
    else router.push(friends && user ? '/friends' : user ? '/' : '/welcome');
  };

  const live = goals.find(goal => goal.score >= course.best) ?? goals.at(-1);
  const rivals: Goal[] = goals.map(goal => ({ score: goal.score, label: goal.passed }));
  const signIn = !uid && !daily.loading && (
    <Link href={login} className="mt-3 flex min-h-9 items-center justify-center gap-1 text-sm font-black text-primary"
      onClick={() => trackAnalyticsEvent('fly_game_signup_clicked', { score: best, fly_amount: daily.reward })}>
      {daily.reward ? 'Sign in to keep ' + daily.reward + ' flies' : 'Sign in to join today’s scores'} <ChevronRight size={16} strokeWidth={3} aria-hidden />
    </Link>
  );
  const notes = (
    <>
      {!!daily.reward && !!uid && <p className="mt-3 text-sm font-bold text-primary">+{daily.reward} starter flies are yours!</p>}
      {daily.notice && <p role="status" className="mt-3 text-[13px] font-semibold text-muted-foreground">{daily.notice}</p>}
      {signIn}
    </>
  );

  return (
    <div className={styles.shell} data-entering={!visible}>
      <header className={styles.header} data-fly-game-hud>
        <button type="button" aria-label="Back to Frogress" className={ROUND_BUTTON} onClick={back}>
          <ArrowLeft size={21} strokeWidth={2.8} />
        </button>
        {phase === 'lobby' && !!board?.streak && (
          <span className="flex h-9 items-center gap-1.5 rounded-full bg-card/95 px-3.5 text-sm font-black text-foreground shadow-[0_2px_0_rgba(34,58,42,.35)]">
            <Flame size={17} fill="#ffae29" color="#e8871e" />{board.streak} day{board.streak === 1 ? '' : 's'}
          </span>
        )}
        {soundsEnabled && (
          <button type="button" aria-label={sound ? 'Mute game sounds' : 'Turn on game sounds'} className={ROUND_BUTTON}
            onClick={() => { if (!sound) primeCatchSounds(); setSound(!sound); }}>
            {sound ? <Volume2 size={21} strokeWidth={2.4} /> : <VolumeX size={21} strokeWidth={2.4} />}
          </button>
        )}
      </header>

      {visible && (
        <HopArena seed={course.seed} round={course.round} active={phase !== 'lobby'} resting={phase === 'over'}
          sound={sound && soundsEnabled} best={course.best} rivals={rivals} indices={indices}
          onStart={() => setFlying(true)} onEnd={finish} />
      )}

      {phase === 'play' && live && (
        <p className={cn(styles.goal, 'flex h-8 items-center gap-1.5 rounded-full bg-card/95 px-3 text-[13px] font-black text-foreground shadow-[0_2px_0_rgba(34,58,42,.35)]')}>
          <Trophy size={14} strokeWidth={2.8} className="shrink-0 text-primary" /><span className="truncate">{live.score + 1} {live.text}</span>
        </p>
      )}

      <div className={styles.lobby} data-open={phase === 'lobby'}>
        <div className={styles.pond} aria-hidden data-fly-game-bg>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" src="/pond/pond-wide.webp" className={styles.pondWide} draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" src="/pond/pond-scene.webp" className={styles.pondArt} draggable={false} />
        </div>
        <h1 className={'font-display relative z-[2] ' + styles.title}>Thorn <span>Hop</span></h1>
        <div className={cn(styles.lobbyFrog, 'z-[2]')} data-fly-game-frog>
          <Frog ref={frog} width={240} height={270} indices={indices} visualOffsetY={0} ignoreIdlePause
            pokeable={phase === 'lobby'} fidget={phase === 'lobby'} paused={phase !== 'lobby'} />
        </div>
        <div className={cn(styles.panel, 'z-[3] rounded-[28px] bg-card p-4 text-center text-foreground shadow-[0_6px_0_rgba(34,58,42,.35)]')} data-fly-game-card>
          {best > 0 ? (
            <p className="text-[15px] font-bold">Best today <b className="text-primary">{best}</b>{rank ? ' · #' + rank + (friends ? ' among friends' : '') : ''}</p>
          ) : (
            <p className="text-balance text-[15px] font-bold">
              {rival ? 'Your friend got ' + rival + '. Same thorns for you.' : 'Hop from tree to tree. Don’t touch the thorns.'}
            </p>
          )}
          {pastLink && <p className="mt-1 text-[13px] font-semibold text-muted-foreground">That course is gone. Today’s thorns are new.</p>}
          <button type="button" className={cn(PRIMARY, 'mt-3')} disabled={invalidName || !visible} onClick={again}>
            <Play size={20} fill="currentColor" /> Play
          </button>
          <div className="mt-3 flex gap-2.5">
            <button type="button" className={QUIET} onClick={() => setBoardOpen(true)}><Trophy size={18} strokeWidth={2.6} /> Scores</button>
            {best > 0 && <ShareScore score={best} day={daily.day} />}
          </div>
          {uid && (editing ? (
            <label className="mt-3 flex items-center gap-2 text-left text-[13px] font-bold">
              <span className="shrink-0">Public name</span>
              <input autoFocus value={nickname} maxLength={22} aria-invalid={invalidName}
                className="h-10 min-w-0 flex-1 select-text rounded-xl border border-input bg-background px-3 text-base font-semibold"
                onChange={event => setAlias(event.target.value)} onBlur={saveName}
                onKeyDown={event => { if (event.key === 'Enter') saveName(); }} />
            </label>
          ) : (
            <button type="button" className="mx-auto mt-2 flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-muted-foreground" onClick={() => setEditing(true)}>
              Playing as <bdi className="font-black text-foreground">{nickname}</bdi><Pencil size={13} />
            </button>
          ))}
          {editing && invalidName && <p className="mt-1 text-[13px] font-semibold text-destructive">Choose a friendly name.</p>}
          {signIn}
        </div>
      </div>

      {phase === 'over' && result && (
        <ResultCard result={result} best={best} tries={tries} targets={targets} rank={rank} day={daily.day}
          onAgain={again} onBoard={() => setBoardOpen(true)}>
          {notes}
        </ResultCard>
      )}

      <BaseSheet open={boardOpen} onOpenChange={setBoardOpen} closeAriaLabel="Close scores">
        {({ bindScroll }) => (
          <div ref={bindScroll} className="max-h-[80dvh] overflow-y-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-5">
            <FlyStandings today={today} uid={uid} startWithFriends={friends} login={login} />
            {board && <p className="mt-4 text-center text-[13px] font-semibold text-muted-foreground"><ResetClock board={board} /></p>}
            {board && <FlyReminder board={board} onChange={reminder => void today.mutate({ ...board, reminder }, false)} />}
            {banner.hidden && (
              <button type="button" className={cn(QUIET, 'mt-3 w-full')} onClick={() => banner.setHidden(false)}>Show Thorn Hop on Today</button>
            )}
          </div>
        )}
      </BaseSheet>
    </div>
  );
}
