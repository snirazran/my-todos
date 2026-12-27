'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { useAuth } from '@/components/auth/AuthContext';
import { useNotification } from '@/components/providers/NotificationProvider';
import {
  checkInStreak,
  localDayKey,
  openStreakSheet,
  subscribeStreakSheet,
  takeOnboardingCheckIn,
  type StreakSheetRequest,
} from '@/hooks/useLoginStreak';
import type { RescueOutcome } from '@/components/ui/streak/StreakRescueSheet';
import { useWidgetPinStore } from '@/lib/widget/pinStore';
import {
  openShieldSheet,
  revalidateShields,
  subscribeShieldSheet,
  type ShieldSheetContext,
} from '@/hooks/useShields';
import { Icon } from '@/components/ui/Icon';
import { markNegativeMoment, recordAppUsageDay } from '@/lib/rateApp';
import {
  LOGIN_STREAK_HOLD,
  holdAutoPopups,
  releaseAutoPopups,
  whenScreenIsFree,
} from '@/lib/popupGate';
import { emitCampaignTrigger } from '@/lib/campaigns/orchestrator';
import type { CheckInResult, LoginStreakRescue, RescueResult } from '@/lib/streak/types';
import type { ShieldOffer } from '@/lib/shields/types';
import { deferred } from '@/lib/deferred';

const StreakSheet = deferred(() => import('@/components/ui/streak/StreakSheet').then((m) => m.StreakSheet), { priority: 1 });
const StreakRescueSheet = deferred(() => import('@/components/ui/streak/StreakRescueSheet').then((m) => m.StreakRescueSheet), { priority: 1 });
const ShieldSheet = deferred(() => import('@/components/ui/streak/ShieldSheet').then((m) => m.ShieldSheet));

let rescueShownId: string | null = null;

// Keyed per user so a fresh account created in the same session (after another
// account already checked in today) still gets its own check-in.
let lastChecked: { dayKey: string; userId: string; doneToday: boolean } | null =
  null;

const EXCLUDED_PREFIXES = [
  '/welcome',
  '/login',
  '/register',
  '/onboarding',
  '/auth',
];

/** The streak sheet is a real sheet, so it keeps its own claim on the screen
 *  once open; this only has to outlive a user reading it. */
const SHEET_HOLD_MS = 5 * 60_000;
/** Quiet beat after the streak flow before anything else may interrupt. */
const AFTER_STREAK_GRACE_MS = 1500;

const queueStreakSheet = (show: () => void, dropAfterMs?: number, initialDelayMs = 0) =>
  // The streak reveal is the payoff for the check-in that just happened, so it
  // opens on the first free frame instead of landing a beat after the page it
  // is interrupting. It waits out sheets and cinematics, but not its own hold.
  whenScreenIsFree(show, {
    dropAfterMs,
    initialDelayMs,
    ownHold: LOGIN_STREAK_HOLD,
  });

const WIDGET_AFTER_RESCUE_MS = 450;

function revealStreakDay(result: CheckInResult, alreadyShown = false) {
  const count = result.view?.count ?? 0;
  emitCampaignTrigger('streak_milestone', {
    streak: count,
  });
  if (alreadyShown) return false;
  // Ordinary check-ins light the streak chip. Always surface an earned
  // promise reward or a new card, even outside the weekly milestones.
  if (!result.goalEvent && count > 1 && count % 7 !== 0 && count % 30 !== 0) return false;
  queueStreakSheet(() => openStreakSheet({ celebration: result }));
  return true;
}

