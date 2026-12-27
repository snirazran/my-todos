'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, Clock } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { QuestDialogContent } from './QuestDialog';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlyIcon, FlyPriceChip } from '@/components/ui/FlyAmount';
import { roomButton, RoomPuzzleIcon } from '@/components/room/RoomControls';
import { PuzzleFlight, type PuzzleOrigin } from './PuzzleFlight';
import { mutateInventoryCaches, patchInventoryFlies, useInventory } from '@/hooks/useInventory';
import { hapticImpact, hapticSuccess } from '@/lib/haptics';
import { playPurchaseFanfare } from '@/lib/catchSounds';
import { syncQuestProgress } from '@/lib/questClaims';
import { emitCampaignTrigger } from '@/lib/campaigns/orchestrator';
import { GALA, puzzleOffer, type Drop, type PuzzleAction, type PuzzleView } from '@/lib/quests/puzzle';
import { whenScreenIsFree } from '@/lib/popupGate';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { useUIStore } from '@/lib/uiStore';
import { BoardScene, type BoardState } from './puzzle/BoardScene';
import { GalaFrog, GalaSky } from './puzzle/GalaSky';
import { PuzzleFinale } from './puzzle/PuzzleFinale';
import { PuzzleIntro } from './puzzle/PuzzleIntro';
import { PuzzlePiece, pieceImage } from './puzzle/PuzzlePiece';
import { PuzzleProgress } from './puzzle/PuzzleBoard';
import stage from './puzzle/Puzzle.module.css';
import styles from './GalaPuzzle.module.css';
import { QuestHeading, QuestTimer } from './page/QuestHeading';
import { QuestMeter } from './page/QuestMeter';
import { TopUpButton } from '@/components/ui/shop/purchase/TopUpButton';

function Flies({ count, size = 15 }: { count: number; size?: number }) {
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
              <span className={styles.pack} data-count={n}>
                {(n === 1 ? [4] : [1, 7, 4]).map(tile => <PuzzlePiece key={tile} tile={tile} back />)}
              </span>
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
        {short > 0 ? <TopUpButton amount={short} price={price} reward={`to add ${count === 1 ? 'a piece' : `${count} pieces`}`} onClick={() => topUp(count, price)} /> :
          <button className={PRIMARY_BUTTON} disabled={busy} onClick={() => buy(count === 1 ? 'buy1' : 'buy5')}>
            {busy ? 'Saving…' : <>Buy for <FlyPriceChip inset amount={price} size={16} /></>}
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
    <div className={`${styles.screen} ${stage.stage} ${styles.offer}`}>
      <span className={styles.badge}><Clock size={15} />{puzzle.daysLeft === 1 ? 'Ends today' : `${puzzle.daysLeft} days left`}</span>
      <GalaFrog className={styles.offerFrog} />
      <div aria-live="polite">
        <h2>{review ? `Buy ${pieceLabel}?` : `${missing} ${missing === 1 ? 'piece' : 'pieces'} to go`}</h2>
        <p>{daily + trades === 0 ? 'Buy the remaining pieces to unlock the Gala outfit.' :
          daily === 1 && !trades ? `Buy ${count} and finish today’s quests for the last piece.` :
          `Buy ${count} and earn the other ${daily + trades} before the event ends.`}</p>
        {trades > 0 && <p>Trade doubles for {trades} of the free pieces.</p>}
        {review && <p>The outfit will arrive in your closet when ready.</p>}
      </div>
      <div className={styles.actions}>
        <div className={styles.wallet}>Your balance <Flies count={balance} /></div>
        {short > 0 && <div className={styles.wallet}>{pieceLabel} <Flies count={cost} /></div>}
        {review && <span className={styles.after} role="status">{balance - cost} flies left after purchase</span>}
        {error && <p role="alert">{error}</p>}
        {short > 0 ? <TopUpButton amount={short} price={cost} reward={`to get ${pieceLabel}`} onClick={() => topUp(count, cost)} /> :
          <button className={PRIMARY_BUTTON} disabled={busy} onClick={review ? confirm : () => setReviewed(true)}>
            {busy ? 'Saving…' : <>{review ? 'Confirm purchase' : `Review ${pieceLabel}`} · <FlyPriceChip inset amount={cost} size={16} /></>}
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
    : !puzzle.daysLeft ? 'Event ended' : puzzle.duplicates.length >= GALA.trade ? 'Trade doubles'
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
        <section aria-label="Limited event">
          <QuestHeading title="Limited event"
            right={!!puzzle.daysLeft && <QuestTimer label={puzzle.daysLeft === 1 ? 'Last day' : `${puzzle.daysLeft} days`} />} />
          <Dialog.Trigger className={styles.entry}>
            <span className={styles.thumb} />
            <span className={styles.label}>
              <strong>{GALA.title} outfit</strong>
              {pending || ending || puzzle.complete || !puzzle.daysLeft || !puzzle.started
                ? <span>{caption}</span>
                : <QuestMeter tone="deep" progress={count} target={GALA.tiles} unit="pieces" />}
            </span>
            <span className={styles.view}>{pending ? 'Reveal' : 'View'}</span>
          </Dialog.Trigger>
        </section>
      )}
      {open && <PuzzleFlow initial={puzzle} preview={preview} close={close} prompt={prompt || !!preview} />}
    </Dialog.Root>
  );
}

