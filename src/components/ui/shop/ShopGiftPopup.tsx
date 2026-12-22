'use client';

import { useEffect, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { patchInventoryShopGiftClaimed } from '@/hooks/useInventory';
import { hapticCelebrate, hapticSuccess, hapticTick } from '@/lib/haptics';
import { playBoxPop, playCelebrate } from '@/lib/catchSounds';
import { whenScreenIsFree } from '@/lib/popupGate';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { CloseButton } from '@/components/ui/CloseButton';
import { FlyAmount } from '@/components/ui/FlyAmount';
import MerchantFrog, { type MerchantFrogHandle } from '@/components/ui/shop/MerchantFrog';
import { CatchPlate, ServedPlate } from '@/components/ui/shop/catch/CatchPlate';
import styles from '@/components/ui/shop/catch/CatchPlate.module.css';
import { presentFlyReward } from '@/components/ui/questRewardReveal';
import type { ShopGiftStatus } from '@/lib/economy/shopGift';
import { cn } from '@/lib/utils';

type Phase = 'hidden' | 'offer' | 'claiming' | 'served';

type Served = { amount: number; balance?: number; lucky: boolean };

const SETTLE_MS = 750;
const SERVED_MS = 2300;
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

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
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [served, setServed] = useState<Served | null>(null);
  const servedRef = useRef<Served | null>(null);
  const sellerRef = useRef<MerchantFrogHandle>(null);
  const plateRef = useRef<HTMLButtonElement | null>(null);
  const leaveTimer = useRef(0);
  const claimedRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useEffect(
    () => () => {
      window.clearTimeout(leaveTimer.current);
      if (servedRef.current) {
        presentFlyReward({ amount: servedRef.current.amount, balanceAfter: servedRef.current.balance });
      }
      if (claimedRef.current) patchInventoryShopGiftClaimed();
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus({ preventScroll: true }), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && phaseRef.current !== 'claiming') closeRef.current();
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
    window.clearTimeout(leaveTimer.current);
    const catchServed = servedRef.current;
    servedRef.current = null;
    if (catchServed) {
      presentFlyReward({
        amount: catchServed.amount,
        balanceAfter: catchServed.balance,
        source: plateRef.current?.getBoundingClientRect(),
      });
    }
    if (gift) dismissedDayKey = gift.dayKey;
    if (claimedRef.current) {
      claimedRef.current = false;
      patchInventoryShopGiftClaimed();
    }
    setNotice(null);
    setError(null);
    setPhase('hidden');
  };

  const closeRef = useRef(close);
  closeRef.current = close;

  const collect = async () => {
    if (phase !== 'offer' && phase !== 'hidden') return;
    hapticTick();
    setError(null);
    setNotice(null);
    setServed(null);
    const settled = phase === 'hidden' ? wait(SETTLE_MS) : null;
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

      await settled;
      const next = { amount: data.amount, balance: data.balance, lucky: !!data.lucky };
      servedRef.current = next;
      setServed(next);
      setPhase('served');
      playBoxPop();
      sellerRef.current?.purchase();
      if (next.lucky) {
        hapticCelebrate();
        playCelebrate();
      } else {
        hapticSuccess();
      }
      leaveTimer.current = window.setTimeout(() => closeRef.current(), SERVED_MS);
    } catch {
      setError("Couldn't collect, try again");
      setPhase('offer');
    }
  };

  useEffect(() => {
    if (claimRequest > 0) void collect();
  }, [claimRequest]);

  const firstGift = !!gift?.first;
  const claiming = phase === 'claiming';
  const sellerWidth = open || served ? Math.round(Math.min(380, window.innerWidth - 12, window.innerHeight * 0.46)) : 0;

  const title = served
    ? <FlyAmount amount={`+${served.amount}`} size={30} className="-translate-y-1" />
    : notice?.title ?? (firstGift ? 'Welcome to the shop!' : 'Today’s catch');
  const line = served
    ? served.lucky ? 'Lucky plate! Extra flies today.' : 'A fresh plate is waiting tomorrow.'
    : notice?.body ?? error ?? (firstGift ? 'Your first plate is on the house.' : 'Sir Croaksalot saved you a plate.');

  return (
    <BaseSheet
      open={open}
      onOpenChange={(open) => { if (!open && !claiming) close(); }}
      showClose={false}
      hideHandle
      className="h-[100dvh] select-none !rounded-none border-0 bg-[#fffbef] dark:bg-card sm:h-[min(720px,92dvh)] sm:max-w-[440px] sm:!rounded-[28px]"
      backdropClassName="bg-black/55"
    >
      {({ dragControls, isDesktop }) => (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="daily-catch-title"
          tabIndex={-1}
          className="flex min-h-0 flex-1 flex-col text-center outline-none"
        >
          <div
            onPointerDown={!isDesktop && !claiming ? (event) => dragControls.start(event) : undefined}
            className={cn(styles.scene, 'relative min-h-0 flex-1 touch-none overflow-hidden')}
          >
            <span className="absolute inset-x-0 bottom-[60px] flex justify-center">
              <MerchantFrog ref={sellerRef} width={sellerWidth} pokeable={false} className="shrink-0" />
            </span>
            <span aria-hidden className={styles.counter} />
            <button
              ref={plateRef}
              type="button"
              tabIndex={-1}
              aria-hidden
              disabled={phase !== 'offer' || !!notice}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => void collect()}
              style={{ width: Math.round(sellerWidth * 0.55) }}
              className="absolute bottom-2 left-1/2 -translate-x-1/2"
            >
              <ServedPlate open={phase === 'served' || (phase === 'hidden' && !!served)} gone={phase === 'hidden'} flies={served?.amount ?? 1} flySize={Math.round(sellerWidth * 0.23)} />
            </button>
          </div>
          {!claiming && <CloseButton ariaLabel={served ? 'Close' : 'Not now'} onClick={close}
            className="right-4 top-[max(1rem,env(safe-area-inset-top))] h-11 w-11 bg-popover text-foreground hover:bg-popover" />}
          <div className="relative shrink-0 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-6">
            <h2 id="daily-catch-title" className="flex h-11 items-center justify-center text-balance text-[28px] font-black leading-tight tracking-tight text-[#263e22] dark:text-foreground narrow:text-[25px]">
              {title}
              {served && <span className="sr-only"> flies</span>}
            </h2>
            <p
              role={error ? 'alert' : 'status'}
              className={cn(
                'mx-auto mt-2 max-w-[34ch] text-balance text-[15px] font-semibold leading-snug',
                error ? 'text-rose-700 dark:text-rose-300' : 'text-[#675e48] dark:text-muted-foreground',
              )}
            >
              {line}
            </p>
            <button
              type="button"
              onClick={notice || served ? close : () => void collect()}
              disabled={claiming}
              className={cn(PRIMARY_BUTTON, 'mt-5 h-[54px] text-[17px]')}
            >
              {served ? 'Yum!' : notice ? 'Got it' : claiming
                ? <LoaderCircle aria-label="Lifting the lid" className="size-5 motion-safe:animate-spin" />
                : error ? 'Try again' : 'Lift the lid'}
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
        <CatchPlate className="mt-1 w-[76px] motion-safe:transition-transform motion-safe:group-hover:-rotate-3 narrow:w-[62px]" />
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