export function StreakCheckInProvider() {
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const pathname = usePathname();
  const excludedRoute = EXCLUDED_PREFIXES.some((p) => pathname?.startsWith(p));
  const eligible = !!user && !excludedRoute;

  const userId = user?.uid ?? null;

  useEffect(() => {
    if (!eligible || !userId) return;

    let running = false;
    const run = async () => {
      if (running || document.visibilityState !== 'visible') return;
      const today = localDayKey();
      if (
        lastChecked?.dayKey === today &&
        lastChecked.userId === userId &&
        lastChecked.doneToday
      )
        return;
      running = true;
      // Claimed before the check-in leaves for the server, not after it comes
      // back: everything else that fires on a launch timer would otherwise win
      // a race against a popup that hasn't been decided on yet.
      holdAutoPopups(LOGIN_STREAK_HOLD);
      let queued = false;
      try {
        const onboarding = takeOnboardingCheckIn(userId, today);
        const result = (await onboarding?.result) ?? (await checkInStreak());
        if (!result) return;
        lastChecked = {
          dayKey: today,
          userId,
          doneToday: !!result.view?.checkedInToday,
        };
        recordAppUsageDay();
        if (!result.active) return;
        if (result.shieldConsumedDays.length || result.goalEvent) void revalidateShields();
        if (result.brokeFrom > 1 || result.rescue) {
          markNegativeMoment('streak_broken');
        }
        const offer = result.rescue;
        const canRescue =
          !!offer &&
          offer.adEligible &&
          offer.adsWatched < Math.max(1, offer.adsRequired);
        if (offer && canRescue && rescueShownId !== offer.id) {
          rescueShownId = offer.id;
          queueStreakSheet(() => openStreakSheet({ rescue: offer }));
          queued = true;
        } else if (result.extended) {
          queued = revealStreakDay(result, onboarding?.presented);
        }
        if (!queued && result.shieldConsumedDays.length && result.view) {
          const empty = result.view.shields === 0;
          showNotification(
            <span className="inline-flex items-center gap-1.5">
              <Icon name="lilyPad" className="size-6 shrink-0" />
              <span>{empty ? 'Your last Lily Pad' : 'A Lily Pad'} saved your <b>{result.view.count}-day streak.</b></span>
            </span>,
            empty ? () => openShieldSheet(null, 'refill') : undefined,
            { actionLabel: 'Restock', durationMs: 8000 },
          );
        } else if (!queued && !result.extended && result.brokeFrom > 1) {
          showNotification(
            <span>Yesterday slipped by. Your next task starts a new card.</span>,
          );
        }
      } finally {
        // Nothing to reveal — a check-in that failed, a day already counted —
        // so the screen goes back to everyone else immediately. A queued sheet
        // keeps the hold alive itself until it has been seen and closed.
        running = false;
        if (!queued) releaseAutoPopups(LOGIN_STREAK_HOLD, 0);
      }
    };

    void run();

    const onVisible = () => {
      if (document.visibilityState === 'visible') void run();
    };
    document.addEventListener('visibilitychange', onVisible);

    let handle: PluginListenerHandle | undefined;
    if (Capacitor.isNativePlatform()) {
      void App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) void run();
      }).then((h) => {
        handle = h;
      });
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void handle?.remove();
    };
  }, [eligible, userId, showNotification]);

  if (!eligible) return null;
  return <StreakSheetHost />;
}

function StreakSheetHost() {
  const [open, setOpen] = useState(false);
  const [celebration, setCelebration] = useState<CheckInResult | null>(null);
  const [commitIntent, setCommitIntent] = useState(false);
  const [rescueOpen, setRescueOpen] = useState(false);
  const [rescue, setRescue] = useState<LoginStreakRescue | null>(null);
  const [shieldOpen, setShieldOpen] = useState(false);
  const [shieldOffer, setShieldOffer] = useState<ShieldOffer | null>(null);
  const [shieldContext, setShieldContext] = useState<ShieldSheetContext>('streak');
  const [widgetAfter, setWidgetAfter] = useState(false);
  const requestWidgetPrompt = useWidgetPinStore((s) => s.requestPrompt);

  const onRescueDone = (outcome: RescueOutcome, result?: RescueResult) => {
    if (outcome === 'saved' && result?.view && result.goalEvent) {
      setCelebration({
        active: true,
        extended: true,
        previousCount: Math.max(0, result.view.count - 1),
        view: result.view,
        shieldConsumedDays: [],
        goalEvent: result.goalEvent,
        rescue: null,
        shieldOffer: null,
        brokeFrom: 0,
      });
      setCommitIntent(false);
      setOpen(true);
    }
    if (outcome !== 'closed') setWidgetAfter(true);
  };

  useEffect(() => {
    return subscribeStreakSheet((req: StreakSheetRequest) => {
      if (req.rescue) {
        setRescue(req.rescue);
        setRescueOpen(true);
        return;
      }
      setCelebration(req.celebration ?? null);
      setCommitIntent(!!req.commit);
      setOpen(true);
    });
  }, []);

  useEffect(() => {
    return subscribeShieldSheet((offer, context) => {
      setShieldOffer(offer);
      setShieldContext(context);
      setShieldOpen(true);
    });
  }, []);

  // The hold outlives the check-in that took it: it belongs to the streak flow
  // as a whole, and only lifts once the user has closed what they were shown —
  // plus a beat, so the next popup isn't a jump cut off the closing animation.
  const streakVisible = open || rescueOpen || shieldOpen;
  useEffect(() => {
    if (streakVisible) {
      holdAutoPopups(LOGIN_STREAK_HOLD, SHEET_HOLD_MS);
      return () => releaseAutoPopups(LOGIN_STREAK_HOLD, AFTER_STREAK_GRACE_MS);
    }
  }, [streakVisible]);

  useEffect(() => {
    if (!widgetAfter || streakVisible) return;
    const timer = window.setTimeout(() => {
      setWidgetAfter(false);
      requestWidgetPrompt('streakSaved');
    }, WIDGET_AFTER_RESCUE_MS);
    return () => window.clearTimeout(timer);
  }, [widgetAfter, streakVisible, requestWidgetPrompt]);

  return (
    <>
      <StreakSheet
        commitIntent={commitIntent}
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) {
            setCelebration(null);
            setCommitIntent(false);
          }
        }}
        celebration={celebration}
      />
      <StreakRescueSheet
        open={rescueOpen}
        onOpenChange={(v) => {
          setRescueOpen(v);
          if (!v) setRescue(null);
        }}
        offer={rescue}
        onDone={onRescueDone}
      />
      <ShieldSheet
        open={shieldOpen}
        onOpenChange={(v) => {
          setShieldOpen(v);
          if (!v) setShieldOffer(null);
        }}
        offer={shieldOffer}
        context={shieldContext}
      />
    </>
  );
}
