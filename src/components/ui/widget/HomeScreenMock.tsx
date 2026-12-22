'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Plus, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WidgetArt } from '@/lib/widget/art';
import styles from './HomeScreenMock.module.css';

export type WidgetTaskPreview = { id: string; text: string; completed: boolean };
export type HomeScreenScene = 'demo' | 'added' | 'hold' | 'menu' | 'search' | 'place';

const u = (px: number) => `${(px / 338) * 100}cqw`;

const FIRST_TAP_MS = 1500;
const TAP_GAP_MS = 1900;
const PRESS_MS = 420;

const FALLBACK_ROWS: WidgetTaskPreview[] = [
  { id: 'a', text: 'Drink a glass of water', completed: false },
  { id: 'b', text: 'Ten minute walk', completed: false },
  { id: 'c', text: 'Read 10 pages', completed: false },
];

const APP_COUNT = 8;

function useDemo(
  active: boolean,
  tasks: WidgetTaskPreview[],
  onCatch?: () => void,
) {
  const reduceMotion = useReducedMotion();
  const [doneIds, setDoneIds] = useState<string[]>([]);
  const [finger, setFinger] = useState<{ row: number; down: boolean } | null>(null);
  const onCatchRef = useRef(onCatch);
  onCatchRef.current = onCatch;
  const targets = tasks.flatMap((task, row) => (task.completed ? [] : [row])).slice(0, 2);
  const targetKey = targets.map((row) => `${row}:${tasks[row].id}`).join('|');

  useEffect(() => {
    if (!active || reduceMotion || !targetKey) return;
    const timers: number[] = [];
    const at = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
    const plan = targetKey.split('|').map((entry) => {
      const split = entry.indexOf(':');
      return { row: Number(entry.slice(0, split)), id: entry.slice(split + 1) };
    });
    plan.forEach(({ row, id }, index) => {
      const tap = FIRST_TAP_MS + index * TAP_GAP_MS;
      at(tap - PRESS_MS, () => setFinger({ row, down: false }));
      at(tap, () => setFinger({ row, down: true }));
      at(tap + 140, () => {
        setDoneIds((current) => [...current, id]);
        setFinger({ row, down: false });
        onCatchRef.current?.();
      });
      at(tap + 650, () => setFinger(null));
    });
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      setFinger(null);
      setDoneIds([]);
    };
  }, [active, reduceMotion, targetKey]);

  return { doneIds, finger };
}

