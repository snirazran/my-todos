'use client';

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { preload } from 'react-dom';
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { playPop, playThwip } from '@/lib/catchSounds';
import type { Sticker, StickerPin, StickerPlace } from '@/lib/friends/gifts';
import { flySticker } from '@/lib/friends/stickerFlight';
import { hapticImpact, hapticTick } from '@/lib/haptics';
import { STARTER_SKINS } from '@/lib/skins/starterSkins';
import { cn } from '@/lib/utils';
import { POP } from './MailFx';
import { PondSticker } from './PondSticker';

export type PlacedSpots = Record<StickerPlace, boolean>;

const TILT = -12;
const SPOTS = {
  home: { label: 'Home', hint: 'Just for you', done: 'It’s on your Home' },
  friends: { label: 'Friends', hint: 'Your friends see it too', done: 'It’s in your pond' },
} as const;

const HOME_ART = '/room/posters/rainy-day.webp';
const POND_ART = '/pond/pond-scene.webp';

export function preloadSpots() {
  [HOME_ART, POND_ART, ...STARTER_SKINS.slice(1).map(skin => skin.image)].forEach(src => preload(src, { as: 'image' }));
}

function HomeArt() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={HOME_ART} alt="" draggable={false} className="absolute -left-[78%] -top-[62%] w-[256%] max-w-none" />;
}

function PondArt() {
  return <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={POND_ART} alt="" draggable={false} className="absolute -left-[10%] -top-[118%] w-[122%] max-w-none" />
    {STARTER_SKINS.slice(1).map((skin, i) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img key={skin.key} src={skin.image} alt="" draggable={false} className={cn('absolute top-[8%] w-[17%]', i ? 'left-[78.5%]' : 'left-[10%]')} />
    ))}
  </>;
}

