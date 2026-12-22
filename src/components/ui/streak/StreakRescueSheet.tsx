'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { hapticCelebrate, hapticWarning } from '@/lib/haptics';
import { playStreak } from '@/lib/catchSounds';
import { SheetEnteredContext } from '@/lib/sheetEntered';
import { AdPlayIcon } from '@/components/ui/AdPlayIcon';
import { FlyAmount, FlyPriceChip } from '@/components/ui/FlyAmount';
import { TopUpButton } from '@/components/ui/shop/purchase/TopUpButton';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { useUIStore } from '@/lib/uiStore';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { openShieldSheet, useShields } from '@/hooks/useShields';
import { patchInventoryFlies } from '@/hooks/useInventory';
import {
  addDaysToKey,
  dismissStreakRescue,
  localDayKey,
  rescueStreak,
} from '@/hooks/useLoginStreak';
import { useRewardGate } from '@/hooks/useRewardGate';
import { creditRewardedAd } from '@/lib/ads';
import { cn } from '@/lib/utils';
import {
  CorkBoard,
  PromiseCard,
  PromiseStage,
  STAGE_CLOSE,
  STAGE_PRIMARY,
  STAGE_QUIET,
  STAGE_SECONDARY,
  StageCopy,
  dayCount,
  promiseSlots,
  stageFrogSize,
  viewRun,
  weekSlots,
  weekStartKey,
} from './PromiseCard';
import type {
  LoginStreakView,
  RescueMethod,
  RescueResult,
  StreakRescue,
} from '@/lib/streak/types';

const VISIBLE_ROWS = 3;
const SETTLE_MAX_MS = 900;
const QUIET_FRAME_MS = 24;
const QUIET_FRAMES = 6;
const QUIET_MAX_MS = 2500;
const FROG_CUE_PERCENT = 30;

type RiskRow = { key: string; label: string; count: number };

export type RescueOutcome = 'saved' | 'broke' | 'closed';
export type RescueMode = 'offer' | 'confirm' | 'later' | 'saved' | 'fresh';
type FrogIndices = Partial<Record<'skin' | 'hat' | 'body' | 'hand_item', number>>;

function daysBetween(fromKey: string, toKey: string) {
  return Math.round(
    (Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) /
      86_400_000,
  );
}

function riskRows(offer: StreakRescue): RiskRow[] {
  const list: RiskRow[] = [];
  if (offer.previousCount > 0) {
    list.push({ key: 'login', label: 'Daily streak', count: offer.previousCount });
  }
  for (const task of offer.taskStreaks) {
    list.push({ key: task.taskId, label: task.text || 'Habit', count: task.count });
  }
  return list;
}

function rescueCard({
  offer,
  mode,
  savedView,
  heroCount,
  rows,
}: {
  offer: StreakRescue;
  mode: RescueMode;
  savedView: LoginStreakView | null;
  heroCount: number;
  rows: RiskRow[];
}) {
  const saved = mode === 'saved';
  const loginAtRisk = offer.previousCount > 0;
  const label = loginAtRisk ? 'day streak' : 'day habit streak';

  if (mode === 'fresh') {
    return {
      count: null as number | null,
      label: 'Day one is next',
      lilyPads: 0,
      title: 'This week',
      foot: undefined as string | undefined,
      slotsLabel: 'A new card for this week',
      slots: weekSlots({
        start: weekStartKey(localDayKey()),
        isLit: () => false,
        isCovered: () => false,
      }),
    };
  }

  const count = saved && loginAtRisk ? (savedView?.count ?? heroCount) : heroCount;
  const lilyPads = saved ? (savedView?.shields ?? 0) : 0;
  const goal = loginAtRisk ? offer.goal : null;

  if (goal) {
    const atRisk = Math.max(
      0,
      Math.min(goal.days - 1, offer.previousCount - goal.startCount),
    );
    const progress = saved ? (savedView?.goal?.progress ?? atRisk) : atRisk;
    return {
      count,
      label,
      lilyPads,
      title: `${goal.days}-day promise`,
      foot: saved ? 'Patched' : 'Missed yesterday',
      slotsLabel: `${progress} of ${goal.days} days stamped, ${saved ? 'yesterday patched' : 'yesterday missed'}`,
      slots: promiseSlots({
        days: goal.days,
        progress,
        badge: {
          slot: atRisk,
          kind: saved ? 'lily' : 'hole',
          fresh: saved,
        },
      }),
    };
  }

  const missed = offer.missedDayKey;
  const savedRun = saved && savedView && loginAtRisk ? viewRun(savedView) : null;
  return {
    count,
    label,
    lilyPads,
    title: loginAtRisk ? 'This week' : (rows[0]?.label ?? 'This week'),
    foot: saved ? 'Patched' : 'Missed yesterday',
    slotsLabel: saved ? 'Yesterday patched' : 'Yesterday missed',
    slots: weekSlots({
      start: addDaysToKey(missed, -3),
      isLit: (dayKey) =>
        (dayKey < missed && daysBetween(dayKey, missed) <= heroCount) ||
        (!!savedRun && dayKey > missed && savedRun.isLit(dayKey)),
      isCovered: (dayKey) => saved && dayKey === missed,
      missedDayKey: saved ? null : missed,
      freshCoverKey: saved ? missed : null,
    }),
  };
}

