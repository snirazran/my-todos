'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import Frog, { type FrogHandle, type WardrobeSlot } from '@/components/ui/frog';
import { RoomScene } from '@/components/room/RoomScene';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { useAutoPopupHold } from '@/lib/popupGate';
import { hapticImpact, hapticSelect, hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';
import { useWideStage } from '@/hooks/useWideStage';
import {
  ROOM_FROG_ART_BOTTOM,
  ROOM_HEIGHT,
  roomFrogBox,
  type RoomMetrics,
} from '@/lib/room/geometry';
import { findFrogTrait } from '@/lib/frogTraits';
import { cn } from '@/lib/utils';
import type { AdventureTalk as TalkData } from '@/lib/adventure/adventure';
import { TripTicket } from './TripTicket';
import {
  STORY_TRAIT_GAIN,
  findStoryEpisode,
  storyCarryLine,
  storyHelloLine,
  type StoryChoice,
} from '@/lib/adventure/story';
import { storyContinuation } from '@/lib/notifications/frogVoice';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const ROOM_SPAN = 1000;
const FROG_BASE_WIDTH = 240;
const TYPE_DELAY_MS = 260;
const TYPE_MS_PER_CHAR = 20;
const HOLD_REASON = 'adventure-talk';
const FROG_FALLBACK_MS = 1200;

type FrogLook = Partial<Record<WardrobeSlot, number>>;

function useTyped(text: string) {
  const reduceMotion = useReducedMotion();
  const [progress, setProgress] = useState({ text, count: 0 });
  const count = reduceMotion ? text.length : progress.text === text ? progress.count : 0;

  useEffect(() => {
    if (reduceMotion) return;
    const startAt = performance.now() + TYPE_DELAY_MS;
    const interval = window.setInterval(() => {
      const next = Math.floor((performance.now() - startAt) / TYPE_MS_PER_CHAR);
      if (next <= 0) return;
      setProgress(prev => prev.text === text && prev.count >= text.length
        ? prev : { text, count: Math.min(text.length, next) });
      if (next >= text.length) window.clearInterval(interval);
    }, TYPE_MS_PER_CHAR);
    return () => window.clearInterval(interval);
  }, [text, reduceMotion]);

  const finish = useCallback(() => setProgress({ text, count: text.length }), [text]);
  return { count, done: count >= text.length, finish };
}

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

function TypedText({ text, count, className }: { text: string; count: number; className?: string }) {
  return (
    <p aria-label={text} className={className}>
      <span aria-hidden>{text.slice(0, count)}</span>
      <span aria-hidden className="opacity-0">
        {text.slice(count)}
      </span>
    </p>
  );
}

function TraitGain({ who, choice }: { who: string; choice: StoryChoice }) {
  const trait = findFrogTrait(choice.trait);
  if (!trait) return null;
  const gain = STORY_TRAIT_GAIN.toFixed(1);
  return (
    <span
      role="img"
      aria-label={`${who} gained ${gain} ${trait.label}`}
      className="inline-flex items-center gap-2 rounded-full py-1.5 pl-2.5 pr-4 text-[15px] font-black leading-none text-foreground"
      style={{ backgroundColor: `${trait.tint}26`, boxShadow: `inset 0 0 0 1.5px ${trait.tint}55` }}
    >
      <span aria-hidden className="text-[19px] leading-none">
        {trait.emoji}
      </span>
      <span aria-hidden>
        <span className="tabular-nums">+{gain}</span> {trait.label}
      </span>
    </span>
  );
}

type Step = { kind: 'line'; text: string } | { kind: 'ask' } | { kind: 'result' };

export function AdventureTalk({
  frogName,
  fromPush = false,
  talk,
  tripDay,
  tickets,
  indices,
  onAnswer,
  onClose,
}: {
  frogName: string | null;
  fromPush?: boolean;
  talk: TalkData;
  tripDay: string | null;
  tickets: number;
  indices?: FrogLook;
  onAnswer: (choice: StoryChoice) => void;
  onClose: () => void;
}) {
  const wide = useWideStage();
  const reduceMotion = useReducedMotion();
  const frogRef = useRef<FrogHandle | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { entered, markEntered } = useEntrance(true);
  const closeRef = useRef(onClose);
  useLayoutEffect(() => { closeRef.current = onClose; }, [onClose]);
  useRegisterOpenSheet(true);
  useAutoPopupHold(HOLD_REASON, true);

  const episode = useMemo(() => findStoryEpisode(talk.episode), [talk.episode]);
  const steps = useMemo<Step[]>(() => {
    const carry = storyCarryLine(talk.carry);
    const lines: Step[] = fromPush ? [] : [
      {
        kind: 'line',
        text: storyHelloLine({
          day: tripDay ?? '',
          task: talk.task,
          taskKind: talk.taskKind,
          boosts: talk.boosts,
          boostMinutes: talk.boostMinutes,
        }),
      },
    ];
    if (carry) lines.push({ kind: 'line', text: carry });
    return [...lines, { kind: 'ask' }, { kind: 'result' }];
  }, [talk, tripDay, fromPush]);

  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<StoryChoice | null>(null);
  const step = steps[Math.min(index, steps.length - 1)];
  const text =
    step.kind === 'line'
      ? step.text
      : step.kind === 'ask'
        ? fromPush && episode ? storyContinuation(episode) : episode?.story ?? ''
        : picked?.reaction ?? '';
  const typed = useTyped(text);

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

  if (typeof document === 'undefined' || !episode) return null;

  const who = frogName ?? 'Your frog';

  const next = () => {
    hapticSelect();
    if (!typed.done) {
      typed.finish();
      return;
    }
    if (step.kind === 'result') {
      onClose();
      return;
    }
    setIndex((value) => Math.min(steps.length - 1, value + 1));
  };

  const pick = (choice: StoryChoice) => {
    if (picked) return;
    hapticSuccess();
    playSuccess();
    setPicked(choice);
    onAnswer(choice);
    if (!reduceMotion) frogRef.current?.fireEmote('celebrate');
    setIndex(steps.length - 1);
  };

  const reveal = (delay: number) =>
    reduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2 } }
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { delay, type: 'spring' as const, stiffness: 300, damping: 26 },
        };

  const scene = (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden',
        wide
          ? 'h-[460px] rounded-[40px] shadow-[0_18px_40px_-22px_rgba(60,35,10,0.55)]'
          : 'min-h-[calc(env(safe-area-inset-top)+13rem)] max-h-[calc(env(safe-area-inset-top)+28rem)] flex-1',
      )}
    >
      <SheetEnteredContext.Provider value={entered}>
        <TalkRoom indices={indices} frogRef={frogRef} footGap={wide ? 118 : 62} />
      </SheetEnteredContext.Provider>
    </div>
  );

  const speech = (
    <div
      onClick={typed.done ? undefined : typed.finish}
      className={cn('w-full', !typed.done && 'cursor-pointer')}
    >
      <span className="block text-[13px] font-black leading-none tracking-[0.01em] text-[#447d3f] dark:text-[#93cf8a]">
        {who}{step.kind === 'line' && (fromPush || index > 0) ? ' · I remembered what you said' : ''}
      </span>
      <TypedText
        key={`${index}-${text}`}
        text={text}
        count={typed.count}
        className={cn(
          'mt-2 text-pretty font-bold leading-snug text-foreground',
          wide ? 'text-[22px]' : 'text-[19px] short-screen:text-[17px]',
        )}
      />
    </div>
  );

  const question = step.kind === 'ask' && typed.done && (
    <div className={wide ? 'mt-6' : 'mt-4'}>
      <motion.p
        {...reveal(0)}
        id="adventure-talk-question"
        className="text-[15px] font-black text-muted-foreground"
      >
        {episode.question}
      </motion.p>
      <div
        role="group"
        aria-labelledby="adventure-talk-question"
        className="mt-2.5 flex flex-col gap-2.5"
      >
        {episode.choices.map((choice, order) => (
          <motion.div key={choice.id} {...reveal(0.06 + order * 0.06)}>
            <button
              type="button"
              onClick={() => pick(choice)}
              className="flex min-h-[58px] w-full items-center rounded-[20px] border-2 border-border/70 bg-card px-4 py-2.5 text-left text-[16px] font-black leading-snug text-foreground shadow-[0_3px_0_rgba(15,23,42,0.07)] transition-[transform,border-color,box-shadow] duration-150 ease-out hover:border-primary/40 active:translate-y-[2px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {choice.label}
            </button>
          </motion.div>
        ))}
      </div>
    </div>
  );

  const result = step.kind === 'result' && picked && typed.done && (
    <div className={cn('flex flex-col items-start', wide ? 'mt-5' : 'mt-3.5')}>
      <motion.div {...reveal(0)}>
        <TraitGain who={who} choice={picked} />
      </motion.div>
      <div className={cn('w-full', wide ? 'mt-6' : 'mt-4')}>
        <TripTicket who={who} day={tripDay} total={tickets + 1} onStamp={hapticImpact} />
      </div>
    </div>
  );

  const action = (step.kind !== 'ask' || !typed.done) && (
    <button
      type="button"
      onClick={next}
      className="flex w-full items-center justify-center rounded-2xl bg-[#447d3f] py-3.5 text-base font-black tracking-tight text-white shadow-[0_4px_0_#2c511a] transition-[transform,box-shadow] duration-150 ease-out active:translate-y-0.5 active:shadow-[0_2px_0_#2c511a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#447d3f] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {step.kind === 'result' && typed.done ? 'Done' : typed.done ? 'Next' : 'Show full text'}
    </button>
  );

  const close = (
    <button
      type="button"
      aria-label="Close"
      onClick={onClose}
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
            <div className="flex min-h-[460px] w-full max-w-[26rem] flex-col justify-self-center pt-8">
              {speech}
              {question}
              {result}
              {action && <div className="mt-8">{action}</div>}
            </div>
          </div>
          {close}
        </div>
      ) : (
        <>
          <div className="no-scrollbar relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain">
            {scene}
            <div className="relative z-10 -mt-7 shrink-0 rounded-t-[28px] bg-background px-6 pb-2 pt-6 shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] short-screen:pt-5">
              <span
                aria-hidden
                className="absolute bottom-full left-1/2 h-0 w-0 -translate-x-1/2 border-x-[11px] border-b-[10px] border-x-transparent border-b-background"
              />
              <div className="mx-auto flex min-h-[19rem] w-full max-w-sm flex-col short-screen:min-h-[17.5rem]">
                {speech}
                {question}
                {result}
              </div>
            </div>
          </div>
          <div className="relative shrink-0 px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 short-screen:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <div className="mx-auto min-h-[3.25rem] w-full max-w-sm">{action}</div>
          </div>
          {close}
        </>
      )}
    </motion.div>,
    document.body,
  );
}
