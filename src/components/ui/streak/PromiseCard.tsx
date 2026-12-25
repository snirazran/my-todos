'use client';

import React, { useEffect } from 'react';
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useReducedMotion,
} from 'framer-motion';
import { Check, Star } from 'lucide-react';
import Fly from '@/components/ui/fly';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';
import { addDaysToKey, localDayKey } from '@/hooks/useLoginStreak';
import type { LoginStreakView } from '@/lib/streak/types';

export const STAGE_EASE = [0.23, 1, 0.32, 1] as const;

export const STAGE_PRIMARY =
  'mb-[5px] flex h-14 w-full items-center justify-center gap-2 rounded-[18px] bg-[#447d3f] px-4 text-[17px] font-black text-white shadow-[0_5px_0_0_#2c511a,0_16px_20px_-12px_rgba(20,50,20,0.7)] transition-[transform,box-shadow] duration-150 ease-out focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1f3d1c] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fdf1d8] active:translate-y-1 active:shadow-[0_1px_0_0_#2c511a] disabled:translate-y-0 disabled:opacity-70 disabled:shadow-[0_5px_0_0_#2c511a] short-screen:h-[52px]';

export const STAGE_SECONDARY =
  'mb-1 flex h-12 w-full items-center justify-center gap-1.5 rounded-[18px] bg-[#fffaf0] px-4 text-[15px] font-black text-[#2c511a] shadow-[0_4px_0_0_#e6d6ae] transition-[transform,box-shadow] duration-150 ease-out focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1f3d1c] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fdf1d8] active:translate-y-[3px] active:shadow-[0_1px_0_0_#e6d6ae] disabled:translate-y-0 disabled:opacity-60 disabled:shadow-[0_4px_0_0_#e6d6ae]';

export const STAGE_QUIET =
  'min-h-11 self-center rounded-lg px-3 text-[14.5px] font-extrabold text-[#1f3d1c] underline decoration-[#1f3d1c]/35 underline-offset-4 transition-opacity focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1f3d1c] active:opacity-70 disabled:opacity-50 dark:text-[#f1f7ec] dark:decoration-white/40 dark:focus-visible:ring-white';

export const STAGE_CLOSE =
  'grid h-11 w-11 place-items-center rounded-full bg-[#fffaf0] text-[#1f3d1c] shadow-[0_3px_0_0_#e6d6ae] transition-transform duration-150 ease-out focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#1f3d1c] active:scale-95';

export const BOARD_HEIGHT = 'h-[17.5rem] [@media(max-height:700px)]:h-[15.75rem]';

const NUMBER_WORDS = [
  'Zero',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
];

export function numberWord(n: number) {
  return NUMBER_WORDS[n] ?? String(n);
}

export function dayCount(n: number) {
  return n === 1 ? '1 day' : `${n} days`;
}

export function formatDayFromToday(offset: number, weekday = true) {
  const end = new Date(`${addDaysToKey(localDayKey(), offset)}T12:00:00`);
  return end.toLocaleDateString('en-US', {
    weekday: weekday ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
  });
}

export type CardSlot = {
  key: string;
  kind:
    | 'promise'
    | 'promiseOpen'
    | 'stamp'
    | 'open'
    | 'today'
    | 'past'
    | 'gift'
    | 'giftGhost'
    | 'lily'
    | 'hole';
  label?: string;
  fresh?: boolean;
  won?: boolean;
  flies?: boolean;
  badge?: 'lily' | 'hole';
  freshBadge?: boolean;
};

export function promiseSlots({
  days,
  progress,
  promise = 'made',
  freshDay = 0,
  fliesOnly = false,
  badge,
}: {
  days: number;
  progress: number;
  promise?: 'made' | 'open' | 'fresh';
  freshDay?: number;
  fliesOnly?: boolean;
  badge?: { slot: number; kind: 'lily' | 'hole'; fresh?: boolean };
}): CardSlot[] {
  const filled = Math.max(0, Math.min(days, progress));
  const slots: CardSlot[] = [
    {
      key: 'promise',
      kind: promise === 'open' ? 'promiseOpen' : 'promise',
      fresh: promise === 'fresh',
    },
  ];
  for (let day = 1; day <= days; day++) {
    const stamped = day <= filled;
    if (day === days) {
      slots.push({
        key: 'gift',
        kind: 'gift',
        won: stamped,
        flies: fliesOnly,
        fresh: stamped && freshDay === day,
      });
    } else if (stamped) {
      slots.push({
        key: `day-${day}`,
        kind: 'stamp',
        label: String(day),
        fresh: freshDay === day,
      });
    } else {
      slots.push({ key: `day-${day}`, kind: 'open', label: String(day) });
    }
  }
  if (badge) {
    const index = Math.max(0, Math.min(slots.length - 2, badge.slot));
    slots[index] = {
      ...slots[index],
      badge: badge.kind,
      freshBadge: badge.fresh,
    };
  }
  return slots;
}