export type RescueStageProps = {
  offer: StreakRescue;
  mode: RescueMode;
  split: boolean;
  indices: FrogIndices;
  savedView: LoginStreakView | null;
  canGetPad: boolean;
  saveKind: 'free' | 'ad' | 'flies';
  canPayFlies: boolean;
  canAfford: boolean;
  shortfall: number;
  adsWatched: number;
  busy: boolean;
  paying: boolean;
  error: string | null;
  frogHeld?: boolean;
  onFrogDressed?: () => void;
  onSaveAd: () => void;
  onSaveFlies: () => void;
  onAskNew: () => void;
  onKeep: () => void;
  onStartNew: () => void;
  onLater: () => void;
  onGotIt: () => void;
  onContinue: () => void;
  onGetPad: () => void;
  onFresh: () => void;
};

export function RescueStage({
  offer,
  mode,
  split,
  indices,
  savedView,
  canGetPad,
  saveKind,
  canPayFlies,
  canAfford,
  shortfall,
  adsWatched,
  busy,
  paying,
  error,
  frogHeld = false,
  onFrogDressed,
  onSaveAd,
  onSaveFlies,
  onAskNew,
  onKeep,
  onStartNew,
  onLater,
  onGotIt,
  onContinue,
  onGetPad,
  onFresh,
}: RescueStageProps) {
  const frogRef = useRef<FrogHandle>(null);
  const shortScreen = useMediaQuery('(max-height: 760px)');
  const frogSize = stageFrogSize(split, shortScreen);
  const rows = useMemo(() => riskRows(offer), [offer]);
  const multi = rows.length > 1;
  const largest = rows.reduce((max, row) => Math.max(max, row.count), 0);
  const heroCount = offer.previousCount > 0 ? offer.previousCount : largest;
  const working = busy || paying;
  const price = offer.priceFlies;
  const adsLeft = Math.max(1, offer.adsRequired - adsWatched);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    if (mode !== 'saved') {
      setStuck(false);
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      setStuck(true);
      frogRef.current?.fireEmote('celebrate');
      hapticCelebrate();
      playStreak();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [mode]);

  const card = rescueCard({ offer, mode, savedView, heroCount, rows });
  const savedCount = savedView?.count ?? heroCount;

  const copy =
    mode === 'confirm' ? (
      <StageCopy
        title="Start a new card?"
        sub={`${multi ? 'All your streaks restart' : 'Your streak restarts'} from day one. The patch offer ends.`}
      />
    ) : mode === 'later' ? (
      <StageCopy title="No rush." sub="Tap your streak any time today to patch it." />
    ) : mode === 'saved' ? (
      <StageCopy
        title={
          offer.previousCount > 0
            ? `Patched. ${savedCount === heroCount ? 'Still' : 'Now'} ${dayCount(savedCount)}.`
            : 'Patched. Your streaks are safe.'
        }
        sub={
          canGetPad
            ? 'A Lily Pad can cover a future miss automatically.'
            : multi
              ? `All ${rows.length} streaks are safe.`
              : undefined
        }
      />
    ) : mode === 'fresh' ? (
      <StageCopy
        title={`You showed up ${dayCount(heroCount)}.`}
        sub="Your next task starts a new card."
      />
    ) : (
      <StageCopy
        title="Patch yesterday?"
        sub={
          multi
            ? `All ${rows.length} streaks stay alive.`
            : heroCount <= 1
              ? 'Your streak stays on the card.'
              : offer.goal && offer.previousCount > 0
                ? `Your ${dayCount(heroCount)} and your gift stay on the card.`
                : `Your ${dayCount(heroCount)} stay on the card.`
        }
      >
        {multi && (
          <ul className="mt-3 flex flex-wrap justify-center gap-1.5">
            {rows.slice(0, VISIBLE_ROWS).map((row) => (
              <li
                key={row.key}
                className="flex max-w-full items-center gap-1.5 rounded-full bg-[#fffaf0] py-1.5 pl-3 pr-3 text-[12.5px] font-bold text-[#1f3d1c] shadow-[0_2px_0_0_#e6d6ae]"
              >
                <span className="truncate">{row.label}</span>
                <span className="shrink-0 font-black tabular-nums text-[#447d3f]">
                  {dayCount(row.count)}
                </span>
              </li>
            ))}
            {rows.length > VISIBLE_ROWS && (
              <li className="flex items-center rounded-full bg-[#fffaf0] px-3 py-1.5 text-[12.5px] font-black text-[#1f3d1c] shadow-[0_2px_0_0_#e6d6ae]">
                +{rows.length - VISIBLE_ROWS} more
              </li>
            )}
          </ul>
        )}
      </StageCopy>
    );

  const flyButton = (primary: boolean) => !canAfford && !paying ? (
    <TopUpButton
      variant={primary ? 'hero' : 'quiet'}
      amount={shortfall}
      price={price}
      reward="to patch your streak"
      onClick={onSaveFlies}
      disabled={working}
    />
  ) : (
    <button
      type="button"
      onClick={onSaveFlies}
      disabled={working}
      className={primary ? STAGE_PRIMARY : STAGE_SECONDARY}
    >
      {paying ? (
        'Patching…'
      ) : primary ? (
        <>
          Patch it
          <FlyPriceChip
            inset
            amount={price}
            size={18}
          />
        </>
      ) : (
        <>
          Patch for
          <FlyAmount amount={price} size={18} />
        </>
      )}
    </button>
  );

  const actions =
    mode === 'confirm' ? (
      <>
        <button type="button" onClick={onKeep} autoFocus className={STAGE_PRIMARY}>
          Keep this card
        </button>
        <button type="button" onClick={onStartNew} className={STAGE_SECONDARY}>
          Start a new card
        </button>
      </>
    ) : mode === 'later' ? (
      <button type="button" onClick={onGotIt} className={STAGE_PRIMARY}>
        Got it
      </button>
    ) : mode === 'saved' ? (
      <>
        <button type="button" onClick={onContinue} className={STAGE_PRIMARY}>
          Continue
        </button>
        {canGetPad && (
          <button type="button" onClick={onGetPad} className={STAGE_SECONDARY}>
            Get a Lily Pad
          </button>
        )}
      </>
    ) : mode === 'fresh' ? (
      <button type="button" onClick={onFresh} className={STAGE_PRIMARY}>
        Start a new card
      </button>
    ) : (
      <>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-[#fffaf0] px-3 py-1.5 text-center text-[13px] font-bold text-[#a3341f]"
          >
            {error}
          </p>
        )}
        {saveKind === 'free' ? (
          <button type="button" onClick={onSaveAd} disabled={working} className={STAGE_PRIMARY}>
            {busy ? 'Patching…' : 'Patch it'}
          </button>
        ) : saveKind === 'ad' ? (
          <>
            <button type="button" onClick={onSaveAd} disabled={working} className={STAGE_PRIMARY}>
              <AdPlayIcon className="h-[18px] w-[18px]" strokeWidth={2.5} />
              {busy ? 'Loading ad…' : 'Patch it with a short ad'}
              {offer.adsRequired > 1 && !busy && (
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[12px] font-black tabular-nums">
                  {adsWatched > 0 ? `${adsLeft} left` : `${offer.adsRequired} ads`}
                </span>
              )}
            </button>
            {canPayFlies && flyButton(false)}
          </>
        ) : (
          canPayFlies && flyButton(true)
        )}
        <button type="button" onClick={onAskNew} disabled={working} className={STAGE_QUIET}>
          Start a new card
        </button>
      </>
    );

  return (
    <>
      {mode === 'offer' && (
        <button
          type="button"
          onClick={onLater}
          disabled={working}
          aria-label="Decide later"
          className={cn(
            STAGE_CLOSE,
            'absolute right-4 top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 md:top-4',
          )}
        >
          <X className="h-5 w-5" strokeWidth={3} />
        </button>
      )}
      <PromiseStage
        split={split}
        frogWidth={frogSize.width}
        frogHeight={frogSize.height}
        frog={
          <Frog
            ref={frogRef}
            width={frogSize.width}
            height={frogSize.height}
            indices={indices}
            emote={mode === 'offer' ? 'question' : mode === 'saved' ? 'love' : null}
            arrive="rise"
            holdArrival={frogHeld}
            onDressed={onFrogDressed}
          />
        }
        board={
          <CorkBoard>
            {mode === 'fresh' && (
              <div
                aria-hidden
                className="absolute inset-x-3 top-2 h-36 -rotate-[4.5deg] rounded-[20px] bg-[#f6ecd2] px-4 py-2.5 text-[13px] font-extrabold text-[#7a6734] shadow-[0_10px_14px_-12px_rgba(70,40,10,0.6)]"
              >
                {dayCount(heroCount)}
              </div>
            )}
            <motion.div
              key={mode === 'fresh' ? 'fresh' : 'card'}
              initial={mode === 'fresh' ? { opacity: 0, y: 26, rotate: 4 } : false}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ duration: 0.42, ease: [0.23, 1, 0.32, 1] }}
              className={cn('relative', mode === 'fresh' && 'mt-9')}
            >
              <PromiseCard
                count={card.count}
                label={card.label}
                lilyPads={card.lilyPads}
                title={card.title}
                foot={card.foot}
                slots={card.slots}
                slotsLabel={card.slotsLabel}
                play={mode !== 'saved' || stuck}
                thud={stuck ? 1 : 0}
              />
            </motion.div>
          </CorkBoard>
        }
        copy={copy}
        actions={actions}
      />
    </>
  );
}