function Spot({ place, sticker, source, placed, current, busy, onToggle }: {
  place: StickerPlace; sticker: Sticker; source: RefObject<HTMLElement | null>; placed: boolean;
  current?: Sticker['id']; busy: boolean; onToggle: () => void;
}) {
  const { label, hint, done } = SPOTS[place];
  const { resolvedIndices } = useWardrobeIndices(true);
  const reduce = useReducedMotion();
  const target = useRef<HTMLSpanElement>(null);
  const [landed, setLanded] = useState(placed);
  const card = useAnimationControls();
  const frog = useAnimationControls();

  useLayoutEffect(() => {
    if (!placed) {
      setLanded(false);
      return;
    }
    const from = source.current?.getBoundingClientRect();
    if (reduce || !from || !target.current) {
      setLanded(true);
      return;
    }
    return flySticker(target.current, from, {
      tilt: TILT,
      onImpact: () => {
        setLanded(true);
        playPop(place === 'home' ? 1 : 3);
        hapticImpact();
        void card.start({ scale: [1, 0.955, 1.02, 1], transition: { duration: 0.38 } });
        void frog.start({ y: ['0%', '-17%', '0%', '-6%', '0%'], scaleY: [0.9, 1.06, 0.93, 1.02, 1], transition: { duration: 0.62, delay: 0.05 } });
      },
    });
  }, [placed, place, reduce, source, card, frog]);

  return (
    <motion.button
      type="button"
      animate={card}
      disabled={busy}
      aria-pressed={placed}
      aria-label={`Show ${sticker.name} on ${label}. ${hint}`}
      onClick={() => {
        hapticTick();
        playThwip({ duration: 0.2, reach: 0.4 });
        onToggle();
      }}
      className={cn(
        'group relative min-w-0 touch-manipulation rounded-[22px] border-[3px] bg-card pb-2.5 text-center outline-none transition-[border-color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        landed ? 'border-[#58a34f] shadow-[0_4px_0_#447d3f]' : 'border-border shadow-[0_4px_0_hsl(var(--border))] motion-safe:active:translate-y-0.5',
      )}
    >
      <span aria-hidden className="relative block aspect-[1.28] w-full">
        <span className="absolute inset-0 overflow-hidden rounded-t-[18px]">
          {place === 'home' ? <HomeArt /> : <PondArt />}
          <motion.span animate={frog} style={{ transformOrigin: '50% 100%' }}
            className={cn('absolute left-1/2 -ml-[25%] block w-1/2', place === 'home' ? 'top-[14%]' : 'top-[21%]')}>
            <span className="relative block aspect-[8/9]">
              <FrogSnapshot width="100%" height="100%" indices={resolvedIndices} visualOffsetY={0} />
            </span>
          </motion.span>
        </span>
        <span className="absolute left-[9%] top-[44%] grid aspect-square w-[31%] place-items-center">
          <AnimatePresence initial={false}>
            {placed ? (
              <motion.span key="sticker" ref={target} className="absolute inset-0 [&_svg]:size-full" initial={{ rotate: TILT }}
                exit={reduce ? { opacity: 0 } : { scale: 1.35, rotate: 18, y: -18, opacity: 0 }} transition={{ duration: 0.2 }}>
                <PondSticker id={sticker.id} size={62} />
              </motion.span>
            ) : (
              <motion.span key="empty" className="absolute inset-0 grid place-items-center rounded-full border-[2.5px] border-dashed border-white bg-[#234626]/45 text-white"
                initial={{ opacity: 0, scale: 0.6 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
                animate={reduce ? { opacity: 1, scale: 1 } : { opacity: 1, scale: [1, 1.1, 1] }}
                transition={reduce ? { duration: 0.15 } : { scale: { duration: 1.1, repeat: Infinity, repeatDelay: 1.4, delay: place === 'home' ? 0.6 : 0.8, ease: 'easeInOut' } }}>
                {current && <span className="absolute inset-0 opacity-50 [&_svg]:size-full"><PondSticker id={current} size={62} /></span>}
                <Plus className="relative size-1/2 drop-shadow" strokeWidth={3.5} />
              </motion.span>
            )}
          </AnimatePresence>
          {landed && !reduce && (
            <motion.span className="absolute inset-0 rounded-full border-4 border-white" initial={{ scale: 0.6, opacity: 0.9 }}
              animate={{ scale: 1.9, opacity: 0 }} transition={{ duration: 0.42, ease: 'easeOut' }} />
          )}
        </span>
        <AnimatePresence>
          {landed && (
            <motion.span className="absolute -right-2.5 -top-2.5 grid size-8 place-items-center rounded-full bg-[#58a34f] text-white ring-[3px] ring-card"
              initial={reduce ? { opacity: 0 } : { scale: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }}
              transition={{ ...POP, delay: reduce ? 0 : 0.08 }}>
              <Check className="size-[18px]" strokeWidth={4} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span className="mt-2 block px-1 text-[16px] font-black leading-tight text-foreground">{label}</span>
      <span aria-live="polite" className={cn('mt-0.5 block text-balance px-1.5 text-[12px] font-bold leading-tight', landed ? 'text-primary' : 'text-muted-foreground')}>
        {landed ? done : hint}
      </span>
    </motion.button>
  );
}

export function StickerSpots({ sticker, source, placed, pins, busy, onToggle }: {
  sticker: Sticker; source: RefObject<HTMLElement | null>; placed: PlacedSpots;
  pins?: Partial<Record<StickerPlace, StickerPin>>; busy: boolean; onToggle: (place: StickerPlace) => void;
}) {
  return (
    <div role="group" aria-label={`Where to show ${sticker.name}`} className="grid grid-cols-2 items-stretch gap-3">
      {(['home', 'friends'] as const).map(place => (
        <Spot key={place} place={place} sticker={sticker} source={source} placed={placed[place]}
          current={pins?.[place]?.sticker} busy={busy} onToggle={() => onToggle(place)} />
      ))}
    </div>
  );
}
