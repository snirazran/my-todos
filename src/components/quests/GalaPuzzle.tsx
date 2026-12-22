'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Clock, LockKeyhole, Puzzle } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { QuestDialogContent } from './QuestDialog';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlyIcon } from '@/components/ui/FlyAmount';
import { roomButton, RoomPuzzleIcon } from '@/components/room/RoomControls';
import { PuzzleFlight, type PuzzleOrigin } from './PuzzleFlight';
import { mutateInventoryCaches, patchInventoryFlies, useInventory } from '@/hooks/useInventory';
import { hapticSuccess, hapticTick } from '@/lib/haptics';
import { playMilestone, playPuzzlePiece } from '@/lib/catchSounds';
import { syncQuestProgress } from '@/lib/questClaims';
import { GALA, puzzleOffer, type Drop, type PuzzleAction, type PuzzleView } from '@/lib/quests/puzzle';
import { whenScreenIsFree } from '@/lib/popupGate';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { useUIStore } from '@/lib/uiStore';
import styles from './GalaPuzzle.module.css';

const tiles = Array.from({ length: GALA.tiles }, (_, i) => i);
const slots = Array.from({ length: GALA.trade }, (_, i) => i);

function Tile({ tile, highlight }: { tile?: number; highlight?: string }) {
  return (
    <span className={styles.tile} data-new={highlight || undefined}
      style={tile === undefined ? undefined : {
        backgroundImage: `url(${GALA.image})`,
        backgroundPosition: `${(tile % 3) * 50}% ${Math.floor(tile / 3) * 50}%`,
      }}>
      {tile === undefined && <LockKeyhole size="26%" fill="currentColor" />}
      {highlight && <b>{highlight}</b>}
    </span>
  );
}

function Progress({ count }: { count: number }) {
  return (
    <div className={styles.progress}>
      <div><span style={{ width: `${100 * count / GALA.tiles}%` }} /></div>
      <span>{count}/{GALA.tiles}<span className="sr-only"> pieces</span></span>
    </div>
  );
}

function Flies({ count, size = 21 }: { count: number; size?: number }) {
  return <span className={styles.flies}>
    <FlyIcon textPx={size} alwaysPlay />
    {count.toLocaleString('en-US')}<span className="sr-only"> flies</span>
  </span>;
}

type Wallet = {
  balance: number;
  topUp: (count: number, price: number) => void;
  funded: boolean;
};

function GetFlies({ short, onClick }: { short: number; onClick: () => void }) {
  return (
    <button type="button" className={PRIMARY_BUTTON} onClick={onClick}>
      Fly shop <span aria-hidden>·</span> <Flies count={short} size={23} /> short <ChevronRight size={18} strokeWidth={3} />
    </button>
  );
}

function PieceShop({ puzzle, busy, error, buy, close, wallet, count, select }: {
  wallet: Wallet; count: 1 | 5; select: (count: 1 | 5) => void;
  puzzle: PuzzleView; busy: boolean; error: string; buy: (action: PuzzleAction) => void; close: () => void;
}) {
  const { balance, topUp, funded } = wallet;
  const price = GALA.prices[count];
  const short = price - balance;
  return (
    <>
      <header className={styles.header}>
        <button className={styles.back} aria-label="Back to puzzle" disabled={busy} onClick={close}><ChevronLeft strokeWidth={3} /></button>
        <h2>Get more pieces</h2>
      </header>
      <div className={styles.shop}>
        <div className={styles.wallet}>Your balance <Flies count={balance} /></div>
        <div className={styles.packs}>
          {([1, 5] as const).map(n => GALA.tiles - puzzle.pieces.length >= n && (
            <button key={n} aria-pressed={n === count} disabled={busy} onClick={() => select(n)}>
              {n === 5 && <small>1 piece free</small>}
              <span className={styles.pack}><Puzzle fill="currentColor" size={30} /></span>
              {n} piece{n > 1 && 's'}
              <Flies count={GALA.prices[n]} />
            </button>
          ))}
        </div>
        <p>{puzzle.bonusToday ? (puzzle.daysLeft > 1 ? 'Earn another free piece tomorrow.' : 'You earned both free pieces today.') :
          puzzle.earnedToday ? 'Finish all daily quests for a free piece.' : 'Finish a task for a free piece.'}</p>
        <small>Every piece is new. Finish in time to earn the outfit, delivered when ready.</small>
      </div>
      <div className={styles.actions}>
        {error && <p role="alert">{error}</p>}
        {funded && short <= 0 && <span className={styles.after} role="status">{balance - price} flies left after purchase</span>}
        {short > 0 ? <GetFlies short={short} onClick={() => topUp(count, price)} /> :
          <button className={PRIMARY_BUTTON} disabled={busy} onClick={() => buy(count === 1 ? 'buy1' : 'buy5')}>
            {busy ? 'Saving…' : <>Buy for <Flies count={price} size={24} /></>}
          </button>}
      </div>
    </>
  );
}

