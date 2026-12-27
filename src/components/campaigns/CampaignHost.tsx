'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import type { Integration } from './IntegrationSheet';
import useSWR, { mutate } from 'swr';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { useUIStore } from '@/lib/uiStore';
import { useSheetStore } from '@/lib/sheetStore';
import { useAutoPopupsHeld } from '@/lib/popupGate';
import { useAuth } from '@/components/auth/AuthContext';
import { hapticTick } from '@/lib/haptics';
import {
  emitCampaignTrigger,
  resetCampaignAccount,
  waitForImpression,
  markCampaignConverted,
  setCampaignBusy,
  setCampaignPreparer,
  useCampaignStore,
} from '@/lib/campaigns/orchestrator';
import { getFlyPack, getFlyPackForProduct } from '@/lib/flyPacks';
import { parseProductRef } from '@/lib/campaigns/productRef';
import {
  EMPTY_TOKEN_VALUES,
  campaignProductRefs,
  hasBlankPrice,
  pricedTexts,
  type CampaignTokenValues,
  type PriceQuote,
} from '@/lib/campaigns/tokens';
import {
  isBlockingTemplate,
  CTA_LABELS,
  riveButtonElementId,
  type CampaignElement,
  type CampaignPayload,
  type CtaAction,
} from '@/lib/campaigns/types';
import { CTA_ELEMENT_ID } from '@/lib/campaigns/offerContents';
import { resolveRiveSignal } from '@/lib/campaigns/riveSignals';
import { NudgeBannerCard } from './CampaignSurfaces';
import { CampaignModal } from './CampaignModal';
import { CampaignTokensContext } from './CampaignTokens';
import type { RiveSignal } from './CampaignRiveArt';

const IntegrationSheet = dynamic(() => import('./IntegrationSheet'));
const TradeTrigger = dynamic(() => import('./Readiness').then((m) => m.TradeTrigger));
const WeeklyTrigger = dynamic(() => import('./Readiness').then((m) => m.WeeklyTrigger));

type CampaignsResponse = {
  campaigns: CampaignPayload[];
  isPlus?: boolean;
  viewer: { frogName: string; flies: number } | null;
};

const fetcher = (url: string) => fetch(url, { credentials: 'include' }).then((r) => r.json());

const platformHint = () =>
  (window as typeof window & { Capacitor?: { getPlatform?: () => string } }).Capacitor
    ?.getPlatform?.() ?? 'web';

const LAST_VISIT_KEY = 'frogress.campaigns.lastVisit';
const NEW_SESSION_AFTER_MS = 30 * 60_000;
const ART_WAIT_MS = 3_000;

/** Actions that own their own closing, because they can still fail or be
 *  cancelled after the tap. */
const DEFERS_CLOSE: CtaAction[] = ['buy_pack', 'buy_product', 'claim_reward'];

const daysSinceLastVisit = () => {
  try {
    const last = Number(window.localStorage.getItem(LAST_VISIT_KEY)) || 0;
    if (!last) return 0;
    return Math.floor((Date.now() - last) / 86_400_000);
  } catch {
    return 0;
  }
};

const markVisited = () => {
  try {
    window.localStorage.setItem(LAST_VISIT_KEY, String(Date.now()));
  } catch {
    /* best effort */
  }
};

const loadImage = (url: string) =>
  new Promise<void>((resolve) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => resolve();
    image.src = url;
  });

function preloadArt(campaign: CampaignPayload) {
  const assetUrl = (id?: string) => campaign.assets.find((asset) => asset.id === id)?.url ?? '';
  const images = [
    campaign.art === 'rive' ? '' : campaign.imageUrl,
    ...campaign.canvas.elements
      .filter((element) => element.type === 'image')
      .map((element) => assetUrl(element.assetId)),
  ].filter(Boolean);
  const rives = [
    campaign.art === 'rive' ? campaign.riveUrl : '',
    ...campaign.canvas.elements
      .filter((element) => element.type === 'rive')
      .map((element) => element.libraryPath || assetUrl(element.assetId)),
  ].filter(Boolean);
  const all = Promise.all([
    ...images.map(loadImage),
    ...rives.map((url) =>
      fetch(url)
        .then((res) => res.arrayBuffer())
        .then(
          () => undefined,
          () => undefined,
        ),
    ),
  ]);
  return Promise.race([all, new Promise((resolve) => window.setTimeout(resolve, ART_WAIT_MS))]);
}

