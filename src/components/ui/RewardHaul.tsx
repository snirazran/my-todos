'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Icon } from '@/components/ui/Icon';
import { PrizeArt } from '@/components/ui/plus/PrizeArt';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { RotatingRays } from '@/components/ui/gift-box/RotatingRays';
import { playBoxShake, playPop, playPurchaseFanfare } from '@/lib/catchSounds';
import { hapticCelebrate, hapticImpact, hapticTick } from '@/lib/haptics';
import type { Prize } from '@/lib/plus/rewards';
import { rarityRank, type Rarity } from '@/lib/skins/catalog';
import { FRAMED_QUERY, STAGE_BACKDROP, STAGE_WINDOW } from '@/components/ui/stageWindow';
import { cn } from '@/lib/utils';

export type HaulPrize = {
  key: string;
  prize: Prize;
  name: string;
  count: number;
  rarity: Rarity | null;
  plus: boolean;
};

export type Haul = {
  id: number;
  title: string;
  prizes: HaulPrize[];
  total: number;
  plusTotal: number;
  gifts: number;
};

const BURST_MS = 900;
const FLIGHT_MS = 580;
const STAGGER_MS = 150;
const SPREAD_MS = 2200;

const GOLD_BUTTON =
  'flex min-h-[54px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#ffda57] px-4 text-[17px] font-black text-[#402c11] shadow-[0_4px_0_#d08a16] transition-transform hover:bg-[#ffe47b] active:translate-y-[3px] active:shadow-[0_1px_0_#d08a16] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white';

function HaulTile({ entry }: { entry: HaulPrize }) {
  const { prize, name, count, rarity, plus } = entry;
  const tone = rarity && RARITY_CONFIG[rarity];
  return (
    <>
      <div
        className={cn(
          'relative aspect-square w-full rounded-[18px] border-[2.5px] p-[9%]',
          tone ? cn(tone.border, tone.bg) : 'border-[#bcd9a9] bg-[#f3faee] dark:border-[#54794c] dark:bg-[#203d29]',
        )}
      >
        {(rarity === 'epic' || rarity === 'legendary') && (
          <span
            aria-hidden
            className={cn('closet-foil absolute inset-0 overflow-hidden rounded-[15px]', rarity === 'legendary' && 'closet-foil-gold')}
          />
        )}
        <PrizeArt prize={prize} className="size-full" />
        {plus && (
          <Icon name="frogPlus" className="absolute -left-2.5 -top-3 size-9 -rotate-6 drop-shadow-[0_2px_0_rgba(0,0,0,0.25)]" />
        )}
        {count > 1 && (
          <span className="absolute -right-2 -top-2 rounded-lg bg-[#ffda57] px-1.5 py-0.5 text-[13px] font-black leading-tight tabular-nums text-[#402c11] shadow-[0_2px_0_#d08a16]">
            {prize.reward.type === 'FLIES' ? `+${count.toLocaleString('en-US')}` : `×${count}`}
          </span>
        )}
      </div>
      <span className="mt-1.5 line-clamp-2 text-balance text-center text-[11px] font-bold leading-tight min-[360px]:text-[12.5px] text-white">
        {name}
        {plus && <span className="sr-only"> from Plus</span>}
      </span>
    </>
  );
}

