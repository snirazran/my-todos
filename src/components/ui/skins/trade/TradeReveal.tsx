'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Dices, Loader2, Play } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { Icon } from '@/components/ui/Icon';
import { equipReward, SkipAdsLink } from '@/components/ui/gift-box/RewardCard';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { playBoxPop, playBoxShake, playCelebrate, playEquip, playPop } from '@/lib/catchSounds';
import { canFlyToInventory, flyItemToInventory } from '@/lib/flyFlight';
import { rarityEmote } from '@/lib/frogEmotes';
import { requestFrogStamp } from '@/lib/frogStampEngine';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticSelect } from '@/lib/haptics';
import { FURNITURE_WIDE_SPOTS, type FurnitureItem } from '@/lib/room/furniture';
import { ITEM_ART } from '@/lib/skins/itemArt.generated';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { TradeFlight } from './TradeFlight';
import { PondBackdrop, SlotPad, TradeLotus } from './TradePondArt';
import { EntryArt, type Box, type TradeEntry, type TradePrize } from './tradeEntry';
import styles from './TradePond.module.css';

export type TradeSession = {
  to: Rarity;
  stage: Box;
  lotus: Box;
  slots: { entry: TradeEntry; pad: Box; item: Box }[];
};

type Phase = 'gather' | 'brew' | 'bloom';

const SETTLE_MS = 460;
const LEAP_GAP_MS = 190;
const LEAP_MS = 470;
const BREW_MS = 950;
const REBREW_MS = 1150;
const SWAP_MS = 240;
const ACTIONS_MS = 620;
const WEAR_MS = 780;
const OPENNESS: Record<Phase, number> = { gather: 0.48, brew: 0.16, bloom: 1 };

const PETALS: Record<Rarity, string[]> = {
  common: ['#ff83aa', '#ffa3be', '#ffb8cc'],
  uncommon: ['#43d3a0', '#74e6bb', '#ffb8cc'],
  rare: ['#56b6f3', '#b4e2ff', '#ffb8cc'],
  epic: ['#a68aff', '#d8caff', '#ffb8cc'],
  legendary: ['#f59f14', '#ffd564', '#ff8aac'],
};
const PETAL_COUNT: Record<Rarity, number> = { common: 22, uncommon: 28, rare: 38, epic: 54, legendary: 80 };

let petalShape: confetti.Shape | null = null;

function throwPetals(rarity: Rarity, from: DOMRect) {
  petalShape ??= confetti.shapeFromPath({ path: 'M0 10C-7 6-7-4 0-10C7-4 7 6 0 10Z' });
  void confetti({
    particleCount: PETAL_COUNT[rarity],
    spread: 110,
    startVelocity: rarity === 'legendary' ? 42 : 32,
    gravity: 0.55,
    decay: 0.92,
    ticks: 220,
    scalar: 1.5,
    shapes: [petalShape],
    colors: PETALS[rarity],
    zIndex: 10020,
    disableForReducedMotion: true,
    origin: {
      x: (from.left + from.width / 2) / window.innerWidth,
      y: (from.top + from.height * 0.55) / window.innerHeight,
    },
  });
}

const prizeLook = (prize: TradePrize, skin = 0) => ({
  skin: prize.slot === 'skin' ? prize.riveIndex : skin,
  hat: prize.slot === 'hat' ? prize.riveIndex : 0,
  body: prize.slot === 'body' ? prize.riveIndex : 0,
  hand_item: prize.slot === 'hand_item' ? prize.riveIndex : 0,
});

export type TradeReroll = { mode: 'ad' | 'plus' | 'included'; busy: boolean; onClick: () => void; onSkipAds: () => void };