export function StreakRescueSheet({
  open,
  onOpenChange,
  offer: offerProp,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  offer: StreakRescue | null;
  onDone?: (outcome: RescueOutcome, result?: RescueResult) => void;
}) {
  const lastOffer = useRef<StreakRescue | null>(null);
  if (offerProp) lastOffer.current = offerProp;
  const offer = offerProp ?? lastOffer.current;
  const [mode, setMode] = useState<RescueMode>('offer');
  const [savedResult, setSavedResult] = useState<RescueResult | null>(null);
  const [frogReady, setFrogReady] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const { indices } = useWardrobeIndices(open);
  const { shields, flyBalance, isLoading: shieldsLoading } = useShields(open);
  const openFlyShop = useUIStore((s) => s.openFlyShop);
  const split = useMediaQuery('(min-width: 768px)');
  const [adsWatched, setAdsWatched] = useState(0);
  const [paying, setPaying] = useState(false);
  const [frogGo, setFrogGo] = useState(false);
  const frogGoRef = useRef(false);
  const releaseFrog = () => {
    if (frogGoRef.current) return;
    frogGoRef.current = true;
    setFrogGo(true);
  };

  useRegisterOpenSheet(open);

  const go = open && quiet && ((!shieldsLoading && frogReady) || timedOut);
  useEffect(() => {
    setQuiet(false);
    if (!open) return;
    let raf = 0;
    let streak = 0;
    let last = performance.now();
    const start = last;
    const tick = (now: number) => {
      streak = now - last < QUIET_FRAME_MS ? streak + 1 : 0;
      last = now;
      if (streak >= QUIET_FRAMES || now - start > QUIET_MAX_MS) {
        setQuiet(true);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open]);
  useEffect(() => {
    setFrogReady(false);
    setTimedOut(false);
    if (!open) return;
    const timer = window.setTimeout(() => setTimedOut(true), SETTLE_MAX_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  const { mode: gateMode, run, busy, error, setError, plusModal } = useRewardGate(
    'streak_rescue',
    { isPlus: offer?.adsRequired === 0, preload: open },
  );

  useEffect(() => {
    if (!open) return;
    setAdsWatched(offer?.adsWatched ?? 0);
    setError(null);
    setPaying(false);
    setMode('offer');
    setSavedResult(null);
    frogGoRef.current = false;
    setFrogGo(false);
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, offer?.id]);

  const working = busy || paying;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || working) return;
      event.stopPropagation();
      setMode((current) =>
        current === 'confirm' ? 'offer' : current === 'offer' ? 'later' : current,
      );
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, working]);

  if (typeof document === 'undefined' || !offer) return null;

  const isFreeSave = gateMode === 'free';
  const price = offer.priceFlies;
  const canPayFlies = !isFreeSave && price > 0;
  const canAfford = shieldsLoading || flyBalance >= price;
  const adFirst = gateMode === 'ad' && offer.adEligible;
  const savedView = savedResult?.view ?? null;
  const heldPads = savedView?.shields ?? shields?.count ?? 0;
  const padCap = savedView?.shieldCap ?? shields?.cap ?? 0;

  const done = (outcome: RescueOutcome, result?: RescueResult) => {
    onDone?.(outcome, result);
    onOpenChange(false);
  };

  const performSave = async (method: RescueMethod) => {
    const result = await rescueStreak(offer.id, method);
    if (result?.error === 'not_enough_flies') {
      if (typeof result.flyBalance === 'number') patchInventoryFlies(result.flyBalance);
      setError('Not enough flies yet.');
      return;
    }
    if (!result || !result.granted) {
      if (method === 'ad' && gateMode === 'ad') creditRewardedAd('streak_rescue');
      setError('That didn’t go through. Try again.');
      return;
    }
    if (typeof result.flyBalance === 'number') patchInventoryFlies(result.flyBalance);
    if (result.completed) {
      setSavedResult(result);
      setMode('saved');
    } else {
      setAdsWatched(result.rescue?.adsWatched ?? adsWatched + 1);
    }
  };

  const saveWithAd = () => {
    if (working) return;
    void run(() => performSave('ad'));
  };

  const saveWithFlies = async () => {
    if (working) return;
    if (!canAfford) {
      openFlyShop(Math.max(0, price - flyBalance));
      return;
    }
    setError(null);
    setPaying(true);
    try {
      await performSave('flies');
    } finally {
      setPaying(false);
    }
  };

  const stage = (
    <RescueStage
      offer={offer}
      mode={mode}
      split={split}
      indices={indices}
      savedView={savedView}
      canGetPad={!!shields?.isActive && !!offerProp?.previousCount && padCap > 0 && heldPads === 0 && !shields.cooldowns.login}
      saveKind={isFreeSave ? 'free' : adFirst ? 'ad' : 'flies'}
      canPayFlies={canPayFlies}
      canAfford={canAfford}
      shortfall={Math.max(0, price - flyBalance)}
      adsWatched={adsWatched}
      busy={busy}
      paying={paying}
      error={error}
      frogHeld={!frogGo}
      onFrogDressed={() => setFrogReady(true)}
      onSaveAd={saveWithAd}
      onSaveFlies={saveWithFlies}
      onAskNew={() => {
        if (working) return;
        setError(null);
        hapticWarning();
        setMode('confirm');
      }}
      onKeep={() => setMode('offer')}
      onStartNew={() => {
        void dismissStreakRescue(offer.id);
        setMode('fresh');
      }}
      onLater={() => {
        if (!working) setMode('later');
      }}
      onGotIt={() => done('closed')}
      onContinue={() => done('saved', savedResult ?? undefined)}
      onGetPad={() => {
        done('saved', savedResult ?? undefined);
        openShieldSheet(null, 'rescue');
      }}
      onFresh={() => done('broke')}
    />
  );

  return createPortal(
    <AnimatePresence>
      {open && !split && (
        <motion.div
          key="streak-rescue"
          role="dialog"
          aria-modal="true"
          aria-label="Patch yesterday"
          initial={{ y: '100%' }}
          animate={
            go
              ? { y: 0, transition: { type: 'tween', ease: [0.32, 0.72, 0, 1], duration: 0.4 } }
              : { y: '100%' }
          }
          exit={{ y: '100%', transition: { type: 'tween', ease: [0.32, 0.72, 0, 1], duration: 0.3 } }}
          onUpdate={(latest) => {
            const y = latest.y;
            const remaining =
              typeof y === 'string' ? parseFloat(y) : ((Number(y) || 0) / window.innerHeight) * 100;
            if (go && remaining <= FROG_CUE_PERCENT) releaseFrog();
          }}
          onAnimationComplete={(definition) => {
            if ((definition as { y?: unknown }).y === 0) releaseFrog();
          }}
          style={{ willChange: 'transform' }}
          className="fixed inset-0 z-[1400] flex select-none flex-col bg-[#fdf1d8]"
        >
          <SheetEnteredContext.Provider value>
            {stage}
            {plusModal}
          </SheetEnteredContext.Provider>
        </motion.div>
      )}
      {open && split && (
        <motion.div
          key="streak-rescue-wide"
          initial={{ opacity: 0 }}
          animate={{ opacity: go ? 1 : 0 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[1400] flex select-none items-center justify-center bg-black/60 p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={go ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.96, y: 16 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.18 } }}
            transition={{ type: 'spring', duration: 0.45, bounce: 0.12 }}
            onAnimationComplete={(definition) => {
              if ((definition as { opacity?: number }).opacity === 1) releaseFrog();
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Patch yesterday"
            className="relative flex max-h-[min(40rem,calc(100dvh-3rem))] w-[min(100%,54rem)] flex-col overflow-hidden rounded-[32px] bg-[#fdf1d8] shadow-2xl"
          >
            <SheetEnteredContext.Provider value>
              {stage}
              {plusModal}
            </SheetEnteredContext.Provider>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
