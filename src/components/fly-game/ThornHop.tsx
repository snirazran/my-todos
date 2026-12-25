'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Flame, Pencil, Play, RotateCcw, Share2, Trophy, Volume2, VolumeX } from 'lucide-react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { FlyAmount } from '@/components/ui/FlyAmount';
import { FrogVisit } from '@/components/ui/friends/FrogVisit';
import { useAuth } from '@/components/auth/AuthContext';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { playCelebrate, primeCatchSounds, useCatchSoundsEnabled } from '@/lib/catchSounds';
import { sanitizeFlyGameName } from '@/lib/flyGame';
import type { FrogRef } from '@/lib/friends/profile';
import { hapticCelebrate } from '@/lib/haptics';
import { useAutoPopupHold } from '@/lib/popupGate';
import { containsProfanity } from '@/lib/profanity';
import { shareLink } from '@/lib/share';
import { gameMessage } from '@/lib/shareMessages';
import { cn } from '@/lib/utils';
import type { FlyBoard, FlyRung } from '@/lib/flyChallenge';
import type { HopStats } from '@/lib/thornHop';
import { placePrize } from '@/lib/flyPrize';
import { beatenShare, fieldSize, placeOf, raceRows, raceTargets, rankText, type RaceRow, type Target } from '@/lib/flyRace';
import { HopArena } from './HopArena';
import { Face, RaceCard, RaceLadder } from './Race';
import { SKIES } from './skies';
import { FlyReminder, FlyStandings, ResetClock } from './FlyStandings';
import { readLocal, saveLocal } from './flyClient';
import { useFlyBanner } from './useFlyBanner';
import { useHopDay, type HopResult } from './useHopDay';
import styles from './ThornHop.module.css';

const PRIMARY = cn('font-display', styles.button, styles.primary);
const QUIET = cn(styles.button, styles.quiet);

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
      ...gameMessage(score),
      url: window.location.origin + '/fly-catch?challenge=' + score + '&day=' + day,
      dialogTitle: 'Challenge a friend',
    });
    if (outcome === 'shared' || outcome === 'copied') {
      trackAnalyticsEvent('fly_game_shared', { score, method: outcome });
    }
    setState(outcome);
  }
  return (
    <button type="button" className={QUIET} onClick={share}>
      {state === 'copied' ? <><Check size={19} strokeWidth={3} /> Copied</> : state === 'failed' ? 'Try again' : <><Share2 size={18} strokeWidth={2.8} /> Challenge</>}
    </button>
  );
}