function LastChance({ puzzle, offer, wallet, busy, error, decline, confirm }: {
  puzzle: PuzzleView; offer: NonNullable<ReturnType<typeof puzzleOffer>>;
  wallet: Wallet; busy: boolean; error: string; decline: () => void; confirm: () => void;
}) {
  const { balance, topUp, funded } = wallet;
  const [reviewed, setReviewed] = useState(false);
  const { missing, daily, trades, count, cost } = offer;
  const short = cost - balance;
  const review = short <= 0 && (funded || reviewed);
  const pieceLabel = count === 1 ? '1 piece' : `${count} pieces`;
  return (
    <div className={`${styles.screen} ${styles.offer}`}>
      <span className={styles.badge}><Clock size={15} />{puzzle.daysLeft === 1 ? 'Ends today' : `${puzzle.daysLeft} days left`}</span>
      <div className={styles.hero} role="img" aria-label="Countdown Gala outfit" />
      <div aria-live="polite">
        <h2>{review ? `Buy ${pieceLabel}?` : `${missing} ${missing === 1 ? 'piece' : 'pieces'} to go`}</h2>
        <p>{daily + trades === 0 ? 'Buy the remaining pieces to unlock the Gala outfit.' :
          daily === 1 && !trades ? `Buy ${count} and finish today’s quests for the last piece.` :
          `Buy ${count} and earn the other ${daily + trades} before the event ends.`}</p>
        {trades > 0 && <p>Trade duplicates for {trades} of the free pieces.</p>}
        {review && <p>The outfit will arrive in your closet when ready.</p>}
      </div>
      <div className={styles.actions}>
        <div className={styles.wallet}>Your balance <Flies count={balance} /></div>
        {short > 0 && <div className={styles.wallet}>{pieceLabel} <Flies count={cost} /></div>}
        {review && <span className={styles.after} role="status">{balance - cost} flies left after purchase</span>}
        {error && <p role="alert">{error}</p>}
        {short > 0 ? <GetFlies short={short} onClick={() => topUp(count, cost)} /> :
          <button className={PRIMARY_BUTTON} disabled={busy} onClick={review ? confirm : () => setReviewed(true)}>
            {busy ? 'Saving…' : <>{review ? 'Confirm purchase' : `Review ${pieceLabel}`} · <Flies count={cost} size={23} /></>}
          </button>}
        <button type="button" className={styles.link} disabled={busy} onClick={decline}>Not now</button>
      </div>
    </div>
  );
}

type Result = { puzzle: PuzzleView | null; conflict?: boolean };
type Play = (action: PuzzleAction, revision: number) => Promise<Result>;
type Preview = {
  play: Play;
  balance: number;
  shopping: boolean;
  openShop: (target: { name: string; price: number }) => void;
  closeShop: () => void;
};

async function play(action: PuzzleAction, revision: number): Promise<Result> {
  const res = await fetch('/api/quests/puzzle', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, revision }),
  });
  if (!res.ok && res.status !== 409) throw new Error('Puzzle unavailable');
  const result: Result = await res.json();
  if (result.puzzle) patchInventoryFlies(result.puzzle.balance);
  if (result.puzzle?.granted || action === 'wear') mutateInventoryCaches();
  return result;
}

