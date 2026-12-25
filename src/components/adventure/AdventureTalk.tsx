'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import Frog, { type FrogHandle, type WardrobeSlot } from '@/components/ui/frog';
import { RewardFly } from '@/components/ui/FlyAmount';
import { FlyCounter } from '@/components/ui/FlyCounter';
import { RoomScene } from '@/components/room/RoomScene';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { useAutoPopupHold } from '@/lib/popupGate';
import { flyFliesToCounter } from '@/lib/flyFlight';
import { playPop, playSuccess } from '@/lib/catchSounds';
import { hapticHeavy, hapticSelect, hapticSuccess } from '@/lib/haptics';
import { useWideStage } from '@/hooks/useWideStage';
import {
  ROOM_FROG_ART_BOTTOM,
  ROOM_HEIGHT,
  roomFrogBox,
  type RoomMetrics,
} from '@/lib/room/geometry';
import { findFrogTrait } from '@/lib/frogTraits';
import { STAGE_BACKDROP, STAGE_WINDOW } from '@/components/ui/stageWindow';
import { cn } from '@/lib/utils';
import { ticketSlots, type AdventurePayout } from '@/lib/adventure/adventure';
import { findStoryEpisode, type StoryChoice } from '@/lib/adventure/story';
import type { HomeFrame } from './homeFrame';
import { TrainMarker } from '@/components/ui/PondMeter';
import { TicketCard } from './TicketCard';
import { TicketTrade } from './TicketTrade';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const ROOM_SPAN = 1000;
const FROG_BASE_WIDTH = 240;
const REACTION_MS = 750;
const FLIES_MS = 1150;
const STAMP_MS = 420;
const GLIDE_MS = 560;
const GLIDE_DELAY_MS = 90;
const GLIDE_BACK_MS = 320;
const GLIDE_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const STILL_LINGER_MS = 320;
const FROG_LINGER_MS = 220;
const HOLD_REASON = 'adventure-talk';
const FROG_FALLBACK_MS = 1200;

type FrogLook = Partial<Record<WardrobeSlot, number>>;

function Still({ canvas }: { canvas: HTMLCanvasElement }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useLayoutEffect(() => {
    ref.current?.replaceChildren(canvas);
  }, [canvas]);
  return <span ref={ref} aria-hidden className="absolute inset-0 block" />;
}

type Glide = { element: HTMLElement; away: string };

