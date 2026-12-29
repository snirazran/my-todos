'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, PartyPopper, Puzzle, Sparkles } from 'lucide-react';
import { AdminCard, Notice, PondButton } from '@/components/admin/kit';
import { PICTURE_TYPES } from '@/components/admin/seasons/shrinkPicture';
import { GalaPuzzle } from '@/components/quests/GalaPuzzle';
import { advancePuzzle, emptyPuzzle, puzzleView, type PuzzleAction, type PuzzleState } from '@/lib/quests/puzzle';
import { pictureUrl, type PuzzleEventView } from '@/lib/quests/puzzleEvent';
import type { usePuzzlePicture } from './usePuzzlePicture';

const noop = () => {};

type Moment = 'first' | 'half' | 'finish';

function sample(moment: Moment, today: string): PuzzleState {
  const base = { ...emptyPuzzle(), start: today, taskDay: today };
  if (moment === 'first') return { ...base, pieces: [4], pending: [{ tile: 4, duplicate: false, source: 'task' }] };
  if (moment === 'half') return { ...base, pieces: [0, 2, 3, 4, 7], duplicates: [0, 3] };
  return {
    ...base, bonusDay: today, pieces: [0, 1, 2, 3, 4, 5, 6, 7, 8], completedAt: today, grantedAt: today,
    pending: [{ tile: 4, duplicate: false, source: 'task' }],
  };
}

const MOMENTS: { value: Moment; label: string; icon: React.ReactNode }[] = [
  { value: 'first', label: 'First time', icon: <Sparkles className="size-4" /> },
  { value: 'half', label: 'Halfway', icon: <Puzzle className="size-4" /> },
  { value: 'finish', label: 'The win', icon: <PartyPopper className="size-4" /> },
];

function Player({ view, state, today, onDone }: { view: PuzzleEventView; state: PuzzleState; today: string; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const now = useRef(state);
  const [balance, setBalance] = useState(5000);
  const opened = useRef(false);
  useEffect(() => {
    if (!opened.current) box.current?.querySelector('button')?.click();
    opened.current = true;
  }, []);
  useEffect(() => {
    const watch = new MutationObserver(() => {
      if (box.current?.querySelector('button')?.dataset.state === 'closed') onDone();
    });
    watch.observe(box.current!, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
    return () => watch.disconnect();
  }, [onDone]);
  const play = async (action: PuzzleAction) => {
    const result = advancePuzzle(now.current, { today, now: today, balance, action, prizesReady: true, event: view });
    if (!result) throw new Error('Not in the preview');
    now.current = result.state;
    setBalance(balance + result.delta);
    return { puzzle: puzzleView(result.state, today, balance + result.delta, view) };
  };
  return (
    <div ref={box} className="hidden">
      <GalaPuzzle
        puzzle={puzzleView(state, today, balance, view)}
        preview={{ play, balance, shopping: false, openShop: noop, closeShop: noop }}
      />
    </div>
  );
}

export function PuzzlePreview({ view, custom, today, picture }: {
  view: PuzzleEventView;
  custom: boolean;
  today: string;
  picture: ReturnType<typeof usePuzzlePicture>;
}) {
  const [moment, setMoment] = useState<Moment | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const empty = !view.prizes.length;
  const done = useRef(() => setMoment(null)).current;

  return (
    <AdminCard title="What players see" subtitle="The picture is made from the clothes you pick." icon={<Puzzle />} tone="grape">
      <div className="relative mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-[20px] bg-[#12402f]">
        {empty ? (
          <p className="grid h-full place-items-center px-8 text-center text-[14px] font-bold text-white/80">Pick a prize and the picture appears here.</p>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pictureUrl(view.picture, 'scene')} alt="The finished puzzle" className="size-full object-cover" />
        )}
        {picture.busy && !empty && (
          <span role="status" className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/65 py-2.5 text-[13px] font-black text-white">
            <Loader2 className="size-4 animate-spin" /> Making the picture
          </span>
        )}
      </div>
      {picture.error && (
        <Notice type="error" className="mt-3">
          {picture.error}{' '}
          {picture.blocked && <button type="button" onClick={picture.retry} className="underline">Try again</button>}
        </Notice>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <PondButton size="sm" variant="secondary" disabled={empty || picture.busy} onClick={() => input.current?.click()}>
          <ImagePlus className="size-4" /> {custom ? 'Replace picture' : 'Use my own picture'}
        </PondButton>
        {custom && <PondButton size="sm" variant="ghost" disabled={picture.busy} onClick={picture.automatic}>Back to automatic</PondButton>}
        <input
          ref={input}
          type="file"
          accept={PICTURE_TYPES}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void picture.upload(file);
          }}
        />
      </div>
      <div className="mt-5 border-t border-border/70 pt-4">
        <p className="text-[13px] font-black text-foreground">Play it like a player</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {MOMENTS.map((option) => (
            <PondButton
              key={option.value}
              size="sm"
              variant="secondary"
              disabled={empty || picture.blocked}
              onClick={() => setMoment(option.value)}
              className="!px-1.5"
            >
              {option.icon} {option.label}
            </PondButton>
          ))}
        </div>
        <p className="mt-2.5 text-[12px] font-medium text-muted-foreground">Nothing you do there is saved.</p>
      </div>
      {moment && <Player view={view} state={sample(moment, today)} today={today} onDone={done} />}
    </AdminCard>
  );
}