export function weekStartKey(dayKey: string) {
  return addDaysToKey(dayKey, -new Date(`${dayKey}T12:00:00`).getDay());
}

export function viewRun(view: LoginStreakView) {
  const covered = new Set([...view.shieldedDayKeys, ...view.protectedDayKeys]);
  let runStart: string | null = null;
  if (view.count > 0 && view.lastDayKey) {
    let cursor = view.lastDayKey;
    let remaining = view.count;
    for (let i = view.count + covered.size; i > 0; i--) {
      if (!covered.has(cursor)) remaining -= 1;
      if (remaining <= 0) break;
      cursor = addDaysToKey(cursor, -1);
    }
    runStart = cursor;
  }
  return {
    isCovered: (dayKey: string) => covered.has(dayKey),
    isLit: (dayKey: string) =>
      !!runStart &&
      dayKey >= runStart &&
      dayKey <= view.lastDayKey &&
      !covered.has(dayKey),
  };
}

export function weekSlots({
  start,
  today = localDayKey(),
  isLit,
  isCovered,
  missedDayKey,
  freshToday = false,
  freshCoverKey,
}: {
  start: string;
  today?: string;
  isLit: (dayKey: string) => boolean;
  isCovered: (dayKey: string) => boolean;
  missedDayKey?: string | null;
  freshToday?: boolean;
  freshCoverKey?: string | null;
}): CardSlot[] {
  const slots: CardSlot[] = Array.from({ length: 7 }, (_, i) => {
    const dayKey = addDaysToKey(start, i);
    const label = new Date(`${dayKey}T12:00:00`).toLocaleDateString('en-US', {
      weekday: 'narrow',
    });
    if (missedDayKey && dayKey === missedDayKey) {
      return { key: dayKey, kind: 'hole', label };
    }
    if (isCovered(dayKey)) {
      return {
        key: dayKey,
        kind: 'lily',
        label,
        fresh: freshCoverKey === dayKey,
      };
    }
    if (isLit(dayKey)) {
      return {
        key: dayKey,
        kind: 'stamp',
        label,
        fresh: freshToday && dayKey === today,
      };
    }
    if (dayKey === today) return { key: dayKey, kind: 'today', label };
    if (dayKey > today) return { key: dayKey, kind: 'open', label };
    return { key: dayKey, kind: 'past', label };
  });
  slots.push({ key: 'gift', kind: 'giftGhost' });
  return slots;
}

const STAMP_TILT = [-8, -5, 6];

function gridClass(cells: number) {
  if (cells <= 6) return 'grid-cols-[repeat(3,minmax(0,64px))] justify-center gap-[9px] [@media(max-height:700px)]:grid-cols-[repeat(3,minmax(0,52px))]';
  if (cells <= 8) return 'grid-cols-4 gap-[9px] [@media(max-height:700px)]:mx-auto [@media(max-height:700px)]:max-w-[236px] [@media(max-height:700px)]:gap-2';
  if (cells <= 15) return 'mx-auto max-w-[264px] grid-cols-5 gap-2 short-screen:max-w-[250px] short-screen:gap-1.5 [@media(max-height:700px)]:max-w-none [@media(max-height:700px)]:grid-cols-8 [@media(max-height:700px)]:gap-1';
  return 'grid-cols-7 gap-1.5';
}

