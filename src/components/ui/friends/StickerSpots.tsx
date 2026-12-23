'use client';

import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { preload } from 'react-dom';
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { playPop, playThwip, playTick } from '@/lib/catchSounds';
import type { Sticker, StickerPin, StickerPlace } from '@/lib/friends/gifts';
import { flySticker } from '@/lib/friends/stickerFlight';
import { hapticImpact, hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { POP } from './MailFx';
import styles from './Moment.module.css';
import { useMomentStage } from './MomentStage';
import { MY_PAD, SIGN_SRC } from './pondPads';
import { PondNeighbors } from './PondNeighbors';
import { SCENE_SRC } from './PondStage';
import { PondSticker } from './PondSticker';
import type { PlacedSpots, StuckNodes } from './useStickerPlacing';

const TILT = -12;
const SPOTS = {
  home: { label: 'Home', hint: 'Only you see it' },
  friends: { label: 'Friends', hint: 'Your friends see it' },
} as const;

const HOME_ART = '/room/posters/rainy-day.webp';

export function preloadSpots() {
  [HOME_ART, SCENE_SRC, SIGN_SRC].forEach(src => preload(src, { as: 'image' }));
}

function HomeArt({ children }: { children: ReactNode }) {
  return <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={HOME_ART} alt="" draggable={false} className="absolute -left-[67%] -top-[21%] w-[234%] max-w-none" />
    <span className="absolute left-1/2 top-[10%] block aspect-[8/9] w-[62%] -translate-x-1/2">{children}</span>
  </>;
}

function PondArt({ children }: { children: ReactNode }) {
  return (
    <span className="absolute -left-[5%] -top-[41%] block aspect-[1170/2089] w-[110%]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SCENE_SRC} alt="" draggable={false} className="absolute inset-0 size-full max-w-none" />
      <PondNeighbors />
      <span className="absolute block aspect-[8/9] -translate-x-1/2 -translate-y-full" style={{ left: MY_PAD.x + '%', top: MY_PAD.y + '%', width: MY_PAD.w * 100 + '%' }}>{children}</span>
    </span>
  );
}

function Spot({ place, sticker, from, placed, tilt, stuck, current, hovered, busy, onToggle }: {
  place: StickerPlace; sticker: Sticker; from: RefObject<DOMRect | null>; placed: boolean; tilt: number;
  stuck: RefObject<StuckNodes>; current?: Sticker['id']; hovered: boolean; busy: boolean; onToggle: () => void;
}) {
  const { label, hint } = SPOTS[place];
  const Art = place === 'home' ? HomeArt : PondArt;
  const { resolvedIndices } = useWardrobeIndices(true);
  const reduce = useReducedMotion();
  const { leaving } = useMomentStage();
  const target = useRef<HTMLSpanElement>(null);
  const frog = useRef<FrogHandle>(null);
  const [landed, setLanded] = useState(placed);
  const card = useAnimationControls();

  useLayoutEffect(() => {
    if (!placed) {
      setLanded(false);
      return;
    }
    stuck.current[place] = target.current;
    if (reduce || !from.current || !target.current) {
      setLanded(true);
      return;
    }
    return flySticker(target.current, from.current, {
      tilt: TILT,
      onImpact: () => {
        setLanded(true);
        playPop(place === 'home' ? 1 : 3);
        hapticImpact();
        frog.current?.fireEmote('love');
        void card.start({ scale: [1, 0.95, 1.02, 1], transition: { duration: 0.38 } });
      },
    });
  }, [placed, place, reduce, from, stuck, card]);

  return (
    <motion.button
      type="button"
      data-spot={place}
      animate={card}
      disabled={busy}
      aria-pressed={placed}
      aria-label={`${placed ? 'Remove' : 'Stick'} ${sticker.name} on ${label}. ${hint}`}
      onClick={() => {
        hapticTick();
        if (placed) playTick();
        else playThwip({ duration: 0.2, reach: 0.4 });
        onToggle();
      }}
      className="group relative w-[min(44cqw,190px,23cqh)] min-w-0 touch-manipulation outline-none short:w-[min(43cqw,25cqh)]"
    >
      <span className={cn('block rounded-[18px] bg-white p-2 pb-3 shadow-[0_10px_24px_rgba(3,28,26,.35)] transition-transform duration-200 ease-out group-focus-visible:ring-4 group-focus-visible:ring-[#a4dc5c]')}
        style={{ transform: hovered ? 'scale(1.06)' : `rotate(${tilt}deg)` }}>
        <span aria-hidden className="relative block aspect-[1/1.12] w-full">
          <span className="absolute inset-0 overflow-hidden rounded-xl bg-[#74a89b]">
            <Art>
              <Frog ref={frog} width="100%" height="100%" indices={resolvedIndices} visualOffsetY={0} paused={!placed || leaving} pokeable={false}
                placeholder={<span className="absolute inset-0"><FrogSnapshot width="100%" height="100%" indices={resolvedIndices} visualOffsetY={0} /></span>} />
            </Art>
          </span>
          <span className="absolute left-[2%] grid aspect-square w-[35%] place-items-center" style={{ top: place === 'home' ? '47%' : '54%' }}>
            {placed ? (
              <span ref={target} className={cn('absolute inset-0 -rotate-12 [&_svg]:size-full', leaving && 'invisible')}>
                <PondSticker id={sticker.id} size={72} />
              </span>
            ) : (
              <span className={cn(styles.enter, 'absolute inset-0 grid place-items-center rounded-full border-[3px] border-dashed border-white bg-[#234626]/50 text-white transition-transform duration-200', hovered && 'scale-125')}>
                {current && <span className="absolute inset-0 opacity-45 [&_svg]:size-full"><PondSticker id={current} size={72} /></span>}
                <Plus className="relative size-1/2 drop-shadow" strokeWidth={3.5} />
              </span>
            )}
          </span>
        </span>
        <span className="mt-2.5 block text-center text-[17px] font-black leading-none text-[#24452a]">{label}</span>
        <span className="mt-1 block text-center text-[12.5px] font-bold leading-tight text-[#24452a]/70">{landed ? 'Tap to remove' : hint}</span>
      </span>
      <AnimatePresence>
        {landed && (
          <motion.span aria-hidden className="absolute -right-2 -top-2.5 grid size-9 place-items-center rounded-full bg-[#58a34f] text-white ring-4 ring-white"
            initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={POP}>
            <Check className="size-5" strokeWidth={4} />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export function StickerSpots({ sticker, from, stuck, placed, pins, hovered, busy, onToggle }: {
  sticker: Sticker; from: RefObject<DOMRect | null>; stuck: RefObject<StuckNodes>; placed: PlacedSpots;
  pins?: Partial<Record<StickerPlace, StickerPin>>; hovered?: StickerPlace; busy: boolean; onToggle: (place: StickerPlace) => void;
}) {
  return (
    <div role="group" aria-label={`Where to stick ${sticker.name}`} className="flex justify-center gap-3.5">
      {(['home', 'friends'] as const).map((spot, i) => (
        <Spot key={spot} place={spot} sticker={sticker} from={from} stuck={stuck} placed={placed[spot]} tilt={i ? 2.5 : -2.5}
          current={pins?.[spot]?.sticker} hovered={hovered === spot} busy={busy} onToggle={() => onToggle(spot)} />
      ))}
    </div>
  );
}
