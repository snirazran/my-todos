'use client';

import { notePlusTrialOffered } from '@/lib/plus/trialOffer';
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion, AnimatePresence, useIsPresent, useReducedMotion } from 'framer-motion';
import useSWR, { mutate } from 'swr';
import { useNotification } from '@/components/providers/NotificationProvider';
import { Capacitor } from '@capacitor/core';
import { PondWordmark } from './PondWordmark';
import { Icon } from '@/components/ui/Icon';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { PlusComparison } from './plus/PlusComparison';
import { TrialTimeline } from './plus/TrialTimeline';
import type { WardrobeSlot } from '@/lib/skins/catalog';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import {
  formatPlusPrice,
  getPlusPricing,
  isPaymentPending,
  purchaseErrorCode,
  purchasePlus,
  restorePlusPurchases,
  type PlusPriceInfo,
} from '@/lib/purchases';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { createWorldLog, type WorldLog, type WorldSource, type WorldWatch } from '@/lib/plus/worldLog';
import { mutateInventoryCaches } from '@/hooks/useInventory';
import { auth } from '@/lib/firebase';
import {
  ONBOARDING_PLUS_OFFERING,
  getPlusContext,
  focusedOffer,
  trialDays,
} from '@/lib/plusPaywall';
import { onJourney, planJourney } from '@/lib/plus/journey';
import type { TrialPeriod } from '@/lib/plus/trialDates';
import type { PlusFocus } from '@/lib/plus/rewards';
import { PLUS_PREVIEW_DAYS } from '@/lib/plus/preview';
import { planGift, planStory, type StoryMoment } from '@/lib/plus/story';
import { useCompanion } from '@/hooks/useCompanion';
import { askToMeet, meetLater, useCompanionMeeting } from '@/lib/companion/meeting';
import { PlusStory } from './plus/story/PlusStory';
import { BonusButton, EMPTY_DEMO, openBonuses, PlanPond, PlusPlayground, PlusPromise } from './plus/PlusPlayground';
import { useAuth } from '@/components/auth/AuthContext';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { SheetEnteredContext } from '@/lib/sheetEntered';
import { PlusGoldButton } from '@/components/ui/plus/PlusKit';
import {
  previewCacheKey,
  fetchPlusPreview,
  usePlusPreview,
  type PlusPreviewPayload,
} from '@/hooks/usePlusPreview';
import { showPlusWelcome } from '@/components/ui/PlusWelcome';
import { setPlusWelcomePending } from '@/lib/plus/welcomeQueue';
import {
  GUEST_UPGRADE_PATH,
  guestLinkErrorMessage,
  isExistingAccountError,
  linkGuestAccountWith,
} from '@/lib/guestLink';
import { GoogleIcon } from '@/components/ui/GoogleIcon';
import { AppleIcon } from '@/components/ui/AppleIcon';
import { cn } from '@/lib/utils';
import { randomUUID } from '@/lib/uuid';
import styles from './plus/UpgradeOffer.module.css';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useNotificationStatus } from '@/hooks/useNotificationStatus';

type View = 'offer' | 'compare';
type Step = 'offer' | 'checkout';
export type PlanId = 'yearly' | 'monthly';
type CloseMethod = 'close_button' | 'continue_free' | 'escape' | 'outside' | 'external';
type PaywallSession = {
  id: string;
  openedAt: number;
  ctaTaps: number;
  sheetResult: 'none' | 'purchased' | 'cancelled' | 'failed' | 'pending';
  sawCompare: boolean;
  planChanged: boolean;
  closeMethod: CloseMethod | null;
  outcome: 'purchased' | 'restored' | null;
  step: string;
  closed: boolean;
  worlds: WorldLog;
};

const PAYWALL_VARIANT = 'plus_story_v1';

export const APPLE_EULA_URL =
  'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
export const TERMS_URL = 'https://frogress.com/terms';
export const PRIVACY_URL = 'https://frogress.com/privacy';


const PREMIUM_CONFIRM_LATE_MS = 10 * 60 * 1000;

const isFreeWeek = (trial?: TrialPeriod | null) =>
  !!trial && ((trial.unit === 'D' && trial.count === 7) || (trial.unit === 'W' && trial.count === 1));

let cachedPricing: {
  uid: string;
  offering?: string;
  prices: Partial<Record<PlanId, PlusPriceInfo>>;
} | null = null;

async function refreshPremiumState() {
  await mutate(() => true);
  mutateInventoryCaches();
}

async function confirmPremiumActive(timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch('/api/purchases/sync', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data?.isPremium) return true;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  return false;
}

async function deliverPlusUnlock(
  deliver: () => void | Promise<void>,
  welcome: boolean,
) {
  try {
    await deliver();
  } catch (err) {
    console.error('Delivering the Plus unlock failed', err);
  }
  if (welcome) showPlusWelcome();
}


export type PlusPaywallArgs = {
  open: boolean;
  onClose: () => void;
  onStartTrial?: (plan: PlanId) => void | Promise<void>;
  placement?: string;
  frogName?: string;
  offering?: string;
  variant?: string;
  previewItem?: PaywallPreviewItem | null;
  introEndsAt?: string | null;
  previewSnapshot?: PlusPreviewPayload;
  focus?: PlusFocus;
};

const subscribeToHydration = () => () => {};