/**
 * The single mount point for every admin-authored popup.
 *
 * One host means one place that knows what's on screen, so campaigns can never
 * stack on top of each other or on top of a sheet the user opened themselves.
 */
export function CampaignHost() {
  const router = useRouter();
  const admin = usePathname()?.startsWith('/admin');
  const [integration, setIntegration] = useState<Integration | null>(null);
  const inFlight = React.useRef(false);
  const [previewId] = useState(() => typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('campaignTest'));
  const { user } = useAuth();
  const active = useCampaignStore((s) => s.active);
  const setCampaigns = useCampaignStore((s) => s.setCampaigns);
  const close = useCampaignStore((s) => s.close);
  const reportClick = useCampaignStore((s) => s.reportClick);
  const flushPending = useCampaignStore((s) => s.flushPending);
  const busyReasons = useCampaignStore((s) => s.busyReasons);
  const pending = useCampaignStore((s) => s.pending);

  const openFlyShop = useUIStore((s) => s.openFlyShop);
  const openWardrobe = useUIStore((s) => s.openWardrobe);
  const setPremiumModalOpen = useUIStore((s) => s.setPremiumModalOpen);
  const isFlyShopOpen = useUIStore((s) => s.isFlyShopOpen);
  const isWardrobeOpen = useUIStore((s) => s.isWardrobeOpen);
  const isPremiumModalOpen = useUIStore((s) => s.isPremiumModalOpen);
  const isCinematicActive = useUIStore((s) => s.isCinematicActive);
  const activeHint = useUIStore((s) => s.activeHint);
  const openSheets = useSheetStore((s) => s.count);
  const popupsHeld = useAutoPopupsHeld();

  const [buying, setBuying] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [prices, setPrices] = useState<Record<string, PriceQuote>>({});
  const [session, setSession] = useState(0);

  useEffect(() => {
    if (!purchaseError) return;
    const timer = window.setTimeout(() => setPurchaseError(null), 4000);
    return () => window.clearTimeout(timer);
  }, [purchaseError]);

  const uid = user?.uid;
  useEffect(() => {
    resetCampaignAccount();
    setPrices({});
    setIntegration(null);
  }, [uid, admin]);

  const { data, mutate: refetch } = useSWR<CampaignsResponse>(
    uid && !admin ? ['/api/campaigns?platform=' + platformHint() + (previewId ? '&preview=' + encodeURIComponent(previewId) : ''), uid] : null,
    ([url]: [string, string]) => fetcher(url),
    { revalidateOnFocus: false, revalidateOnReconnect: false },
  );

  useEffect(() => {
    if (data?.campaigns) setCampaigns(data.campaigns);
  }, [data, setCampaigns]);

  const viewer = data?.viewer ?? null;
  const tokenValues = useMemo<CampaignTokenValues>(
    () => ({
      prices,
      frog: viewer?.frogName || 'your frog',
      flies: viewer ? viewer.flies.toLocaleString() : '',
    }),
    [prices, viewer],
  );

  useEffect(() => {
    setCampaignPreparer(async (campaign) => {
      const art = preloadArt(campaign);
      if (campaign.testPreview) {
        const sample = Object.fromEntries(campaignProductRefs(campaign).quoted.map((ref) =>
          [ref, { formatted: 'Test', currency: 'USD', amount: 0 }]));
        setPrices(sample);
        await art;
        return true;
      }
      const { charged, quoted } = campaignProductRefs(campaign);
      const texts = pricedTexts(campaign);
      const refs = quoted
        .concat(texts.map((entry) => entry.priceRef), texts.map((entry) => entry.compareRef))
        .filter((ref, index, list) => !!ref && list.indexOf(ref) === index);
      let ready = true;
      if (refs.length) {
        const { getPricesForRefs } = await import('@/lib/purchases');
        const quotes = await getPricesForRefs(refs, campaign.products ?? {});
        setPrices((current) => ({ ...current, ...quotes }));
        const values = { ...EMPTY_TOKEN_VALUES, prices: quotes };
        ready =
          charged.every((ref) => !!quotes[ref]) &&
          !texts.some((entry) => hasBlankPrice(entry, values));
      }
      await art;
      return ready;
    });
    return () => setCampaignPreparer(null);
  }, []);

  useEffect(() => {
    if (!user) return;
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      if (!hiddenAt || Date.now() - hiddenAt < NEW_SESSION_AFTER_MS) return;
      hiddenAt = 0;
      useCampaignStore.getState().startNewSession();
      void refetch().finally(() => setSession((value) => value + 1));
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [refetch, user]);

  // Anything the user opened themselves outranks anything we want to say —
  // including any sheet at all, which is what the global sheet count is for.
  // Our own popup is a sheet too, but by then a campaign is already active and
  // the busy check no longer applies.
  useEffect(() => {
    setCampaignBusy(
      'ui',
      isFlyShopOpen ||
        isWardrobeOpen ||
        isPremiumModalOpen ||
        isCinematicActive ||
        !!activeHint ||
        openSheets > 0,
    );
  }, [
    isFlyShopOpen,
    isWardrobeOpen,
    isPremiumModalOpen,
    isCinematicActive,
    activeHint,
    openSheets,
  ]);

  // Session start fires once the campaign list has landed. A long gap since
  // the last visit is its own trigger, so comeback campaigns can outrank the
  // everyday session-start ones.
  useEffect(() => {
    if (!data?.campaigns?.length) return;
    if (previewId) {
      emitCampaignTrigger('session_start');
      return;
    }
    const days = daysSinceLastVisit();
    markVisited();
    if (days > 0) emitCampaignTrigger('returned_after_absence', { days });
    emitCampaignTrigger('session_start');
  }, [data, session, previewId]);

  // A campaign that lost its moment is re-offered the screen the instant the
  // screen is free again — including when the streak flow lifts its hold.
  useEffect(() => {
    if (pending && busyReasons.length === 0 && !popupsHeld) flushPending();
  }, [pending, busyReasons, popupsHeld, flushPending]);

  /**
   * A purchase raised from the popup itself. The store's own sheet is the only
   * confirmation step, so the popup stays up behind it: closing first would
   * leave someone who cancels staring at the screen they were trying to leave,
   * with no way back to the offer.
   */
  const runDirectPurchase = useCallback(
    async (
      kind: 'pack' | 'product',
      options: {
        packId?: string;
        productId?: string;
        elementId?: string;
        campaignId: string;
      },
    ) => {
      const id = kind === 'pack' ? options.packId : options.productId;
      if (!id || inFlight.current) return;
      const ref = kind === 'pack' ? null : parseProductRef(id);
      const pack =
        kind === 'pack'
          ? getFlyPack(id)
          : ref?.kind === 'pack'
            ? getFlyPack(ref.packId)
            : ref?.kind === 'store'
              ? getFlyPackForProduct(ref.productId)
              : undefined;
      if (kind === 'pack' && !pack) return;
      const campaign = useCampaignStore.getState().active;
      if (!campaign || campaign.testPreview) return;
      inFlight.current = true;
      reportClick(options.elementId);
      setBuying(true);
      const contents = campaign.contents?.[options.elementId ?? CTA_ELEMENT_ID] ?? '';
      const reservation = (cancel?: string) => fetch('/api/campaigns/checkout', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'x-frogress-platform': platformHint() },
        body: JSON.stringify({ campaignId: campaign.id, round: campaign.round,
          ref: kind === 'pack' ? 'pack:' + id : id, cancel, elementId: options.elementId, contents }),
      });
      let token: string | undefined;
      try {
        const { purchaseFlyPack, purchaseStoreProduct } = await import('@/lib/purchases');
        if (!(await waitForImpression())) {
          setPurchaseError('Could not verify this offer. Reopen the app and try again.');
          return;
        }
        const response = await reservation();
        const result = await response.json();
        if (!response.ok || !result.token) {
          setPurchaseError(result.error || 'Could not verify this offer.');
          return;
        }
        token = result.token;
        const outcome = pack
          ? await purchaseFlyPack(pack.id)
          : await purchaseStoreProduct(
              id,
              `campaign:${options.campaignId}`,
              campaign?.products?.[id],
            );

        if (outcome === 'cancelled') {
          await reservation(token);
          return;
        }
        if (outcome === 'purchased') {
          markCampaignConverted(options.campaignId);
          close('click');
          // Flies land through the store webhook, so the shop is where the new
          // balance actually appears — and where a "still processing" state is
          // already handled.
          if (pack) openFlyShop(undefined, pack.id);
          else window.setTimeout(() => void mutate(() => true, undefined, { revalidate: true }), 4000);
          emitCampaignTrigger('purchase_completed');
        }
      } catch (error) {
        const unavailable = error instanceof Error && /does not offer|No web package|not available on this device|API key not configured/.test(error.message);
        if (token && unavailable) await reservation(token).catch(() => {});
        if (token && !unavailable) {
          setPurchaseError('Payment status unknown. Please check your purchases before retrying.');
          return;
        }
        setPurchaseError(
          error instanceof Error &&
            /does not offer|No web package|not available on this device/.test(error.message)
            ? 'That offer is not available on this device.'
            : 'The purchase could not be started.',
        );
      } finally {
        inFlight.current = false;
        setBuying(false);
      }
    },
    [close, openFlyShop, reportClick],
  );

  /**
   * The grant itself is the server's decision; this only reports which button
   * was pressed. A failure leaves the popup open so the user can try again.
   */
  const runClaim = useCallback(
    async (campaignId: string, elementId?: string) => {
      reportClick(elementId);
      setBuying(true);
      try {
        const res = await fetch('/api/campaigns/claim', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'x-frogress-platform': platformHint() },
          body: JSON.stringify({ campaignId, elementId }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setPurchaseError(data.error ?? 'That reward could not be collected.');
          return;
        }
        if (!data.daily) markCampaignConverted(campaignId);
        close('click', elementId);
        void mutate(() => true, undefined, { revalidate: true });
      } catch {
        setPurchaseError('That reward could not be collected.');
      } finally {
        setBuying(false);
      }
    },
    [close, reportClick],
  );

  const runAction = useCallback(
    (
      action: CtaAction,
      options: {
        path?: string;
        packId?: string;
        productId?: string;
        elementId?: string;
        campaignId: string;
      },
    ) => {
      switch (action) {
        case 'open_calendar': setIntegration('calendar'); break;
        case 'open_apple_calendar': setIntegration('apple'); break;
        case 'open_google_calendar': setIntegration('google'); break;
        case 'open_claude': setIntegration('claude'); break;
        case 'open_fly_shop':
          openFlyShop(undefined, options.packId || undefined);
          break;
        case 'open_wardrobe':
          openWardrobe();
          break;
        case 'open_premium':
          setPremiumModalOpen(true, `campaign:${options.campaignId}`);
          break;
        case 'buy_pack':
          void runDirectPurchase('pack', options);
          break;
        case 'buy_product':
          void runDirectPurchase('product', options);
          break;
        case 'claim_reward':
          void runClaim(options.campaignId, options.elementId);
          break;
        case 'navigate':
          if (options.path) router.push(options.path);
          break;
        default:
          break;
      }
    },
    [openFlyShop, openWardrobe, router, runClaim, runDirectPurchase, setPremiumModalOpen],
  );

  const simulate = useCallback((campaign: CampaignPayload, action: CtaAction) => {
    if (!campaign.testPreview) return false;
    if (action === 'dismiss') close('expire');
    else setPurchaseError('Preview · ' + CTA_LABELS[action]);
    return true;
  }, [close]);

  const runCta = useCallback(() => {
    const campaign = useCampaignStore.getState().active;
    if (!campaign || simulate(campaign, campaign.cta.action)) return;
    hapticTick();
    // A purchase or a claim closes itself once it has actually succeeded, so
    // closing here would hide the popup behind a sheet the user may cancel.
    if (!DEFERS_CLOSE.includes(campaign.cta.action)) close('click');
    runAction(campaign.cta.action, {
      path: campaign.cta.path,
      packId: campaign.offer.packId,
      productId: campaign.cta.productId || campaign.offer.productId,
      campaignId: campaign.id,
    });
  }, [close, runAction, simulate]);

  /**
   * A button drawn on the artwork behaves like any other button, and reports
   * itself by id so the admin can see which one on the popup was pressed.
   */
  const runElement = useCallback(
    (element: CampaignElement) => {
      const campaign = useCampaignStore.getState().active;
      if (!campaign) return;
      hapticTick();
      const action = element.action ?? 'dismiss';
      if (simulate(campaign, action)) return;
      if (action === 'dismiss') {
        close('dismiss', element.id);
        return;
      }
      if (!DEFERS_CLOSE.includes(action)) close('click', element.id);
      runAction(action, {
        path: element.path || campaign.cta.path,
        packId: element.packId || campaign.offer.packId,
        productId: element.productId || campaign.offer.productId,
        elementId: element.id,
        campaignId: campaign.id,
      });
    },
    [close, runAction, simulate],
  );

  /**
   * A button drawn in Rive behaves exactly like a button drawn in the app:
   * it reports what it did and, unless the admin says otherwise, closes.
   * Unmapped signals are ignored — a file is free to fire whatever it likes
   * for its own animation states.
   */
  const runSignal = useCallback(
    (signal: RiveSignal) => {
      const campaign = useCampaignStore.getState().active;
      if (!campaign) return;

      const resolved = resolveRiveSignal(campaign, signal);
      if (!resolved || simulate(campaign, resolved.action)) return;

      hapticTick();
      const elementId = riveButtonElementId(resolved.button.signal);
      if (resolved.closes && !DEFERS_CLOSE.includes(resolved.action)) close('click', elementId);
      runAction(resolved.action, {
        path: resolved.path,
        packId: resolved.packId,
        productId: resolved.productId,
        elementId,
        campaignId: campaign.id,
      });
    },
    [close, runAction, simulate],
  );

  if (admin || !uid) return null;
  if (integration) return <IntegrationSheet target={integration} close={() => setIntegration(null)} />;
  if (!active) {
    const has = (event: string) => data?.campaigns.some((c) => c.triggers.some((t) => t.event === event));
    return <>
      {previewId && data && <a href="/admin/popups" className="fixed left-1/2 top-16 z-[1900] -translate-x-1/2 rounded-xl bg-foreground px-4 py-3 text-sm font-bold text-background">
        {data.campaigns.length ? 'Test preview · Back to editor' : 'Test unavailable · Back to editor'}
      </a>}
      {has('trade_ready') && <TradeTrigger session={session} />}
      {data?.isPlus && has('weekly_ready') && <WeeklyTrigger uid={uid} session={session} />}
    </>;
  }

  // A tap that opened a payment sheet must not be tappable again behind it,
  // and a claim in flight must not be claimable twice.
  const dismiss = () => {
    if (buying) return;
    close('dismiss');
  };

  const status = (
    <>
      {active.testPreview && <span className="pointer-events-none fixed inset-x-0 top-12 z-[1801] mx-auto w-fit rounded-full bg-black px-3 py-1 text-xs font-bold text-white">Test preview · Actions simulated</span>}
      {buying ? (
        <div className="fixed inset-0 z-[1800] flex items-center justify-center bg-black/30">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-popover shadow-xl">
            <Loader2 className="h-5 w-5 animate-spin text-foreground" />
          </span>
        </div>
      ) : null}
      {purchaseError ? (
        <div className="pointer-events-none fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+6rem)] z-[1850] mx-auto max-w-sm rounded-2xl bg-foreground px-4 py-3 text-center text-xs font-black text-background shadow-xl">
          {purchaseError}
        </div>
      ) : null}
    </>
  );

  if (!isBlockingTemplate(active.template)) {
    return (
      <CampaignTokensContext.Provider value={tokenValues}>
        <AnimatePresence>
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'tween', duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
            className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[1400] mx-auto max-w-md"
          >
            <NudgeBannerCard
              campaign={active}
              onCta={runCta}
              onDismiss={dismiss}
              onSignal={runSignal}
            />
          </motion.div>
        </AnimatePresence>
        {status}
      </CampaignTokensContext.Provider>
    );
  }

  return (
    <CampaignTokensContext.Provider value={tokenValues}>
      <CampaignModal
        campaign={active}
        onActivate={runElement}
        onDismiss={dismiss}
        onSignal={runSignal}
      />
      {status}
    </CampaignTokensContext.Provider>
  );
}
