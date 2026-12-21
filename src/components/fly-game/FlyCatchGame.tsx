'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CalendarDays, Check, ChevronRight, CircleHelp, Flame, Hand, Pencil, Play, RotateCcw, Share2, Timer, Trophy, Volume2, VolumeX, X, Zap } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { useAuth } from '@/components/auth/AuthContext';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { primeCatchSounds, useCatchSoundsEnabled } from '@/lib/catchSounds';
import { sanitizeFlyGameName, type FlyGameKind, type FlyGameStats } from '@/lib/flyGame';
import { BOOST_MS, COMBO_STEP, MAX_SWEEP, POINTS } from '@/lib/flyChallenge';
import { containsProfanity } from '@/lib/profanity';
import { shareLink } from '@/lib/share';
import { FlyReminder, FlyStandings, ResetClock } from './FlyStandings';
import { FlySprite, flyLabels } from './FlySprite';
import { SwarmArena } from './SwarmArena';
import { readLocal, saveLocal } from './flyClient';
import { useFlyRound } from './useFlyRound';
import { useFlyBanner } from './useFlyBanner';
import styles from './FlyCatchGame.module.css';

const kinds: FlyGameKind[] = ['normal', 'gold', 'trap'];

function Rules() {
  return (
    <ul className={styles.rules} aria-label="Points per fly">
      {kinds.map(kind => (
        <li key={kind} data-kind={kind}>
          <FlySprite kind={kind} />
          <span>{flyLabels[kind]} <b className="font-display">{POINTS[kind] > 0 ? '+' : ''}{POINTS[kind]}</b></span>
        </li>
      ))}
    </ul>
  );
}

function HowToPlay() {
  return (
    <section className={styles.guide}>
      <h2 className="font-display">How to play</h2>
      <p>Tap a fly or swipe through a group. Avoid the red traps!</p>
      <Rules />
      <div className={styles.tips}>
        <Hand /><p><b>Swipe bonus</b>Each extra fly in one swipe adds another point. Catch up to {MAX_SWEEP} at once.</p>
        <Zap /><p><b>Double points</b>Catch {COMBO_STEP} in a row to score twice as much for {BOOST_MS / 1000} seconds. A miss costs {Math.abs(POINTS.miss)} point. Misses and traps break your combo.</p>
        <Timer /><p><b>Gold rush</b>More gold flies appear in the last 10 seconds. Save a clean combo for the finish.</p>
      </div>
      <p className={styles.foot}>One ranked try a day, starting at 00:00 UTC. Practice as often as you like with a different swarm.</p>
      <p className={styles.keyHelp}>On a keyboard, use 1–9 to catch flies.</p>
    </section>
  );
}

function Laurel() {
  return (
    <svg aria-hidden viewBox="0 0 59 80" fill="currentColor">
      <path d="M55 76Q6 58 22 14Q10 59 56 74Z" />
      <path d="M21 22Q16 8 33 1Q34 14 21 22ZM18 34Q5 29 7 13Q20 20 18 34ZM17 38Q17 24 33 21Q30 33 17 38ZM20 50Q5 49 1 34Q17 36 20 50ZM23 53Q17 41 33 33Q34 47 23 53ZM30 62Q14 67 7 53Q22 50 30 62ZM34 65Q25 54 37 44Q42 56 34 65ZM48 72Q36 85 20 70Q32 63 48 72ZM49 72Q37 68 44 55Q54 61 49 72Z" />
    </svg>
  );
}

function CatchSummary({ stats, caption }: { stats: FlyGameStats; caption: string }) {
  return (
    <section className={styles.summary} aria-live="polite">
      <div className={styles.score}>
        <Laurel />
        <strong className="font-display">{stats.score} <small>pts</small></strong>
        <Laurel />
      </div>
      <p>{caption}</p>
      <dl className={styles.stats}>
        <div><dt>Caught</dt><dd><FlySprite kind="normal" />{stats.catches}</dd></div>
        <div><dt>Gold</dt><dd><FlySprite kind="gold" />{stats.goldHits}</dd></div>
        <div><dt>Best combo</dt><dd><Flame fill="#ffb339" stroke="#ffdf75" size={23} />{stats.maxCombo}×</dd></div>
      </dl>
      {(stats.trapHits > 0 || stats.misses > 0) && <p className={styles.foot}>
        {stats.trapHits} {stats.trapHits === 1 ? 'trap' : 'traps'} · {stats.misses} {stats.misses === 1 ? 'miss' : 'misses'}
      </p>}
    </section>
  );
}

