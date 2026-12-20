'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import useSWR from 'swr';
import type { LeapBoardView } from '@/lib/leap/board';
import type { LeapView } from '@/lib/leap/types';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { cn } from '@/lib/utils';
import { habitsWord, leapTarget } from './leapCopy';

async function fetchBoard(url: string): Promise<LeapBoardView | null> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not load standings');
  return (await res.json()).board;
}

// Compare the two confirmed scores against the same current standings. We
// can show the rows crossed without inventing historical ranks or rivals.
export function LeapProgress({ view, from }: { view: LeapView; from: number }) {
  const { week } = view;
  const { data } = useSWR('/api/leap/board?progress=1', fetchBoard, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  const board = data?.weekKey === week.weekKey && data.league === view.league &&
    data.myHops === week.hops ? data : null;
  const { indices } = useWardrobeIndices(true);
  const reduce = useReducedMotion();
  const [finished, setFinished] = useState(false);
  const goal = leapTarget(view);
  const moving = !reduce && from < week.hops && !finished;
  const score = moving ? from : week.hops;

  useEffect(() => {
    if (!moving) return;
    const timer = window.setTimeout(() => setFinished(true), 1050);
    return () => window.clearTimeout(timer);
  }, [moving]);

  const rivals = (board?.top ?? []).filter((r) => !r.isMe);
  const crossed = rivals.filter((r) => r.hops > from && r.hops < week.hops);
  const nearby = crossed.length ? crossed.slice(0, 2) :
    rivals.sort((a, b) => Math.abs(a.hops - week.hops) - Math.abs(b.hops - week.hops)).slice(0, 2);
  const rows = [
    ...nearby.map((entry) => ({ ...entry, key: 'rank-' + entry.rank })),
    { key: 'me', isMe: true, frogName: 'You', indices, hops: score },
  ].sort((a, b) => b.hops - a.hops || Number(!!b.isMe) - Number(!!a.isMe));

  return (
    <div className="w-full text-left">
      <div className="flex items-center justify-between gap-2 text-sm font-black tabular-nums">
        <span>{goal > 0 ? `${score} / ${goal} habits` : habitsWord(score)}</span>
        {board && !moving && <span className="text-primary">Rank #{board.myRank}</span>}
      </div>
      {goal > 0 && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-primary/15">
          <div className="h-full origin-left rounded-full bg-primary transition-transform duration-300 motion-reduce:transition-none"
            style={{ transform: `scaleX(${Math.min(1, score / goal)})` }} />
        </div>
      )}
      <div className="mt-3 space-y-1 [@media(max-height:640px)]:mt-1 [@media(max-height:640px)]:space-y-0">
        {rows.map((row) => (
          <motion.div
            key={row.key}
            layout={reduce ? false : 'position'}
            transition={{ type: 'spring', duration: 0.5, bounce: 0.2 }}
            className={cn('relative flex items-center gap-2 rounded-xl px-2 py-1.5 text-[13px] font-bold [@media(max-height:640px)]:py-0',
              row.isMe && 'z-10 bg-primary/10 text-primary')}
          >
            <BuddyFrogFace indices={row.indices} size={34} zoom={1.9} centerY={0.54} />
            <span className="min-w-0 flex-1 truncate">{row.frogName}</span>
            <span className="shrink-0 tabular-nums">{habitsWord(row.hops)}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
