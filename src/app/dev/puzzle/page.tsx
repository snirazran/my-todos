'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { notFound, useSearchParams } from 'next/navigation';
import { Check, RotateCcw } from 'lucide-react';
import { useNotification } from '@/components/providers/NotificationProvider';
import { TaskDoneToast, DONE_TOAST_MS } from '@/components/ui/TaskDoneToast';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import { FlyShopPanel } from '@/components/ui/shop/CurrencyShop';
import { roomButton, RoomMenuIcon, RoomJournalIcon } from '@/components/room/RoomControls';
import { puzzleOrigin, type PuzzleOrigin } from '@/components/quests/PuzzleFlight';
import { PondMeter } from '@/components/ui/PondMeter';
import { GalaPuzzle } from '@/components/quests/GalaPuzzle';
import { advancePuzzle, emptyPuzzle, puzzleView, type PuzzleAction, type PuzzleState } from '@/lib/quests/puzzle';

const today = '2026-12-26';
const base = { ...emptyPuzzle(), start: '2026-12-21', taskDay: today, pieces: [0, 2, 3, 4, 7, 5], duplicates: [0, 3] };
const samples: Record<string, PuzzleState> = {
  'Day one': { ...base, start: today, bonusDay: today, pieces: [0, 8], duplicates: [] },
  'Last chance': { ...base, start: '2026-12-13', duplicates: [] },
  'No free pieces': { ...base, start: '2026-12-13', bonusDay: today, duplicates: [] },
  'Fly shop': { ...base, start: '2026-12-13', bonusDay: today, duplicates: [] },
  'Low balance': { ...base, pieces: [0, 2, 3], duplicates: [] },
  'Board': base,
  'New piece': { ...base, pending: [{ tile: 5, duplicate: false, source: 'task' }] },
  'Duplicate': { ...base, pending: [{ tile: 3, duplicate: true, source: 'quests' }] },
  'Trade': { ...base, duplicates: [0, 3, 2, 4, 7] },
  'Buy a pack': { ...base, pieces: [0, 2, 3, 4], duplicates: [] },
  'Final piece': { ...base, pieces: [...base.pieces, 1, 6], duplicates: [] },
};

const tasks = ['Drink a glass of water', 'Read 10 pages'];

function usePreview(initial: PuzzleState) {
  const startingBalance = (sample: PuzzleState) => sample === samples['Fly shop'] ? 610 : sample === samples['Low balance'] ? 110 : 1250;
  const [state, setState] = useState(initial);
  const [balance, setBalance] = useState(startingBalance(initial));
  const [target, setTarget] = useState<{ name: string; price: number } | null>(null);
  const play = async (action: PuzzleAction) => {
    const result = advancePuzzle(state, { today, now: today, balance, action, outfitReady: false });
    if (!result) throw new Error('Invalid preview action');
    setState(result.state);
    setBalance(balance + result.delta);
    return { puzzle: puzzleView(result.state, today, balance + result.delta) };
  };
  const reset = (sample: PuzzleState) => { setState(sample); setBalance(startingBalance(sample)); setTarget(null); };
  const closeShop = () => setTarget(null);
  const preview = { play, balance, shopping: !!target, openShop: setTarget, closeShop };
  const shop = target && <FlyShopPanel open demo hasGoal balance={balance} target={target}
    remaining={Math.max(0, target.price - balance)} setOpen={closeShop}
    buy={pack => {
      const next = balance + pack.amount;
      setBalance(next);
      if (next >= target.price) closeShop();
    }} />;
  return { state, setState, balance, preview, reset, shop };
}