export function TradeReveal({
  session,
  prize,
  furniture,
  skinIndex,
  rolling,
  golden,
  goldenStep,
  worn,
  paused,
  reroll,
  notice,
  onDone,
}: {
  session: TradeSession;
  prize: TradePrize | null;
  furniture?: FurnitureItem | null;
  skinIndex: number;
  rolling: boolean;
  golden: boolean;
  goldenStep: 1 | 2;
  worn: boolean;
  paused: boolean;
  reroll?: TradeReroll;
  notice: string | null;
  onDone: () => void;
}) {
  const reduceMotion = !!useReducedMotion();
  const [phase, setPhase] = useState<Phase>(reduceMotion ? 'brew' : 'gather');
  const [launched, setLaunched] = useState(0);
  const [landed, setLanded] = useState(0);
  const [shown, setShown] = useState<TradePrize | null>(null);
  const [dressed, setDressed] = useState<TradePrize | null>(null);
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState<'wear' | 'keep' | null>(null);
  const [home, setHome] = useState<Box | null>(null);
  const fillRef = useRef<HTMLSpanElement | null>(null);
  const lotusRef = useRef<HTMLDivElement | null>(null);
  const squashRef = useRef<HTMLSpanElement | null>(null);
  const prizeRef = useRef<HTMLSpanElement | null>(null);
  const wearRef = useRef<HTMLButtonElement | null>(null);
  const frogRef = useRef<FrogHandle | null>(null);
  const brewSince = useRef(Date.now());
  const bloomed = useRef<TradePrize | null>(null);
  const timers = useRef<number[]>([]);
  const count = session.slots.length;
  const rarity = prize?.rarity ?? session.to;

  const later = useCallback((run: () => void, delay: number) => {
    const timer = window.setTimeout(run, delay);
    timers.current.push(timer);
    return timer;
  }, []);

  useLayoutEffect(() => {
    const node = lotusRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    setHome({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
    if (reduceMotion) return;
    const { lotus, stage } = session;
    const dx = lotus.left + lotus.width / 2 - (rect.left + rect.width / 2);
    const dy = lotus.top + lotus.height / 2 - (rect.top + rect.height / 2);
    const move = node.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${lotus.width / rect.width})` },
        { transform: 'none' },
      ],
      { duration: SETTLE_MS, easing: 'cubic-bezier(0.3, 1.2, 0.4, 1)' },
    );
    const clip = `inset(${Math.max(0, stage.top)}px ${Math.max(0, window.innerWidth - stage.left - stage.width)}px ${Math.max(0, window.innerHeight - stage.top - stage.height)}px ${Math.max(0, stage.left)}px round 28px)`;
    const spread = fillRef.current?.animate(
      [{ clipPath: clip }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
      { duration: 380, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
    );
    return () => {
      move.cancel();
      spread?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const pending = session.slots.map((_, index) =>
      window.setTimeout(() => setLaunched(index + 1), SETTLE_MS - 60 + index * LEAP_GAP_MS),
    );
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, [reduceMotion, session]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const swallow = (index: number) => {
    setLanded((value) => value + 1);
    playPop(index);
    hapticImpact();
    squashRef.current?.animate(
      [
        { transform: 'none' },
        { transform: 'scale(1.09, 0.88)', offset: 0.3 },
        { transform: 'scale(0.97, 1.05)', offset: 0.65 },
        { transform: 'none' },
      ],
      { duration: 280, easing: 'ease-out' },
    );
    if (index !== count - 1) return;
    later(() => {
      brewSince.current = Date.now();
      setPhase('brew');
      playBoxShake();
    }, 160);
  };

  useEffect(() => {
    if (phase !== 'bloom' || !prize || (!rolling && prize === shown)) return;
    setReady(false);
    setLeaving(null);
    setPhase('brew');
    brewSince.current = Date.now();
    playBoxShake();
  }, [phase, prize, rolling, shown]);

  useEffect(() => {
    if (phase !== 'brew' || rolling || !prize) return;
    const again = !!bloomed.current;
    const spent = Date.now() - brewSince.current;
    const wait = reduceMotion ? SWAP_MS : again ? REBREW_MS : BREW_MS;
    const dress = window.setTimeout(() => setDressed(prize), Math.max(0, (again ? SWAP_MS : 0) - spent));
    const open = window.setTimeout(() => {
      const fresh = bloomed.current !== prize;
      bloomed.current = prize;
      setShown(prize);
      setPhase('bloom');
      if (!fresh) return;
      hapticHeavy();
      hapticCelebrate();
      playCelebrate();
      const rect = lotusRef.current?.getBoundingClientRect();
      if (rect) throwPetals(prize.rarity, rect);
      later(() => frogRef.current?.fireEmote(rarityEmote(prize.rarity)), 760);
    }, Math.max(SWAP_MS + 80, wait - spent));
    return () => {
      window.clearTimeout(dress);
      window.clearTimeout(open);
    };
  }, [phase, prize, rolling, reduceMotion, later]);

  useEffect(() => {
    if (phase !== 'bloom') return;
    const timer = window.setTimeout(() => {
      setReady(true);
      wearRef.current?.focus({ preventScroll: true });
    }, reduceMotion ? 120 : ACTIONS_MS);
    return () => window.clearTimeout(timer);
  }, [phase, reduceMotion]);

  const isFurniture = dressed?.kind === 'furniture';
  const isBackground = dressed?.kind === 'background';

  const flyToCloset = () => {
    const from = prizeRef.current?.getBoundingClientRect();
    if (!shown || !from || !canFlyToInventory()) return;
    const visual = document.createElement('div');
    const art = shown.kind === 'item' || !shown.kind ? ITEM_ART[`${shown.slot}:${shown.riveIndex}`] : shown.imageUrl;
    if (art) {
      const image = document.createElement('img');
      image.src = art;
      image.alt = '';
      image.style.cssText = `width:100%;height:100%;object-fit:${shown.kind === 'background' ? 'cover' : 'contain'};display:block`;
      visual.appendChild(image);
    } else {
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 270;
      canvas.style.cssText = 'position:absolute;left:0;top:4%;width:100%;height:112.5%;display:block';
      requestFrogStamp(canvas, prizeLook(shown));
      visual.appendChild(canvas);
    }
    flyItemToInventory({ from, visual, rarity: shown.rarity });
  };

  const finish = (choice: 'wear' | 'keep') => {
    if (leaving || !shown) return;
    setLeaving(choice);
    if (choice === 'wear') {
      hapticCelebrate();
      playEquip();
      frogRef.current?.fireEmote('celebrate');
      void equipReward(shown);
    } else {
      hapticSelect();
      flyToCloset();
    }
    later(onDone, choice === 'wear' && !reduceMotion ? WEAR_MS : 120);
  };

  const local = (box: Box): Box => ({ ...box, left: box.left - (home?.left ?? 0), top: box.top - (home?.top ?? 0) });
  const mouth = home && {
    left: home.width / 2 - 22,
    top: home.height * 0.48,
    width: 44,
    height: 44,
  };
  const blooming = phase === 'bloom';
  const actionsOn = ready && blooming && !leaving;
  const offered = useRef({ worn, reroll });
  if (actionsOn) offered.current = { worn, reroll };
  const offer = offered.current;
  const busy = !!leaving || rolling || !!reroll?.busy;
  const shownFurniture = shown?.kind === 'furniture';
  const wearLabel = shownFurniture ? 'Place it' : shown?.kind === 'background' ? 'Use it' : 'Wear it';
  const wide = !!furniture && FURNITURE_WIDE_SPOTS.has(furniture.spot);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={shown ? `You got ${shown.name}` : 'Trading'}
      data-phase={phase}
      data-rarity={rarity}
      className={styles.reveal}
      initial={reduceMotion ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >
      <span ref={fillRef} aria-hidden className={styles.fill}>
        <PondBackdrop rarity={rarity} rarities={[rarity]} />
      </span>

      <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+clamp(28px,9dvh,96px))] z-20 px-6 text-center" aria-live="polite">
        {blooming && shown && (
          <div key={shown.id} className={styles.rise}>
            <p className="text-[17px] font-black text-[color:var(--accent)]">
              {golden ? `Lucky trade! ${goldenStep} of 2` : `New ${RARITY_CONFIG[shown.rarity].label}`}
            </p>
            <h2 className="mx-auto mt-1 max-w-[14ch] text-balance text-[34px] font-black leading-[1.08] tracking-tight short:text-[28px]">
              {shown.name}
            </h2>
          </div>
        )}
      </div>

      <span aria-hidden className={styles.disc} style={{ top: 'calc(56% - 60px)' }} />

      <div
        ref={lotusRef}
        className="absolute left-1/2 top-[56%] z-10 -ml-[calc(min(320px,82vw,40dvh)/2)] -mt-[calc(min(320px,82vw,40dvh)*0.38)] w-[min(320px,82vw,40dvh)]"
      >
        <span ref={squashRef} className="block origin-[50%_78%]">
          <TradeLotus open={OPENNESS[phase]} mood={phase === 'gather' ? 'rest' : phase}>
            {mouth && session.slots.map((slot, index) =>
              index < launched && index >= landed ? (
                <TradeFlight
                  key={index}
                  entry={slot.entry}
                  from={local(slot.item)}
                  to={mouth}
                  duration={LEAP_MS}
                  lift={Math.max(130, (home?.height ?? 0) * 0.75)}
                  spin={index % 2 ? -50 : 50}
                  onLand={() => swallow(index)}
                />
              ) : null,
            )}
            {dressed && (
              <span
                ref={prizeRef}
                className={cn(
                  styles.prize,
                  isFurniture || isBackground ? 'bottom-[42%] w-[58%]' : 'bottom-[17%] w-[92%]',
                )}
              >
                <span className={styles.prizeBody}>
                  {isFurniture || isBackground ? (
                    <span className="relative block aspect-square w-full overflow-hidden rounded-full bg-white">
                      <span className={cn('absolute block', wide || isBackground ? 'inset-1.5 overflow-hidden rounded-full' : 'inset-[13%]')}>
                      <EntryArt entry={{ furniture: isFurniture ? furniture ?? undefined : undefined }} />
                      {(isBackground || !furniture) && dressed.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={dressed.imageUrl} alt="" className={cn('absolute inset-0 h-full w-full', isBackground ? 'object-cover' : 'object-contain')} />
                      )}
                      </span>
                    </span>
                  ) : (
                    <Frog
                      ref={frogRef}
                      indices={prizeLook(dressed, skinIndex)}
                      width={Math.round((home?.width ?? 300) * 0.92)}
                      height={Math.round((home?.width ?? 300) * 0.92)}
                      paused={paused}
                      visualOffsetY={0}
                    />
                  )}
                </span>
              </span>
            )}
          </TradeLotus>
        </span>
      </div>

      {!reduceMotion && session.slots.map((slot, index) => (
        <span key={index} aria-hidden>
          <span className={cn('absolute z-[5] block', styles.sink)} style={{ left: slot.pad.left, top: slot.pad.top, width: slot.pad.width }}>
            <SlotPad flipped={index % 2 === 1} />
          </span>
          {index >= launched && (
            <span
              className="absolute z-20 block"
              style={{ left: slot.item.left, top: slot.item.top, width: slot.item.width, height: slot.item.height }}
            >
              <EntryArt entry={slot.entry} />
            </span>
          )}
        </span>
      ))}

      <div
        className={cn(
          'absolute inset-x-0 bottom-0 z-20 mx-auto flex w-full max-w-[380px] flex-col gap-3 px-6 pb-[calc(env(safe-area-inset-bottom)+20px)] transition-[opacity,transform] duration-300 ease-out',
          actionsOn ? 'opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
        )}
        inert={!actionsOn}
      >
        {notice && <p role="alert" className="text-center text-[14px] font-bold">{notice}</p>}
        <button
          ref={wearRef}
          type="button"
          disabled={busy}
          onClick={() => finish(offer.worn ? 'keep' : 'wear')}
          className="h-14 w-full rounded-[18px] bg-white text-[18px] font-black text-[color:var(--button-ink)] shadow-[0_4px_0_0_rgba(0,0,0,0.24)] outline-none transition-[transform,box-shadow] focus-visible:ring-4 focus-visible:ring-white/50 active:translate-y-1 active:shadow-none"
        >
          {offer.worn ? 'Great!' : wearLabel}
        </button>
        <div className="flex gap-3">
          {offer.reroll && (
            <button
              type="button"
              disabled={busy}
              onClick={offer.reroll.onClick}
              aria-label={`Swap it for another ${shown ? RARITY_CONFIG[shown.rarity].label : ''} item. ${offer.reroll.mode === 'ad' ? 'Watch a short ad' : 'With Plus'}`}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[16px] bg-black/25 text-[16px] font-black text-white transition-transform active:scale-[0.97]"
            >
              {offer.reroll.busy ? (
                <Loader2 className="size-5 animate-spin" strokeWidth={3} />
              ) : offer.reroll.mode === 'ad' ? (
                <Play className="size-4" fill="currentColor" strokeWidth={0} />
              ) : offer.reroll.mode === 'plus' ? (
                <Icon name="frogPlus" className="size-6" />
              ) : (
                <Dices className="size-5" strokeWidth={2.75} />
              )}
              Reroll
            </button>
          )}
          {!offer.worn && (
            <button
              type="button"
              disabled={busy}
              onClick={() => finish('keep')}
              className="h-12 flex-1 rounded-[16px] bg-black/25 text-[16px] font-black text-white transition-transform active:scale-[0.97]"
            >
              Keep it
            </button>
          )}
        </div>
        {offer.reroll?.mode === 'ad' && (
          <SkipAdsLink
            label="Free rerolls with Plus"
            placement="trade_reroll"
            visible={ready}
            disabled={busy}
            onClick={offer.reroll.onSkipAds}
            className="mb-0 mt-0"
          />
        )}
      </div>
    </motion.div>
  );
}
