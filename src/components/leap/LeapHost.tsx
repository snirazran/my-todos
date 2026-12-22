'use client';

import { leapFocus } from '@/lib/plus/rewards';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { mutateInventoryCaches } from '@/hooks/useInventory';
import { useAuth } from '@/components/auth/AuthContext';
import { useQuestRevealActive } from '@/components/ui/questRewardReveal';
import { warmImage } from '@/lib/imageWarmup';
import { holdAutoPopups, useAutoPopupHold, whenScreenIsFree } from '@/lib/popupGate';
import { useSheetStore } from '@/lib/sheetStore';
import { useUIStore } from '@/lib/uiStore';
import type { LeapJoin, LeapWeekResult } from '@/lib/leap/types';
import { leagueArt, leapChestState } from './leapCopy';
import { LeapDaySheet, revealLeapPrizes } from './LeapDaySheet';
import { LeapJoinSheet, openJoinGifts } from './LeapJoinSheet';
import { LeapLandedSheet, LeapProgressSheet, type LandedChoice } from './LeapLandedSheet';
import { LeapPlusGiftSheet } from './LeapPlusGiftSheet';
import {
  leapPlusPitchAllowed,
  leapPlusPitchFits,
  markLeapPlusPitch,
  onLeapPlusPitch,
  requestLeapPlusPitch,
  type LeapPlusPitchKind,
} from './leapPlusPitch';
import { LEAP_LANDED_EVENT, LEAP_PROGRESS_EVENT } from './syncLeapHop';
import { requestLeapClaim, revealLeapClaim } from './useLeapClaim';
import { claimJoinGifts, patchLeap, useLeapView } from './useLeapView';

const LANDED_SEEN_KEY = 'leap-landed-seen';

function landedSeen(weekKey: string) {
  try {
    return window.localStorage.getItem(LANDED_SEEN_KEY) === weekKey;
  } catch {
    return false;
  }
}

function markLandedSeen(weekKey: string) {
  try {
    window.localStorage.setItem(LANDED_SEEN_KEY, weekKey);
  } catch {
    return;
  }
}

const LEAP_DAY_HOLD = 'leap-day';
const REVEAL_AFTER_CLOSE_MS = 320;
const JOIN_DELAY_MS = 1400;
const JOIN_ON_TODAY_DELAY_MS = 2600;