export function WidgetCard({
  art,
  rows,
  total,
  done,
  doneIds = [],
  finger = null,
}: {
  art: WidgetArt;
  rows: WidgetTaskPreview[];
  total: number;
  done: number;
  doneIds?: string[];
  finger?: { row: number; down: boolean } | null;
}) {
  const doneCount = done + doneIds.length;
  return (
    <div
      className="relative w-full overflow-hidden bg-white shadow-[0_8px_18px_-8px_rgba(8,40,32,0.6)] dark:bg-[#E3F7EB]"
      style={{ aspectRatio: '338 / 158', borderRadius: u(27) }}
    >
      <img
        src={`/widgets/frog-${art}.svg`}
        alt=""
        className="absolute bottom-0 left-0 -scale-x-100"
        style={{ width: u(113), height: u(82) }}
      />
      <div className="absolute inset-0 flex" style={{ padding: u(18) }}>
        <div className="flex flex-col" style={{ width: u(75), gap: u(4) }}>
          <motion.span
            key={total - doneCount}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="font-bold tabular-nums tracking-[0.3px] text-black"
            style={{ fontSize: u(30), height: u(21), lineHeight: u(21) }}
          >
            {total - doneCount}
          </motion.span>
          <span
            className="whitespace-nowrap font-semibold tracking-[0.1px] text-black"
            style={{ fontSize: u(15.5), height: u(11), lineHeight: u(11) }}
          >
            tasks left
          </span>
          <div
            className="w-full overflow-hidden bg-[#D9D9D9] dark:bg-[#B2EBC7]"
            style={{ height: u(6), borderRadius: u(27) }}
          >
            <div
              className="h-full w-full origin-left rounded-full bg-[#96D367] transition-transform duration-500 ease-out"
              style={{ transform: `scaleX(${total > 0 ? doneCount / total : 0})` }}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col" style={{ marginLeft: u(28), gap: u(12) }}>
          {rows.map((row, index) => {
            const completed = row.completed || doneIds.includes(row.id);
            return (
              <div
                key={row.id}
                className="flex items-center"
                style={{ gap: u(8.88), paddingRight: index === 3 ? u(39.9) : 0 }}
              >
                <motion.img
                  key={String(completed)}
                  initial={doneIds.includes(row.id) ? { scale: 0.6 } : false}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 16 }}
                  src={completed ? '/widgets/check-on.png' : '/widgets/check-off.png'}
                  alt=""
                  className="flex-none"
                  style={{ width: u(23.74), height: u(23.74) }}
                />
                <span
                  dir="auto"
                  className={cn(
                    'truncate tracking-[0.5px] transition-colors duration-200',
                    completed ? 'text-[#0A0A0A]/45 line-through' : 'text-[#0A0A0A]',
                  )}
                  style={{ fontSize: u(13.5) }}
                >
                  {row.text}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <img
        src="/widgets/plus.svg"
        alt=""
        className="absolute"
        style={{ width: u(31.9), height: u(31.9), right: u(18), bottom: u(12) }}
      />
      <motion.span
        initial={false}
        animate={{ opacity: finger ? 1 : 0, scale: finger?.down ? 0.72 : 1 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className="absolute rounded-full border-2 border-white bg-[#1f3d1c]/35 shadow-[0_2px_6px_rgba(0,0,0,0.3)]"
        style={{
          width: u(38),
          height: u(38),
          left: u(18 + 75 + 28 + 12 - 19),
          top: u(18 + 12 - 19 + (finger?.row ?? 0) * 35.74),
        }}
      />
    </div>
  );
}

function AppIcon() {
  return (
    <img
      src="/192x192.png"
      alt=""
      className="size-11 shrink-0 rounded-[11px] shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
    />
  );
}

export function HomeScreenMock({
  scene,
  platform,
  art,
  tasks,
  onCatch,
  className,
}: {
  scene: HomeScreenScene;
  platform: 'ios' | 'android';
  art: WidgetArt;
  tasks: WidgetTaskPreview[];
  onCatch?: () => void;
  className?: string;
}) {
  const open = tasks.filter((task) => !task.completed);
  const source = open.length ? tasks : FALLBACK_ROWS;
  const rows = [
    ...source.filter((task) => !task.completed),
    ...source.filter((task) => task.completed),
  ].slice(0, 4);
  const done = source.filter((task) => task.completed).length;
  const { doneIds, finger } = useDemo(scene === 'demo', rows, onCatch);
  const placed = scene === 'demo' || scene === 'added';
  const editing = scene === 'hold' || scene === 'menu';
  const [clock] = useState(() =>
    new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/ [AP]M$/, ''),
  );
  const widget = (
    <WidgetCard
      art={art}
      rows={rows}
      total={source.length}
      done={done}
      doneIds={doneIds}
      finger={finger}
    />
  );

  return (
    <div
      aria-hidden
      className={cn(
        'relative w-full overflow-hidden rounded-t-[44px] bg-[#1d2b24] p-[9px] pb-0 [mask-image:linear-gradient(#000_84%,transparent)]',
        className,
      )}
    >
      <div
        className="relative h-full overflow-hidden rounded-t-[36px] bg-[#3f9c86] text-white"
      >
        <div className="flex h-11 items-center justify-between px-7 pt-1.5 text-[14px] font-extrabold tabular-nums">
          <span>{clock}</span>
          <span className="flex items-center gap-1.5">
            <span className="flex items-end gap-[2px]">
              {[4, 6, 8, 10].map((height) => (
                <span key={height} className="w-[3px] rounded-full bg-white" style={{ height }} />
              ))}
            </span>
            <span className="h-[11px] w-[22px] rounded-[4px] border-[1.5px] border-white p-[1.5px]">
              <span className="block h-full w-3/4 rounded-[1.5px] bg-white" />
            </span>
          </span>
        </div>

        {editing && platform === 'ios' && (
          <span
            className={cn(
              'absolute left-4 top-[7px] rounded-full bg-white px-3.5 py-1.5 text-[14px] font-extrabold leading-none text-[#1f3d1c]',
              scene === 'menu' && 'ring-4 ring-[#ffd766]',
            )}
          >
            Edit
          </span>
        )}

        <div className="px-3">
          <div className="mx-auto w-full max-w-[338px] [container-type:inline-size]">
            {placed ? (
              <div key="widget" className={styles.land}>
                {widget}
              </div>
            ) : (
              <div className="relative grid w-full place-items-center" style={{ aspectRatio: '338 / 158' }}>
                {scene === 'hold' && (
                  <span
                    className={cn(
                      'size-16 rounded-full border-[5px] border-white bg-white/35',
                      styles.press,
                    )}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        <div className={cn('mt-4 grid grid-cols-4 justify-items-center gap-y-3.5 px-3', editing && styles.jiggle)}>
          {Array.from({ length: APP_COUNT }, (_, index) => (
            <span key={index} className="size-[50px] rounded-[14px] bg-white/25" />
          ))}
        </div>

        {scene === 'menu' && (
          <span
            className={cn(
              'absolute left-4 top-11 flex w-44 flex-col overflow-hidden rounded-2xl bg-white text-[15px] font-bold text-[#1f3d1c] shadow-[0_10px_22px_-8px_rgba(0,0,0,0.5)]',
              styles.menu,
            )}
          >
            <span className="flex items-center justify-between bg-[#ffe9a8] px-4 py-3 font-black">
              {platform === 'ios' ? 'Add Widget' : 'Widgets'}
              <Plus className="size-4" strokeWidth={3.5} />
            </span>
            <span className="px-4 py-3 text-[#6c7f70]">
              {platform === 'ios' ? 'Customize' : 'Wallpaper'}
            </span>
          </span>
        )}

        {(scene === 'search' || scene === 'place') && (
          <div
            key="gallery"
            className={cn(
              'absolute inset-x-0 bottom-0 top-9 rounded-t-[26px] bg-[#f4f7f2] px-4 pt-4 text-[#1f3d1c]',
              styles.rise,
            )}
          >
            <span className="flex h-11 items-center gap-2 rounded-2xl bg-[#e1e8dd] px-3.5 text-[16px] font-bold">
              <Search className="size-[18px] text-[#6c7f70]" strokeWidth={3} />
              {scene === 'search' ? <span className={styles.type}>Frogress</span> : 'Frogress'}
            </span>
            {scene === 'search' ? (
              <span
                className={cn(
                  'mt-3 flex items-center gap-3 rounded-2xl bg-white p-2.5 text-[17px] font-black ring-[3px] ring-[#ffd766]',
                  styles.found,
                )}
              >
                <AppIcon />
                Frogress
              </span>
            ) : (
              <>
                <span className="mx-auto mt-3 block w-[78%] [container-type:inline-size]">
                  {widget}
                </span>
                {platform === 'ios' && (
                  <span
                    className={cn(
                      'mx-auto mt-3 flex h-11 w-[78%] items-center justify-center gap-1.5 rounded-full bg-[#2f7bf0] text-[15px] font-black text-white',
                      styles.nudge,
                    )}
                  >
                    <Plus className="size-4" strokeWidth={3.5} />
                    Add Widget
                  </span>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