function SlotMark({
  slot,
  index,
  play,
  tiny,
}: {
  slot: CardSlot;
  index: number;
  play: boolean;
  tiny: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const tilt = STAMP_TILT[index % STAMP_TILT.length];
  const inked = slot.kind === 'stamp' || slot.kind === 'promise';
  const landing = !!slot.fresh && !play;
  const stampHidden = reduceMotion
    ? { opacity: 0, scale: 1, rotate: tilt }
    : { opacity: 0, scale: 1.9, rotate: -22 };
  const stampShown = { opacity: 1, scale: 1, rotate: tilt };
  const stickerHidden = reduceMotion
    ? { opacity: 0, x: 0, y: 0, scale: 1, rotate: -12 }
    : { opacity: 0, x: 30, y: -26, scale: 1.3, rotate: 24 };
  const stickerShown = { opacity: 1, x: 0, y: 0, scale: 1, rotate: -12 };

  return (
    <span
      className={cn(
        'relative grid aspect-square place-items-center rounded-full font-black tabular-nums',
        tiny ? 'text-[10px]' : 'text-[17px]',
        (slot.kind === 'open' || slot.kind === 'past') &&
          'border-[3px] border-dashed border-[#dccb9e] text-[#7a6734]',
        slot.kind === 'past' && 'border-[#e7dcc0]',
        (slot.kind === 'today' || slot.kind === 'promiseOpen') &&
          'border-[3px] border-dashed border-[#447d3f] text-[#2c511a]',
        inked && 'border-[3px] border-dashed border-[#447d3f] text-[#2c511a]',
        slot.kind === 'gift' && 'border-[3px] border-[#f2c75c] bg-[#fff3d6]',
        slot.kind === 'giftGhost' && 'border-[3px] border-dashed border-[#f2c75c]',
        slot.kind === 'hole' && 'border-[3px] border-dashed border-[#e98a3c] bg-[#fff1df]',
      )}
    >
      {slot.kind === 'past' ? (
        <span className="h-1.5 w-1.5 rounded-full bg-[#cdbf9a]" />
      ) : slot.kind === 'promiseOpen' || slot.kind === 'promise' ? (
        <Star className="h-[48%] w-[48%] fill-current" />
      ) : slot.kind === 'gift' && slot.flies ? (
        <Fly size={tiny ? 24 : 48} interactive={false} oversample={1.5} paused={!!reduceMotion} alwaysPlay />
      ) : slot.kind === 'gift' || slot.kind === 'giftGhost' ? (
        <motion.img
          src="/packs/pack-simple-holo.webp"
          alt=""
          draggable={false}
          initial={false}
          animate={
            slot.won && !landing && !reduceMotion
              ? { scale: [1, 1.3, 1.16, 1.2], rotate: [0, -8, 6, 0] }
              : { scale: slot.won && !landing ? 1.2 : 1, rotate: 0 }
          }
          transition={{ duration: 0.6, ease: STAGE_EASE, delay: slot.fresh ? 0.3 : 0 }}
          className={cn('absolute h-[74%] w-auto drop-shadow-[0_1px_1.5px_rgba(58,46,92,0.45)]', slot.kind === 'giftGhost' && 'opacity-60')}
        />
      ) : slot.kind === 'hole' ? (
        <Icon
          name="lilyPad"
          className="h-[64%] w-[64%] -rotate-12 opacity-40 motion-safe:animate-pulse"
        />
      ) : slot.kind === 'lily' ? (
        <motion.span
          initial={slot.fresh ? stickerHidden : false}
          animate={landing ? stickerHidden : stickerShown}
          transition={{ duration: 0.44, ease: STAGE_EASE }}
          className="absolute inset-[-4%] grid place-items-center drop-shadow-[0_3px_2px_rgba(60,40,10,0.28)]"
        >
          <Icon name="lilyPad" className="h-full w-full" />
        </motion.span>
      ) : (
        slot.label
      )}

      {inked && (
        <motion.span
          initial={slot.fresh ? stampHidden : false}
          animate={landing ? stampHidden : stampShown}
          transition={{ duration: 0.36, ease: STAGE_EASE }}
          className={cn(
            'absolute inset-[-3px] grid place-items-center rounded-full text-white',
            slot.kind === 'promise'
              ? 'bg-[#e9a52b] shadow-[inset_0_-4px_0_0_#b3760c]'
              : 'bg-[#447d3f] shadow-[inset_0_-4px_0_0_#2c511a]',
          )}
        >
          {slot.kind === 'promise' ? (
            <Star className="h-[50%] w-[50%] fill-current" />
          ) : (
            <Check className="h-[52%] w-[52%]" strokeWidth={3.6} />
          )}
        </motion.span>
      )}

      {slot.badge === 'lily' && (
        <motion.span
          initial={slot.freshBadge ? stickerHidden : false}
          animate={slot.freshBadge && !play ? stickerHidden : stickerShown}
          transition={{ duration: 0.44, ease: STAGE_EASE }}
          className="absolute -bottom-[16%] -right-[26%] z-10 h-[66%] w-[66%] drop-shadow-[0_3px_2px_rgba(60,40,10,0.32)]"
        >
          <Icon name="lilyPad" className="h-full w-full" />
        </motion.span>
      )}
      {slot.badge === 'hole' && (
        <span className="absolute -bottom-[16%] -right-[26%] z-10 grid h-[66%] w-[66%] place-items-center rounded-full border-[3px] border-dashed border-[#e98a3c] bg-[#fff1df]">
          <Icon
            name="lilyPad"
            className="h-[70%] w-[70%] -rotate-12 opacity-40 motion-safe:animate-pulse"
          />
        </span>
      )}
    </span>
  );
}

function TickerNumber({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  return (
    <span className="relative inline-grid h-[52px] overflow-hidden align-bottom">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          initial={reduceMotion ? { opacity: 0 } : { y: '100%' }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { y: '-100%' }}
          transition={{ duration: 0.3, ease: STAGE_EASE }}
          className="col-start-1 row-start-1 block font-display text-[56px] leading-[58px] tabular-nums text-[#447d3f]"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function PromiseCard({
  count,
  label = 'day streak',
  lilyPads = 0,
  title,
  foot,
  slots,
  slotsLabel,
  play = true,
  thud = 0,
  className,
}: {
  count: number | null;
  label?: string;
  lilyPads?: number;
  title: string;
  foot?: string;
  slots: CardSlot[];
  slotsLabel: string;
  play?: boolean;
  thud?: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const controls = useAnimationControls();
  useEffect(() => {
    if (thud <= 0 || reduceMotion) return;
    void controls.start({
      y: [0, 4, 0],
      scale: [1, 0.99, 1],
      transition: { duration: 0.24, ease: 'easeOut', delay: 0.16 },
    });
  }, [thud, reduceMotion, controls]);

  return (
    <motion.div
      animate={controls}
      style={{ rotate: -1.5 }}
      className={cn(
        'relative flex w-full flex-col rounded-[20px] bg-[#fffaf0] px-4 pb-3.5 pt-4 text-[#1f3d1c] short-screen:pb-3 short-screen:pt-3 shadow-[0_2px_0_0_#e9dcbc,0_14px_18px_-12px_rgba(70,40,10,0.6)] dark:brightness-[0.94]',
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute left-1/2 top-[-8px] h-[18px] w-[18px] -translate-x-1/2 rounded-full bg-[#ef7f77] shadow-[inset_-3px_-3px_0_0_rgba(150,40,40,0.3),0_3px_3px_0_rgba(60,30,10,0.35)]"
      />
      <div className="flex items-end justify-between gap-3">
        <p className="flex min-w-0 items-end">
          {count !== null && <TickerNumber value={count} />}
          <span
            className={cn(
              'relative -top-2 text-[15px] font-extrabold',
              count !== null && 'ml-2',
            )}
          >
            {label}
          </span>
        </p>
        {lilyPads > 0 && (
          <span
            role="img"
            aria-label={`${lilyPads} Lily ${lilyPads === 1 ? 'Pad' : 'Pads'} held`}
            className="relative -top-2 flex shrink-0 items-center gap-1 text-[15px] font-black tabular-nums"
          >
            <Icon name="lilyPad" className="h-7 w-7" />
            {lilyPads}
          </span>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 border-t-2 border-dashed border-[#e6d6ae] pt-2 text-[13px] font-extrabold text-[#7a6734]">
        <span className="truncate">{title}</span>
        {foot && <span className="shrink-0">{foot}</span>}
      </div>
      <div
        role="img"
        aria-label={slotsLabel}
        className={cn('my-auto grid w-full pt-3 short-screen:pt-2.5', gridClass(slots.length))}
      >
        {slots.map((slot, index) => (
          <SlotMark
            key={slot.key}
            slot={slot}
            index={index}
            play={play}
            tiny={slots.length > 15}
          />
        ))}
      </div>
    </motion.div>
  );
}

function TrailPip({ kind, fresh, play }: { kind: 'star' | 'day' | 'last'; fresh: boolean | null; play: boolean }) {
  const reduceMotion = useReducedMotion();
  const filled = fresh !== null;
  const hidden = reduceMotion ? { opacity: 0, scale: 1 } : { opacity: 0, scale: 2 };
  return (
    <span
      className={cn(
        'relative grid aspect-square min-w-0 max-w-[22px] flex-1 place-items-center rounded-full border-2 border-dashed',
        kind === 'star' ? 'border-[#447d3f]' : kind === 'last' ? 'border-[#e0a52f] bg-[#fff3d6]' : 'border-[#dccb9e]',
      )}
    >
      {kind === 'star' && !filled && <Star className="h-[56%] w-[56%] fill-[#447d3f] text-[#447d3f]" />}
      {filled && (
        <motion.span
          initial={fresh ? hidden : false}
          animate={fresh && !play ? hidden : { opacity: 1, scale: 1 }}
          transition={{ duration: 0.34, ease: STAGE_EASE }}
          className={cn(
            'absolute inset-[-2px] grid place-items-center rounded-full text-white',
            kind === 'star' || kind === 'last' ? 'bg-[#e9a52b]' : 'bg-[#447d3f]',
          )}
        >
          {kind === 'star' ? (
            <Star className="h-[56%] w-[56%] fill-current" />
          ) : (
            <Check className="h-[60%] w-[60%]" strokeWidth={4} />
          )}
        </motion.span>
      )}
    </span>
  );
}

export function TrailCard({
  count,
  label,
  foot,
  days,
  progress,
  promised,
  freshPromise = false,
  freshDays = false,
  play = true,
  thud = 0,
}: {
  count: number;
  label: string;
  foot: React.ReactNode;
  days: number;
  progress: number;
  promised: boolean;
  freshPromise?: boolean;
  freshDays?: boolean;
  play?: boolean;
  thud?: number;
}) {
  const reduceMotion = useReducedMotion();
  const controls = useAnimationControls();
  useEffect(() => {
    if (thud <= 0 || reduceMotion) return;
    void controls.start({
      y: [0, 4, 0],
      scale: [1, 0.99, 1],
      transition: { duration: 0.24, ease: 'easeOut', delay: 0.16 },
    });
  }, [thud, reduceMotion, controls]);

  return (
    <motion.div
      animate={controls}
      style={{ rotate: -1.5 }}
      className="relative w-full shrink-0 rounded-[20px] bg-[#fffaf0] px-4 pb-3 pt-3 text-[#1f3d1c] shadow-[0_2px_0_0_#e9dcbc,0_14px_18px_-12px_rgba(70,40,10,0.6)] dark:brightness-[0.94]"
    >
      <span
        aria-hidden
        className="absolute left-1/2 top-[-8px] h-[18px] w-[18px] -translate-x-1/2 rounded-full bg-[#ef7f77] shadow-[inset_-3px_-3px_0_0_rgba(150,40,40,0.3),0_3px_3px_0_rgba(60,30,10,0.35)]"
      />
      <div className="flex items-end justify-between gap-3">
        <p className="flex min-w-0 items-end">
          <TickerNumber value={count} />
          <span className="relative -top-2 ml-2 whitespace-nowrap text-[15px] font-extrabold">{label}</span>
        </p>
        <span className="relative -top-2 shrink-0 text-[13px] font-extrabold tabular-nums text-[#7a6734]">
          {foot}
        </span>
      </div>
      <div
        role="img"
        aria-label={`${progress} of ${days} days stamped`}
        className="mt-1.5 flex h-[22px] items-center gap-[3px]"
      >
        <TrailPip key="star" kind="star" fresh={promised ? freshPromise : null} play={play} />
        {Array.from({ length: days }, (_, index) => (
          <TrailPip
            key={index}
            kind={index === days - 1 ? 'last' : 'day'}
            fresh={index < progress ? freshDays : null}
            play={play}
          />
        ))}
      </div>
    </motion.div>
  );
}

export function InkStamp({
  children,
  tone = 'green',
}: {
  children: React.ReactNode;
  tone?: 'green' | 'gold';
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.span
      initial={reduceMotion ? { opacity: 0, rotate: -7 } : { opacity: 0, scale: 2.1, rotate: -16 }}
      animate={{ opacity: 1, scale: 1, rotate: -7 }}
      transition={{ duration: 0.34, ease: STAGE_EASE }}
      className={cn(
        'relative top-1 inline-block rounded-[10px] border-[3px] px-2.5 py-1 text-[16px] font-black uppercase leading-none tracking-wide',
        tone === 'gold'
          ? 'border-[#c98612] text-[#a86a06]'
          : 'border-[#447d3f] text-[#447d3f]',
      )}
    >
      {children}
    </motion.span>
  );
}

export function StageSwap({
  id,
  children,
  className,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('grid', className)}>
      <AnimatePresence initial={false}>
        <motion.div
          key={id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.24, delay: 0.1, ease: 'easeOut' } }}
          exit={{ opacity: 0, transition: { duration: 0.12, ease: 'easeOut' } }}
          className="col-start-1 row-start-1 min-w-0"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function CorkBoard({
  children,
  className,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={cn(
        'relative w-full rounded-[26px] border-[10px] border-[#efc48b] bg-[#c99561] p-3 shadow-[inset_0_4px_0_0_rgba(110,66,26,0.22),0_12px_18px_-12px_rgba(90,60,20,0.5)]',
        className,
      )}
      style={{
        backgroundImage:
          'radial-gradient(rgba(110,66,26,0.2) 1px, transparent 1.6px), radial-gradient(rgba(255,232,196,0.22) 1px, transparent 1.6px)',
        backgroundSize: '14px 14px, 19px 19px',
        backgroundPosition: '0 0, 7px 9px',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function StageCopy({
  title,
  sub,
  titleId,
  children,
}: {
  title: string;
  sub?: React.ReactNode;
  titleId?: string;
  children?: React.ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      key={title}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: STAGE_EASE }}
    >
      <h2
        id={titleId}
        className="text-balance text-[24px] font-black leading-[1.16] tracking-[-0.02em] short-screen:text-[22px]"
      >
        {title}
      </h2>
      {sub && (
        <p className="mt-1.5 text-balance text-[14.5px] font-semibold leading-snug text-[#4d6a4a] dark:text-[#cfe2c8]">
          {sub}
        </p>
      )}
      {children}
    </motion.div>
  );
}

export function stageFrogSize(split: boolean, short: boolean) {
  const height = split ? 290 : short ? 196 : 244;
  return { height, width: Math.round((height * 128) / 144) };
}

export function PromiseStage({
  frog,
  frogWidth,
  frogHeight,
  board,
  copy,
  actions,
  split = false,
}: {
  frog: React.ReactNode;
  frogWidth: number;
  frogHeight: number;
  board: React.ReactNode;
  copy: React.ReactNode;
  actions: React.ReactNode;
  split?: boolean;
}) {
  const seat = 1 + Math.round(frogHeight * 0.045);
  const boardBlock = (
    <div
      className="relative w-full shrink-0"
      style={{ marginTop: Math.round(frogHeight * 0.4) }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 z-20 -translate-x-1/2"
        style={{
          width: frogWidth,
          height: frogHeight,
          bottom: `calc(100% - ${seat}px)`,
        }}
      >
        {frog}
      </div>
      {board}
    </div>
  );
  const backdrop = (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[url('/streak/promise-room.jpg')] bg-[position:20%_0%] bg-no-repeat"
        style={{ backgroundSize: split ? 'cover' : 'max(100%, 66dvh) auto' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden bg-[#08140d]/60 dark:block"
      />
    </>
  );
  const shell =
    'relative flex min-h-0 flex-1 overflow-hidden bg-[#fdf1d8] text-[#1f3d1c] selection:bg-[#bfe3b4] dark:bg-[#1d2a1f] dark:text-[#f1f7ec]';

  if (split) {
    return (
      <div className={cn(shell, 'min-h-[34rem]')}>
        {backdrop}
        <div className="relative flex w-[46%] shrink-0 flex-col items-center justify-center px-7 pb-8 pt-4">
          {boardBlock}
        </div>
        <div className="no-scrollbar relative flex min-w-0 flex-1 flex-col justify-center overflow-y-auto overflow-x-hidden px-8 py-10">
          <div className="mx-auto w-full max-w-[22rem] text-center">{copy}</div>
          <div className="mx-auto mt-7 flex w-full max-w-[22rem] flex-col gap-3">
            {actions}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(shell, 'flex-col')}>
      {backdrop}
      <div className="no-scrollbar relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-none px-4 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
        <div className="mx-auto flex w-full max-w-[23rem] shrink-0 flex-col items-center pt-[max(0px,calc((100dvh-45rem)*0.4))]">
          {boardBlock}
          <div className="mt-5 w-full px-2 text-center short-screen:mt-3">
            {copy}
          </div>
        </div>
      </div>
      <div className="relative shrink-0 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 short-screen:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex w-full max-w-[23rem] flex-col gap-3">
          {actions}
        </div>
      </div>
    </div>
  );
}