const INTRO_KEY = `frogress:${GALA.id}:intro`;

type Step = 'intro' | 'claim' | 'board' | 'buy' | 'trade' | 'complete' | 'expired' | 'offer';

function firstStep(view: PuzzleView): Step {
  if (!view.started) return 'intro';
  if (view.pending.length) return 'claim';
  if (view.complete) return 'complete';
  if (!view.daysLeft) return 'expired';
  return 'board';
}

function openingStep(view: PuzzleView): Step {
  const step = firstStep(view);
  if (step !== 'claim' || visiblePieces(view).length) return step;
  try { if (localStorage.getItem(INTRO_KEY)) return step; } catch { return step; }
  return 'intro';
}

function boardOf(view: PuzzleView): BoardState {
  const hidden = view.pending.filter(drop => drop.duplicate).length;
  return {
    pieces: visiblePieces(view),
    duplicates: view.duplicates.slice(0, Math.max(0, view.duplicates.length - hidden)),
  };
}

function PuzzleFlow({ initial, preview, close, prompt }: { initial: PuzzleView; preview?: Preview; close: () => void; prompt: boolean }) {
  const [view, setView] = useState(initial);
  const [step, setStep] = useState<Step>(() => prompt && puzzleOffer(initial) ? 'offer' : openingStep(initial));
  const [board, setBoard] = useState(() => boardOf(initial));
  const [held, setHeld] = useState<Drop | null>(null);
  const [last, setLast] = useState<Drop | null>(null);
  const [rain, setRain] = useState<number[]>([]);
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
  useEffect(() => {
    for (let tile = 0; tile < GALA.tiles; tile++) new Image().src = pieceImage(tile);
  }, []);
  const inFlight = useRef(false);
  const next = view.pending[0];
  const ready = view.duplicates.length >= GALA.trade;
  const days = view.daysLeft;
  const full = board.pieces.length === GALA.tiles;

  function present(before: BoardState, puzzle: PuzzleView) {
    const added = puzzle.pieces.filter(tile => !before.pieces.includes(tile));
    setStep('board');
    setBoard({ pieces: added.length > 1 ? puzzle.pieces : before.pieces, duplicates: puzzle.duplicates });
    setLast(null);
    setRain(added.length > 1 ? added : []);
    setHeld(added.length === 1 ? { tile: added[0], duplicate: false, source: 'task' } : null);
  }

  async function act(action: PuzzleAction) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    const before = board;
    if (action === 'reveal') {
      hapticImpact();
      setLast(null);
      setRain([]);
      setHeld(next);
      setStep('board');
    }
    try {
      const { puzzle, conflict } = await (preview?.play ?? play)(action, view.revision);
      if (!puzzle) return close();
      setView(puzzle);
      setFundingGoal(null);
      setPack(1);
      if (conflict) {
        setError('The puzzle changed. Check your progress and try again.');
        setHeld(null);
        setBoard(boardOf(puzzle));
        setStep(firstStep(puzzle));
        return;
      }
      if (action === 'wear' || action === 'dismiss') {
        hapticSuccess();
        return close();
      }
      if (action !== 'reveal') {
        hapticSuccess();
        if (action !== 'trade') playPurchaseFanfare(1);
        present(before, puzzle);
      }
    } catch {
      setError('Couldn’t sync your puzzle. Please try again.');
      if (action === 'reveal') {
        setHeld(null);
        setLast(null);
        setBoard(before);
        setStep('claim');
      }
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  const land = useCallback(() => {
    if (!held) return;
    setBoard(current => held.duplicate
      ? { ...current, duplicates: [...current.duplicates, held.tile] }
      : { ...current, pieces: [...current.pieces, held.tile] });
    setLast(held);
    setHeld(null);
  }, [held]);
  const finish = useCallback(() => {
    setStep('complete');
    emitCampaignTrigger('puzzle_completed');
  }, []);

  function leaveIntro() {
    try { localStorage.setItem(INTRO_KEY, 'seen'); } catch {}
    if (view.started) setStep(firstStep(view));
    else close();
  }

  const offer = puzzleOffer(view);
  const back = () => { setStep('board'); setLast(null); setRain([]); setError(''); };
  const showBuy = () => { setError(''); setStep(offer ? 'offer' : 'buy'); };
  const button = (label: string, onClick: () => void, gold = false) => (
    <button type="button" disabled={busy} className={gold ? styles.gold : PRIMARY_BUTTON} onClick={onClick}>{busy ? 'Saving…' : label}</button>
  );
  const buying = step === 'buy';
  const trading = step === 'trade';
  const fresh = !!last || rain.length > 0;
  const left = GALA.tiles - board.pieces.length;
  if (shopping) return null;
  if (step === 'offer' && offer) return (
    <QuestDialogContent title="Gala puzzle ending" busy={busy} requireChoice backdrop={<GalaSky />}>
      <LastChance puzzle={view} offer={offer} wallet={wallet} busy={busy} error={error}
        decline={close} confirm={() => act(`buyGap:${offer.count}`)} />
    </QuestDialogContent>
  );
  return (
    <QuestDialogContent title={buying ? 'Get more pieces' : 'Gala puzzle'} busy={busy} onBack={buying || trading ? back : undefined}
      backdrop={<GalaSky party={step === 'claim' || step === 'complete'} />}>
      <div className={`${styles.screen} ${stage.stage}`}>
        {buying ? <PieceShop puzzle={view} wallet={wallet} count={pack} select={setPack} busy={busy} error={error} buy={act} close={back} /> : <>
          <header className={styles.header}>
            {trading && <button type="button" className={styles.back} aria-label="Back to puzzle" disabled={busy} onClick={back}><ChevronLeft strokeWidth={3} /></button>}
            {trading ? <h2>Trade doubles</h2> :
              days > 0 && view.started && !view.complete && step === 'board' && <span className={styles.badge}><Clock size={14} />{days} day{days === 1 ? '' : 's'} left</span>}
          </header>
          {step === 'intro' && <PuzzleIntro action={view.started ? 'Claim my first piece' : 'Back to tasks'} onDone={leaveIntro} />}
          {step === 'claim' && next && <>
            <div className={stage.claim} aria-live="polite">
              <h2>{GALA.title}</h2>
              {days > 0 && <span className={styles.badge}>Day {GALA.days - days + 1}</span>}
              <GalaFrog />
              <PuzzleProgress count={board.pieces.length} />
              <strong>{next.source === 'quests' ? 'You earned a bonus piece!' : board.pieces.length ? 'You earned another puzzle piece!' : 'You earned your first puzzle piece!'}</strong>
              {view.pending.length > 1 && <p>{view.pending.length} pieces are waiting for you.</p>}
            </div>
            <div className={styles.actions}>
              {error && <p role="alert">{error}</p>}
              {button(view.pending.length > 1 ? 'Claim pieces' : 'Claim piece', () => act('reveal'))}
            </div>
          </>}
          {step === 'board' && (
            <BoardScene board={board} held={held} landed={last} rain={rain} more={!!next} onLand={land} onFinished={finish}>
              <div aria-live="polite">
                {fresh ? <>
                  <strong>{next ? 'Another piece is waiting!' : last?.duplicate ? (ready ? 'That’s five doubles!' : 'Saved with your doubles') :
                    rain.length ? `${rain.length} pieces added!` : left === 1 ? 'Just one piece to go!' : 'It fits!'}</strong>
                  <p>{last?.duplicate ? `Trade ${GALA.trade} doubles for a new piece.` : 'Finish the puzzle to get the outfit.'}</p>
                </> : <>
                  <strong>{left === 1 ? 'Just one piece to go!' : `${left} pieces to go`}</strong>
                  <p>{!view.earnedToday ? 'Finish a task for today’s piece.' : !view.bonusToday ? 'Finish all daily quests for a bonus piece.' :
                    days > 1 ? 'Your next piece drops tomorrow.' : 'You earned both pieces today.'}</p>
                </>}
              </div>
              <div className={styles.actions}>
                {error && <p role="alert">{error}</p>}
                {next ? button('Next piece', () => act('reveal')) : ready ? <>
                  <button type="button" className={styles.link} disabled={busy} onClick={showBuy}>Get more pieces</button>
                  {button('Trade doubles', () => setStep('trade'), true)}
                </> : fresh ? <>
                  {days > 0 && !full && <button type="button" className={styles.link} disabled={busy} onClick={showBuy}>Get more pieces</button>}
                  {button('Keep going', close)}
                </> : button('Get more pieces', showBuy)}
              </div>
            </BoardScene>
          )}
          {trading && <>
            <div className={styles.stage} aria-live="polite">
              <div className={styles.trade} data-busy={busy}>
                {view.duplicates.slice(0, GALA.trade).map((tile, i) => <PuzzlePiece key={i} tile={tile} />)}
                <span className={styles.tradeNew}><PuzzlePiece tile={4} back /></span>
              </div>
              <h2>{GALA.trade} doubles for 1 new piece</h2>
              <p>Always one you don’t have yet.</p>
            </div>
            <div className={styles.actions}>
              {error && <p role="alert">{error}</p>}
              {button('Trade them in', () => act('trade'), true)}
            </div>
          </>}
          {step === 'complete' && <>
            <PuzzleFinale title={view.granted ? 'Outfit unlocked!' : 'Outfit earned!'}>
              <p>{view.granted ? 'It’s waiting in your wardrobe.' : 'It’ll appear in your wardrobe as soon as it’s ready.'}</p>
              {!!view.refund && <p>Your leftover doubles turned into <Flies count={view.refund} />.</p>}
            </PuzzleFinale>
            <div className={styles.actions}>
              {error && <p role="alert">{error}</p>}
              {view.granted ? <>
                <button type="button" className={styles.link} disabled={busy} onClick={close}>Later</button>
                {button('Wear it now', () => act('wear'))}
              </> : button('Got it', close)}
            </div>
          </>}
          {step === 'expired' && <>
            <div className={styles.stage}>
              <GalaFrog className={styles.expiredFrog} />
              <h2>The gala has ended</h2>
              <p>Your unfinished puzzle has expired.</p>
              {!!view.refund && <p>Your leftover doubles turned into <Flies count={view.refund} />.</p>}
            </div>
            <div className={styles.actions}>
              {error && <p role="alert">{error}</p>}
              {button('Got it', () => act('dismiss'))}
            </div>
          </>}
        </>}
      </div>
    </QuestDialogContent>
  );
}
