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
import { playPop } from '@/lib/catchSounds';
import { hapticHeavy, hapticSelect, hapticSuccess } from '@/lib/haptics';
import { useWideStage } from '@/hooks/useWideStage';
import {
  ROOM_FROG_ART_BOTTOM,
  ROOM_HEIGHT,
  roomFrogBox,
  type RoomMetrics,
} from '@/lib/room/geometry';
import { findFrogTrait } from '@/lib/frogTraits';
import { cn } from '@/lib/utils';
import { ticketSlots, type AdventurePayout } from '@/lib/adventure/adventure';
import { findStoryEpisode, type StoryChoice } from '@/lib/adventure/story';
import { TicketCard } from './TicketCard';
import { TicketTrade } from './TicketTrade';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const ROOM_SPAN = 1000;
const FROG_BASE_WIDTH = 240;
const REACTION_MS = 1100;
const FLIES_MS = 1500;
const HOLD_REASON = 'adventure-talk';
const FROG_FALLBACK_MS = 1200;

type FrogLook = Partial<Record<WardrobeSlot, number>>;

const TalkRoom = React.memo(function TalkRoom({
  indices,
  frogRef,
  footGap,
}: {
  indices?: FrogLook;
  frogRef: React.RefObject<FrogHandle | null>;
  footGap: number;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [roomReady, setRoomReady] = useState(false);
  const markRoomReady = useCallback(() => setRoomReady(true), []);

  useEffect(() => {
    const timer = window.setTimeout(markRoomReady, FROG_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [markRoomReady]);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const width = box.clientWidth;
      const height = box.clientHeight;
      if (width <= 0 || height <= 0) return;
      setSize((prev) =>
        prev && prev.width === width && prev.height === height ? prev : { width, height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const metrics = useMemo<RoomMetrics | null>(() => {
    if (!size) return null;
    const scale = Math.max(size.width / ROOM_SPAN, size.height / ROOM_HEIGHT);
    const anchored = size.height - footGap - ROOM_FROG_ART_BOTTOM * scale;
    const top = Math.min(0, Math.max(size.height - ROOM_HEIGHT * scale, anchored));
    const frog = roomFrogBox(scale, top);
    return {
      placement: 'closet',
      wide: false,
      sides: false,
      scale,
      top,
      sheetTop: size.height,
      ...frog,
      frogScale: frog.frogWidth / FROG_BASE_WIDTH,
      bubbleTop: 0,
    };
  }, [size, footGap]);

  return (
    <div ref={boxRef} className="absolute inset-0 overflow-hidden bg-[#fbe3c8] dark:bg-[#2a2433]">
      {metrics && (
        <>
          <RoomScene
            metrics={metrics}
            onReady={markRoomReady}
            className="absolute inset-0"
          />
          {roomReady && (
            <div
              data-room-frog
              className="pointer-events-none absolute"
              style={{
                top: metrics.frogTop,
                left: `calc(50% - ${metrics.frogWidth / 2}px)`,
                width: metrics.frogWidth,
                height: metrics.frogHeight,
              }}
            >
              <Frog
                ref={frogRef}
                width={metrics.frogWidth}
                height={metrics.frogHeight}
                visualOffsetY={0}
                indices={indices}
                arrive="pop"
                greet={reduceMotion ? null : 'hop'}
                stage
              />
            </div>
          )}
        </>
      )}
    </div>
  );
});

const FLY_LINES = [
  (flies: string) => `I caught you ${flies} on the way!`,
  (flies: string) => `And ${flies} for you. Still buzzing!`,
  (flies: string) => `I saved you ${flies}. I only ate one.`,
];

type Beat = 'reaction' | 'flies' | 'ticket';

export function AdventureTalk({
  frogName,
  episodeId,
  card,
  indices,
  onAnswer,
  onClose,
}: {
  frogName: string | null;
  episodeId: string;
  card: number;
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
  const closeRef = useRef(onClose);
  useLayoutEffect(() => { closeRef.current = onClose; }, [onClose]);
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
    const timer = window.setTimeout(() => setBeat(payout.flies > 0 ? 'flies' : 'ticket'), REACTION_MS);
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
    }, 260);
    const next = window.setTimeout(() => setBeat('ticket'), FLIES_MS);
    return () => {
      window.clearTimeout(launch);
      window.clearTimeout(next);
    };
  }, [payout, beat, reduceMotion]);

  const stamp = useCallback(() => {
    hapticHeavy();
    playPop(before);
  }, [before]);

  if (typeof document === 'undefined' || !episode) return null;

  const who = frogName ?? 'Your frog';
  const giftId = payout?.giftId ?? null;
  const settled = beat === 'ticket';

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
    if (!payout) return;
    if (!settled) {
      setFliesLanded(true);
      setBeat('ticket');
      return;
    }
    if (giftId) {
      const slots = slotsRef.current?.querySelectorAll('[data-ticket-slot]') ?? [];
      setTrade(Array.from(slots, (slot) => slot.getBoundingClientRect()));
      return;
    }
    onClose();
  };

  const rise = (delay = 0) =>
    reduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2 } }
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { delay, type: 'spring' as const, duration: 0.45, bounce: 0.2 },
        };

  const scene = (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden',
        wide
          ? 'h-[460px] rounded-[40px] shadow-[0_18px_40px_-22px_rgba(60,35,10,0.55)]'
          : 'min-h-[calc(env(safe-area-inset-top)+13rem)] flex-1',
      )}
    >
      <SheetEnteredContext.Provider value={entered}>
        <TalkRoom indices={indices} frogRef={frogRef} footGap={wide ? 118 : 62} />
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
    <motion.div key="reward" className="flex w-full flex-col">
      <motion.h2
        {...rise()}
        className={cn('text-balance font-black leading-[1.15] tracking-[-0.015em] text-foreground', wide ? 'text-[30px]' : 'text-[25px] short-screen:text-[22px]')}
      >
        {picked.reaction}
      </motion.h2>
      <div aria-live="polite" className="mt-3 flex min-h-10 items-center">
        {failed ? (
          <p className="text-[16px] font-bold text-foreground/80">That didn’t save. Check your connection.</p>
        ) : payout && payout.flies > 0 && beat !== 'reaction' ? (
          <motion.p {...rise()} className="flex items-center gap-1 text-[17px] font-bold leading-snug text-foreground/85">
            <RewardFly className="-ml-2" size={56} />
            {FLY_LINES[card % FLY_LINES.length](payout.flies === 1 ? '1 fly' : `${payout.flies} flies`)}
          </motion.p>
        ) : null}
      </div>
      <motion.div {...rise(0.08)} className="mt-3">
        <TicketCard before={before} stamped={settled} slotsRef={slotsRef} onStamp={stamp} />
      </motion.div>
    </motion.div>
  );

  const panel = (
    <>
      <span className="mb-2 block text-[14px] font-black leading-none text-[#447d3f] dark:text-[#93cf8a]">{who}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        {picked ? reward : story}
      </AnimatePresence>
    </>
  );

  const action = picked && (
    <motion.button
      key={settled && giftId ? 'trade' : 'next'}
      {...rise(settled && giftId ? 0.35 : 0)}
      type="button"
      onClick={next}
      disabled={!payout && !failed}
      className={settled && giftId ? 'talk-gold-button' : 'talk-green-button'}
    >
      {failed ? 'Try again' : settled && giftId ? 'Trade for a gift' : 'Done'}
    </motion.button>
  );

  const close = (
    <button
      type="button"
      aria-label="Close"
      onClick={() => onClose()}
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

  return createPortal(
    <motion.div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`${who} is back from the trip`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } }}
      transition={{ duration: 0.28, ease: EASE_OUT }}
      onAnimationComplete={markEntered}
      className="fixed inset-0 z-[10002] flex select-none flex-col overflow-hidden bg-background outline-none"
    >
      {wide ? (
        <div className="no-scrollbar relative flex min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-12 py-10">
          <div className="m-auto grid w-full max-w-[64rem] grid-cols-[1.15fr_1fr] items-center gap-16">
            {scene}
            <div className="flex min-h-[400px] w-full max-w-[26rem] flex-col justify-self-center pt-8">
              {panel}
              <div className="mt-6 min-h-[3.5rem]">{action}</div>
            </div>
          </div>
          {close}
        </div>
      ) : (
        <div className="no-scrollbar relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain">
          {scene}
          <div className="relative z-10 -mt-8 shrink-0 rounded-t-[32px] bg-background px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] short-screen:pt-5">
            <span
              aria-hidden
              className="absolute bottom-full left-1/2 h-0 w-0 -translate-x-1/2 border-x-[13px] border-b-[12px] border-x-transparent border-b-background"
            />
            <div className="relative mx-auto flex min-h-[20.5rem] w-full max-w-sm flex-col short-screen:min-h-[18.5rem]">
              {panel}
              {action && <div className="mt-auto pt-5">{action}</div>}
            </div>
          </div>
          {close}
        </div>
      )}
      {trade && giftId && <TicketTrade slots={trade} onOpenGift={() => onClose(giftId)} />}
    </motion.div>,
    document.body,
  );
}