function FirstTaskDemo() {
  const { state, setState, balance, preview, reset, shop } = usePreview(emptyPuzzle());
  const [done, setDone] = useState<string[]>([]);
  const [round, setRound] = useState(0);
  const [origin, setOrigin] = useState<PuzzleOrigin | null>(null);
  const [light, setLight] = useState('day');
  const [flat, setFlat] = useState(false);
  const [below, setBelow] = useState(false);
  const scene = useRef<HTMLElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const slow = useRef(false);
  const frog = useRef<FrogHandle>(null);
  const { showNotification, hideNotification } = useNotification();

  useEffect(() => {
    if (!round && new URLSearchParams(window.location.search).get('demo') !== 'flight') return;
    const timer = window.setTimeout(() => first.current?.click(), round ? 350 : 1600);
    return () => window.clearTimeout(timer);
  }, [round]);

  function replay(slowMotion: boolean) {
    scene.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    if (state.start) hideNotification();
    slow.current = slowMotion;
    setDone([]);
    setOrigin(null);
    reset(emptyPuzzle());
    setRound(r => r + 1);
  }

  function finish(task: string, row: HTMLButtonElement) {
    if (state.taskDay !== today) setOrigin(puzzleOrigin(row.lastElementChild, state.pending.length, slow.current));
    setDone(current => [...current, task]);
    setState(previous => advancePuzzle(previous, {
      today, now: today, balance, taskDone: true, outfitReady: false,
    }, () => 0.5)?.state ?? previous);
    frog.current?.fireEmote('hop');
    showNotification(<TaskDoneToast frogEnabled={false} moment={{
      id: task, kind: done.length ? 'day_cleared' : 'first_of_day',
      title: done.length ? 'Day cleared!' : 'Great start!',
      detail: done.length ? 'All done for today' : 'First task of the day',
    }} />, () => setDone(current => current.filter(item => item !== task)),
    { durationMs: DONE_TOAST_MS, menu: { title: task } });
  }

  return (
    <>
    {shop}
    <section ref={scene} data-light={light} data-icons={flat ? 'flat' : 'raised'} className="scroll-mt-3 overflow-hidden rounded-[26px] bg-[hsl(var(--board-list))] shadow-md dark:bg-background md:scroll-mt-20">
      <div className="relative aspect-[1/1.06] bg-[#f6e2ac] bg-[length:228.57%_auto] bg-top bg-no-repeat"
        style={{ backgroundImage: `url('/room/posters/rainy-day${light === 'day' ? '' : '-night'}.webp')` }}>
        <div className="absolute bottom-[18%] left-1/2 -translate-x-1/2">
          <Frog ref={frog} placeholder width={166} height={166} pokeable fidget />
        </div>
        {light === 'dark' && <div className="absolute inset-0 bg-[#15244e]/45" />}
        <span aria-hidden className={`absolute left-3 top-2 ${roomButton}`}><RoomMenuIcon /></span>
        <div className={`absolute right-3 top-2 z-20 flex gap-1 ${below ? 'flex-col-reverse' : ''}`}>
          <GalaPuzzle key={round} shortcut={{ paused: false, origin }} puzzle={puzzleView(state, today, balance)} preview={preview} />
          <span aria-hidden className={roomButton}><RoomJournalIcon /></span>
        </div>
      </div>
      <div className="relative -mt-5 grid gap-2 rounded-t-[24px] bg-[hsl(var(--board-list))] p-3 dark:bg-background">
        <h2 className="px-1 text-[22px] font-bold">Today</h2>
        <div className="mb-1 flex items-center gap-3 px-1">
          <PondMeter fraction={done.length / tasks.length} />
          <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
            {done.length === tasks.length ? 'All done' : `${tasks.length - done.length} left`}
          </span>
        </div>
        {tasks.map(task => {
          const finished = done.includes(task);
          return <button key={task} ref={task === tasks[0] ? first : undefined} onClick={e => finish(task, e.currentTarget)} disabled={finished}
            className="flex min-h-16 items-center justify-between gap-2 rounded-[18px] bg-card py-2 pl-4 pr-3 text-left font-bold shadow-sm">
            <span className={finished ? 'text-muted-foreground line-through' : ''}>{task}</span>
            <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-[#85b45b] bg-[#d7f2b7] text-[#366322]">
              {finished ? <Check size={22} strokeWidth={3} /> : <Fly size={42} y={-4} alwaysPlay interactive={false} oversample={1.5} />}
            </span>
          </button>;
        })}
      </div>
    </section>
    <div className="grid gap-3 text-sm font-bold">
      <div className="flex gap-2">
        <button className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary text-primary-foreground" onClick={() => replay(false)}>
          <RotateCcw size={17} /> Replay flight
        </button>
        <button className="flex-1 rounded-2xl bg-muted" onClick={() => replay(true)}>Slow motion</button>
      </div>
      <div className="flex gap-1">
        {['day', 'lamp', 'dark'].map(mode => <button key={mode} aria-pressed={mode === light}
          className="min-h-11 flex-1 rounded-xl bg-muted capitalize aria-pressed:bg-primary/20" onClick={() => setLight(mode)}>{mode}</button>)}
      </div>
      <div className="flex gap-2">
        <button className="min-h-11 flex-1 rounded-xl bg-muted" onClick={() => setFlat(value => !value)}>{flat ? 'Try shaded icons' : 'Try flat icons'}</button>
        <button className="flex-1 rounded-xl bg-muted" onClick={() => setBelow(value => !value)}>{below ? 'Move left' : 'Move below'}</button>
      </div>
    </div>
    </>
  );
}

export default function PuzzlePreview() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <Suspense><PreviewContent /></Suspense>;
}

function PreviewContent() {
  const mode = useSearchParams().get('demo');
  const initial = mode === 'fly-shop' ? 'Fly shop' : mode === 'last-chance' ? 'Last chance' : 'Day one';
  const { state, balance, preview, reset, shop } = usePreview(samples[initial]);
  const board = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (mode !== 'board' && mode !== 'last-chance' && mode !== 'fly-shop') return;
    const timer = window.setTimeout(() => board.current?.querySelector('button')?.click(), 0);
    return () => window.clearTimeout(timer);
  }, [mode]);
  return (
    <main className="mx-auto grid max-w-md gap-5 px-3 pb-32 pt-[calc(1rem+env(safe-area-inset-top))] md:pt-24">
      <FirstTaskDemo />
      {shop}
      <div className="rounded-2xl bg-card p-4 text-card-foreground">
        <h1 className="text-xl font-black">Countdown Gala preview</h1>
        <p className="mt-1 text-sm">Finish a task above or try a puzzle below. Your tasks and fly balance won’t change.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(samples).map(([name, sample]) => (
          <button key={name} className="rounded-xl bg-muted p-3 text-sm font-bold"
            onClick={() => reset(sample)}>{name}</button>
        ))}
      </div>
      <div ref={board}>
        <GalaPuzzle puzzle={puzzleView(state, today, balance)} preview={preview} />
      </div>
    </main>
  );
}