export function RewardHaul({
  haul,
  onClose,
  onCovered,
}: {
  haul: Haul;
  onCovered?: () => void;
  onClose: (openGifts: boolean, flySource: DOMRect | null) => void;
}) {
  const reduceMotion = useReducedMotion();
  const { prizes, total, plusTotal, gifts, title } = haul;
  const [act, setAct] = useState<'ticket' | 'flying' | 'done'>(reduceMotion ? 'done' : 'ticket');
  const [landed, setLanded] = useState(reduceMotion ? prizes.length : 0);
  const tiles = useRef<(HTMLLIElement | null)[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const flights = useRef<Animation[]>([]);
  const finished = useRef(false);
  const best = prizes.reduce((top, { rarity }) => Math.max(top, rarity ? rarityRank[rarity] : 0), 0);

  useEffect(() => {
    root.current?.focus();
  }, []);

  useEffect(() => {
    if (act !== 'ticket') return;
    hapticImpact();
    playBoxShake();
    const timer = window.setTimeout(() => setAct('flying'), BURST_MS);
    return () => window.clearTimeout(timer);
  }, [act]);

  useLayoutEffect(() => {
    if (act !== 'flying') return;
    const originX = window.innerWidth / 2;
    const originY = window.innerHeight / 2;
    const step = Math.min(STAGGER_MS, SPREAD_MS / prizes.length);
    const timers: number[] = [];
    flights.current = prizes.map((_, index) => {
      const tile = tiles.current[index]!;
      const order = prizes.length - 1 - index;
      const delay = order * step;
      const rect = tile.getBoundingClientRect();
      const dx = originX - (rect.left + rect.width / 2);
      const dy = originY - (rect.top + rect.height / 2);
      const spin = dx > 0 ? 24 : -24;
      timers.push(window.setTimeout(() => {
        setLanded((now) => Math.max(now, order + 1));
        playPop(order);
        hapticTick();
      }, delay + FLIGHT_MS * 0.8));
      return tile.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(.1) rotate(${spin}deg)`, opacity: 0, easing: 'cubic-bezier(.2,.7,.4,1)' },
          { opacity: 1, offset: 0.12 },
          { transform: `translate(${dx * 0.42}px, ${dy * 0.42 - 54}px) scale(.82) rotate(${spin * -0.4}deg)`, offset: 0.48, easing: 'cubic-bezier(.5,0,.75,.6)' },
          { transform: 'scale(1.1, .92)', offset: 0.82, easing: 'ease-out' },
          { transform: 'none', opacity: 1 },
        ],
        { duration: FLIGHT_MS, delay, fill: 'backwards' },
      );
    });
    timers.push(window.setTimeout(() => setAct('done'), (prizes.length - 1) * step + FLIGHT_MS + 120));
    return () => {
      timers.forEach(clearTimeout);
      flights.current.forEach((flight) => flight.finish());
    };
  }, [act, prizes]);

  useEffect(() => {
    if (act !== 'done' || finished.current) return;
    finished.current = true;
    setLanded(prizes.length);
    hapticCelebrate();
    playPurchaseFanfare(best);
  }, [act, best, prizes.length]);

  const waiting = prizes.slice(0, prizes.length - landed)
    .reduce((sum, { prize, count }) => sum + (prize.reward.type === 'FLIES' ? 1 : count), 0);
  const shown = total - waiting;
  const close = (openGifts: boolean) => {
    const flies = prizes.findIndex(({ prize }) => prize.reward.type === 'FLIES');
    onClose(openGifts, tiles.current[flies]?.getBoundingClientRect() ?? null);
  };
  const columns = prizes.length <= 4 ? 'w-[min(76vw,270px)] [--cols:2]'
    : prizes.length <= 9 ? 'w-[min(86vw,380px)] [--cols:3]'
    : 'w-[min(91vw,460px)] [--cols:4] sm:w-[660px] sm:[--cols:6]';

  return createPortal(
    <motion.div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={`${total} rewards collected`}
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onAnimationComplete={() => {
        if (!window.matchMedia(FRAMED_QUERY).matches) onCovered?.();
      }}
      onClick={() => { if (act !== 'done') setAct('done'); }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        if (act === 'done') close(false);
        else setAct('done');
      }}
      className={cn('fixed inset-0 z-[9999] outline-none', STAGE_BACKDROP)}
    >
      <div className={cn(STAGE_WINDOW, 'absolute inset-0 flex flex-col overflow-hidden bg-slate-950 pt-[env(safe-area-inset-top)] text-white framed:h-[min(46rem,calc(100dvh-2rem))] framed:w-[46rem]')}>
        <RotatingRays colorClass={act === 'ticket' ? 'text-amber-300/25' : 'text-amber-200/10'} masked={false} />
        <header className="relative z-10 flex shrink-0 flex-col items-center px-5 pt-5 text-center short:pt-2">
          <motion.div
            aria-hidden
            className="size-[76px] short:size-14"
            initial={reduceMotion ? false : { y: '34dvh', scale: 0.4, rotate: -30 }}
            animate={act === 'ticket'
              ? { y: '34dvh', scale: [0.4, 2.2, 2.1, 2.2, 2.1, 2.6], rotate: [-30, 0, -9, 9, -7, 0] }
              : { y: 0, scale: 1, rotate: -6 }}
            transition={act === 'ticket'
              ? { duration: BURST_MS / 1000, times: [0, 0.3, 0.5, 0.66, 0.82, 1], ease: 'easeOut' }
              : { type: 'spring', stiffness: 260, damping: 22 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/SeasonPass.svg" alt="" draggable={false} className="size-full drop-shadow-[0_6px_0_rgba(0,0,0,0.25)]" />
          </motion.div>
          <div className={cn('transition-opacity duration-200', landed === 0 && 'opacity-0')}>
            <h2 className="mt-1 text-[32px] font-black leading-tight tracking-tight tabular-nums short:text-2xl">
              {shown} {shown === 1 ? 'reward' : 'rewards'}!
            </h2>
            <p className="mt-0.5 text-[14.5px] font-bold text-amber-200">
              {plusTotal > 0 ? `${title} · ${plusTotal} from Plus` : title}
            </p>
          </div>
        </header>
        <div className="no-scrollbar relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-none px-3 pb-6 pt-6 [mask-image:linear-gradient(transparent,#000_16px,#000_calc(100%-28px),transparent)]">
          <ul className={cn('m-auto flex flex-wrap justify-center gap-x-3 gap-y-4', columns)}>
            {prizes.map((entry, index) => (
              <li
                key={entry.key}
                ref={(node) => { tiles.current[index] = node; }}
                className={cn('flex w-[calc((100%-(var(--cols)-1)*12px)/var(--cols))] flex-col items-center', act === 'ticket' && 'opacity-0')}
              >
                <HaulTile entry={entry} />
              </li>
            ))}
          </ul>
        </div>
        <footer
          inert={act !== 'done' || undefined}
          className={cn(
            'relative z-10 mx-auto w-full max-w-[420px] shrink-0 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 transition-[opacity,transform] duration-300 ease-out',
            act !== 'done' && 'translate-y-4 opacity-0',
          )}
        >
          <button type="button" className={GOLD_BUTTON} onClick={() => close(gifts > 0)}>
            {gifts > 0 ? `Open ${gifts === 1 ? 'your gift' : `${gifts} gifts`}` : 'Awesome!'}
          </button>
          {gifts > 0 && (
            <button
              type="button"
              className="mt-2 min-h-11 w-full rounded-xl text-[14.5px] font-bold text-white/80 hover:bg-white/10 hover:text-white"
              onClick={() => close(false)}
            >
              Save {gifts === 1 ? 'it' : 'them'} for later
            </button>
          )}
        </footer>
      </div>
    </motion.div>,
    document.body,
  );
}
