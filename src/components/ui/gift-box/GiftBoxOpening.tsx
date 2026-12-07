'use client';

import React, { useEffect, useLayoutEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/components/auth/AuthContext';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { ItemDef, byId } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import {
  creditRewardedAd,
  rewardedAdsAvailable,
  rewardedAdFailureMessage,
  showRewardedAd,
  takePlusOfferAfterAd,
} from '@/lib/ads';
import { useRewardedAdPreload } from '@/hooks/useRewardedAdPreload';
import { usePlusInsteadOfAd } from '@/hooks/usePlusInsteadOfAd';
import { PlusUpgradeModal } from '@/components/ui/PlusUpgradeModal';
import { RARITY_CONFIG } from './constants';
import { RotatingRays } from './RotatingRays';
import { GiftBox, GiftRive } from './GiftBox';
import { hapticCelebrate, hapticImpact, hapticTick } from '@/lib/haptics';
import { playBoxShake, playCelebrate } from '@/lib/catchSounds';
import { BonusHeroButton, type BonusPart, FlyGlyph, RewardCard, SkipAdsLink } from './RewardCard';
import { afterAdPlacement, skipAdsPlacement } from '@/lib/plusPaywall';
import { queueFirstGiftPaywall } from '@/lib/plus/firstGiftPaywall';
import { queuePlusPaywall } from '@/lib/plus/queuedPaywall';
import { PlusBonusTag } from '@/components/ui/plus/PlusBonusTag';
import { pickFunnySentence } from './funnySentences';
import { useAutoPopupHold } from '@/lib/popupGate';
import { mutateRoomState } from '@/hooks/useFurniture';

/** What the server says about a reveal beyond the prize itself. */
type PrizeMeta = {
  duplicate: boolean;
  owned: number;
  fromWishlist: boolean;
  tierBumped: boolean;
};

export type GiftFlyBundle = {
  flies: number;
  claimId: string;
  onDoubled: (amount: number, balanceAfter: number | undefined, source: DOMRect | null) => void;
};