function ResultCard({ result, best, tries, targets, board, indices, day, onAgain, onBoard, children }: {
  result: HopResult;
  best: number;
  tries: number;
  targets: Target[];
  board: FlyBoard | undefined;
  indices: RaceRow['indices'];
  day: string;
  onAgain: () => void;
  onBoard: () => void;
  children?: React.ReactNode;
}) {
  const { score } = result.stats;
  const { rows } = raceRows(board, best, indices);
  const above = rows[rows.findIndex(row => row.me) - 1];
  const far = nextGoal(best, targets.filter(target => target.kind !== 'best'));
  const goal = above && (!far || above.score + 1 < far.at) ? { at: above.score + 1, text: 'to pass ' + above.name } : far;
  const improved = result.record || (result.dayBest && result.previous > 0);
  const title = result.record ? 'New record!' : improved ? 'New best today!' : 'Try ' + tries;
  const ladder = board?.ladder ?? [];
  const crowd = fieldSize(ladder);
  const share = beatenShare(ladder, best);
  return (
    <section className={styles.result} aria-live="polite">
      <div className={styles.card}>
        <p className={cn('font-display', styles.ribbon)} data-gold={improved}>{title}</p>
        <strong className={cn('font-display', styles.total)}>{score}</strong>
        <p className={styles.standing}>
          {!result.dayBest && <span>Best today <b>{best}</b></span>}
          {crowd > 0 && <span><b>{rankText(placeOf(ladder, best))}</b> of {(crowd + 1).toLocaleString('en-US')}</span>}
          {result.dayBest && crowd >= 20 && !!share && share >= 50 && <span>Ahead of <b>{share}%</b></span>}
        </p>
        <RaceLadder board={board} from={result.dayBest ? result.previous : best} to={best} indices={indices} />
        {goal && (
          <div className={styles.next}>
            <p><b>{goal.at - best} more</b> {goal.text}</p>
            <span><i style={{ width: Math.max(8, 100 * best / goal.at) + '%' }} /></span>
          </div>
        )}
        {children}
      </div>
      <button type="button" className={PRIMARY} onClick={onAgain}><RotateCcw size={24} strokeWidth={3.4} /> Again</button>
      <div className={styles.pair}>
        <button type="button" className={QUIET} onClick={onBoard}><Trophy size={18} strokeWidth={2.8} /> Scores</button>
        <ShareScore score={best} day={day} />
      </div>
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
  const daily = useHopDay(source);
  const { user, uid, today, board, best, allTime, tries } = daily;
  const { indices } = useWardrobeIndices(!!user);
  const banner = useFlyBanner(uid);
  const run = useRef(daily.begin);
  const [course, setCourse] = useState(() => ({ day: daily.day, seed: 0, best: 0, round: 0 }));
  const [result, setResult] = useState<HopResult | null>(null);
  const [goals, setGoals] = useState<Target[]>([]);
  const [boardOpen, setBoardOpen] = useState(false);
  const [visit, setVisit] = useState<FrogRef | null>(null);
  const [ladder, setLadder] = useState<FlyRung[]>([]);
  const [points, setPoints] = useState(0);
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
  const targets = useMemo(() => raceTargets(board, best, allTime, rival), [board, best, allTime, rival]);

  useEffect(() => {
    run.current = daily.begin;
  });

  useEffect(() => {
    if (visible) trackAnalyticsEvent('fly_game_viewed', { source, challenge_score: rival });
  }, [source, visible, rival]);

  const again = () => {
    primeCatchSounds();
    const next = run.current();
    setGoals(targets);
    setLadder(board?.ladder ?? []);
    setPoints(0);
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

  const openBoard = () => {
    window.history.pushState({ ...window.history.state, hopScores: true }, '');
    setBoardOpen(true);
  };
  const closeBoard = () => {
    if (window.history.state?.hopScores) window.history.back();
    else setBoardOpen(false);
  };
  const openVisit = (frog: FrogRef) => {
    window.history.pushState({ ...window.history.state, hopVisit: true }, '');
    setVisit(frog);
  };
  const closeVisit = () => {
    if (window.history.state?.hopVisit) window.history.back();
    else setVisit(null);
  };

  useEffect(() => {
    const pop = () => {
      if (!window.history.state?.hopVisit) setVisit(null);
      if (!window.history.state?.hopScores) setBoardOpen(false);
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);

  const back = () => {
    if (embedded) onExit?.();
    else router.replace(friends && user ? '/friends' : user ? '/' : '/welcome');
  };

  useAutoPopupHold('thorn-hop', phase !== 'lobby');

  const live = goals.find(goal => goal.score >= points);
  const signIn = !uid && !daily.loading && (
    <Link href={login} className={styles.signIn}
      onClick={() => trackAnalyticsEvent('fly_game_signup_clicked', { score: best, fly_amount: daily.reward })}>
      {daily.reward ? 'Sign in to keep ' + daily.reward + ' flies' : 'Sign in to join today’s scores'} <ChevronRight size={16} strokeWidth={3} aria-hidden />
    </Link>
  );
  const crowd = board ? fieldSize(board.ladder) : 0;
  const place = board ? placeOf(board.ladder, best) : 0;
  const notes = (
    <>
      {!!uid && !!board && best > 0 && !daily.reward && (
        <p className={cn(styles.note, styles.prize)}>
          This place pays <FlyAmount amount={placePrize(place, crowd + 1)} size={15} /> tomorrow
        </p>
      )}
      {!!daily.reward && !!uid && <p className={styles.note}><b>+{daily.reward} starter flies are yours!</b></p>}
      {daily.notice && <p role="status" className={styles.note}>{daily.notice}</p>}
      {signIn}
    </>
  );

  return (
    <div className={styles.shell} data-entering={!visible}>
      <div className={styles.backdrop} aria-hidden data-fly-game-bg />
      <header className={styles.header} data-fly-game-hud>
        <button type="button" aria-label="Back to Frogress" className={styles.round} onClick={back}>
          <ArrowLeft size={22} strokeWidth={3} />
        </button>
        {phase === 'lobby' && !!board?.streak && (
          <span className={styles.chip}><Flame size={17} fill="#ffb52e" color="#f08a24" />{board.streak} day{board.streak === 1 ? '' : 's'}</span>
        )}
        {phase === 'play' && live && (
          <span key={live.score} className={cn(styles.chip, styles.chase)}>
            {live.indices ? <Face indices={live.indices} size={30} /> : <Trophy size={16} strokeWidth={3} color="#ffd75e" />}
            <span className="truncate"><b>{live.score + 1 - points}</b> {live.text}</span>
          </span>
        )}
        {soundsEnabled && (
          <button type="button" aria-label={sound ? 'Mute game sounds' : 'Turn on game sounds'} className={styles.round}
            onClick={() => { if (!sound) primeCatchSounds(); setSound(!sound); }}>
            {sound ? <Volume2 size={22} strokeWidth={2.8} /> : <VolumeX size={22} strokeWidth={2.8} />}
          </button>
        )}
      </header>

      {visible && (
        <HopArena seed={course.seed} round={course.round} active={phase !== 'lobby'} resting={phase === 'over'}
          sound={sound && soundsEnabled} targets={goals} ladder={ladder} indices={indices}
          onScore={setPoints} onEnd={finish} />
      )}

      <div className={styles.lobby} data-open={phase === 'lobby'}>
        <h1 className={styles.title}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/thorn-hop/logo.webp" alt="Thorn Hop" width={1000} height={593} draggable={false} />
        </h1>
        <div className={styles.lobbyFrog} data-fly-game-frog />
        <div className={styles.panel} data-fly-game-card>
          {rival && !best ? (
            <p className={styles.today}>Your friend got <b>{rival}</b>. Same course for you.</p>
          ) : board && (board.ladder.length || best) ? (
            <RaceCard board={board} best={best} indices={indices} onOpen={openBoard} />
          ) : (
            <p className={styles.today}>Eat the flies. Don’t touch the thorns.</p>
          )}
          {pastLink && <p className={styles.today}>That course is gone. Today’s thorns are new.</p>}
          <button type="button" className={PRIMARY} disabled={invalidName || !visible} onClick={again}>
            <Play size={24} fill="currentColor" /> Play
          </button>
          <div className={styles.pair}>
            <button type="button" className={QUIET} onClick={openBoard}><Trophy size={18} strokeWidth={2.8} /> Scores</button>
            {best > 0 && <ShareScore score={best} day={daily.day} />}
          </div>
          {signIn}
        </div>
      </div>

      {phase === 'over' && result && (
        <ResultCard result={result} best={best} tries={tries} targets={targets} board={board} indices={indices} day={daily.day}
          onAgain={again} onBoard={openBoard}>
          {notes}
        </ResultCard>
      )}

      <BaseSheet open={boardOpen} onOpenChange={open => { if (!open) closeBoard(); }} closeAriaLabel="Close scores">
        {({ bindScroll }) => (
          <div ref={bindScroll} className="max-h-[80dvh] overflow-y-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-5">
            {uid && (editing ? (
              <label className="mb-3 flex items-center gap-2 pr-10 text-left text-[13px] font-bold">
                <span className="shrink-0">Public name</span>
                <input autoFocus value={nickname} maxLength={22} aria-invalid={invalidName}
                  className="h-10 min-w-0 flex-1 select-text rounded-xl border border-input bg-background px-3 text-base font-semibold"
                  onChange={event => setAlias(event.target.value)} onBlur={saveName}
                  onKeyDown={event => { if (event.key === 'Enter') saveName(); }} />
              </label>
            ) : (
              <button type="button" className="mb-1 flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-muted-foreground" onClick={() => setEditing(true)}>
                Playing as <bdi className="font-black text-foreground">{nickname}</bdi><Pencil size={13} />
              </button>
            ))}
            {editing && invalidName && <p className="mb-2 text-[13px] font-semibold text-destructive">Choose a friendly name.</p>}
            <FlyStandings today={today} uid={uid} best={best} indices={indices} login={login} onVisit={openVisit} />
            {board && <p className="mt-4 text-center text-[13px] font-semibold text-muted-foreground"><ResetClock board={board} /></p>}
            {board && <FlyReminder board={board} onChange={reminder => void today.mutate({ ...board, reminder }, false)} />}
            {banner.hidden && (
              <button type="button" className={cn(QUIET, 'mt-3 w-full')} onClick={() => banner.setHidden(false)}>Show Thorn Hop on Today</button>
            )}
          </div>
        )}
      </BaseSheet>
      <FrogVisit frog={visit} source="game" onClose={closeVisit} />
    </div>
  );
}
