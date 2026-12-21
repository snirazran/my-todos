'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { LoaderCircle, Sparkle, X } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { patchInventoryShopGiftClaimed } from '@/hooks/useInventory';
import { hapticCelebrate, hapticSuccess, hapticTick } from '@/lib/haptics';
import { playCelebrate } from '@/lib/catchSounds';
import { whenScreenIsFree } from '@/lib/popupGate';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { presentFlyReward } from '@/components/ui/questRewardReveal';
import type { ShopGiftStatus } from '@/lib/economy/shopGift';
import { cn } from '@/lib/utils';

type Phase = 'hidden' | 'offer' | 'claiming';

type Notice = { title: string; body: string };

const REFUSALS: Record<string, Notice> = {
  claimed: {
    title: 'Already collected',
    body: "You’ve claimed today’s catch. Come back tomorrow for more.",
  },
  breaker: {
    title: 'Daily fly limit reached',
    body: "You’ve collected all your flies for today. Try again tomorrow.",
  },
};

let dismissedDayKey: string | null = null;

export function ShopGiftPopup({
  active,
  gift,
  claimRequest = 0,
}: {
  active: boolean;
  gift?: ShopGiftStatus;
  claimRequest?: number;
}) {
  const [phase, setPhase] = useState<Phase>('hidden');
  const open = phase !== 'hidden';
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const reduceMotion = useReducedMotion();
  const bucketRef = useRef<HTMLDivElement | null>(null);
  const claimedRef = useRef(false);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useEffect(
    () => () => {
      if (claimedRef.current) patchInventoryShopGiftClaimed();
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus({ preventScroll: true }), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeButtonRef.current?.click();
      if (event.key !== 'Tab') return;
      const controls = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
      if (!controls?.length) {
        event.preventDefault();
        return;
      }
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus({ preventScroll: true });
    };
  }, [open]);

  const eligible =
    active && !!gift?.available && dismissedDayKey !== gift.dayKey;

  useEffect(() => {
    if (!eligible || phase !== 'hidden') return;
    return whenScreenIsFree(() => setPhase('offer'), {
      initialDelayMs: 450,
      dropAfterMs: 20_000,
    });
  }, [eligible, phase]);

  useEffect(() => {
    if (!active && phase === 'offer') setPhase('hidden');
  }, [active, phase]);

  const close = () => {
    if (gift) dismissedDayKey = gift.dayKey;
    if (claimedRef.current) {
      claimedRef.current = false;
      patchInventoryShopGiftClaimed();
    }
    setNotice(null);
    setError(null);
    setPhase('hidden');
  };

  const collect = async () => {
    if (phase !== 'offer' && phase !== 'hidden') return;
    hapticTick();
    setError(null);
    setNotice(null);
    setPhase('claiming');
    try {
      const res = await fetch('/api/skins/shop-gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Claim failed');

      if (!data.granted) {
        patchInventoryShopGiftClaimed();
        const refusal = REFUSALS[data.reason];
        if (!refusal) {
          close();
          return;
        }
        setNotice(refusal);
        setPhase('offer');
        return;
      }
      claimedRef.current = true;

      if (data.lucky) {
        hapticCelebrate();
        playCelebrate();
      } else {
        hapticSuccess();
      }
      presentFlyReward({
        amount: data.amount,
        balanceAfter: data.balance,
        source: bucketRef.current?.getBoundingClientRect(),
      });
      close();
    } catch {
      setError("Couldn't collect, try again");
      setPhase('offer');
    }
  };

  useEffect(() => {
    if (claimRequest > 0) void collect();
  }, [claimRequest]);

  const offerAmount = gift?.amount ?? 0;
  const firstGift = !!gift?.first;
  const claiming = phase === 'claiming';

  return (
    <BaseSheet
      open={open}
      onOpenChange={(open) => { if (!open && !claiming) close(); }}
      showClose={false}
      hideHandle
      className="max-h-[92dvh] border-0 bg-[#fffbef] dark:bg-card sm:max-w-[420px]"
      backdropClassName="bg-black/55"
    >
      {({ bindScroll, dragControls, isDesktop }) => (
        <div
          ref={(el) => { dialogRef.current = el; bindScroll(el); }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="daily-catch-title"
          tabIndex={-1}
          className="min-h-0 overflow-y-auto overscroll-contain text-center outline-none"
        >
          <div
            aria-hidden
            onPointerDown={!isDesktop && !claiming ? (event) => dragControls.start(event) : undefined}
            className="relative flex h-[clamp(146px,27dvh,220px)] touch-none select-none items-end justify-center overflow-hidden bg-[#e6b071] bg-[url('/shop/shop-interior.webp?v=3')] bg-cover bg-[center_64%]"
          >
            {!isDesktop && <span className="absolute top-3 h-1.5 w-11 rounded-full bg-white/70 shadow-sm" />}
            <div ref={bucketRef} className="relative mb-3 h-[90%] aspect-square">
              <span className="absolute bottom-[3%] left-[14%] h-[10%] w-[72%] rounded-[50%] bg-[#582909]/40 blur-[4px]" />
              <motion.div
                className="relative h-full"
                initial={reduceMotion ? false : { y: -12, scale: 0.87, rotate: -6 }}
                animate={{ y: 0, scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 310, damping: 19, delay: 0.12 }}
              >
                <CatchBucket />
              </motion.div>
              <Sparkle className="absolute left-0 top-[32%] size-6 fill-amber-300 text-white" />
              <Sparkle className="absolute right-[4%] top-[13%] size-4 fill-amber-300 text-white" />
            </div>
          </div>
          <button
            type="button"
            ref={closeButtonRef}
            aria-label="Not now"
            disabled={claiming}
            onClick={close}
            className="absolute right-2 top-2 grid size-11 place-items-center rounded-full active:scale-95 disabled:invisible"
          >
            <span className="grid size-8 place-items-center rounded-full bg-[#382414]/70 text-white hover:bg-[#382414]">
              <X size={18} strokeWidth={2.75} />
            </span>
          </button>
          <div className="relative -mt-3 rounded-t-[24px] bg-[#fffbef] px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5 dark:bg-card">
            <h2 id="daily-catch-title" className="text-balance text-[28px] font-black leading-tight tracking-tight text-[#263e22] dark:text-foreground">
              {notice?.title ?? (firstGift ? 'Welcome to the shop!' : 'Today’s catch')}
            </h2>
            <p
              role={error ? 'alert' : 'status'}
              className={cn(
                'mx-auto mt-1.5 max-w-[34ch] text-balance text-sm font-medium leading-snug',
                error ? 'text-rose-700 dark:text-rose-300' : 'text-[#675e48] dark:text-muted-foreground',
              )}
            >
              {notice?.body ?? error ?? (firstGift
                ? 'Your first bucket is on the house.'
                : 'Sir Croaksalot saved these for you.')}
            </p>
            <button
              type="button"
              onClick={notice ? close : () => void collect()}
              disabled={claiming}
              className={cn(PRIMARY_BUTTON, 'mt-5 h-[52px] text-[17px]')}
            >
              {notice ? 'Got it' : claiming ? (
                <><LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" />Collecting…</>
              ) : error ? 'Try again' : `Claim ${flyLabel(offerAmount)}`}
            </button>
          </div>
        </div>
      )}
    </BaseSheet>
  );
}