function visiblePieces(view: PuzzleView) {
  return view.pieces.filter(i => !view.pending.some(d => !d.duplicate && d.tile === i));
}

type Shortcut = { paused: boolean; owner?: string; origin?: PuzzleOrigin | null };

function PuzzleShortcut({ puzzle, paused, owner, origin }: Shortcut & { puzzle: PuzzleView }) {
  const button = useRef<HTMLButtonElement>(null);
  const [notice, setNotice] = useState('');
  const [landed, setLanded] = useState<PuzzleOrigin | null>(null);
  const pending = puzzle.pending.length;
  const flight = origin && landed !== origin && puzzle.earnedToday &&
    puzzle.pending.slice(origin.pending).some(drop => drop.source === 'task') ? origin : null;
  const badge = flight ? flight.pending : pending;
  const first = pending === 1 && visiblePieces(puzzle).length === 0;
  const ending = puzzle.daysLeft > 0 && puzzle.daysLeft <= 2 && !puzzle.complete && !puzzleOffer(puzzle);
  const cue = !puzzle.started ? 'intro' : pending
    ? `drop-${puzzle.pieces.length}-${puzzle.duplicates.length}`
    : ending ? 'ending' : '';
  const seen = useRef('');
  const key = owner && `frogress:${GALA.id}:notice:${owner}`;
  const title = !puzzle.started ? 'Unlock a frog outfit' : first ? 'Your first piece!' :
    pending ? (pending === 1 ? 'New puzzle piece!' : `${pending} pieces ready!`) : 'Gala ends soon';
  const detail = !puzzle.started ? 'Finish a task to start' : pending ? 'Tap to reveal' : 'Check your puzzle';

  useEffect(() => {
    const target = button.current;
    if (!target || !cue || paused || flight || seen.current === cue) return;
    try { if (key && localStorage.getItem(key) === cue) return; } catch {}
    let timer: number;
    const observer = new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (entry.intersectionRatio < 0.9) return;
      timer = window.setTimeout(() => {
        observer.disconnect();
        seen.current = cue;
        if (key) {
          try { localStorage.setItem(key, cue); } catch {}
        }
        setNotice(cue);
      }, cue === 'intro' ? 900 : landed ? 0 : 180);
    }, { threshold: 0.9 });
    observer.observe(target);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, [cue, key, paused, flight, landed]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 5200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const show = !!cue && notice === cue && !paused && !flight;
  return (
    <Dialog.Trigger ref={button} type="button"
      className={`${roomButton} ${styles.shortcut}`}
      aria-label={`${GALA.title} puzzle, ${pending ? `${pending} piece${pending === 1 ? '' : 's'} to reveal` : `${puzzle.pieces.length} of ${GALA.tiles} collected`}`}
      onClick={() => { setNotice(''); if (flight) setLanded(flight); }}>
      <RoomPuzzleIcon arrived={show && !!pending} />
      {flight && !paused && <PuzzleFlight origin={flight} onLand={setLanded} />}
      {badge > 0 && <span className={styles.unread} aria-hidden>{badge}</span>}
      <span role="status" aria-live="polite" aria-atomic="true">
        {show && <span key={cue} className={styles.notice}>
          <span className={styles.thumb} />
          <span><strong>{title}</strong>{detail}</span>
        </span>}
      </span>
      {owner && !show && <span aria-hidden className={styles.desktopLabel}>
        Gala outfit <b>{visiblePieces(puzzle).length}/{GALA.tiles}</b>
      </span>}
    </Dialog.Trigger>
  );
}

