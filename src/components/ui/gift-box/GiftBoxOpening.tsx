'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/components/auth/AuthContext';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { GiftOddsSheet } from '@/components/ui/skins/GiftOddsSheet';
import { ItemDef, byId, type Rarity } from '@/lib/skins/catalog';
import {
  creditRewardedAd,
  rewardedAdsAvailable,
  rewardedAdFailureMessage,
  showRewardedAd,
  takePlusOfferAfterAd,
} from '@/lib/ads';
import { useRewardedAdPreload } from '@/hooks/useRewardedAdPreload';
import { usePlusInsteadOfAd } from '@/hooks/usePlusInsteadOfAd';
import { PlusUpgradeModal } from '@/components/ui/deferredSheets';
import { PackArt } from '@/components/ui/packs/PackArt';
import { PackOpening, type PackArrival } from '@/components/ui/packs/PackOpening';
import { packTierForColor } from '@/lib/packs/tiers';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { useRiveInteractionPause } from '@/lib/riveInteractionPause';
import { BonusHeroButton, type BonusPart, FlyGlyph, RewardCard, SkipAdsLink } from './RewardCard';
import { afterAdPlacement, skipAdsPlacement } from '@/lib/plusPaywall';
import { queueFirstGiftPaywall } from '@/lib/plus/firstGiftPaywall';
import { queuePlusPaywall } from '@/lib/plus/queuedPaywall';
import { PLUS_ENTRANCE_S, PlusBonusHeader, PlusNight, PlusScout } from '@/components/ui/win/PlusBonus';
import { WinTitle } from '@/components/ui/win/WinTitle';
import type { ItemParcel } from '@/lib/itemFlight';
import { useAutoPopupHold } from '@/lib/popupGate';
import { mutateRoomState } from '@/hooks/useFurniture';
import { cn } from '@/lib/utils';

const LEAVE_MS = 260;

/** What the server says about a reveal beyond the prize itself. */
type PrizeMeta = {
  duplicate: boolean;
  owned: number;
  fromWishlist: boolean;
  tierBumped: boolean;
};

type Prize = ItemDef & { kind?: 'item' | 'background'; imageUrl?: string };

type Round = {
  id: number;
  bonus: null | 'plus' | 'ad';
  waiting: { prize: Prize; meta: PrizeMeta | null } | null;
  before: Rarity | null;
};

export type GiftFlyBundle = {
  flies: number;
  claimId: string;
  onDoubled: (amount: number, balanceAfter: number | undefined, source: DOMRect | null) => void;
};

