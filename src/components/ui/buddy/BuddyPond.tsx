'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthContext';
import Frog from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { useBuddyState, type BuddyTaskState } from '@/hooks/useBuddyState';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { buddyProgress, type BuddyProgress } from '@/lib/buddy/progress';
import { assignPondTints, type PondTint } from '@/lib/buddy/tints';
import type { FrogIndices } from '@/lib/friends/indices';
import { EMOTE_MS, type FrogEmote } from '@/lib/frogEmotes';
import { cn } from '@/lib/utils';
import styles from './BuddyPond.module.css';

const GREET_LEAD_MS = 900;
const LIVE_FADE_MS = 300;

type Cheer = { mine: FrogEmote | null; friend: FrogEmote | null };
const CALM: Cheer = { mine: null, friend: null };

function useBuddyCheer(progress: BuddyProgress): Cheer {
  const last = useRef(progress);
  const [cheer, setCheer] = useState<Cheer>(CALM);

  useEffect(() => {
    const from = last.current;
    last.current = progress;
    if (from === progress || from === 'pending') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (progress === 'both') setCheer({ mine: 'loveBurst', friend: 'loveBurst' });
    else if (progress === 'friend' && from === 'open') setCheer({ mine: null, friend: 'hop' });
    else setCheer(CALM);
  }, [progress]);

  useEffect(() => {
    const emote = cheer.friend ?? cheer.mine;
    if (!emote) return;
    const timer = window.setTimeout(() => setCheer(CALM), EMOTE_MS[emote] + GREET_LEAD_MS);
    return () => window.clearTimeout(timer);
  }, [cheer]);

  return cheer;
}

function PondFrog({
  indices,
  cheer,
  away = false,
}: {
  indices?: Partial<FrogIndices>;
  cheer: FrogEmote | null;
  away?: boolean;
}) {
  const [dressed, setDressed] = useState(false);
  const [live, setLive] = useState(false);
  if (!cheer && (dressed || live)) {
    setDressed(false);
    setLive(false);
  }
  useEffect(() => {
    if (!dressed) return;
    const timer = window.setTimeout(() => setLive(true), LIVE_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [dressed]);

  return (
    <span className={styles.frog} data-away={away || undefined}>
      <span className={cn('block size-full', live && 'invisible')}>
        <FrogSnapshot indices={indices} width="100%" height="100%" visualOffsetY={0} />
      </span>
      {cheer && (
        <span className="absolute inset-0">
          <Frog
            indices={indices}
            width="100%"
            height="100%"
            visualOffsetY={0}
            greet={cheer}
            onDressed={() => setDressed(true)}
          />
        </span>
      )}
    </span>
  );
}

function friendName(state: BuddyTaskState) {
  return state.partnerName?.trim().split(/\s+/)[0] || 'your buddy';
}

function useBuddyCard(taskId: string, date: string | undefined, isDone: boolean) {
  const states = useBuddyState();
  const tints = useMemo(() => assignPondTints(states), [states]);
  const state = states[taskId];
  if (!state) return null;
  return { state, tint: tints[taskId], progress: buddyProgress(state, date, isDone) };
}

function Pond({
  state,
  tint,
  progress,
  className,
}: {
  state: BuddyTaskState;
  tint: PondTint;
  progress: BuddyProgress;
  className?: string;
}) {
  const { user } = useAuth();
  const { resolvedIndices } = useWardrobeIndices(!!user);
  const cheer = useBuddyCheer(progress);
  const name = <bdi>{friendName(state)}</bdi>;

  return (
    <span className={cn(styles.tint, styles.pond, className)} data-tint={tint}>
      <span aria-hidden className={styles.water}>
        <svg viewBox="0 0 400 66" preserveAspectRatio="none">
          <path d="M0 25C40 14 80 17 120 22S190 29 235 22S330 11 400 24V66H0Z" />
        </svg>
      </span>
      <span className={styles.words}>
        {progress === 'pending' ? (
          <>Waiting for {name}</>
        ) : progress === 'both' ? (
          'You both did it!'
        ) : (
          <>You and {name}</>
        )}
      </span>
      <span aria-hidden className={styles.pair}>
        <svg className={styles.pad} viewBox="76 75 348 103" preserveAspectRatio="none">
          <path fill="var(--pad-side)" d="M76 121H424V131C424 156 360 173 284 177L247 152L240 178C150 176 76 158 76 131Z" />
          <path fill="var(--pad)" d="M240 168C150 166 76 148 76 121C76 89 167 75 250 75C338 75 424 93 424 121C424 146 360 163 284 167L247 142Z" />
        </svg>
        <PondFrog
          indices={state.partnerIndices}
          cheer={cheer.friend}
          away={progress === 'pending'}
        />
        <PondFrog indices={resolvedIndices} cheer={cheer.mine} />
      </span>
    </span>
  );
}

type BuddyCardProps = {
  taskId: string;
  date?: string;
  isDone?: boolean;
  className?: string;
};

export function BuddyPond({ taskId, date, isDone = false, className }: BuddyCardProps) {
  const card = useBuddyCard(taskId, date, isDone);
  return card && <Pond {...card} className={className} />;
}

export function BuddyCheck({
  taskId,
  date,
  isDone = false,
  padSize = 56,
  className,
}: BuddyCardProps & { padSize?: number }) {
  const card = useBuddyCard(taskId, date, isDone);
  if (!card || card.progress === 'pending') return null;
  const done = card.progress === 'friend' || card.progress === 'both';
  const name = friendName(card.state);
  const label = done ? `${name} finished` : `${name} hasn't finished yet`;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-tint={card.tint}
      data-done={done || undefined}
      className={cn(styles.tint, styles.check, className)}
      style={{ height: padSize }}
    >
      <svg viewBox="0 0 32 32" width={Math.round((padSize * 32) / 56)} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="16" cy="16" r="15.2" />
        <path d="M9.8 16.6L14.2 20.8L22.4 12.2" />
      </svg>
    </span>
  );
}
