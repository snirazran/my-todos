'use client';

import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';
import Frog from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { PondLotus } from '@/components/ui/PondLotus';
import { useBuddyBonusFlies, useBuddyState, type BuddyTaskState } from '@/hooks/useBuddyState';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { buddyProgress, type BuddyProgress } from '@/lib/buddy/progress';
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
  done,
  away = false,
}: {
  indices?: Partial<FrogIndices>;
  cheer: FrogEmote | null;
  done: boolean;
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
      {done && (
        <span className={styles.check}>
          <Check strokeWidth={5} />
        </span>
      )}
    </span>
  );
}

function words(state: BuddyTaskState, progress: BuddyProgress, bonusFlies: number) {
  const name = <bdi>{state.partnerName?.trim().split(/\s+/)[0] || 'your buddy'}</bdi>;
  const reward = `+${bonusFlies} ${bonusFlies === 1 ? 'fly' : 'flies'} each`;
  switch (progress) {
    case 'pending':
      return [<>Waiting for {name}</>, 'Not joined yet'];
    case 'friend':
      return [<>{name} finished</>, 'Your turn'];
    case 'mine':
      return ['Your part is done', <>{name} is up next</>];
    case 'both':
      return ['You both did it!', reward];
    default:
      return [
        <>You and {name}</>,
        !state.oneTime && state.streak > 0 ? `${state.streak} in a row together` : reward,
      ];
  }
}

function Pond({
  state,
  progress,
  className,
}: {
  state: BuddyTaskState;
  progress: BuddyProgress;
  className?: string;
}) {
  const { user } = useAuth();
  const { resolvedIndices } = useWardrobeIndices(!!user);
  const cheer = useBuddyCheer(progress);
  const [title, detail] = words(state, progress, useBuddyBonusFlies());

  return (
    <span className={cn(styles.pond, className)} data-progress={progress}>
      <span aria-hidden className={styles.water}>
        <svg className={styles.shore} viewBox="0 0 360 64" preserveAspectRatio="none">
          <path className={styles.bank} d="M0 12C28 3 62 4 98 8S168 15 206 9S292 1 360 10V64H0Z" />
          <path className={styles.surface} d="M0 16C28 7 62 8 98 12S168 19 206 13S292 5 360 14V64H0Z" />
        </svg>
        <svg className={styles.ripples} viewBox="0 0 220 64" fill="none" strokeLinecap="round">
          <path d="M76 57h24m7 0h4M150 24h12m6 0h2M8 58h11" />
        </svg>
        <svg className={styles.lotus} viewBox="0 0 120 104" strokeLinecap="round" strokeLinejoin="round">
          <g stroke="#224735" strokeWidth="4">
            <path fill="#5da343" d="M8 78V84C10 104 108 106 112 84V78Z" />
            <path fill="#88ce5c" d="M54 92C-8 88 0 62 60 63C122 63 122 90 72 92L62 82Z" />
          </g>
          <g transform="translate(60 78) scale(.92)">
            <PondLotus open={progress === 'both'} />
          </g>
        </svg>
      </span>
      <span aria-hidden className={styles.pair}>
        <svg className={styles.pad} viewBox="70 70 360 122" preserveAspectRatio="none" strokeLinecap="round" strokeLinejoin="round">
          <g stroke="#203b26" strokeWidth="4.5">
            <path fill="#65ae47" d="M76 121H424V131C424 148 393 164 345 171L284 150L309 175C202 188 76 163 76 131Z" />
            <path fill="#b1e764" d="M309 165C199 178 76 154 76 121C76 89 167 75 250 75C338 75 424 93 424 121Q424 145 345 161L284 140Z" />
          </g>
          <ellipse cx="250" cy="124" rx="142" ry="22" fill="#528a30" opacity=".3" />
          <path fill="none" stroke="#efffa8" strokeWidth="6" d="M90 118Q95 110 116 105M354 150Q381 145 396 136" />
        </svg>
        <PondFrog
          indices={resolvedIndices}
          cheer={cheer.mine}
          done={progress === 'mine' || progress === 'both'}
        />
        <PondFrog
          indices={state.partnerIndices}
          cheer={cheer.friend}
          done={progress === 'friend' || progress === 'both'}
          away={progress === 'pending'}
        />
      </span>
      <span className={styles.words}>
        <b>{title}</b>
        <span>{detail}</span>
      </span>
    </span>
  );
}

export function BuddyPond({
  taskId,
  date,
  isDone = false,
  className,
}: {
  taskId: string;
  date?: string;
  isDone?: boolean;
  className?: string;
}) {
  const state = useBuddyState()[taskId];
  if (!state) return null;
  return <Pond state={state} progress={buddyProgress(state, date, isDone)} className={className} />;
}
