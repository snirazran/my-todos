'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSWRConfig } from 'swr';
import { useAuth } from '@/components/auth/AuthContext';
import { useQuestRevealActive } from '@/components/ui/questRewardReveal';
import { INVENTORY_SUMMARY_KEY, mutateInventoryCaches } from '@/hooks/useInventory';
import { markFliesFlown } from '@/lib/flyEarn';
import { warmImage } from '@/lib/imageWarmup';
import type { LeapBoardView } from '@/lib/leap/board';
import { climbCheckDue, markClimbShown, noteClimb } from '@/lib/leap/climb';
import type { LeapJoin, LeapView, LeapWeekResult } from '@/lib/leap/types';
import { leapFocus } from '@/lib/plus/rewards';
import { holdAutoPopups, useAutoPopupHold, whenScreenIsFree } from '@/lib/popupGate';
import { useSheetStore } from '@/lib/sheetStore';
import { useUIStore } from '@/lib/uiStore';
import { leapChestState } from './leapCopy';
import { throneArt } from './world/LeapThrone';
import {
  leapPlusPitchAllowed,
  leapPlusPitchFits,
  markLeapPlusPitch,
  onLeapPlusPitch,
  welcomeLeapPlusPitch,
} from './leapPlusPitch';
import { deferred } from '@/lib/deferred';
import type { Climb } from './moments/ClimbMoment';
import type { GoalChoice } from './moments/GoalMoment';
import { openJoinGifts, revealWeekPrizes, weekResultWorthShowing } from './moments/results';
import { LEAP_PROGRESS_EVENT } from './syncLeapHop';
import { requestLeapClaim, revealLeapClaim } from './useLeapClaim';
import { claimJoinGifts, patchLeap, useLeapView } from './useLeapView';

const ClimbMoment = deferred(() => import('./moments/ClimbMoment').then((m) => m.ClimbMoment));
const GoalMoment = deferred(() => import('./moments/GoalMoment').then((m) => m.GoalMoment));
const JoinMoment = deferred(() => import('./moments/JoinMoment').then((m) => m.JoinMoment));
const PlusMoment = deferred(() => import('./moments/PlusMoment').then((m) => m.PlusMoment));
const WeekMoment = deferred(() => import('./moments/WeekMoment').then((m) => m.WeekMoment));

type Moment =
  | { kind: 'join'; join: LeapJoin }
  | { kind: 'week'; result: LeapWeekResult }
  | { kind: 'goal'; week: string }
  | { kind: 'climb'; climb: Climb }
  | { kind: 'plus' };

const LEAP_HOLD = 'leap-day';
const GOAL_SEEN_KEY = 'leap-landed-seen';
const REVEAL_AFTER_CLOSE_MS = 320;
const ON_LEAP_DELAY_MS = 1200;
const ON_TODAY_DELAY_MS = 2600;
const PLUS_DELAY_MS = 700;
const CLIMB_CHECK_DELAY_MS = 1800;

const goalKey = (week: string, plusOnly: boolean) => (plusOnly ? `${week}:plus` : week);

function goalSeen(key: string) {
  try {
    return window.localStorage.getItem(GOAL_SEEN_KEY) === key;
  } catch {
    return false;
  }
}

function markGoalSeen(key: string) {
  try {
    window.localStorage.setItem(GOAL_SEEN_KEY, key);
  } catch {
    return;
  }
}

async function fetchNearBoard(): Promise<LeapBoardView | null> {
  const res = await fetch('/api/leap/board?near=1');
  return res.ok ? (await res.json()).board : null;
}

