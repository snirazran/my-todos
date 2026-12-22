'use client';

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { preload } from 'react-dom';
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { playPop, playThwip } from '@/lib/catchSounds';
import type { Sticker, StickerPin, StickerPlace } from '@/lib/friends/gifts';
import { flySticker } from '@/lib/friends/stickerFlight';
import { hapticImpact, hapticTick } from '@/lib/haptics';
import { STARTER_SKINS } from '@/lib/skins/starterSkins';
import { cn } from '@/lib/utils';
import { POP } from './MailFx';
import styles from './Moment.module.css';
import { useMomentStage } from './MomentStage';
import { PondSticker } from './PondSticker';

const TILT = -12;
const SPOTS = {
  home: { label: 'Home', hint: 'Only you see it' },
  friends: { label: 'Friends', hint: 'Your friends see it' },
} as const;

const HOME_ART = '/room/posters/rainy-day.webp';
const POND_ART = '/pond/pond-scene.webp';

export function preloadSpots() {
  [HOME_ART, POND_ART, ...STARTER_SKINS.slice(1).map(skin => skin.image)].forEach(src => preload(src, { as: 'image' }));
}

function HomeArt() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={HOME_ART} alt="" draggable={false} className="absolute -left-[67%] -top-[21%] w-[234%] max-w-none" />;
}

function PondArt() {
  return <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={POND_ART} alt="" draggable={false} className="absolute -left-[20%] -top-[92%] w-[140%] max-w-none" />
    {STARTER_SKINS.slice(1).map((skin, i) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img key={skin.key} src={skin.image} alt="" draggable={false} className={cn('absolute top-[15%] w-[24%]', i ? 'left-[77%]' : '-left-[1%]')} />
    ))}
  </>;
}

function Spot({ place, sticker, from, placed, tilt, stuck, current, hovered, busy, onStick }: {
  place: StickerPlace; sticker: Sticker; from: RefObject<DOMRect | null>; placed: boolean; tilt: number;
  stuck: RefObject<HTMLElement | null>; current?: Sticker['id']; hovered: boolean; busy: boolean; onStick: () => void;
}) {
  const { label, hint } = SPOTS[place];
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
    stuck.current = target.current;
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
      aria-label={`Stick ${sticker.name} on ${label}. ${hint}`}
      onClick={() => {
        if (placed) return;
        hapticTick();
        playThwip({ duration: 0.2, reach: 0.4 });
        onStick();
      }}
      className="group relative w-[min(44vw,190px,23dvh)] min-w-0 touch-manipulation outline-none short:w-[min(43vw,25dvh)]"
    >
      <span className={cn('block rounded-[18px] bg-white p-2 pb-3 shadow-[0_10px_24px_rgba(3,28,26,.35)] transition-transform duration-200 ease-out group-focus-visible:ring-4 group-focus-visible:ring-[#a4dc5c]',
        !placed && 'motion-safe:group-active:scale-[.97]')}
        style={{ transform: hovered ? 'scale(1.06)' : `rotate(${tilt}deg)` }}>
        <span aria-hidden className="relative block aspect-[1/1.12] w-full">
          <span className="absolute inset-0 overflow-hidden rounded-xl bg-[#74a89b]">
            {place === 'home' ? <HomeArt /> : <PondArt />}
            <span className={cn('absolute left-1/2 block aspect-[8/9] w-[62%] -translate-x-1/2', place === 'home' ? 'top-[10%]' : 'top-[16%]')}>
              <Frog ref={frog} width="100%" height="100%" indices={resolvedIndices} visualOffsetY={0} paused={!placed || leaving} pokeable={false}
                placeholder={<span className="absolute inset-0"><FrogSnapshot width="100%" height="100%" indices={resolvedIndices} visualOffsetY={0} /></span>} />
            </span>
          </span>
          <span className="absolute left-[3%] top-[47%] grid aspect-square w-[37%] place-items-center">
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
        <span className="mt-1 block text-center text-[12.5px] font-bold leading-tight text-[#24452a]/70">{hint}</span>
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

export function StickerSpots({ sticker, from, stuck, place, pins, hovered, busy, onStick }: {
  sticker: Sticker; from: RefObject<DOMRect | null>; stuck: RefObject<HTMLElement | null>; place?: StickerPlace;
  pins?: Partial<Record<StickerPlace, StickerPin>>; hovered?: StickerPlace; busy: boolean; onStick: (place: StickerPlace) => void;
}) {
  return (
    <div role="group" aria-label={`Where to stick ${sticker.name}`} className="flex justify-center gap-3.5">
      {(['home', 'friends'] as const).map((spot, i) => (
        <Spot key={spot} place={spot} sticker={sticker} from={from} stuck={stuck} placed={place === spot} tilt={i ? 2.5 : -2.5}
          current={pins?.[spot]?.sticker} hovered={hovered === spot} busy={busy} onStick={() => onStick(spot)} />
      ))}
    </div>
  );
}