export default function GiftBoxOpening({
  onClose,
  onDismiss,
  onCovered,
  onLeave,
  onWin,
  giftBoxId = 'gift_box_1',
  paused = false,
  bundle,
  arrive,
}: {
  onClose: () => void;
  onDismiss?: () => void;
  onCovered?: () => void;
  onLeave?: () => void;
  onWin?: (item: ItemDef) => void;
  giftBoxId?: string;
  paused?: boolean;
  bundle?: GiftFlyBundle;
  arrive?: PackArrival;
}) {
  const { user } = useAuth();
  useAutoPopupHold('gift-opening', true);
  useRegisterOpenSheet(true);
  const router = useRouter();
  const [round, setRound] = useState<Round>({ id: 0, bonus: null, waiting: null, before: null });
  const carried = useRef<ItemParcel[]>([]);
  const [ripped, setRipped] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [failures, setFailures] = useState(0);
  const [prize, setPrize] = useState<Prize | null>(null);
  const [prizeMeta, setPrizeMeta] = useState<PrizeMeta | null>(null);
  const [bonusPrize, setBonusPrize] = useState<Prize | null>(null);
  const [bonusPrizeMeta, setBonusPrizeMeta] = useState<PrizeMeta | null>(null);
  const [doubleClaimId, setDoubleClaimId] = useState<string | null>(null);
  const [adBusy, setAdBusy] = useState(false);
  const [adError, setAdError] = useState<string | null>(null);
  const [bundleUsed, setBundleUsed] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  const [showPlusOffer, setShowPlusOffer] = useState(false);
  const [plusPlacement, setPlusPlacement] = useState('gift_double');
  const openPlusOffer = (next: string) => {
    setPlusPlacement(next);
    setShowPlusOffer(true);
  };
  const [mounted, setMounted] = useState(false);
  const [showGuestPrompt, setShowGuestPrompt] = useState(false);
  const [oddsOpen, setOddsOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    const { cover, uncover } = useRiveInteractionPause.getState();
    cover();
    return uncover;
  }, []);

  const giftToPlus = usePlusInsteadOfAd('gift_double');
  const giftAds = rewardedAdsAvailable() && !giftToPlus;
  useRewardedAdPreload('gift_double', ripped && !giftToPlus);

  const show = (next: Prize, meta: PrizeMeta | null) => {
    setPrize(next);
    setPrizeMeta(meta);
    onWin?.(next);
  };

  const startRound = (bonus: 'plus' | 'ad', next: Prize, meta: PrizeMeta | null) => {
    setPrize(null);
    setPrizeMeta(null);
    setRipped(false);
    setRound((current) => ({ id: current.id + 1, bonus, waiting: { prize: next, meta }, before: prize?.rarity ?? null }));
  };

  const handleRip = async () => {
    setOpenError(null);
    setRipped(true);
    if (round.waiting) {
      show(round.waiting.prize, round.waiting.meta);
      return;
    }
    if (!user) {
      show(byId['hat_wizard'] || byId['skin_teal'], null);
      return;
    }
    try {
      const res = await fetch('/api/skins/open-gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ giftBoxId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? `Failed to open gift (${res.status})`);
      if (!data?.prize) throw new Error('No prize returned');
      if (data.prize.kind === 'furniture' || data.bonusPrize?.kind === 'furniture') {
        void mutateRoomState();
      }
      setBonusPrize(data.bonusPrize ?? null);
      setBonusPrizeMeta(data.bonusPrizeMeta ?? null);
      setDoubleClaimId(data.doubleClaimId ?? null);
      show(data.prize, data.prizeMeta ?? null);
    } catch (err) {
      console.error(err);
      setOpenError(err instanceof Error ? err.message : 'Could not open this gift');
      setRipped(false);
      setFailures((count) => count + 1);
    }
  };

  const leave = (done: () => void) => {
    if (leaving) return;
    setLeaving(true);
    onLeave?.();
    window.setTimeout(done, LEAVE_MS);
  };

  const handleClaim = () => {
    if (!user) {
      setShowGuestPrompt(true);
      return;
    }
    if (bonusPrize) {
      setBonusPrize(null);
      setBonusPrizeMeta(null);
      startRound('plus', bonusPrize, bonusPrizeMeta);
      return;
    }
    queueFirstGiftPaywall();
    leave(onClose);
  };

  const flies = bundle && !bundleUsed ? bundle : null;

  const handleDouble = async (viaPlus = false, source: DOMRect | null = null) => {
    if (adBusy || (!doubleClaimId && !flies)) return;
    setAdBusy(true);
    setAdError(null);
    try {
      if (!viaPlus) {
        const adResult = await showRewardedAd('gift_double');
        if (adResult !== 'rewarded') {
          if (adResult === 'failed') {
            setAdError(rewardedAdFailureMessage());
          }
          return;
        }
      }
      if (!doubleClaimId && flies) {
        const res = await fetch('/api/rewards/double', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ claimId: flies.claimId }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.granted) {
          if (!viaPlus) creditRewardedAd('gift_double');
          setAdError('Could not double your flies — try again later.');
          return;
        }
        setBundleUsed(true);
        flies.onDoubled(flies.flies, data.summary?.flyBalanceAfter, source);
        if (!viaPlus && takePlusOfferAfterAd()) queuePlusPaywall(afterAdPlacement('gift_double'));
        return;
      }
      const claimId = doubleClaimId;
      const data = await fetch('/api/skins/open-gift/double', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claimId, flyClaimId: flies?.claimId }),
      }).then((res) => res.json());
      setDoubleClaimId(null);
      if (flies) setBundleUsed(true);
      if (data?.prize?.kind === 'furniture') void mutateRoomState();
      if (flies && data.flies?.fliesGranted) {
        flies.onDoubled(data.flies.fliesGranted, data.flies.flyBalanceAfter, source);
      }
      if (data.granted && data.prize) {
        startRound(viaPlus ? 'plus' : 'ad', data.prize, data.prizeMeta ?? null);
        if (!viaPlus && takePlusOfferAfterAd()) queuePlusPaywall(afterAdPlacement('gift_double'));
      } else {
        if (!viaPlus) creditRewardedAd('gift_double');
        setAdError(
          data.reason
            ? 'Could not open another gift — try again later.'
            : 'Could not open another gift — it was already claimed.',
        );
      }
    } catch (err) {
      console.error(err);
      if (!viaPlus) creditRewardedAd('gift_double');
      setAdError('Could not open another gift — try again.');
    } finally {
      setAdBusy(false);
    }
  };

  const bonusParts: BonusPart[] = [
    ...(doubleClaimId ? [{ kind: 'gift' as const, amount: 1 }] : []),
    ...(flies ? [{ kind: 'flies' as const, amount: flies.flies }] : []),
  ];

  const giftDef = byId[giftBoxId];
  const tier = packTierForColor(giftDef?.riveIndex);

  const plusRound = round.bonus === 'plus';
  const header = plusRound ? (
    <PlusBonusHeader />
  ) : round.bonus === 'ad' ? (
    <WinTitle text="One more!" rarity="legendary" shown />
  ) : null;

  if (!mounted) return null;

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[9999] overflow-hidden transition-opacity duration-[260ms] ease-out',
        leaving ? 'pointer-events-none opacity-0' : 'pointer-events-auto',
      )}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={arrive ? { duration: 0.6, ease: 'easeInOut' } : undefined}
        onAnimationComplete={() => onCovered?.()}
        className="absolute inset-0 bg-[linear-gradient(180deg,#151c2e_0%,#0f1524_52%,#0a0f1a_100%)]"
      />

      <AnimatePresence>
        <motion.div
          key={round.id}
          initial={false}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          className="absolute inset-0"
        >
          {plusRound && <PlusNight torn={!!prize} />}
          <PackOpening
            hold={plusRound ? PLUS_ENTRANCE_S : 0}
            arrive={round.id === 0 ? arrive : undefined}
            mascot={plusRound ? (torn) => <PlusScout torn={torn} /> : undefined}
            tier={tier}
            rarity={prize?.rarity ?? null}
            failures={failures}
            onRip={() => void handleRip()}
            packLabel={giftDef?.name ?? 'gift'}
            header={header}
            renderCard={(pack) => prize && (
              <div className="flex size-full items-center justify-center">
                <div className="relative flex w-full max-w-md flex-col items-center p-6">
                  {prizeMeta?.fromWishlist && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={pack.ready ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
                      className="mb-2"
                    >
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3.5 py-1.5 text-[13px] font-black tracking-wide text-slate-900 shadow-[0_3px_0_rgba(15,23,42,0.3)]">
                        ⭐ Off your wishlist
                      </span>
                    </motion.div>
                  )}
                  <RewardCard
                    prize={prize}
                    pack={pack}
                    claiming={false}
                    onClaim={handleClaim}
                    paused={paused}
                    offerEquip={!!user}
                    plusBonus={plusRound}
                    behind={round.before ?? undefined}
                    carried={carried}
                    moreToCome={!!bonusPrize}
                    bonusAfterChoice
                    spareCount={prizeMeta?.duplicate ? prizeMeta.owned : undefined}
                    bonus={
                      user && (doubleClaimId || flies)
                        ? [
                            <BonusHeroButton
                              key="hero"
                              mode={giftAds ? 'ad' : 'plus'}
                              visual={
                                doubleClaimId ? (
                                  <PackArt tier={tier} lively className="mx-auto h-full" />
                                ) : (
                                  <span className="flex h-full w-full items-end justify-center pb-1.5">
                                    <FlyGlyph />
                                  </span>
                                )
                              }
                              title={
                                flies
                                  ? doubleClaimId
                                    ? 'Double it all'
                                    : 'Double your flies'
                                  : 'Open another gift'
                              }
                              parts={flies ? bonusParts : undefined}
                              busy={adBusy}
                              busyLabel={giftAds ? 'Loading ad...' : 'Opening...'}
                              onClick={(event) => {
                                const source = event.currentTarget.getBoundingClientRect();
                                if (giftAds) void handleDouble(false, source);
                                else openPlusOffer('gift_double');
                              }}
                            />,
                            giftAds ? (
                              <SkipAdsLink
                                key="plus"
                                label="2× rewards with Plus"
                                placement="gift_double"
                                disabled={adBusy}
                                onClick={() => openPlusOffer(skipAdsPlacement('gift_double'))}
                              />
                            ) : null,
                            adError ? (
                              <p key="error" className="mb-1 text-center text-xs font-bold text-red-300">
                                {adError}
                              </p>
                            ) : null,
                          ]
                        : undefined
                    }
                  />
                </div>
              </div>
            )}
          />
        </motion.div>
      </AnimatePresence>

      {!ripped && user && (
        <button
          type="button"
          onClick={() => leave(round.waiting ? onClose : (onDismiss ?? onClose))}
          aria-label="Close"
          className="absolute z-50 rounded-full bg-white/15 p-3 text-white ring-1 ring-white/20 transition-colors hover:bg-white/25 right-[calc(env(safe-area-inset-right)+0.75rem)] top-[calc(env(safe-area-inset-top)+0.75rem)] md:right-8 md:top-8"
        >
          <X className="h-6 w-6" />
        </button>
      )}

      {!ripped && !round.waiting && (
        <button
          type="button"
          onClick={() => setOddsOpen(true)}
          aria-label="See what can be inside"
          className="absolute left-[calc(env(safe-area-inset-left)+0.75rem)] top-[calc(env(safe-area-inset-top)+0.75rem)] z-50 grid size-12 place-items-center rounded-full bg-white/15 text-[22px] font-black leading-none text-white ring-1 ring-white/20 transition-colors hover:bg-white/25 md:left-8 md:top-8"
        >
          ?
        </button>
      )}

      {openError && !ripped && (
        <p
          role="alert"
          className="pointer-events-none absolute inset-x-6 bottom-[calc(env(safe-area-inset-bottom)+2rem)] z-50 text-center text-[14px] font-bold text-red-300"
        >
          {openError}
        </p>
      )}

      <GiftOddsSheet
        open={oddsOpen}
        onClose={() => setOddsOpen(false)}
        giftId={giftBoxId}
        name={giftDef?.name ?? 'Your pack'}
        color={giftDef?.riveIndex ?? 0}
        zIndex={10050}
      />

      <PlusUpgradeModal
        open={showPlusOffer}
        placement={plusPlacement}
        onStartTrial={async () => {
          if (doubleClaimId || flies) await handleDouble(true);
        }}
        onClose={() => setShowPlusOffer(false)}
      />

      {/* --- GUEST PROMPT OVERLAY --- */}
      <AnimatePresence>
        {showGuestPrompt && (
          <div className="absolute inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-sm overflow-hidden bg-white shadow-2xl rounded-3xl dark:bg-slate-900"
            >
              <div className="relative h-32 bg-gradient-to-br from-amber-400 to-orange-500">
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-6xl animate-bounce">👑</span>
                </div>
              </div>
              <div className="p-6 text-center">
                <h3 className="mb-2 text-2xl font-black text-slate-900 dark:text-white">
                  Save Your Prize!
                </h3>
                <p className="mb-6 text-slate-500 dark:text-slate-400">
                  To add this{' '}
                  <span className="font-bold text-amber-500">
                    Legendary Wizard Hat
                  </span>{' '}
                  to your collection, you need to sign in.
                </p>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => router.push('/register')}
                    className="w-full py-3.5 text-lg font-bold text-white transition-transform rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                  >
                    Sign Up & Claim
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