function MenuArt() {
  return (
    <>
      <h1 className={'font-display ' + styles.logo}>Fly <span>Catch</span>
        <svg aria-hidden viewBox="0 0 350 100" fill="#fff6ae">
          <path d="M-2 0Q-2 16 10 17Q-2 18-2 34Q-3 18-15 17Q-3 16-2 0ZM350 58Q351 71 362 72Q351 73 350 86Q349 73 338 72Q349 71 350 58ZM364 49Q365 56 370 57Q365 58 364 65Q363 58 358 57Q363 56 364 49Z" />
        </svg>
      </h1>
      <div className={styles.flier} aria-hidden><FlySprite kind="gold" /></div>
      <div className={styles.sideFly} aria-hidden><FlySprite kind="normal" /></div>
    </>
  );
}

function ShareScore({ score, combo, day }: { score: number; combo: number; day: string }) {
  const [state, setState] = useState('');
  async function share() {
    const outcome = await shareLink({
      title: 'Daily Fly Catch',
      text: 'Daily Fly Catch · ' + day + '\n' + score + ' points · ' + combo + '× best combo\nCan you beat my score in 30 seconds?',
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
    <>
      <button type="button" className={styles.primary} onClick={share}>
        {state === 'copied' ? <><Check /> Challenge copied</> : <><Share2 /> Challenge a friend</>}
      </button>
      {state === 'failed' && <p role="alert" className={styles.error}>Couldn’t share. Check clipboard access and try again.</p>}
    </>
  );
}

type Props = { embedded?: boolean; visible?: boolean; onExit?: (href?: string) => void };

export default function FlyCatchGame(props: Props = {}) {
  const { user } = useAuth();
  return <PlayerGame key={user?.uid ?? 'visitor'} {...props} />;
}

function PlayerGame({ embedded = false, visible = true, onExit }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const from = params.get('from');
  const friends = from === 'friends';
  const source = params.has('challenge') ? 'shared_challenge' : from || 'app';
  const round = useFlyRound(source);
  const { user, uid, loading, today, board, run, result, notice, saving, starting, retry } = round;
  const { indices } = useWardrobeIndices(!!user);
  const banner = useFlyBanner(uid);
  const shell = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<'scores' | 'help' | null>(null);
  const frog = useRef<FrogHandle>(null);
  const soundsEnabled = useCatchSoundsEnabled();
  const [sound, setSound] = useState(true);
  const [editing, setEditing] = useState(false);
  const nameKey = 'frogress.fly-name.' + uid;
  const [alias, setAlias] = useState(() => readLocal<string>(nameKey));
  const [target, setTarget] = useState(0);
  const nickname = alias ?? board?.playerName ?? 'Tiny Frog';
  const invalidName = !nickname.trim() || containsProfanity(nickname) || /[<>]/.test(nickname);
  const login = '/login?next=%2Ffly-catch';
  const practice = result?.run.mode === 'practice';
  const score = result?.stats ?? board?.result;
  const pastLink = !!params.get('day') && !!board && params.get('day') !== board.day;
  const challenge = Number(params.get('challenge'));
  const rival = !pastLink && challenge > 0 && Number.isSafeInteger(challenge) && challenge < 1000 ? challenge : 0;
  const rank = friends ? board?.friends?.rank : board?.everyone.rank;
  const eligible = !!board?.eligible;
  const pending = starting || saving || loading || (!board && !today.error);
  const used = (!!board?.attempted && !round.resuming) || result?.run.mode === 'daily';
  const completed = result?.run;
  const personalBest = result?.best;
  const date = board && new Date(board.day + 'T00:00Z').toLocaleDateString('en', {
    timeZone: 'UTC', day: 'numeric', month: 'short',
  });
  const dailyCaption = saving ? 'Posting score…' : retry ? 'Score pending' :
    rank ? '#' + rank + (friends ? ' among friends' : ' worldwide') : 'Round complete';
  const practiceCaption = result?.improvement ? '+' + result.improvement + ' over your practice best' :
    result?.practiceBest ? 'Practice best today · ' + result.practiceBest + ' pts' : 'Unranked · Daily score unaffected';

  useEffect(() => {
    if (view) dialog.current?.showModal();
  }, [view]);

  useEffect(() => {
    if (from !== 'reminder' || pending || used || run || !visible) return;
    const timer = window.setTimeout(() => frog.current?.fireEmote('hop'), 600);
    return () => window.clearTimeout(timer);
  }, [from, pending, used, run, visible]);

  useEffect(() => {
    if (visible) trackAnalyticsEvent('fly_game_viewed', { source, challenge_score: rival });
  }, [source, visible, rival]);

  useEffect(() => {
    if (run) {
      frog.current?.fireEmote('hop');
    } else if (completed) {
      frog.current?.closeMouthIn?.(0);
      frog.current?.fireEmote(personalBest ? 'tada' : 'celebrate');
    }
    if (shell.current) shell.current.scrollTop = 0;
    if (panel.current) panel.current.scrollTop = 0;
  }, [run, completed, personalBest]);

  const back = () => {
    if (run && !window.confirm('Leave this round? The timer will keep running.')) return;
    if (embedded) onExit?.();
    else router.push(friends && user ? '/friends' : user ? '/' : '/welcome');
  };
  function start(mode: 'daily' | 'practice') {
    if (mode === 'daily') saveLocal(nameKey, sanitizeFlyGameName(nickname));
    const bestRival = (friends ? board?.friends : board?.everyone)?.leaders[0];
    setTarget(mode === 'practice' && result?.practiceBest ? result.practiceBest :
      rival || (bestRival && !bestRival.me ? bestRival.score : board?.best ?? 0));
    setEditing(false);
    void round.start(mode, sanitizeFlyGameName(nickname));
  }

  const practiceButton = (
    <button type="button" className={eligible && (!used || practice || score) ? styles.secondary : styles.primary}
      disabled={pending} onClick={() => start('practice')}>
      {practice ? <RotateCcw size={16} /> : <Play size={15} fill="currentColor" />}
      {practice ? 'Practice again' : 'Practice'}{!eligible && <span>30s</span>}
    </button>
  );

  return (
    <div ref={shell} className={styles.shell} data-playing={!!run} data-entering={!visible} data-result={!!score}>
      <div className={styles.pond} aria-hidden data-fly-game-bg />
      <header className={styles.header} data-fly-game-hud>
        <button type="button" aria-label="Back to Frogress" onClick={back} disabled={starting}>
          <ArrowLeft size={21} strokeWidth={2.6} />
        </button>
        {!run && date && (
          <span className={styles.season}>
            <CalendarDays size={16} />{date}
            {!!board?.streak && <><i /><Flame fill="#ffae29" color="#ffda68" size={17} />{board.streak} day{board.streak === 1 ? '' : 's'}</>}
          </span>
        )}
        {soundsEnabled && (
          <button type="button" aria-label={sound ? 'Mute game sounds' : 'Turn on game sounds'}
            onClick={() => { if (!sound) primeCatchSounds(); setSound(!sound); }}>
            {sound ? <Volume2 size={21} /> : <VolumeX size={21} />}
          </button>
        )}
      </header>

      <div className={styles.scene}>
        {!run && <MenuArt />}
        <div className={styles.frog} data-fly-game-frog>
          <Frog ref={frog} width={260} height={293} indices={indices} visualOffsetY={0}
            ignoreIdlePause pokeable={!run} fidget={!run} />
        </div>
      </div>

      {run ? (
        <SwarmArena run={run} frog={frog} storageKey={round.key} sound={sound && soundsEnabled}
          target={target} onFinish={round.end} />
      ) : (
        <div ref={panel} className={styles.panel} data-fly-game-card>
          <div className={styles.content}>
            <h2 className={'font-display ' + styles.title}>
              {practice ? 'Practice round' : score ? 'Today’s catch' : used ? 'Round started' : 'Daily challenge'}
            </h2>
            {pastLink ? <p className={styles.info}>That challenge ended. A new swarm is here!</p> :
              rival > 0 && <p className={styles.challenge}>{score && !practice ?
                score.score > rival ? 'You beat ' + rival + ' by ' + (score.score - rival) + '!' :
                score.score === rival ? 'You tied at ' + rival + ' points!' : 'Your friend scored ' + rival + ' points.'
                : 'A friend challenged you to beat ' + rival + ' points!'}</p>}

            {score ? (
              <CatchSummary stats={score} caption={practice ? practiceCaption : dailyCaption} />
            ) : used ? (
              <p className={styles.hint}>Your daily attempt has been used. If it’s still running, finish on the device where you started.</p>
            ) : (
              <>
                <p className={styles.subtitle}>{from === 'reminder' && !pastLink ? 'I’m warmed up. Tap or swipe. Dodge red!' : 'Tap or swipe. Dodge the red flies!'}</p>
                <Rules />
              </>
            )}
            {result?.best && !saving && !retry && board?.result && <p className={styles.challenge}>New personal best!</p>}
            {!!result?.reward && !practice && <p className={styles.challenge}>+{result.reward} starter flies in your inventory!</p>}
            {notice && <p role="status" className={styles.error}>{notice}</p>}

            {retry ? (
              <button type="button" className={styles.primary} onClick={round.resend}>Retry posting</button>
            ) : (
              <>
                {eligible && !used && (
                  <>
                    {editing ? (
                      <label className={styles.edit}>
                        Public nickname
                        <input autoFocus value={nickname} maxLength={22} aria-invalid={invalidName}
                          onChange={e => setAlias(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter' && !invalidName) setEditing(false); }} />
                        {invalidName && <span>Choose a friendly nickname.</span>}
                      </label>
                    ) : (
                      <button type="button" className={styles.name} onClick={() => setEditing(true)}>
                        Play as <bdi>{nickname}</bdi><Pencil size={14} />
                      </button>
                    )}
                    <button type="button" className={styles.primary} disabled={pending || invalidName}
                      onClick={() => start('daily')}>
                      <Play size={18} fill="currentColor" /> {starting ? 'Getting ready…' : round.resuming ? 'Reconnect to daily' : <>Play daily <span>30s</span></>}
                    </button>
                    <p className={styles.foot}>One ranked try · Public nickname</p>
                  </>
                )}
                {used && !practice && score && !saving && board?.result && (
                  <ShareScore score={score.score} combo={score.maxCombo} day={board.day} />
                )}
                {used && practice && <button type="button" className={styles.primary} onClick={round.lobby}>Back to daily results</button>}
                {pending && !eligible && <p role="status" className={styles.info}>{saving ? 'Saving…' : 'Getting the swarm ready…'}</p>}
                {(!pending || eligible) && practiceButton}
                {!pending && !eligible && (uid ?
                  <p className={styles.info}>Ranked play is unavailable. <button type="button" onClick={() => void today.mutate()}>Retry</button></p> :
                  <Link className={styles.secondary} href={login}
                    onClick={() => trackAnalyticsEvent('fly_game_signup_clicked', { score: score?.score ?? 0, fly_amount: result?.reward ?? 0 })}>
                    {practice && result?.reward ?
                      'Sign in to keep ' + result.reward + ' starter ' + (result.reward === 1 ? 'fly' : 'flies') :
                      'Sign in for the daily challenge'} <ChevronRight size={16} strokeWidth={2.5} aria-hidden />
                  </Link>
                )}
              </>
            )}
            {!!board && used && !practice && <p className={styles.reset}><ResetClock board={board} /></p>}
            <nav className={styles.links} aria-label="Fly Catch menu">
              <button type="button" onClick={() => setView('scores')} aria-haspopup="dialog">
                <Trophy fill="#ffc349" color="#ffe588" size={20} /> Leaderboard
              </button>
              <button type="button" onClick={() => setView('help')} aria-haspopup="dialog">
                <CircleHelp color="#83eedf" size={20} strokeWidth={2.6} /> How to play
              </button>
            </nav>
            {board && <FlyReminder board={board} onChange={reminder => void today.mutate({ ...board, reminder }, false)} />}
            {banner.hidden && <button type="button" className={styles.secondary}
              onClick={() => banner.setHidden(false)}>Show Fly Catch on Today</button>}
          </div>
          {view && (
            <dialog ref={dialog} className={styles.popup} aria-label={view === 'scores' ? 'Leaderboard' : 'How to play'}
              onClose={() => setView(null)}
              onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
              <div className={styles.window}>
                <button type="button" className={styles.close} aria-label="Close" onClick={() => dialog.current?.close()}>
                  <X size={20} />
                </button>
                {view === 'scores'
                  ? <FlyStandings today={today} uid={uid} startWithFriends={friends} login={login} />
                  : <HowToPlay />}
                <button type="button" className={styles.primary} onClick={() => dialog.current?.close()}>
                  {view === 'scores' ? 'Back to game' : 'Got it'}
                </button>
              </div>
            </dialog>
          )}
        </div>
      )}
    </div>
  );
}