function flyLabel(amount: number) {
  if (!amount) return 'free flies';
  return `${amount} free ${amount === 1 ? 'fly' : 'flies'}`;
}

function CatchBucket() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/shop/fly-pack-3.webp"
      alt=""
      draggable={false}
      className="pointer-events-none size-full object-contain"
    />
  );
}

export function ShopGiftTile({
  gift,
  onClaim,
}: {
  gift: ShopGiftStatus;
  onClaim: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClaim}
      className="group flex min-h-[84px] w-full items-center gap-3 overflow-hidden rounded-[20px] bg-[#fff4d7] pr-3.5 text-left text-[#392e16] shadow-[inset_0_-3px_0_#efdbab] motion-safe:transition-transform active:scale-[0.985] dark:bg-[#332e1e] dark:text-amber-50 dark:shadow-[inset_0_-3px_0_#554525] narrow:gap-2 narrow:pr-2.5"
    >
      <span aria-hidden className="relative flex w-[94px] shrink-0 items-center justify-center self-stretch overflow-hidden rounded-r-[50%] bg-[url('/shop/shop-interior.webp?v=3')] bg-cover bg-center narrow:w-[76px]">
        <span className="block size-20 drop-shadow-md motion-safe:transition-transform motion-safe:group-hover:-rotate-6 narrow:size-[70px]">
          <CatchBucket />
        </span>
      </span>
      <span className="min-w-0 flex-1 pb-0.5 leading-tight">
        <span className="block text-[13px] font-semibold text-[#806127] dark:text-amber-200">
          {gift.first ? 'Welcome bonus' : 'Today’s catch'}
        </span>
        <span className="mt-1 block text-[18px] font-black tracking-tight narrow:text-base">
          {flyLabel(gift.amount ?? 0)}
        </span>
      </span>
      <span className={cn(PRIMARY_BUTTON, 'mb-1 h-11 w-auto shrink-0 rounded-[14px] px-5 text-sm narrow:px-3')}>
        Claim
      </span>
    </button>
  );
}
