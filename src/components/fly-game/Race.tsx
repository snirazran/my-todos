'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import type { FlyBoard } from '@/lib/flyChallenge';
import { fieldSize, placeOf, raceCall, raceRows, rankText, type RaceRow } from '@/lib/flyRace';
import type { FrogIndices } from '@/lib/friends/indices';
import { cn } from '@/lib/utils';
import styles from './ThornHop.module.css';

const PLAIN: FrogIndices = { skin: 0, hat: 0, body: 0, hand_item: 0 };
const CLIMB_DELAY = 620;

export function Face({ indices, size }: { indices?: Partial<FrogIndices>; size: number }) {
  return (
    <BuddyFrogFace indices={{ ...PLAIN, ...indices }} size={size} zoom={1.9} centerY={.54}
      className="shrink-0 bg-[radial-gradient(circle_at_50%_30%,#eaf6e4,#b9dcae)]" />
  );
}

export function RaceCard({ board, best, indices, onOpen }: {
  board: FlyBoard;
  best: number;
  indices?: Partial<FrogIndices>;
  onOpen: () => void;
}) {
  const call = raceCall(board, best);
  if (!call) return null;
  const { title, detail, tone, rival } = call;
  const faces = [...(rival ? [{ key: 'rival', look: rival.indices }] : []), ...(best > 0 ? [{ key: 'me', look: indices }] : [])];
  if (tone === 'lead') faces.reverse();
  return (
    <button type="button" className={styles.race} data-tone={tone} onClick={onOpen}>
      {faces.length > 0 && (
        <span className={styles.faces}>
          {faces.map((face, i) => <span key={face.key} data-first={i === 0}><Face indices={face.look} size={i || faces.length === 1 ? 38 : 46} /></span>)}
        </span>
      )}
      <span className={styles.call}>
        <b dir="auto">{title}</b>
        {detail && <small>{detail}</small>}
      </span>
      {best > 0 && fieldSize(board.ladder) > 0 ? <strong className="font-display">{rankText(placeOf(board.ladder, best))}</strong>
        : <ChevronRight size={20} strokeWidth={3} />}
    </button>
  );
}

export function RaceLadder({ board, from, to, indices }: {
  board: FlyBoard | undefined;
  from: number;
  to: number;
  indices: RaceRow['indices'];
}) {
  const still = useReducedMotion();
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setMoved(true), CLIMB_DELAY);
    return () => clearTimeout(timer);
  }, []);
  const { friends, rows } = raceRows(board, to, indices);
  if (rows.length < 2) return null;
  const climbing = from < to && !moved && !still;
  const shown = climbing ? [...rows].sort((a, b) => (b.me ? from : b.score) - (a.me ? from : a.score) || Number(a.me) - Number(b.me)) : rows;
  const passed = climbing || from >= to ? [] : rows.filter(row => !row.me && row.score >= from && row.score < to);
  return (
    <ol className={styles.ladder} aria-label={friends ? 'Friends today' : 'Players near you today'}>
      {shown.map(row => (
        <motion.li key={row.key} layout={still ? false : 'position'} data-me={row.me}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }} className={cn(row.me && moved && from < to && styles.climbed)}>
          <Face indices={row.indices} size={32} />
          <bdi>{row.name}</bdi>
          {passed.includes(row) && <em>Passed</em>}
          <strong className="font-display">{row.me && climbing ? from : row.score}</strong>
        </motion.li>
      ))}
    </ol>
  );
}