export function LeapHost() {
  const { user } = useAuth();
  const pathname = usePathname();
  const onLeapPage = pathname === '/leap';
  const joinWelcome = onLeapPage || pathname === '/';
  const { data: view, mutate } = useLeapView(!!user);
  const [result, setResult] = useState<LeapWeekResult | null>(null);
  const [open, setOpen] = useState(false);
  const [join, setJoin] = useState<LeapJoin | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [retry, setRetry] = useState(0);
  const [landedOpen, setLandedOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [landedTick, setLandedTick] = useState(0);
  const shownRef = useRef<string | null>(null);
  const joinShownRef = useRef(false);
  const landedShownRef = useRef<string | null>(null);
  const setPremiumModalOpen = useUIStore((state) => state.setPremiumModalOpen);
  const [pitchQueued, setPitchQueued] = useState<LeapPlusPitchKind | null>(null);
  const [pitchKind, setPitchKind] = useState<LeapPlusPitchKind>('opened');
  const [pitchOpen, setPitchOpen] = useState(false);

  const stageOpen = open || joinOpen || landedOpen || pitchOpen || progressOpen;
  const otherSheet = useSheetStore((state) => state.count > 1);
  const revealActive = useQuestRevealActive();
  const cinematic = useUIStore((state) => state.isCinematicActive);
  const hinting = useUIStore((state) => !!state.activeHint);
  const plusPeek = useUIStore((state) => state.isPremiumModalOpen);
  const crowded = stageOpen && !plusPeek && (otherSheet || revealActive || cinematic || hinting);

  const pendingJoin = view?.enabled ? view.join : null;
  const pending = view?.enabled ? view.weekResult : null;
  const scope = view?.enabled ? `${user?.uid}:${view.week.weekKey}:${view.league}` : null;
  const hops = view?.enabled ? view.week.hops : 0;
  const [baseline, setBaseline] = useState({ scope, hops });
  if (baseline.scope !== scope || hops < baseline.hops) setBaseline({ scope, hops });
  const from = baseline.hops;
  useEffect(() => {
    if (!pending) return;
    warmImage(leagueArt(pending.leagueBefore), 'high');
    warmImage(leagueArt(pending.leagueAfter), 'high');
  }, [pending]);

  useEffect(() => {
    if (!joinWelcome || !pendingJoin || joinShownRef.current) return;
    return whenScreenIsFree(
      () => {
        holdAutoPopups(LEAP_DAY_HOLD);
        joinShownRef.current = true;
        setJoin(pendingJoin);
        setJoinOpen(true);
      },
      { initialDelayMs: onLeapPage ? JOIN_DELAY_MS : JOIN_ON_TODAY_DELAY_MS },
    );
  }, [joinWelcome, onLeapPage, pendingJoin, retry]);

  useEffect(() => {
    if (!pending || pendingJoin || joinOpen || shownRef.current === pending.weekKey) return;
    return whenScreenIsFree(
      () => {
        holdAutoPopups(LEAP_DAY_HOLD);
        shownRef.current = pending.weekKey;
        setResult(pending);
        setOpen(true);
      },
      { dropAfterMs: 60_000, initialDelayMs: 1800 },
    );
  }, [pending, pendingJoin, joinOpen, retry]);

  const chestReady = !!view?.enabled && leapChestState(view) === 'ready';
  const chestWeek = view?.enabled ? view.week.weekKey : '';
  // On Today the user opts in. Don't queue a second automatic sheet behind
  // a train departure, or interrupt the next task while checkoffs are rapid.
  useEffect(() => {
    if (!view?.enabled || stageOpen) return;
    const show = () => {
      if (pendingJoin) {
        joinShownRef.current = true;
        setJoin(pendingJoin);
        setJoinOpen(true);
      } else if (chestReady || leapChestState(view) === 'plusReady') {
        landedShownRef.current = chestWeek;
        setLandedOpen(true);
      } else {
        setProgressOpen(true);
      }
    };
    window.addEventListener(LEAP_PROGRESS_EVENT, show);
    return () => window.removeEventListener(LEAP_PROGRESS_EVENT, show);
  }, [view, pendingJoin, chestReady, chestWeek, stageOpen]);
  useEffect(() => {
    const onLanded = () => setLandedTick((count) => count + 1);
    window.addEventListener(LEAP_LANDED_EVENT, onLanded);
    return () => window.removeEventListener(LEAP_LANDED_EVENT, onLanded);
  }, []);

  useEffect(() => {
    if (!onLeapPage || !chestReady || !chestWeek || pendingJoin || pending || joinOpen || open) return;
    if (landedShownRef.current === chestWeek || landedSeen(chestWeek)) return;
    return whenScreenIsFree(
      () => {
        holdAutoPopups(LEAP_DAY_HOLD);
        landedShownRef.current = chestWeek;
        setLandedOpen(true);
      },
      { dropAfterMs: 120_000, initialDelayMs: 1600 },
    );
  }, [onLeapPage, chestReady, chestWeek, pendingJoin, pending, joinOpen, open, retry, landedTick]);

  useEffect(() => {
    if (onLeapPage) return onLeapPlusPitch((kind) => setPitchQueued(kind));
  }, [onLeapPage]);

  useEffect(() => {
    if (!onLeapPage || !pitchQueued || revealActive || stageOpen) return;
    return whenScreenIsFree(
      () => {
        const kind = pitchQueued;
        setPitchQueued(null);
        if (!leapPlusPitchFits(view) || !leapPlusPitchAllowed()) return;
        markLeapPlusPitch();
        holdAutoPopups(LEAP_DAY_HOLD);
        setPitchKind(kind);
        setPitchOpen(true);
      },
      { dropAfterMs: 90_000, initialDelayMs: 700 },
    );
  }, [onLeapPage, pitchQueued, revealActive, stageOpen, view]);

  const onJoinClose = async (openGift: boolean) => {
    if (!openGift) setJoinOpen(false);
    let giftIds: string[];
    try {
      giftIds = await claimJoinGifts();
    } catch (error) {
      if (openGift) throw error;
      return;
    }
    setJoinOpen(false);
    mutateInventoryCaches();
    void mutate();
    if (openGift && view) window.setTimeout(() => openJoinGifts(giftIds, view), REVEAL_AFTER_CLOSE_MS);
  };

  const onLandedChoice = async (choice: LandedChoice) => {
    if (choice === 'plus') {
      setPremiumModalOpen(true, 'leap_leagues', leapFocus(view));
      return;
    }
    const result = choice === 'open' ? await requestLeapClaim() : null;
    if (result?.error) throw new Error(result.error);
    if (result?.view) void mutate(result.view, { revalidate: false });
    if (chestWeek) markLandedSeen(chestWeek);
    setBaseline({ scope, hops });
    setLandedOpen(false);
    if (result?.claim) {
      const { claim } = result;
      window.setTimeout(() => revealLeapClaim(claim, result.view ?? view), REVEAL_AFTER_CLOSE_MS);
    }
  };

  useEffect(() => {
    if (!crowded) return;
    if (landedOpen) {
      landedShownRef.current = null;
      setLandedOpen(false);
    }
    if (progressOpen) setProgressOpen(false);
    if (joinOpen) {
      joinShownRef.current = false;
      setJoinOpen(false);
    }
    if (open) {
      shownRef.current = null;
      setOpen(false);
    }
    if (pitchOpen) setPitchOpen(false);
    setRetry((count) => count + 1);
  }, [crowded, joinOpen, open, landedOpen, pitchOpen, progressOpen]);

  useEffect(() => {
    if (open || !result) return;
    const timer = window.setTimeout(() => setResult(null), 450);
    return () => window.clearTimeout(timer);
  }, [open, result]);

  useEffect(() => {
    if (joinOpen || !join) return;
    const timer = window.setTimeout(() => setJoin(null), 450);
    return () => window.clearTimeout(timer);
  }, [joinOpen, join]);

  useAutoPopupHold(LEAP_DAY_HOLD, stageOpen);

  if (!user || !view) return null;
  return (
    <>
      {join && (
        <LeapJoinSheet
          join={join}
          view={view}
          open={joinOpen}
          onClose={onJoinClose}
        />
      )}
      {view.enabled && (
        <LeapLandedSheet view={view} open={landedOpen} onChoice={onLandedChoice} />
      )}
      {view.enabled && (
        <LeapProgressSheet view={view} from={from} open={progressOpen} onClose={() => {
          setBaseline({ scope, hops });
          setProgressOpen(false);
        }} />
      )}
      {view.enabled && leapPlusPitchFits(view) && (
        <LeapPlusGiftSheet
          view={view}
          kind={pitchKind}
          open={pitchOpen}
          onClose={(unlock) => {
            setPitchOpen(false);
            if (unlock) window.setTimeout(() => setPremiumModalOpen(true, 'leap_leagues', leapFocus(view)), REVEAL_AFTER_CLOSE_MS);
          }}
        />
      )}
      {result && (
        <LeapDaySheet
          result={result}
          view={view}
          open={open}
          onClose={(openPrize) => {
            setOpen(false);
            if (openPrize) window.setTimeout(() => revealLeapPrizes(result, view), REVEAL_AFTER_CLOSE_MS);
            if (result.outcome === 'up') requestLeapPlusPitch('promoted');
            void patchLeap({ resultSeen: true }).then(() => mutate());
          }}
        />
      )}
    </>
  );
}