export function GalaPuzzle({ puzzle, shortcut, preview }: {
  puzzle: PuzzleView; shortcut?: Shortcut; preview?: Preview;
}) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const offered = useRef(false);
  const eligible = !!puzzleOffer(puzzle);
  const promptKey = shortcut?.owner && `frogress:${GALA.id}:offer:${shortcut.owner}`;
  const paused = shortcut?.paused || !!shortcut?.origin;
  const openOffer = useCallback(() => {
    if (!promptKey || !eligible || offered.current) return false;
    try { if (localStorage.getItem(promptKey)) return false; } catch {}
    offered.current = true;
    try { localStorage.setItem(promptKey, 'seen'); } catch {}
    setPrompt(true);
    setOpen(true);
    return true;
  }, [eligible, promptKey]);
  useEffect(() => {
    if (!promptKey || open || paused || !eligible || offered.current) return;
    let cancel: (() => void) | undefined;
    const schedule = () => {
      cancel?.();
      if (!document.hidden) cancel = whenScreenIsFree(openOffer, { initialDelayMs: 1600 });
    };
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      cancel?.();
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [promptKey, open, paused, eligible, openOffer]);
  useRegisterOpenSheet(open);
  const pending = puzzle.pending.length;
  const ending = puzzle.daysLeft > 0 && puzzle.daysLeft <= 2 && !puzzle.complete;
  if (shortcut && !open && !pending && (!puzzle.daysLeft || puzzle.complete)) return null;
  const count = visiblePieces(puzzle).length;
  const caption = pending ? `${pending} piece${pending === 1 ? '' : 's'} to reveal`
    : puzzle.complete ? (puzzle.granted ? 'Suit unlocked' : 'Suit earned · Coming soon')
    : !puzzle.daysLeft ? 'Event ended' : puzzle.duplicates.length >= GALA.trade ? 'Trade duplicates'
    : !puzzle.started ? 'Finish a task to start' : `${puzzle.daysLeft} day${puzzle.daysLeft === 1 ? '' : 's'} left`;
  const close = () => {
    setOpen(false);
    setPrompt(false);
    if (!preview) void syncQuestProgress();
  };
  return (
    <Dialog.Root open={open} onOpenChange={next => {
      if (!next) close();
      else if (!openOffer()) setOpen(true);
    }}>
      {shortcut ? (
        <PuzzleShortcut puzzle={puzzle} {...shortcut} paused={shortcut.paused || open} />
      ) : (
        <Dialog.Trigger className={styles.entry} data-ready={!!pending || ending}>
          <span className={styles.thumb} />
          <span className={styles.label}>
            <strong>{GALA.title} outfit</strong>
            <span>{caption}</span>
          </span>
          {!!puzzle.daysLeft && <span className={styles.score}><Puzzle size={15} fill="currentColor" />{count}/{GALA.tiles}</span>}
          <ChevronRight size={19} strokeWidth={3} />
        </Dialog.Trigger>
      )}
      {open && <PuzzleFlow initial={puzzle} preview={preview} close={close} prompt={prompt || !!preview} />}
    </Dialog.Root>
  );
}

type Step = 'intro' | 'claim' | 'reveal' | 'placed' | 'board' | 'buy' | 'trade' | 'complete' | 'expired' | 'offer';

function firstStep(view: PuzzleView): Step {
  if (!view.started) return 'intro';
  if (view.pending.length) return 'claim';
  if (view.complete) return 'complete';
  if (!view.daysLeft) return 'expired';
  return 'board';
}