export function usePlusPaywall({
  open,
  onClose,
  onStartTrial,
  placement = 'unknown',
  frogName,
  offering,
  variant = PAYWALL_VARIANT,
}: PlusPaywallArgs) {
  const mounted = useSyncExternalStore(subscribeToHydration, () => true, () => false);

  const [view, setView] = useState<View>('offer');
  const [step, setStep] = useState<Step>('offer');
  const [stepDirection, setStepDirection] = useState(1);
  const [plan, setPlan] = useState<PlanId>('yearly');
  const [purchasing, setPurchasing] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const { showNotification } = useNotification();
  const [needsAccount, setNeedsAccount] = useState(false);
  const [linking, setLinking] = useState<'google' | 'apple' | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  useRegisterOpenSheet(open);
  const selling = open && placement !== 'plus_preview_intro';
  const reduceMotion = useReducedMotion();
  const [pricingAttempt, setPricingAttempt] = useState(0);
  const { user } = useAuth();
  const uid = user?.uid;
  const [quote, setQuote] = useState<{
    attempt: number;
    uid?: string;
    offering?: string;
    prices: Awaited<ReturnType<typeof getPlusPricing>> | null;
  } | null>(null);
  const pricingLoading = !quote || quote.attempt !== pricingAttempt || quote.offering !== offering || quote.uid !== uid;
  const cached = uid && cachedPricing?.uid === uid && cachedPricing.offering === offering
    ? cachedPricing.prices : null;
  const pricing = pricingLoading ? cached : quote.prices;
  const pricingFailed = !pricingLoading && !pricing?.monthly && !pricing?.yearly;
  const sessionRef = React.useRef<PaywallSession | null>(null);
  const planRef = React.useRef(plan);
  const pricesLoadedRef = React.useRef(false);
  useEffect(() => {
    planRef.current = plan;
    pricesLoadedRef.current = !!(pricing?.yearly || pricing?.monthly);
  }, [plan, pricing]);
  const paywallProps = React.useCallback(() => ({
    placement,
    variant,
    paywall_session: sessionRef.current?.id,
  }), [placement, variant]);
  const markClose = (method: CloseMethod) => {
    if (sessionRef.current) sessionRef.current.closeMethod = method;
  };
  const markStep = (next: string) => {
    if (!selling) return;
    if (sessionRef.current) sessionRef.current.step = next;
    if (next === 'checkout') sessionRef.current?.worlds.leave('plans');
    trackAnalyticsEvent('paywall_step_viewed', { ...paywallProps(), ...sessionRef.current?.worlds.summary(), step: next });
  };
  const firstWorld = React.useRef<[string, WorldSource] | null>(null);
  const [worldWatch] = useState<WorldWatch>(() => {
    const log = () => (sessionRef.current?.closed === false ? sessionRef.current.worlds : null);
    return {
      enter: (world, source) => {
        const live = log();
        if (live) live.enter(world, source);
        else firstWorld.current = [world, source];
      },
      touch: () => log()?.touch(),
      finish: () => log()?.finish(),
    };
  });
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const returnFocusRef = React.useRef<HTMLElement | null>(null);
  const [moreBelow, setMoreBelow] = useState(false);
  const [scrollNode, setScrollNode] = useState<HTMLDivElement | null>(null);
  const bindScroll = React.useCallback((node: HTMLDivElement | null) => {
    scrollRef.current = node;
    setScrollNode(node);
  }, []);
  useEffect(() => {
    const el = scrollNode;
    if (!el) return;
    const update = () =>
      setMoreBelow(el.scrollHeight - el.clientHeight - el.scrollTop > 4);
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [scrollNode, view, step, open]);

  useEffect(() => {
    if (!selling) return;
    let cancelled = false;
    const request = { attempt: pricingAttempt, uid, offering };
    getPlusPricing(offering)
      .then((prices) => {
        if (cancelled) return;
        if (uid && (prices.yearly || prices.monthly)) cachedPricing = { uid, offering, prices };
        if (prices.yearly || prices.monthly) {
          notePlusTrialOffered(
            [prices.yearly, prices.monthly].some(
              (price) => !!price && (!!price.trialPeriod || !!price.trialDuration),
            ),
          );
        }
        setQuote({ ...request, prices });
        if (prices.yearly || prices.monthly) {
          setPlan((current) => prices[current] ? current : prices.yearly ? 'yearly' : 'monthly');
        } else {
          trackAnalyticsEvent('paywall_prices_failed', { ...paywallProps(), error_code: 'no_packages' });
        }
      })
      .catch((err) => {
        console.error('Could not read Plus prices from the store', err);
        if (cancelled) return;
        setQuote({ ...request, prices: null });
        trackAnalyticsEvent('paywall_prices_failed', {
          ...paywallProps(),
          error_code: purchaseErrorCode(err),
          reason: err instanceof Error ? err.message.slice(0, 80) : 'unknown',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [selling, pricingAttempt, uid, offering, paywallProps]);

  useEffect(() => {
    if (!selling) return;
    const session: PaywallSession = {
      id: randomUUID(),
      openedAt: Date.now(),
      ctaTaps: 0,
      sheetResult: 'none',
      sawCompare: false,
      planChanged: false,
      closeMethod: null,
      outcome: null,
      step: 'offer',
      closed: false,
      worlds: createWorldLog((name, properties) => trackAnalyticsEvent(name, {
        placement, variant, paywall_session: session.id, ...properties,
      })),
    };
    sessionRef.current = session;
    trackAnalyticsEvent('paywall_viewed', { placement, variant, paywall_session: session.id });
    if (firstWorld.current) session.worlds.enter(...firstWorld.current);
    firstWorld.current = null;
    return () => {
      session.worlds.leave('closed');
      session.closed = true;
      if (session.outcome) return;
      trackAnalyticsEvent('paywall_dismissed', {
        placement,
        variant,
        paywall_session: session.id,
        step: session.step,
        seconds_elapsed: Math.round((Date.now() - session.openedAt) / 1000),
        close_method: session.closeMethod ?? 'external',
        plan: planRef.current,
        plan_changed: session.planChanged,
        saw_compare: session.sawCompare,
        cta_taps: session.ctaTaps,
        sheet_result: session.sheetResult,
        prices_loaded: pricesLoadedRef.current,
        ...session.worlds.summary(),
      });
    };
  }, [selling, placement, variant]);

  const selectPlan = (next: PlanId) => {
    if (next === plan) return;
    if (sessionRef.current) sessionRef.current.planChanged = true;
    trackAnalyticsEvent('paywall_plan_selected', { ...paywallProps(), plan: next, from_plan: plan });
    setPurchaseError(null);
    setPlan(next);
  };

  const dismissAccountPrompt = () => {
    trackAnalyticsEvent('paywall_account_result', { ...paywallProps(), status: 'dismissed' });
    setNeedsAccount(false);
  };

  const linkGuestAccount = async (provider: 'google' | 'apple') => {
    const current = auth?.currentUser;
    if (!current || linking) return;
    setLinking(provider);
    setLinkError(null);
    try {
      await linkGuestAccountWith(provider);
      trackAnalyticsEvent('paywall_account_result', { ...paywallProps(), status: 'linked', provider });
      setNeedsAccount(false);
      void mutate(() => true);
      // Linking can change offer eligibility. Refresh before the user confirms.
      setPricingAttempt((attempt) => attempt + 1);
    } catch (err) {
      if (isExistingAccountError(err)) {
        trackAnalyticsEvent('paywall_account_result', { ...paywallProps(), status: 'existing_account', provider });
        window.location.assign(GUEST_UPGRADE_PATH);
        return;
      }
      trackAnalyticsEvent('paywall_account_result', {
        ...paywallProps(),
        status: 'failed',
        provider,
        error_code: purchaseErrorCode(err),
      });
      setLinkError(guestLinkErrorMessage(provider, err));
    } finally {
      setLinking(null);
    }
  };

  const startPurchase = async () => {
    if (purchasing || pricingLoading || pricingFailed || !pricing?.[plan]) return;
    const session = sessionRef.current;
    const isGuest = !!auth?.currentUser?.isAnonymous;
    if (session) session.ctaTaps += 1;
    trackAnalyticsEvent('paywall_cta_tapped', {
      ...paywallProps(),
      plan,
      has_trial: !!pricing[plan]?.trialDuration,
      is_guest: isGuest,
      ...session?.worlds.summary(),
    });
    if (isGuest) {
      trackAnalyticsEvent('paywall_account_required', { ...paywallProps(), plan });
      setNeedsAccount(true);
      return;
    }
    setPurchaseError(null);
    setPurchasing(true);
    try {
      const outcome = await purchasePlus(plan, placement, session?.id, offering);
      if (session) {
        session.sheetResult = outcome;
        if (outcome === 'purchased') session.outcome = 'purchased';
      }
      if (outcome === 'purchased') {
        setPlusWelcomePending(true);
        const confirmed = await confirmPremiumActive(60000);
        await refreshPremiumState();
        const deliver = onStartTrial;
        onClose();
        if (!deliver) {
          showPlusWelcome();
        } else if (confirmed) {
          void deliverPlusUnlock(() => deliver(plan), true);
        } else {
          showNotification(
            'Plus is activating — your reward lands in a moment.',
            undefined,
            { durationMs: 5000 },
          );
          void (async () => {
            await confirmPremiumActive(PREMIUM_CONFIRM_LATE_MS);
            await refreshPremiumState();
            await deliverPlusUnlock(() => deliver(plan), true);
          })();
        }
      }
    } catch (err) {
      console.error('Plus purchase failed', err);
      setPlusWelcomePending(false);
      if (session) session.sheetResult = isPaymentPending(err) ? 'pending' : 'failed';
      setPurchaseError("Purchase didn't go through. Please try again.");
    } finally {
      setPurchasing(false);
    }
  };

  const restorePurchases = async () => {
    if (purchasing) return;
    setPurchaseError(null);
    setPurchasing(true);
    try {
      const restored = await restorePlusPurchases();
      trackAnalyticsEvent('paywall_restore_result', { ...paywallProps(), status: restored ? 'restored' : 'nothing' });
      if (restored) {
        if (sessionRef.current) sessionRef.current.outcome = 'restored';
        await confirmPremiumActive(60000);
        await refreshPremiumState();
        const deliver = onStartTrial;
        onClose();
        if (deliver) void deliverPlusUnlock(() => deliver(plan), false);
      } else {
        setPurchaseError('No previous purchases found.');
      }
    } catch (err) {
      console.error('Restore purchases failed', err);
      trackAnalyticsEvent('paywall_restore_result', {
        ...paywallProps(),
        status: 'failed',
        error_code: purchaseErrorCode(err),
      });
      setPurchaseError('Restore failed. Please try again.');
    } finally {
      setPurchasing(false);
    }
  };

  const continueWithEmail = () => {
    trackAnalyticsEvent('paywall_account_result', { ...paywallProps(), status: 'email' });
    window.location.assign(GUEST_UPGRADE_PATH);
  };

  const selected = pricing?.[plan];
  const paywallContext = getPlusContext(placement, frogName);
  const changeView = (next: View) => {
    scrollRef.current?.focus({ preventScroll: true });
    setView(next);
    scrollRef.current?.scrollTo({ top: 0 });
    if (next !== 'compare') return;
    if (sessionRef.current) sessionRef.current.sawCompare = true;
    sessionRef.current?.worlds.leave('compare');
    trackAnalyticsEvent('paywall_compare_viewed', { ...paywallProps(), ...sessionRef.current?.worlds.summary() });
  };
  const steps: Step[] = ['offer', 'checkout'];
  const stepIndex = Math.max(0, steps.indexOf(step));
  const onPlans = step === 'checkout';
  const goStep = (next: Step) => {
    scrollRef.current?.focus({ preventScroll: true });
    setStepDirection(steps.indexOf(next) >= stepIndex ? 1 : -1);
    setStep(next);
    scrollRef.current?.scrollTo({ top: 0 });
    markStep(next);
  };
  const showBack = view === 'compare' || step !== 'offer';
  const goBack = () => {
    if (view === 'compare') changeView('offer');
    else goStep(steps[Math.max(0, stepIndex - 1)]);
  };
  const pricesPending = !pricing && !pricingFailed;
  const period = plan === 'yearly' ? 'year' : 'month';
  const freeWeek = isFreeWeek(selected?.trialPeriod);
  const ctaLabel = onPlans
    ? freeWeek ? 'Start my free week' : selected?.trialDuration ? 'Start my free trial' : 'Get Plus'
    : 'Continue';
  const ctaContent = purchasing
    ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Processing…</>
    : onPlans && pricesPending
      ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading prices" />
      : ctaLabel;
  const caption = !selected
    ? pricingFailed ? 'Store prices are unavailable right now' : onPlans ? 'Checking your store’s prices…' : 'Cancel anytime'
    : !onPlans
      ? selected.trialDuration ? `Free for ${selected.trialDuration} · Cancel anytime` : 'Cancel anytime'
      : selected.hasIntroPrice
        ? `Intro offer at checkout, then ${selected.priceString}/${period}`
        : `${selected.trialDuration ? `${selected.trialDuration} free, then ` : ''}${selected.priceString}/${period}${plan === 'yearly' && selected.pricePerMonthString ? ` (${selected.pricePerMonthString}/mo)` : ''}`;

  return {
    mounted,
    view,
    step,
    stepDirection,
    plan,
    purchasing,
    purchaseError,
    needsAccount,
    linking,
    linkError,
    pricing,
    pricingFailed,
    pricingLoading,
    reduceMotion,
    setPricingAttempt,
    markClose,
    returnFocusRef,
    moreBelow,
    bindScroll,
    scrollRef,
    paywallProps,
    selectPlan,
    dismissAccountPrompt,
    linkGuestAccount,
    continueWithEmail,
    startPurchase,
    restorePurchases,
    selected,
    paywallContext,
    changeView,
    steps,
    stepIndex,
    onPlans,
    goStep,
    showBack,
    goBack,
    pricesPending,
    ctaLabel,
    ctaContent,
    caption,
    markStep,
    worldWatch,
    freeWeek,
  };
}

export function PlusUpgradeModal(props: PlusPaywallArgs) {
  return (
    <AnimatePresence>
      {props.open && <PlusOfferDialog key={props.placement} {...props} />}
    </AnimatePresence>
  );
}

function PlusOfferDialog(props: PlusPaywallArgs) {
  const open = useIsPresent();
  const { onClose, placement = 'unknown' } = props;
  const { user } = useAuth();
  const livePreview = usePlusPreview();
  const preview = livePreview ?? props.previewSnapshot?.preview;
  const intro = placement === 'plus_preview_intro';
  const { data: me } = useSWR<{ frogName?: string | null }>(
    user && open ? '/api/user' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const frogName = props.frogName ?? me?.frogName ?? undefined;
  const look = usePaywallLook(open, props.previewItem);
  const {
    mounted,
    view,
    plan,
    purchasing,
    purchaseError,
    needsAccount,
    linking,
    linkError,
    pricing,
    pricingFailed,
    pricingLoading,
    reduceMotion,
    setPricingAttempt,
    markClose,
    returnFocusRef,
    moreBelow,
    bindScroll,
    selectPlan,
    dismissAccountPrompt,
    linkGuestAccount,
    continueWithEmail,
    startPurchase,
    restorePurchases,
    selected,
    paywallContext: baseContext,
    changeView,
    worldWatch,
    goBack,
    goStep,
    onPlans,
  } = usePlusPaywall({
    ...props,
    open,
    frogName,
    offering: props.offering ?? (preview?.offer ? ONBOARDING_PLUS_OFFERING : undefined),
  });
  const settings = placement === 'settings_menu';
  const fromPreview = placement.startsWith('plus_preview') ||
    (settings && (preview?.phase === 'offer' || preview?.phase === 'active'));
  const showSeason = !fromPreview && (settings || (placement === 'season_plus_track' && !props.focus));
  const ended = placement === 'plus_preview_ended' ||
    (fromPreview && (preview?.phase === 'offer' || preview?.phase === 'ended'));
  const { data: previewData, isLoading: loadingPreview } = useSWR<PlusPreviewPayload>(
    user && open && !intro && props.focus?.kind !== 'season'
      ? previewCacheKey(user.uid, !fromPreview ? 'settings' : ended ? 'ended' : 'active')
      : null,
    fetchPlusPreview,
    { revalidateOnFocus: false },
  );
  const [picked, setDemo] = useState(EMPTY_DEMO);
  const companion = useCompanion();
  const owed = useCompanionMeeting((s) => s.owed);
  const [away, setAway] = useState(false);
  const { showNotification } = useNotification();
  const [storyStart, setStoryStart] = useState<'open' | 'bye'>(settings || placement === 'plus_preview_active' ? 'bye' : 'open');
  const notifications = useNotificationStatus();
  const wideCheckout = useMediaQuery('(min-width: 820px) and (min-height: 620px)');
  const [entered, setEntered] = useState(false);
  const transition = { duration: reduceMotion ? 0 : 0.2, ease: 'easeOut' } as const;
  if (!mounted) return null;

  const exploring = view === 'offer' && !onPlans;
  const showPlans = () => {
    if (view === 'compare') changeView('offer');
    if (!onPlans) goStep('checkout');
  };
  const period = plan === 'yearly' ? 'year' : 'month';
  const days = trialDays(selected?.trialPeriod);
  const freeFor = days ? `${days} ${days === 1 ? 'day' : 'days'}` : selected?.trialDuration;
  const cta = freeFor ? `Try ${freeFor} free` : 'Get Frogress Plus';
  const unavailable = pricingFailed && !pricingLoading;
  const terms = !selected || pricingLoading ? null : (
    <>
      <b>{freeFor && 'No payment now. '}Cancel anytime in Settings.</b>
      {freeFor && `${freeFor} free, then `}
      {selected.hasIntroPrice && (freeFor ? 'intro offer at checkout, then ' : 'Intro offer at checkout, then ')}
      <span className="whitespace-nowrap">{selected.priceString} every {period}</span> until you cancel.
    </>
  );
  const yearly = pricing?.yearly;
  const discount = fromPreview && yearly?.regular && yearly.regular.amount > yearly.amount
    ? Math.round(100 * (1 - yearly.amount / yearly.regular.amount)) : 0;
  const yearlyDeal = discount > 0 && discount < 100;
  const exploreCta = yearlyDeal
    ? `${yearly?.trialDuration ? 'Try free' : 'See plans'} · ${discount}% off yearly`
    : freeFor ? 'Try Plus free' : 'See Plus plans';
  const deadline = plan === 'yearly' && yearlyDeal && preview?.phase === 'offer' && preview.offerUntil
    ? `Welcome price until ${new Date(preview.offerUntil).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}`
    : null;
  const snapshot = previewData ?? props.previewSnapshot;
  const data = fromPreview && preview?.startedAt && snapshot?.preview.startedAt !== preview.startedAt
    ? undefined : snapshot;
  const lapsed = placement === 'plus_trial_ended';
  const recap = fromPreview && !intro && data?.preview.offer && preview?.phase !== 'closed' ? data : undefined;
  const endsAt = intro ? props.introEndsAt : preview?.endsAt ?? recap?.preview.endsAt;
  const endDate = endsAt ? new Date(endsAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  const reward = recap?.earned.outfits?.[0];
  const { previewItem } = props;
  const offer = previewItem && previewItem.slot !== 'container' ? { ...previewItem, slot: previewItem.slot } : null;
  const planLook = reward && reward.slot !== 'container' ? { ...look, [reward.slot]: reward.riveIndex } : look;
  const focus = props.focus;
  const planSticker = focus?.kind === 'stickers' ? focus.stickers[0] : undefined;
  const paywallContext = focusedOffer(
    ended ? getPlusContext('plus_preview_ended', frogName) : baseContext,
    placement, focus, props.previewItem?.name, settings && showSeason ? data?.nextPrize : undefined,
  );
  const seasonPrize = fromPreview ? undefined : data?.nextPrize;
  const loadingSeason = !fromPreview && loadingPreview && !seasonPrize;
  const journey = planJourney({
    placement, context: paywallContext, focus, hasOffer: !!offer, story: fromPreview || lapsed,
    hasSeason: !fromPreview && (loadingSeason || !!seasonPrize || (focus?.kind === 'season' && !!focus.prizes[0])),
  });
  const demo = picked.stop && !onJourney(journey, picked.stop) ? { ...picked, stop: null } : picked;
  const inBonuses = exploring && !!demo.stop && !journey.main.includes(demo.stop);
  const told = lapsed ? data?.story : recap?.story;
  const moment: StoryMoment = lapsed ? 'trial' : ended ? 'ended' : 'active';
  const telling = exploring && (demo.stop ?? journey.main[0]) === 'recap';
  const chapters = intro ? planGift(!owed) : planStory(told, data?.nextPrize, moment);
  const leaveBonuses = () => setDemo(demo.stop === 'bonus'
    ? { ...demo, stop: demo.home ?? null, via: 'back' }
    : openBonuses(demo, demo.home ?? journey.main[0], 'back'));
  const startGift = () => {
    if (away) return;
    if (reduceMotion || !useCompanionMeeting.getState().ready) return onClose();
    setAway(true);
    window.setTimeout(askToMeet, 500);
    window.setTimeout(onClose, 950);
  };
  const dismiss = () => {
    if (away) return;
    onClose();
    if (!intro) return;
    meetLater();
    showNotification(`Your ${PLUS_PREVIEW_DAYS} days of Plus are on${endDate && ` until ${endDate}`}.`, undefined, { durationMs: 5000 });
  };
  const benefits = !unavailable && (
    <PlusPromise journey={journey} className={styles.promise} disabled={purchasing} onMore={() => changeView('compare')} />
  );

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next && !purchasing && !linking) dismiss(); }}>
      <Dialog.Portal forceMount>
        <Dialog.Overlay forceMount asChild>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={transition}
            className={cn('fixed inset-0 z-[10008] bg-black/50 md:backdrop-blur-sm', !open && 'pointer-events-none')}
          />
        </Dialog.Overlay>
        <Dialog.Content
          forceMount
          asChild
          onOpenAutoFocus={() => { returnFocusRef.current = document.activeElement as HTMLElement | null; }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocusRef.current?.focus();
          }}
          onEscapeKeyDown={(event) => {
            if (needsAccount) {
              event.preventDefault();
              if (!linking) dismissAccountPrompt();
            } else if (purchasing) event.preventDefault();
            else if (!exploring || inBonuses) {
              event.preventDefault();
              if (inBonuses) leaveBonuses();
              else goBack();
            } else markClose('escape');
          }}
          onPointerDownOutside={() => markClose('outside')}
        >
          <motion.div
            initial={{ opacity: 0, y: reduceMotion ? 0 : 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={away ? { opacity: 0, transition: { duration: 0.45 } } : { opacity: 0, y: reduceMotion ? 0 : 16 }}
            transition={transition}
            onAnimationComplete={() => { if (open) setEntered(true); }}
            className={cn(styles.dialog, !open && 'pointer-events-none')}
          >
            <Dialog.Title className="sr-only">Frogress Plus</Dialog.Title>
            <Dialog.Description className="sr-only">
              {intro ? 'Your free Plus preview is active. Try the sample rewards.'
                : 'Explore Plus with sample rewards. Review the price and trial details before subscribing.'}
            </Dialog.Description>
            <SheetEnteredContext.Provider value={entered}>
              {telling ? (
                <PlusStory key={placement} chapters={chapters} start={intro ? 'gift' : storyStart} story={told}
                  days={told?.days ?? (lapsed ? 0 : PLUS_PREVIEW_DAYS)} moment={moment} look={look}
                  frog={frogName?.trim() || 'your frog'} buddy={companion.name} endDate={endDate}
                  loading={!intro && loadingPreview && !told} watch={worldWatch}
                  close={(
                    <Dialog.Close asChild>
                      <button type="button" onClick={() => markClose('close_button')} aria-label="Close Plus" className={styles.close}>
                        <X className="size-5" strokeWidth={2.75} aria-hidden />
                      </button>
                    </Dialog.Close>
                  )}
                  action={intro ? (
                    <PlusGoldButton plusIcon onClick={startGift} className={styles.action}>Start my {PLUS_PREVIEW_DAYS} days</PlusGoldButton>
                  ) : (
                    <PlusGoldButton plusIcon onClick={() => { setStoryStart('bye'); showPlans(); }} className={styles.action}>
                      <span key={exploreCta} className={styles.swap}>{exploreCta}</span> <ArrowRight aria-hidden size={20} strokeWidth={2.5} />
                    </PlusGoldButton>
                  )}
                  note={intro ? `Free${endDate && ` until ${endDate}`}. No card, nothing to cancel.` : undefined}
                  away={away}
                  onExplore={intro ? undefined : () => { setStoryStart('bye'); setDemo({ ...demo, stop: 'companion', via: 'next' }); }} />
              ) : <div className={styles.layout} data-explore={exploring || undefined} data-checkout={(onPlans && view === 'offer') || undefined} inert={needsAccount || undefined}>
                {exploring && <div className={styles.sky} aria-hidden />}
                <header className={styles.toolbar}>
                  {(!exploring || inBonuses) && (
                    <button type="button" aria-label="Back" disabled={purchasing} className={styles.back}
                      onClick={inBonuses ? leaveBonuses : goBack}>
                      <ChevronLeft aria-hidden />
                    </button>
                  )}
                  <PondWordmark plus className={styles.brand} />
                  {(!onPlans || view === 'compare') && (
                    <Dialog.Close asChild>
                      <button type="button" disabled={purchasing} onClick={() => markClose('close_button')}
                        aria-label="Close Plus" className={styles.close}>
                        <X className="size-5" strokeWidth={2.75} aria-hidden />
                      </button>
                    </Dialog.Close>
                  )}
                </header>
                {wideCheckout && onPlans && view === 'offer' && (
                  <div className={styles.planOverview}>
                    <PlanPond look={planLook} sticker={planSticker} />
                    {benefits}
                  </div>
                )}
                <div ref={bindScroll} className={styles.scroll} tabIndex={0} role="region"
                  aria-label={view === 'compare' ? 'Free and Plus comparison' : onPlans ? 'Choose a plan' : 'Explore Frogress Plus'}>
                  {view === 'compare' ? <PlusComparison frogName={frogName} /> : onPlans ? (
                    <section className={styles.checkout}>
                      {!wideCheckout && <PlanPond look={planLook} sticker={planSticker} />}
                      <h2>{unavailable ? 'Plans unavailable' : fromPreview || lapsed ? ended || lapsed ? 'Bring Plus back' : 'Keep Plus going' : 'More prizes, every day'}</h2>
                      {unavailable ? (
                        <div className="text-center">
                          <p role="status" className="mb-5 text-sm font-semibold">We couldn’t load your store’s prices.</p>
                          <PlusGoldButton disabled={purchasing} onClick={() => setPricingAttempt((attempt) => attempt + 1)}>
                            Try again
                          </PlusGoldButton>
                        </div>
                      ) : (
                        <>
                          {!wideCheckout && benefits}
                          {deadline && <p className="mb-2 text-center text-[13px] font-bold text-primary">{deadline}</p>}
                          <OfferPlans discount={yearlyDeal ? discount : 0} plan={plan} onSelect={selectPlan} pricing={pricing} busy={purchasing || pricingLoading} />
                          {selected?.trialPeriod && !pricingLoading && (
                            <TrialTimeline trial={selected.trialPeriod} notifications={notifications}
                              price={selected.hasIntroPrice ? 'Intro price' : `${selected.priceString}/${period}`} />
                          )}
                        </>
                      )}
                    </section>
                  ) : (
                    <PlusPlayground context={paywallContext} focus={focus} look={look} name={frogName}
                      offer={offer} journey={journey}
                      demo={demo} onChange={setDemo} watch={worldWatch} seasonPrize={seasonPrize} loadingSeason={loadingSeason}
                    />
                  )}
                </div>
                <footer className={styles.dock} data-more={moreBelow || undefined} data-compare={view === 'compare' || undefined} data-bonus={inBonuses || undefined}>
                  {view === 'compare' || !onPlans ? (
                    <>
                      <PlusGoldButton plusIcon onClick={showPlans} className={styles.action}>
                        <span key={exploreCta} className={styles.swap}>{onPlans ? 'Back to plans' : exploreCta}</span> <ArrowRight aria-hidden size={20} strokeWidth={2.5} />
                      </PlusGoldButton>
                      {view !== 'compare' && (inBonuses ? (
                        <button type="button" className={styles.compare} onClick={() => changeView('compare')}>
                          Compare Free and Plus <ChevronRight aria-hidden size={16} />
                        </button>
                      ) : <BonusButton extras={journey.extras} onClick={() => setDemo(openBonuses(demo, demo.stop ?? journey.main[0], 'button'))} />)}
                    </>
                  ) : (
                    <>
                      {!unavailable && (
                        <>
                          <PlusGoldButton plusIcon className={styles.action} onClick={startPurchase}
                            disabled={purchasing || pricingLoading || !selected} loading={pricingLoading || purchasing}>
                            {purchasing || pricingLoading ? (
                              <><Loader2 className="size-5 motion-safe:animate-spin" aria-hidden />
                                {purchasing ? 'Processing…' : 'Checking prices…'}</>
                            ) : cta}
                          </PlusGoldButton>
                          <p aria-live="polite" className={styles.terms}>{terms}</p>
                        </>
                      )}
                      {purchaseError && <p role="alert" className="mt-2 text-center text-sm font-bold text-red-700 dark:text-red-300">{purchaseError}</p>}
                      <LegalRow busy={purchasing} onRestore={restorePurchases} />
                    </>
                  )}
                </footer>
              </div>}
            </SheetEnteredContext.Provider>

            <PlusAccountPrompt
              open={needsAccount}
              linking={linking}
              linkError={linkError}
              onDismiss={dismissAccountPrompt}
              onLink={(provider) => void linkGuestAccount(provider)}
              onEmail={continueWithEmail}
            />
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}


export type PaywallPreviewItem = { slot: WardrobeSlot; riveIndex: number; name?: string; price?: number; salePrice?: number };

function usePaywallLook(open: boolean, preview?: PaywallPreviewItem | null) {
  const { ownedIndices } = useWardrobeIndices(open);
  const { skin, hat, body, hand_item } = ownedIndices;
  const previewSlot = preview && preview.slot !== 'container' ? preview.slot : null;
  const previewIndex = preview?.riveIndex ?? 0;
  return React.useMemo<FrogStampIndices>(() => {
    const look = { skin, mood: 0, hat, body, hand_item };
    return previewSlot ? { ...look, [previewSlot]: previewIndex } : look;
  }, [skin, hat, body, hand_item, previewSlot, previewIndex]);
}

type PlanSwitchProps = {
  plan: PlanId;
  onSelect: (plan: PlanId) => void;
  pricing: Partial<Record<PlanId, PlusPriceInfo>> | null;
  pricingFailed: boolean;
  busy: boolean;
  onRetry: () => void;
};

function annualSavings({ yearly, monthly }: NonNullable<PlanSwitchProps['pricing']>) {
  return yearly && monthly && yearly.currency === monthly.currency && monthly.amount > 0
    ? Math.round((1 - yearly.amount / (monthly.amount * 12)) * 100) : 0;
}

function OfferPlans({ plan, onSelect, pricing, busy, discount }: Omit<PlanSwitchProps, 'pricingFailed' | 'onRetry'> & { discount: number }) {
  const savings = annualSavings(pricing ?? {});
  return (
    <fieldset disabled={busy} className="min-w-0">
      <legend className="sr-only">Choose your plan</legend>
      <div className={styles.plans}>
        {(['yearly', 'monthly'] as const).map((id) => {
          const price = pricing?.[id];
          if (pricing && !price) return null;
          const yearly = id === 'yearly';
          const regular = price?.regular && price.regular.amount > price.amount ? price.regular : null;
          const selected = plan === id;
          const equivalent = yearly && price
            ? price.pricePerMonthString || formatPlusPrice(price.amount / 12, price.currency)
            : null;
          return (
            <label key={id} className={styles.plan} data-selected={selected}>
              <input type="radio" name="plus-plan" className="sr-only" value={id}
                checked={selected} disabled={!price} onChange={() => onSelect(id)} />
              <span className={styles.radio} aria-hidden>
                {selected && <Check className="size-3.5" strokeWidth={3.5} />}
              </span>
              <span className={styles.frequency}>
                {yearly ? 'Yearly' : 'Monthly'}
                {yearly && (discount > 0 || (savings >= 5 && savings < 100)) && (
                  <span className={styles.saving}>
                    {discount > 0 ? `${discount}% off` : <>Save {savings}%<span className="sr-only"> compared with 12 monthly payments</span></>}
                  </span>
                )}
                {price?.trialDuration && <small>{price.trialDuration} free</small>}
              </span>
              {price ? (
                <span className={styles.price}>
                  <span>
                    {regular && <s>{regular.priceString}</s>}
                    {price.priceString}<small>/{yearly ? 'yr' : 'mo'}</small>
                  </span>
                  {equivalent && <small>{equivalent}/mo</small>}
                </span>
              ) : <span aria-hidden className={styles.placeholder} />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PlanSwitch({ plan, onSelect, pricing, pricingFailed, busy, onRetry }: PlanSwitchProps) {
  const savings = annualSavings(pricing ?? {});
  return (
    <fieldset disabled={busy} className="min-w-0">
      <legend className="sr-only">Choose your plan</legend>
      <div className="grid grid-cols-2 gap-2.5">
        {(['yearly', 'monthly'] as const).map((id) => {
          const price = pricing?.[id];
          const unavailable = pricing !== null && !price;
          const on = plan === id;
          const off = price?.regular && price.regular.amount > price.amount
            ? Math.round((1 - price.amount / price.regular.amount) * 100) : 0;
          const badge = id !== 'yearly' ? null : off >= 5 ? `${off}% off` : savings >= 5 ? `Save ${savings}%` : null;
          return (
            <label key={id} className={cn(
              'relative flex min-h-[62px] cursor-pointer flex-col justify-center rounded-[18px] px-3 py-2 transition-[box-shadow,background-color,transform] duration-150 ease-out active:scale-[0.985] narrow:px-2',
              on
                ? 'bg-card shadow-[inset_0_0_0_2px_hsl(var(--primary)),0_3px_0_0_rgba(26,8,56,0.35)]'
                : 'bg-foreground/[0.06] shadow-[inset_0_0_0_1.5px_hsl(var(--foreground)/0.14)] hover:bg-foreground/10',
              (unavailable || busy) && 'cursor-default opacity-60',
            )}>
              <input type="radio" name="plus-plan" value={id} checked={on} disabled={busy || unavailable} onChange={() => onSelect(id)} className="peer sr-only" />
              <span className="pointer-events-none absolute inset-0 rounded-[18px] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary" />
              <span className="flex flex-wrap items-center gap-1.5">
                <span aria-hidden className={cn(
                  'grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full transition-[background-color,box-shadow] duration-150',
                  on ? 'bg-primary text-primary-foreground' : 'shadow-[inset_0_0_0_2px_hsl(var(--foreground)/0.3)]',
                )}>
                  {on ? <Check className="h-3 w-3 motion-safe:animate-[plus-chip-in_200ms_ease-out]" strokeWidth={3.5} /> : null}
                </span>
                <span className="text-[14px] font-black leading-none">{id === 'yearly' ? 'Yearly' : 'Monthly'}</span>
                {badge ? (
                  <span className="ml-auto whitespace-nowrap rounded-full bg-[hsl(var(--primary))] px-1.5 py-[3px] text-[10.5px] font-black leading-none text-[hsl(var(--primary-foreground))]">
                    {badge}
                  </span>
                ) : null}
              </span>
              <span className="mt-1.5 flex flex-wrap items-baseline gap-0.5 tabular-nums">
                <span className={cn('font-black leading-none', price ? 'text-[17px]' : 'text-[14px] text-muted-foreground')}>
                  {price ? price.priceString : unavailable ? 'Unavailable' : '—'}
                </span>
                {price ? <span className="text-[12px] font-bold text-muted-foreground">/{id === 'yearly' ? 'yr' : 'mo'}</span> : null}
                {price && off >= 5 ? <s className="ml-1 text-[12px] font-bold text-muted-foreground">{price.regular!.priceString}</s> : null}
              </span>
            </label>
          );
        })}
      </div>
      {pricingFailed ? <p role="status" className="mt-2 text-center text-xs font-bold text-muted-foreground">Couldn’t load store prices. <button type="button" onClick={onRetry} className="min-h-10 rounded-lg px-2 font-black text-primary underline underline-offset-2">Try again</button></p> : null}
    </fieldset>
  );
}

function LegalRow({ busy, onRestore }: {
  busy: boolean;
  onRestore: () => void | Promise<void>;
}) {
  const isNative = Capacitor.isNativePlatform();
  const isIos = Capacitor.getPlatform() === 'ios';
  const link = 'inline-flex min-h-8 items-center underline underline-offset-2 hover:text-foreground';
  return (
    <p className="mt-0.5 flex flex-wrap items-center justify-center gap-x-5 text-center text-xs font-semibold text-muted-foreground">
      {isNative ? <button type="button" disabled={busy} onClick={onRestore} className={link}>Restore</button> : null}
      <a href={isIos ? APPLE_EULA_URL : TERMS_URL} target="_blank" rel="noreferrer" className={link}>Terms</a>
      <a href={PRIVACY_URL} target="_blank" rel="noreferrer" className={link}>Privacy</a>
    </p>
  );
}

export function PlusAccountPrompt({
  open,
  linking,
  linkError,
  onDismiss,
  onLink,
  onEmail,
}: {
  open: boolean;
  linking: 'google' | 'apple' | null;
  linkError: string | null;
  onDismiss: () => void;
  onLink: (provider: 'google' | 'apple') => void;
  onEmail: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[10011] flex items-center justify-center bg-black/60 px-6 backdrop-blur-sm"
          onClick={linking ? undefined : onDismiss}
        >
          <motion.div
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 10 }}
            transition={{
              type: 'spring',
              stiffness: 380,
              damping: 30,
            }}
            onClick={(e) => e.stopPropagation()}
            role="dialog" aria-label="Save your frog" aria-modal="true"
            className="relative max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-[28px] bg-card p-6 text-center text-foreground shadow-2xl"
          >
            <button type="button" autoFocus disabled={!!linking} onClick={onDismiss} aria-label="Back to plans"
              className="absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-muted">
              <X className="size-5" strokeWidth={2.5} aria-hidden />
            </button>
            <Icon name="frogPlus" className="mx-auto size-16" />
            <h3 className="mt-3 text-lg font-black tracking-tight">
              Save your frog first
            </h3>
            <p className="mt-2 text-sm font-medium text-muted-foreground">
              Plus is tied to your account. Save your frog, and
              you can review your plan before continuing.
            </p>
            <button
              type="button"
              onClick={() => onLink('apple')}
              disabled={!!linking}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-slate-900 text-[15px] font-black text-white shadow-[0_4px_0_0_#020617] transition-all hover:brightness-110 active:translate-y-1 active:shadow-none disabled:opacity-60"
            >
              {linking === 'apple' ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <AppleIcon /> Continue with Apple
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onLink('google')}
              disabled={!!linking}
              className="mt-2.5 flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white text-[15px] font-black text-slate-900 shadow-[0_4px_0_0_#e2e8f0] transition-all hover:bg-slate-50 active:translate-y-1 active:shadow-none disabled:opacity-60"
            >
              {linking === 'google' ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <GoogleIcon /> Continue with Google
                </>
              )}
            </button>
            {linkError && (
              <p className="mt-2.5 text-xs font-bold text-destructive">
                {linkError}
              </p>
            )}
            <button
              type="button"
              onClick={onEmail}
              disabled={!!linking}
              className="mt-2 h-10 w-full rounded-2xl text-sm font-bold text-muted-foreground transition-colors hover:text-foreground"
            >
              Use email instead
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