const TalkRoom = React.memo(function TalkRoom({
  indices,
  frogRef,
  footGap,
  home,
  wide,
  glideRef,
}: {
  indices?: FrogLook;
  frogRef: React.RefObject<FrogHandle | null>;
  footGap: number;
  home: HomeFrame | null;
  wide: boolean;
  glideRef: React.RefObject<Glide | null>;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();
  const [size, setSize] = useState<{ width: number; height: number; left: number; top: number } | null>(null);
  const [roomReady, setRoomReady] = useState(false);
  const [stillGone, setStillGone] = useState(false);
  const [dressed, setDressed] = useState(false);
  const [frogLive, setFrogLive] = useState(false);
  const markRoomReady = useCallback(() => setRoomReady(true), []);
  const markDressed = useCallback(() => setDressed(true), []);

  useEffect(() => {
    const timer = window.setTimeout(markRoomReady, FROG_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [markRoomReady]);

  useEffect(() => {
    if (!roomReady) return;
    const timer = window.setTimeout(() => setStillGone(true), STILL_LINGER_MS);
    return () => window.clearTimeout(timer);
  }, [roomReady]);

  useEffect(() => {
    if (!dressed) return;
    const timer = window.setTimeout(() => setFrogLive(true), FROG_LINGER_MS);
    return () => window.clearTimeout(timer);
  }, [dressed]);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const width = box.clientWidth;
      const height = box.clientHeight;
      if (width <= 0 || height <= 0) return;
      setSize((prev) => {
        if (prev && prev.width === width && prev.height === height) return prev;
        const { left, top } = prev ?? box.getBoundingClientRect();
        return { width, height, left, top };
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const view = useMemo(() => {
    if (!size) return null;
    const scale = Math.max(size.width / ROOM_SPAN, size.height / ROOM_HEIGHT);
    const anchored = size.height - footGap - ROOM_FROG_ART_BOTTOM * scale;
    const top = Math.min(0, Math.max(size.height - ROOM_HEIGHT * scale, anchored));
    const frog = roomFrogBox(scale, top);
    const frogLeft = size.width / 2 - frog.frogWidth / 2;
    const from = home && {
      x: home.frogBox.left - size.left - frogLeft,
      y: home.frogBox.top - size.top - frog.frogTop,
      scale: home.frogBox.width / frog.frogWidth,
    };
    const near =
      !!home &&
      !!from &&
      home.frogBox.bottom > 0 &&
      home.frogBox.top < window.innerHeight &&
      (wide || Math.abs(from.y) < size.height * 0.7);
    const bleed = near && !wide ? Math.ceil(Math.abs(from.y) + size.width * 0.1) : 0;
    const metrics: RoomMetrics = {
      wide: false,
      sides: false,
      scale,
      ...frog,
      top: top + bleed,
      frogTop: frog.frogTop + bleed,
      sheetTop: size.height,
      frogScale: frog.frogWidth / FROG_BASE_WIDTH,
      bubbleTop: 0,
    };
    const roomStill =
      home?.room && home.roomBox && from
        ? {
            left: bleed + frogLeft + (home.roomBox.left - home.frogBox.left) / from.scale,
            top: metrics.frogTop + (home.roomBox.top - home.frogBox.top) / from.scale,
            width: home.roomBox.width / from.scale,
            height: home.roomBox.height / from.scale,
          }
        : null;
    return {
      metrics,
      bleed,
      roomStill,
      origin: `${bleed + frogLeft}px ${metrics.frogTop}px`,
      away: near ? `translate(${from.x}px, ${from.y}px) scale(${from.scale})` : null,
    };
  }, [size, footGap, home, wide]);

  const glided = useRef(false);
  useLayoutEffect(() => {
    if (!view || glided.current) return;
    glided.current = true;
    const element = wide ? boxRef.current?.parentElement : layerRef.current;
    if (!element || !view.away || reduceMotion) return;
    element.style.transformOrigin = view.origin;
    glideRef.current = { element, away: view.away };
    const glide = element.animate(
      [{ transform: view.away }, { transform: 'none' }],
      { duration: GLIDE_MS, delay: GLIDE_DELAY_MS, easing: GLIDE_EASE, fill: 'backwards' },
    );
    glide.finished.then(() => frogRef.current?.fireEmote('hop'), () => undefined);
  }, [view, wide, reduceMotion, glideRef, frogRef]);

  return (
    <div ref={boxRef} className="absolute inset-0 overflow-hidden bg-[#fbe3c8] dark:bg-[#2a2433]">
      {view && (
        <div ref={layerRef} className="absolute" style={{ inset: -view.bleed }}>
          <RoomScene
            metrics={view.metrics}
            onReady={markRoomReady}
            className="absolute inset-0"
          />
          {home?.room && view.roomStill && !stillGone && (
            <div className="absolute" style={view.roomStill}>
              <Still canvas={home.room} />
            </div>
          )}
          {(roomReady || home) && (
            <div
              data-room-frog
              className="pointer-events-none absolute"
              style={{
                top: view.metrics.frogTop,
                left: `calc(50% - ${view.metrics.frogWidth / 2}px)`,
                width: view.metrics.frogWidth,
                height: view.metrics.frogHeight,
              }}
            >
              <Frog
                ref={frogRef}
                width={view.metrics.frogWidth}
                height={view.metrics.frogHeight}
                visualOffsetY={0}
                indices={indices}
                onDressed={markDressed}
                arrive={home ? undefined : 'pop'}
                greet={reduceMotion || home ? null : 'hop'}
                stage
              />
              {home && !frogLive && <Still canvas={home.frog} />}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

const FLY_LINES = [
  (flies: string) => `I caught you ${flies} on the way!`,
  (flies: string) => `And ${flies} for you. Still buzzing!`,
  (flies: string) => `I saved you ${flies}. I only ate one.`,
];

type Beat = 'reaction' | 'flies' | 'card' | 'ticket';

export function AdventureTalk({
  frogName,
  episodeId,
  card,
  home = null,
  indices,
  onAnswer,
  onClose,
}: {
  frogName: string | null;
  episodeId: string;
  card: number;
  home?: HomeFrame | null;
  indices?: FrogLook;
  onAnswer: (choice: StoryChoice) => Promise<AdventurePayout | null>;
  onClose: (giftId?: string) => void;
}) {
  const wide = useWideStage();
  const reduceMotion = useReducedMotion();
  const frogRef = useRef<FrogHandle | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const counterRef = useRef<HTMLDivElement | null>(null);
  const slotsRef = useRef<HTMLDivElement | null>(null);
  const { entered, markEntered } = useEntrance(true);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const glideRef = useRef<Glide | null>(null);
  const leave = useCallback(() => {
    const glide = glideRef.current;
    if (glide) {
      const timing = { duration: GLIDE_BACK_MS, easing: GLIDE_EASE, fill: 'forwards' } as const;
      glide.element.animate([{ transform: 'none' }, { transform: glide.away }], timing);
      panelRef.current?.animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(32px)' }],
        { ...timing, duration: 200 },
      );
    }
    onClose();
  }, [onClose]);
  const closeRef = useRef(leave);
  useLayoutEffect(() => { closeRef.current = leave; }, [leave]);
  useRegisterOpenSheet(true);
  useAutoPopupHold(HOLD_REASON, true);

  const episode = useMemo(() => findStoryEpisode(episodeId), [episodeId]);
  const [picked, setPicked] = useState<StoryChoice | null>(null);
  const [payout, setPayout] = useState<AdventurePayout | null>(null);
  const [failed, setFailed] = useState(false);
  const [beat, setBeat] = useState<Beat>('reaction');
  const [fliesLanded, setFliesLanded] = useState(false);
  const [trade, setTrade] = useState<DOMRect[] | null>(null);
  const before = ticketSlots(card);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      closeRef.current();
    };
    document.body.style.overflow = 'hidden';
    rootRef.current?.focus({ preventScroll: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!episode) closeRef.current();
  }, [episode]);

  useEffect(() => {
    if (!payout || beat !== 'reaction') return;
    const timer = window.setTimeout(() => setBeat(payout.flies > 0 ? 'flies' : 'card'), REACTION_MS);
    return () => window.clearTimeout(timer);
  }, [payout, beat]);

  useEffect(() => {
    if (!payout || beat !== 'flies') return;
    const launch = window.setTimeout(() => {
      const frog = rootRef.current?.querySelector('[data-room-frog]')?.getBoundingClientRect();
      if (!frog) {
        setFliesLanded(true);
        return;
      }
      if (!reduceMotion) frogRef.current?.fireEmote('tada');
      flyFliesToCounter({
        from: new DOMRect(frog.left, frog.top + frog.height * 0.5, frog.width, frog.height * 0.25),
        to: counterRef.current,
        count: payout.flies,
        onFirstLand: () => setFliesLanded(true),
      });
    }, 220);
    const next = window.setTimeout(() => setBeat('card'), FLIES_MS);
    return () => {
      window.clearTimeout(launch);
      window.clearTimeout(next);
    };
  }, [payout, beat, reduceMotion]);

  useEffect(() => {
    if (beat !== 'card') return;
    const timer = window.setTimeout(() => setBeat('ticket'), STAMP_MS);
    return () => window.clearTimeout(timer);
  }, [beat]);

  const stamp = useCallback(() => {
    hapticHeavy();
    playPop(before);
  }, [before]);

  if (typeof document === 'undefined' || !episode) return null;

  const who = frogName ?? 'Your frog';
  const giftId = payout?.giftId ?? null;
  const settled = beat === 'ticket';
  const cardShown = settled || beat === 'card';

  const answer = (choice: StoryChoice) => {
    setFailed(false);
    onAnswer(choice).then(
      (result) => {
        if (result) setPayout(result);
        else closeRef.current();
      },
      () => setFailed(true),
    );
  };

  const pick = (choice: StoryChoice) => {
    if (picked) return;
    hapticSuccess();
    playSuccess();
    setPicked(choice);
    if (!reduceMotion) frogRef.current?.fireEmote('celebrate');
    answer(choice);
  };

  const next = () => {
    hapticSelect();
    if (failed && picked) {
      answer(picked);
      return;
    }
    if (!payout || !settled) return;
    if (giftId) {
      const slots = slotsRef.current?.querySelectorAll('[data-ticket-slot]') ?? [];
      setTrade(Array.from(slots, (slot) => slot.getBoundingClientRect()));
      return;
    }
    leave();
  };

  const skip = () => {
    if (!payout || settled) return;
    setFliesLanded(true);
    setBeat('ticket');
  };

  const rise = (shown = true, delay = 0) =>
    reduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: shown ? 1 : 0 }, transition: { duration: 0.2 } }
      : {
          initial: { opacity: 0, y: 18 },
          animate: shown ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 },
          transition: { delay, type: 'spring' as const, duration: 0.45, bounce: 0.25 },
        };

  const scene = (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden',
        wide
          ? 'h-[460px] rounded-[28px] shadow-[0_18px_40px_-22px_rgba(60,35,10,0.55)]'
          : 'min-h-[calc(env(safe-area-inset-top)+13rem)] flex-1',
      )}
    >
      <SheetEnteredContext.Provider value={entered}>
        <TalkRoom
          indices={indices}
          frogRef={frogRef}
          footGap={wide ? 118 : 62}
          home={home}
          wide={wide}
          glideRef={glideRef}
        />
      </SheetEnteredContext.Provider>
      <AnimatePresence>
        {payout && payout.flies > 0 && (
          <motion.div
            ref={counterRef}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className={cn(
              'absolute z-20 rounded-2xl shadow-[0_3px_10px_rgba(60,35,10,0.22)]',
              wide ? 'left-5 top-5' : 'left-4 top-[calc(env(safe-area-inset-top)+0.75rem)]',
            )}
          >
            <FlyCounter
              variant="mobile"
              alwaysCelebrate
              balance={fliesLanded ? payout.balance : Math.max(0, payout.balance - payout.flies)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  const story = (
    <motion.div
      key="story"
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      className="w-full"
    >
      {episode.recall && (
        <p className="mb-2.5 text-pretty text-[14px] font-bold leading-snug text-muted-foreground short-screen:mb-1.5 short-screen:text-[13px]">
          <span className="text-foreground">So far:</span> {episode.recall}
        </p>
      )}
      <h2 className={cn('text-balance font-black leading-[1.12] tracking-[-0.015em] text-foreground', wide ? 'text-[32px]' : 'text-[27px] short-screen:text-[23px]')}>
        {episode.teaser}
      </h2>
      <p className={cn('mt-2 text-pretty font-semibold leading-snug text-foreground/80', wide ? 'text-[19px]' : 'text-[17px] short-screen:text-[16px]')}>
        {episode.story}
      </p>
      <p id="adventure-talk-question" className="mt-5 text-[16px] font-black text-foreground short-screen:mt-4">
        {episode.question}
      </p>
      <div role="group" aria-labelledby="adventure-talk-question" className="mt-2.5 grid grid-cols-2 gap-3">
        {episode.choices.map((choice) => {
          const trait = findFrogTrait(choice.trait);
          return (
            <button
              key={choice.id}
              type="button"
              onClick={() => pick(choice)}
              className="talk-choice"
              style={{ '--choice': trait?.tint ?? '#447d3f' } as React.CSSProperties}
            >
              <span aria-hidden className="text-[36px] leading-none short-screen:text-[30px]">{trait?.emoji}</span>
              <span className="text-balance text-[16px] font-black leading-[1.15]">{choice.label}</span>
            </button>
          );
        })}
      </div>
    </motion.div>
  );

  const reward = picked && (
    <motion.div key="reward" onClick={skip} className="flex w-full flex-col">
      <motion.h2
        {...rise()}
        className={cn('text-balance font-black leading-[1.15] tracking-[-0.015em] text-foreground', wide ? 'text-[30px]' : 'text-[25px] short-screen:text-[22px]')}
      >
        {picked.reaction}
      </motion.h2>
      <div aria-live="polite" className="mt-2 flex min-h-14 items-center">
        {failed ? (
          <p className="text-[16px] font-bold text-foreground/80">That didn’t save. Check your connection.</p>
        ) : payout && payout.flies > 0 && beat !== 'reaction' ? (
          <motion.p {...rise()} className="flex items-center gap-1 text-[17px] font-bold leading-snug text-foreground/85">
            <RewardFly className="-ml-2" size={56} />
            {FLY_LINES[card % FLY_LINES.length](payout.flies === 1 ? '1 fly' : `${payout.flies} flies`)}
          </motion.p>
        ) : null}
      </div>
      <motion.div {...rise(cardShown)} aria-hidden={!cardShown} className="mt-2">
        <TicketCard before={before} stamped={settled} slotsRef={slotsRef} onStamp={stamp} />
      </motion.div>
    </motion.div>
  );

  const panel = (
    <>
      <span className="mb-2.5 flex items-center gap-1.5 text-[14px] font-black leading-none text-[#447d3f] dark:text-[#93cf8a]">
        <TrainMarker className="h-[18px] w-[22px] shrink-0" />
        {who} is back from the train
      </span>
      <AnimatePresence mode="popLayout" initial={false}>
        {picked ? reward : story}
      </AnimatePresence>
    </>
  );

  const action = picked && (failed || settled) && (
    <motion.button
      key={failed ? 'retry' : 'next'}
      {...rise(true, failed ? 0 : 0.4)}
      type="button"
      onClick={next}
      className={giftId ? 'talk-gold-button' : 'talk-green-button'}
    >
      {failed ? 'Try again' : giftId ? 'Trade for a gift' : 'Done'}
    </motion.button>
  );

  const close = (
    <button
      type="button"
      aria-label="Close"
      onClick={leave}
      className={cn(
        'absolute z-20 grid h-11 w-11 place-items-center rounded-full transition-[color,transform] duration-150 ease-out active:scale-95',
        wide
          ? 'right-6 top-6 bg-foreground/[0.06] text-muted-foreground hover:text-foreground'
          : 'right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] bg-black/30 text-white backdrop-blur-sm',
      )}
    >
      <X className="h-5 w-5" />
    </button>
  );

  const enter = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: wide ? 20 : 56 },
        animate: { opacity: 1, y: 0 },
        transition: { delay: wide && home ? 0.32 : 0.06, type: 'spring' as const, duration: 0.5, bounce: 0.12 },
      };

  return createPortal(
    <motion.div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`${who} is back from the trip`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.18, delay: home && !trade && !reduceMotion ? 0.2 : 0, ease: 'easeOut' } }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
      onAnimationComplete={markEntered}
      className={cn(
        'fixed inset-0 z-[10002] flex select-none flex-col overflow-clip outline-none',
        wide ? 'bg-black/60' : cn('bg-background', STAGE_BACKDROP),
      )}
    >
      {wide ? (
        <div className="no-scrollbar relative flex min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-none p-8">
          <div className="relative m-auto grid w-full max-w-[66rem] grid-cols-[1.15fr_1fr] items-center gap-12 rounded-[40px] bg-background p-6 shadow-2xl">
            {scene}
            <motion.div ref={panelRef} {...enter} className="flex min-h-[400px] w-full max-w-[26rem] flex-col justify-self-center pt-8">
              {panel}
              <div className="mt-6 min-h-[3.5rem]">{action}</div>
            </motion.div>
            {close}
          </div>
        </div>
      ) : (
        <div className={cn('no-scrollbar relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-none bg-background framed:flex-none', STAGE_WINDOW)}>
          {scene}
          <motion.div ref={panelRef} {...enter} className="relative z-10 -mt-8 shrink-0 rounded-t-[32px] bg-background px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] short-screen:pt-5">
            <span
              aria-hidden
              className="absolute bottom-full left-1/2 h-0 w-0 -translate-x-1/2 border-x-[13px] border-b-[12px] border-x-transparent border-b-background"
            />
            <div className="relative mx-auto flex min-h-[20.5rem] w-full max-w-sm flex-col short-screen:min-h-[18.5rem]">
              {panel}
              {picked && <div className="mt-auto min-h-[4.625rem] pt-5">{action}</div>}
            </div>
          </motion.div>
          {close}
        </div>
      )}
      {trade && giftId && <TicketTrade slots={trade} onOpenGift={() => onClose(giftId)} />}
    </motion.div>,
    document.body,
  );
}