export function LeapHost() {
  const { user } = useAuth();
  const uid = user?.uid;
  const router = useRouter();
  const pathname = usePathname();
  const onLeapPage = pathname === '/leap';
  const welcome = onLeapPage || pathname === '/';
  const { data, mutate } = useLeapView(!!user);
  const { cache } = useSWRConfig();
  const view = data?.enabled ? data : null;
  const setPremiumModalOpen = useUIStore((state) => state.setPremiumModalOpen);

  const [moment, setMoment] = useState<Moment | null>(null);
  const [open, setOpen] = useState(false);
  const [stageView, setStageView] = useState<LeapView | null>(null);
  const [climb, setClimb] = useState<Climb | null>(null);
  const [plusQueued, setPlusQueued] = useState(false);
  const [pitching, setPitching] = useState(false);
  const [retry, setRetry] = useState(0);
  const seen = useRef(new Set<string>());
  if (open && view && stageView !== view) setStageView(view);

  const week = view?.week.weekKey ?? '';
  const hops = view?.week.hops ?? 0;
  const league = view?.league ?? 0;
  const join = view?.join ?? null;
  const result = view?.weekResult ?? null;
  const chest = view ? leapChestState(view) : null;
  const goalReady = chest === 'ready' || chest === 'plusReady';

  const present = (next: Moment, key: string) => {
    seen.current.add(key);
    holdAutoPopups(LEAP_HOLD);
    setStageView(view);
    setMoment(next);
    setOpen(true);
  };

  const revealActive = useQuestRevealActive();
  const otherSheet = useSheetStore((state) => state.count > 1) && !pitching;
  const cinematic = useUIStore((state) => state.isCinematicActive);
  const hinting = useUIStore((state) => !!state.activeHint);
  const paywall = useUIStore((state) => state.isPremiumModalOpen);
  const crowded = open && !paywall && (otherSheet || revealActive || cinematic || hinting);
  useAutoPopupHold(LEAP_HOLD, open);

  useEffect(() => {
    if (!result) return;
    if (!weekResultWorthShowing(result)) {
      void patchLeap({ resultSeen: true });
      return;
    }
    if (result.place) {
      markFliesFlown(result.place.flies);
      mutateInventoryCaches();
    }
    [result.leagueBefore, result.leagueAfter].flatMap(throneArt).forEach((src) => warmImage(src, 'high'));
  }, [result]);

  useEffect(() => {
    if (!uid || !week || !welcome || goalReady || open) return;
    if (!climbCheckDue(uid, week, league, hops)) return;
    const timer = window.setTimeout(() => {
      void fetchNearBoard().then((board) => {
        if (!board || board.weekKey !== week || board.league !== league) return;
        const from = noteClimb(uid, board);
        if (from !== null) setClimb({ board, from });
      }).catch(() => {});
    }, CLIMB_CHECK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [uid, week, league, hops, welcome, goalReady, open]);

  let next: { moment: Moment; key: string } | null = null;
  if (join) next = { moment: { kind: 'join', join }, key: `join:${join.weekKey}` };
  else if (result && weekResultWorthShowing(result)) next = { moment: { kind: 'week', result }, key: `week:${result.weekKey}` };
  else if (plusQueued) next = { moment: { kind: 'plus' }, key: `plus:${week}` };
  else if (goalReady) next = { moment: { kind: 'goal', week }, key: `goal:${week}:${chest}` };
  else if (climb && climb.board.weekKey === week) next = { moment: { kind: 'climb', climb }, key: `climb:${week}` };
  const nextRef = useRef(next);
  nextRef.current = next;
  const presentRef = useRef(present);
  presentRef.current = present;
  const nextKey = next?.key ?? '';

  useEffect(() => {
    const queued = nextRef.current;
    if (!welcome || !queued || open || revealActive || seen.current.has(nextKey)) return;
    if (queued.moment.kind === 'goal' && goalSeen(goalKey(week, chest === 'plusReady'))) return;
    return whenScreenIsFree(
      () => {
        const current = nextRef.current;
        if (!current || current.key !== nextKey) return;
        if (current.moment.kind === 'plus') {
          setPlusQueued(false);
          markLeapPlusPitch(week);
        }
        if (current.moment.kind === 'climb' && uid) {
          markClimbShown(uid);
          setClimb(null);
        }
        presentRef.current(current.moment, current.key);
      },
      {
        initialDelayMs: queued.moment.kind === 'plus' ? PLUS_DELAY_MS
          : onLeapPage ? ON_LEAP_DELAY_MS : ON_TODAY_DELAY_MS,
      },
    );
  }, [welcome, onLeapPage, nextKey, open, revealActive, week, uid, chest, hops, retry]);

  useEffect(() => onLeapPlusPitch(() => setPlusQueued(true)), []);
  useEffect(() => {
    if (plusQueued && (!leapPlusPitchFits(view) || !leapPlusPitchAllowed(week))) setPlusQueued(false);
  }, [plusQueued, view, week]);

  useEffect(() => {
    if (!view || open) return;
    const show = () => {
      const queued = nextRef.current;
      if (queued && (queued.moment.kind === 'join' || queued.moment.kind === 'goal')) {
        presentRef.current(queued.moment, queued.key);
      } else {
        router.push('/leap');
      }
    };
    window.addEventListener(LEAP_PROGRESS_EVENT, show);
    return () => window.removeEventListener(LEAP_PROGRESS_EVENT, show);
  }, [view, open, router]);

  useEffect(() => {
    if (!crowded || !moment || (otherSheet && useSheetStore.getState().count < 2)) return;
    if (moment.kind === 'join' || moment.kind === 'week' || moment.kind === 'goal') {
      seen.current.forEach((key) => {
        if (key.startsWith(`${moment.kind}:`)) seen.current.delete(key);
      });
    }
    setOpen(false);
    setRetry((count) => count + 1);
  }, [crowded, otherSheet, moment]);

  const flyBalance = (): number | undefined => cache.get(INVENTORY_SUMMARY_KEY)?.data?.wardrobe?.flies;
  const showPlus = () => setPremiumModalOpen(true, 'leap_leagues', leapFocus(view));

  const closeJoin = async (openGift: boolean) => {
    if (!openGift) setOpen(false);
    let giftIds: string[];
    try {
      giftIds = await claimJoinGifts();
    } catch (error) {
      if (openGift) throw error;
      return;
    }
    setOpen(false);
    mutateInventoryCaches();
    void mutate();
    if (openGift && view) window.setTimeout(() => openJoinGifts(giftIds, view), REVEAL_AFTER_CLOSE_MS);
  };

  const chooseGoal = async (choice: GoalChoice) => {
    if (pitching) return;
    if (choice === 'plus') {
      markLeapPlusPitch(week);
      setPitching(true);
      return;
    }
    const claimed = choice === 'open' ? await requestLeapClaim() : null;
    if (claimed?.error) throw new Error(claimed.error);
    markGoalSeen(goalKey(week, chest === 'plusReady'));
    setOpen(false);
    if (claimed?.view) void mutate(claimed.view, { revalidate: false });
    if (claimed?.claim) {
      const { claim } = claimed;
      window.setTimeout(() => revealLeapClaim(claim, claimed.view ?? view), REVEAL_AFTER_CLOSE_MS);
    }
  };

  const answerPitch = (unlock: boolean) => {
    if (!unlock) return;
    welcomeLeapPlusPitch();
    window.setTimeout(showPlus, REVEAL_AFTER_CLOSE_MS);
  };

  if (!user || !stageView || !moment) return null;
  switch (moment.kind) {
    case 'join':
      return <JoinMoment join={moment.join} view={stageView} open={open} onClose={closeJoin} />;
    case 'goal':
      return (
        <>
          <GoalMoment view={stageView} open={open} onChoice={chooseGoal} />
          <PlusMoment view={stageView} open={open && pitching}
            onClose={(unlock) => { setPitching(false); answerPitch(unlock); }} />
        </>
      );
    case 'climb':
      return <ClimbMoment view={stageView} climb={moment.climb} open={open} onClose={() => setOpen(false)} />;
    case 'plus':
      return (
        <PlusMoment view={stageView} open={open}
          onClose={(unlock) => { setOpen(false); answerPitch(unlock); }}
        />
      );
    case 'week':
      return (
        <WeekMoment result={moment.result} view={stageView} open={open} onPlus={showPlus}
          onClose={(openPrize) => {
            setOpen(false);
            if (openPrize) window.setTimeout(() => revealWeekPrizes(moment.result, stageView, flyBalance()), REVEAL_AFTER_CLOSE_MS);
            void patchLeap({ resultSeen: true }).then(() => mutate());
          }}
        />
      );
  }
}