function PuzzleFlow({ initial, preview, close, prompt }: { initial: PuzzleView; preview?: Preview; close: () => void; prompt: boolean }) {
  const [view, setView] = useState(initial);
  const [step, setStep] = useState<Step>(() => prompt && puzzleOffer(initial) ? 'offer' : firstStep(initial));
  const [last, setLast] = useState<Drop>();
  const [added, setAdded] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pack, setPack] = useState<1 | 5>(1);
  const [fundingGoal, setFundingGoal] = useState<number | null>(null);
  const shopOpen = useUIStore(state => state.isFlyShopOpen);
  const openFlyShop = useUIStore(state => state.openFlyShop);
  const closeFlyShop = useUIStore(state => state.closeFlyShop);
  const shopping = preview?.shopping ?? shopOpen;
  const closeShop = preview?.closeShop ?? closeFlyShop;
  const { data: inventory } = useInventory(!preview && (step === 'buy' || step === 'offer'), true);
  const balance = preview?.balance ?? inventory?.wardrobe.flies ?? view.balance;
  const wallet: Wallet = {
    balance,
    funded: fundingGoal !== null && balance >= fundingGoal,
    topUp(count, price) {
      const target = { name: `${count} Gala puzzle piece${count === 1 ? '' : 's'}`, price };
      setError('');
      setFundingGoal(price);
      if (preview) preview.openShop(target);
      else openFlyShop(price - balance, undefined, target);
    },
  };
  useEffect(() => {
    if (!shopping) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation();
      closeShop();
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [shopping, closeShop]);
  const inFlight = useRef(false);
  const next = view.pending[0];
  const pieces = visiblePieces(view);
  const ready = view.duplicates.length >= GALA.trade;
  const days = view.daysLeft;
  const placed = step === 'placed';
  const done = step === 'complete';
  const expired = step === 'expired';
  const showcase = step === 'intro' || step === 'claim';
  const onBoard = step === 'board' || placed;

  async function act(action: PuzzleAction) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const { puzzle, conflict } = await (preview?.play ?? play)(action, view.revision);
      if (!puzzle) return close();
      setView(puzzle);
      setFundingGoal(null);
      setPack(1);
      if (conflict) {
        setError('The puzzle changed. Check your progress and try again.');
        setStep(firstStep(puzzle));
        return;
      }
      hapticSuccess();
      if (puzzle.complete && !view.complete) playMilestone();
      else if (puzzle.pieces.length > view.pieces.length) playPuzzlePiece();
      setAdded(puzzle.pieces.length - view.pieces.length);
      if (action === 'wear' || action === 'dismiss') return close();
      if (action === 'reveal') {
        setLast(next);
        setStep('reveal');
      } else if (puzzle.complete) {
        setStep('complete');
      } else {
        setLast({ tile: puzzle.pieces[puzzle.pieces.length - 1], duplicate: false, source: 'task' });
        setStep('placed');
      }
    } catch {
      setError('Couldn’t sync your puzzle. Please try again.');
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  const offer = puzzleOffer(view);
  const back = () => { setStep('board'); setError(''); };
  const showBuy = () => { setError(''); setStep(offer ? 'offer' : 'buy'); };
  const button = (label: string, onClick: () => void, gold = false) => (
    <button disabled={busy} className={gold ? styles.gold : PRIMARY_BUTTON} onClick={onClick}>{busy ? 'Saving…' : label}</button>
  );
  const buying = step === 'buy';
  const trading = step === 'trade';
  if (shopping) return null;
  if (step === 'offer' && offer) return (
    <QuestDialogContent title="Gala puzzle ending" busy={busy} requireChoice>
      <LastChance puzzle={view} offer={offer} wallet={wallet} busy={busy} error={error}
        decline={close} confirm={() => act(`buyGap:${offer.count}`)} />
    </QuestDialogContent>
  );
  return (
    <QuestDialogContent title={buying ? 'Get more pieces' : 'Gala puzzle'} busy={busy} onBack={buying || trading ? back : undefined}>
      <div className={styles.screen}>
        {buying ? <PieceShop puzzle={view} wallet={wallet} count={pack} select={setPack} busy={busy} error={error} buy={act} close={back} /> : <>
          <header className={styles.header}>
            {trading && <button className={styles.back} aria-label="Back to puzzle" disabled={busy} onClick={back}><ChevronLeft strokeWidth={3} /></button>}
            <h2>{trading ? 'Trade duplicates' : 'Gala puzzle'}</h2>
            {days > 0 && view.started && !view.complete && !trading && <span className={styles.badge}><Clock size={14} />{days} day{days === 1 ? '' : 's'} left</span>}
          </header>
          {onBoard && <div className={styles.boardArea}>
            <div className={styles.board} role="img" aria-label={`${pieces.length} of ${GALA.tiles} pieces placed`}>
              {tiles.map(i => <Tile key={i} tile={pieces.includes(i) ? i : undefined}
                highlight={placed && last?.tile === i ? last.duplicate ? '×2' : 'NEW' : undefined} />)}
            </div>
            <div className={styles.rewardRow}>
              <span className={styles.thumb} />
              <div>
                <strong>{GALA.title} outfit</strong>
                <Progress count={pieces.length} />
              </div>
            </div>
          </div>}
          {showcase && <div className={styles.hero} role="img" aria-label="Your frog’s reward outfit with a top hat, tuxedo and sparkler" />}
          <div className={styles.stage} key={step} data-step={step} aria-live="polite">
            {showcase && <h2>{GALA.title} outfit</h2>}
            {step === 'intro' && <>
              <strong>Collect {GALA.tiles} pieces to unlock this outfit for your frog.</strong>
              <p>Your first task starts the {GALA.days}-day puzzle. Earn a piece on your first task each day and a bonus for finishing all daily quests.</p>
            </>}
            {step === 'claim' && <>
              <strong>{next.source === 'quests' ? 'You earned a bonus piece!' : 'Your first task today earned a piece!'}</strong>
              <p>Collect all {GALA.tiles} pieces to unlock this outfit for your frog.</p>
              {pieces.length > 0 && <Progress count={pieces.length} />}
            </>}
            {step === 'reveal' && last && (
              <button className={styles.reveal} onClick={() => { hapticTick(); setStep('placed'); }}>
                <Tile tile={last.tile} />
                <strong>{last.duplicate ? 'You found a duplicate piece!' : 'A new piece!'}</strong>
                <span>{last.duplicate ? 'Tap to see where it fits.' : 'Tap to place it on your puzzle.'}</span>
              </button>
            )}
            {placed && <strong>{next ? 'Another piece is waiting!' : last?.duplicate ? 'Added to your duplicates' :
              view.complete ? 'Outfit earned!' : added > 1 ? `${added} pieces added!` : 'Piece placed!'}</strong>}
            {step === 'board' && view.duplicates.length > 0 && (
              <div className={styles.duplicates}>
                <span>Duplicates · {view.duplicates.length}/{GALA.trade}</span>
                <div>{slots.map(i => <Tile key={i} tile={view.duplicates[i]} />)}</div>
              </div>
            )}
            {step === 'trade' && <>
              <div className={styles.trade}>{view.duplicates.map((tile, i) => <Tile key={i} tile={tile} />)}</div>
              <h2>{GALA.trade} duplicates!</h2>
              <strong>Trade them for a new piece. Always one you don’t have yet.</strong>
            </>}
            {(done || expired) && <>
              <div className={styles.art} role="img" aria-label="Countdown Gala suit with top hat, tuxedo and sparkler" />
              <h2>{done ? 'Gala outfit earned!' : 'The gala has ended'}</h2>
              {done && <span className={styles.badge}>Countdown Gala · 3 items</span>}
              <p>{expired ? 'Your unfinished puzzle has expired.' : view.granted
                ? 'Your top hat, tuxedo and sparkler are in your wardrobe.'
                : 'You earned the suit! It’ll appear in your wardrobe as soon as it’s ready.'}</p>
              {!!view.refund && <p>Your leftover duplicates turned into <Flies count={view.refund} />.</p>}
            </>}
          </div>
          <div className={styles.actions}>
            {error && <p role="alert">{error}</p>}
            {step === 'intro' && button('Back to tasks', close)}
            {step === 'claim' && button('Reveal my piece', () => act('reveal'))}
            {placed && button(next ? 'Next piece' : view.complete ? 'See my suit' : 'Keep going', () => setStep(firstStep(view)))}
            {step === 'board' && <>
              {ready && <button className={styles.link} onClick={showBuy}>Get more pieces</button>}
              {ready ? button('Trade duplicates', () => setStep('trade'), true) : button('Get more pieces', showBuy)}
            </>}
            {step === 'trade' && button('Get my new piece', () => act('trade'), true)}
            {done && view.granted && <>
              <button className={styles.link} onClick={close}>Later</button>
              {button('Wear it now', () => act('wear'))}
            </>}
            {done && !view.granted && button('Got it', close)}
            {expired && button('Got it', () => act('dismiss'))}
          </div>
        </>}
      </div>
    </QuestDialogContent>
  );
}
