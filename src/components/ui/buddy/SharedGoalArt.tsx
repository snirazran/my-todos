'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Clock } from 'lucide-react';
import Frog from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { useBuddyState, type BuddyTaskState } from '@/hooks/useBuddyState';
import { buddyProgress, type BuddyProgress } from '@/lib/buddy/progress';
import { EMOTE_MS, type FrogEmote } from '@/lib/frogEmotes';
import { cn } from '@/lib/utils';
import { GoalArt } from './GoalArt';
import styles from './SharedGoalArt.module.css';

const GREET_LEAD_MS = 900;
const LIVE_FADE_MS = 300;

function useBuddyCheer(progress: BuddyProgress): FrogEmote | null {
  const last = useRef(progress);
  const [cheer, setCheer] = useState<FrogEmote | null>(null);

  useEffect(() => {
    const from = last.current;
    last.current = progress;
    if (from === progress || from === 'pending') return;
    const next =
      progress === 'both' ? 'loveBurst' : progress === 'friend' && from === 'open' ? 'hop' : null;
    if (next && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setCheer(next);
  }, [progress]);

  useEffect(() => {
    if (!cheer) return;
    const timer = window.setTimeout(() => setCheer(null), EMOTE_MS[cheer] + GREET_LEAD_MS);
    return () => window.clearTimeout(timer);
  }, [cheer]);

  return cheer;
}

function SeatedFriend({
  text,
  state,
  progress,
}: {
  text: string;
  state: BuddyTaskState;
  progress: BuddyProgress;
}) {
  const cheer = useBuddyCheer(progress);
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
  const friendDone = progress === 'friend' || progress === 'both';

  return (
    <span
      aria-hidden
      data-progress={progress}
      className={cn(styles.seat, 'pointer-events-none relative block shrink-0')}
    >
      <span className={styles.friend}>
        <span className={cn('block size-full', live && 'invisible')}>
          <FrogSnapshot
            indices={state.partnerIndices}
            width="100%"
            height="100%"
            visualOffsetY={0}
          />
        </span>
        {cheer && (
          <span className="absolute inset-0">
            <Frog
              indices={state.partnerIndices}
              width="100%"
              height="100%"
              visualOffsetY={0}
              greet={cheer}
              onDressed={() => setDressed(true)}
            />
          </span>
        )}
      </span>
      <span className={styles.tile}>
        <GoalArt text={text} taskRow />
      </span>
      {(friendDone || progress === 'pending') && (
        <span className={styles.badge}>
          {friendDone ? <Check strokeWidth={4.5} /> : <Clock strokeWidth={3.5} />}
        </span>
      )}
    </span>
  );
}

export function SharedGoalArt({
  taskId,
  text,
  date,
  isDone = false,
  soloArt = true,
}: {
  taskId: string;
  text: string;
  date?: string;
  isDone?: boolean;
  soloArt?: boolean;
}) {
  const state = useBuddyState()[taskId];
  if (!state) return soloArt ? <GoalArt text={text} taskRow /> : null;
  return <SeatedFriend text={text} state={state} progress={buddyProgress(state, date, isDone)} />;
}