export default function GiftBoxOpening({
  onClose,
  onWin,
  giftBoxId = 'gift_box_1',
  paused = false,
  bundle,
}: {
  onClose: () => void;
  onWin?: (item: ItemDef) => void;
  giftBoxId?: string;
  paused?: boolean;
  bundle?: GiftFlyBundle;
}) {
  const { user } = useAuth();
  useAutoPopupHold('gift-opening', true);
  const router = useRouter();
  const [phase, setPhase] = useState<'idle' | 'shaking' | 'revealed'>('idle');
  const [prize, setPrize] = useState<(ItemDef & { kind?: 'item' | 'background'; imageUrl?: string }) | null>(null);
  const [prizeMeta, setPrizeMeta] = useState<PrizeMeta | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [bonusPrize, setBonusPrize] = useState<(ItemDef & { kind?: 'item' | 'background'; imageUrl?: string }) | null>(null);
  const [bonusPrizeMeta, setBonusPrizeMeta] = useState<PrizeMeta | null>(null);
  const [doubleClaimId, setDoubleClaimId] = useState<string | null>(null);
  const [isBonusReveal, setIsBonusReveal] = useState(false);
  const [bonusFromPlus, setBonusFromPlus] = useState(false);
  const [revealCount, setRevealCount] = useState(0);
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
  const [loadingText, setLoadingText] = useState(
    () => pickFunnySentence(),
  );
  const [mounted, setMounted] = useState(false);
  const [showGuestPrompt, setShowGuestPrompt] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const giftToPlus = usePlusInsteadOfAd('gift_double');
  const giftAds = rewardedAdsAvailable() && !giftToPlus;
  useRewardedAdPreload('gift_double', phase !== 'idle' && !giftToPlus);

  useEffect(() => {
    if (phase === 'shaking') {
      hapticImpact();
      playBoxShake();
      const rattle = window.setInterval(() => hapticTick(), 180);
      return () => window.clearInterval(rattle);
    }
    if (phase === 'revealed') {
      hapticCelebrate();
      playCelebrate();
    }
  }, [phase]);

  // Handle opening logic
  const handleOpen = async () => {
    if (phase !== 'idle') return;
    setOpenError(null);
    setPhase('shaking');

    // Cycle funny sentences
    const interval = setInterval(() => {
      setLoadingText((previous) => pickFunnySentence(previous));
    }, 2000);

    try {
      // 1. Minimum animation time promise
      const animationPromise = new Promise((resolve) =>
        setTimeout(resolve, 1500),
      );

      // GUEST MODE: Skip API
      if (!user) {
        await animationPromise;
        // Guest always wins Wizard Hat
        const guestPrize = byId['hat_wizard'] || byId['skin_teal'];
        setPrize(guestPrize);
        if (onWin) onWin(guestPrize);
        setPhase('revealed');
        return;
      }

      // 2. API call promise
      const apiPromise = fetch('/api/skins/open-gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ giftBoxId }),
      }).then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(
            (body as { error?: string } | null)?.error ??
              `Failed to open gift (${res.status})`,
          );
        }
        return res.json();
      });

      // Wait for both
      const [_, data] = await Promise.all([animationPromise, apiPromise]);

      if (data.prize) {
        if (data.prize.kind === 'furniture' || data.bonusPrize?.kind === 'furniture') {
          void mutateRoomState();
        }
        setPrize(data.prize);
        setPrizeMeta(data.prizeMeta ?? null);
        setBonusPrize(data.bonusPrize ?? null);
        setBonusPrizeMeta(data.bonusPrizeMeta ?? null);
        setDoubleClaimId(data.doubleClaimId ?? null);
        setRevealCount(1);
        if (onWin) onWin(data.prize); // Notify parent immediately or on claim?
        setPhase('revealed');
      } else {
        throw new Error('No prize returned');
      }
    } catch (err) {
      console.error(err);
      // Vanishing on failure reads as a dead button and loses the reason;
      // the box stays put with the server's own message and can be retried.
      setOpenError(
        err instanceof Error ? err.message : 'Could not open this gift',
      );
      setPhase('idle');
    } finally {
      clearInterval(interval);
    }
  };

  const handleClaim = () => {
    if (!user) {
      setShowGuestPrompt(true);
      return;
    }
    // Premium bonus: reveal the second roll before closing.
    if (bonusPrize) {
      const next = bonusPrize;
      const nextMeta = bonusPrizeMeta;
      setBonusPrize(null);
      setBonusPrizeMeta(null);
      setBonusFromPlus(true);
      setIsBonusReveal(true);
      setRevealCount((c) => c + 1);
      setPrize(next);
      setPrizeMeta(nextMeta);
      if (onWin) onWin(next);
      return;
    }
    // Prize is already in inventory from the open-gift API call
    // Just close the modal
    queueFirstGiftPaywall();
    onClose();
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
      setDoubleClaimId(null);
      if (flies) setBundleUsed(true);
      setPhase('shaking');
      const animationPromise = new Promise((resolve) =>
        setTimeout(resolve, 1500),
      );
      const apiPromise = fetch('/api/skins/open-gift/double', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claimId, flyClaimId: flies?.claimId }),
      }).then((res) => res.json());
      const [, data] = await Promise.all([animationPromise, apiPromise]);
      if (data?.prize?.kind === 'furniture') void mutateRoomState();
      if (flies && data.flies?.fliesGranted) {
        flies.onDoubled(data.flies.fliesGranted, data.flies.flyBalanceAfter, source);
      }
      if (data.granted && data.prize) {
        setBonusFromPlus(viaPlus);
        setIsBonusReveal(true);
        setRevealCount((c) => c + 1);
        setPrize(data.prize);
        setPrizeMeta(data.prizeMeta ?? null);
        if (onWin) onWin(data.prize);
        if (!viaPlus && takePlusOfferAfterAd()) queuePlusPaywall(afterAdPlacement('gift_double'));
      } else {
        if (!viaPlus) creditRewardedAd('gift_double');
        setAdError(
          data.reason
            ? 'Could not open another gift — try again later.'
            : 'Could not open another gift — it was already claimed.',
        );
      }
      setPhase('revealed');
    } catch (err) {
      console.error(err);
      if (!viaPlus) creditRewardedAd('gift_double');
      setPhase('revealed');
      setAdError('Could not open another gift — try again.');
    } finally {
      setAdBusy(false);
    }
  };

  const autoOpenedRef = useRef(false);
  useLayoutEffect(() => {
    if (!mounted || autoOpenedRef.current) return;
    autoOpenedRef.current = true;
    void handleOpen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  const bonusParts: BonusPart[] = [
    ...(doubleClaimId ? [{ kind: 'gift' as const, amount: 1 }] : []),
    ...(flies ? [{ kind: 'flies' as const, amount: flies.flies }] : []),
  ];

  const giftDef = byId[giftBoxId];
  const giftColor = giftDef?.riveIndex ?? 0;
  const config = prize ? RARITY_CONFIG[prize.rarity] : RARITY_CONFIG.common;

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden pointer-events-auto">
      {/* Background Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={phase === 'idle' ? handleOpen : undefined}
        className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm"
      />

      {/* Dynamic God Rays for Reveal */}
      <AnimatePresence>
        {phase === 'revealed' && prize && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-0 flex items-center justify-center"
          >
            <RotatingRays colorClass={config.rays} />
            <div
              className={cn(
                'absolute inset-0 bg-radial-gradient from-transparent to-slate-950/80',
              )}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Close Button - Only for signed in users */}
      {phase === 'idle' && user && (
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute z-50 p-3 transition-all rounded-full top-[calc(env(safe-area-inset-top)+0.75rem)] right-[calc(env(safe-area-inset-right)+0.75rem)] md:top-8 md:right-8 bg-white/15 hover:bg-white/25 text-white backdrop-blur-md ring-1 ring-white/20"
        >
          <X className="w-6 h-6" />
        </button>
      )}

      {/* Main Content */}
      <div
        className={cn(
          'relative z-10 flex flex-col items-center justify-center w-full max-w-md p-6 transition-transform duration-500',
          phase !== 'revealed' && '-translate-y-20',
        )}
      >
        <AnimatePresence mode="wait">
          {/* --- GIFT PHASE --- */}
          {phase !== 'revealed' && (
            <GiftBox
              key="gift"
              phase={phase}
              onOpen={handleOpen}
              loadingText={loadingText}
              color={giftColor}
              name={giftDef?.name}
              rarity={giftDef?.rarity}
            />
          )}

          {/* --- REVEAL PHASE --- */}
          {phase === 'revealed' && prize && (
            <motion.div
              key={`card-${revealCount}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex w-full flex-col items-center"
            >
              {isBonusReveal && bonusFromPlus && (
                <motion.span
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="mb-3 inline-flex"
                >
                  <PlusBonusTag>bonus gift</PlusBonusTag>
                </motion.span>
              )}
              {isBonusReveal && !bonusFromPlus && (
                <motion.span
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3.5 py-1.5 text-[13px] font-black tracking-wide text-slate-900 shadow-[0_3px_0_rgba(15,23,42,0.3)]"
                >
                  🎁 Bonus gift!
                </motion.span>
              )}
              {prizeMeta?.fromWishlist && (
                <motion.span
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                  className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3.5 py-1.5 text-[13px] font-black tracking-wide text-slate-900 shadow-[0_3px_0_rgba(15,23,42,0.3)]"
                >
                  ⭐ Off your wishlist
                </motion.span>
              )}
              <RewardCard
                prize={prize}
                claiming={claiming}
                onClaim={handleClaim}
                paused={paused}
                offerEquip={!!user}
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
                              <GiftRive color={giftColor} className="h-full w-full" />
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
                            featured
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
            </motion.div>
          )}
        </AnimatePresence>

        {openError && phase === 'idle' && (
          <div className="mt-4 flex flex-col items-center gap-2 text-center">
            <p className="text-[13px] font-bold text-red-300">{openError}</p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-3 py-1 text-[12px] font-bold text-white/70 transition-colors hover:text-white"
            >
              Close
            </button>
          </div>
        )}
      </div>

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
