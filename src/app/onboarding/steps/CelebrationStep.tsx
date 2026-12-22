'use client';

import { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { hapticCelebrate } from '@/lib/haptics';
import { playDayComplete } from '@/lib/catchSounds';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/Icon';
import {
  OnboardingHeading, OnboardingSpeechBubble,
  ONBOARDING_FLOW_TOP_CLASS, ONBOARDING_SPLIT_STEP_CLASS,
} from './OnboardingFrogHeader';
import { OnboardingButton, OnboardingFooter } from './OnboardingFooter';

const LEAF_COLORS = ['#93df6e', '#6cc04a', '#4f9a45', '#b7ec8f'];
const SPARK_COLORS = ['#fde68a', '#fbbf24', '#ffffff'];
function celebrate() {
  const leaf = confetti.shapeFromPath({ path: 'M10 0C16 5 17 12 10 20C3 12 4 5 10 0Z' });
  const burst = (originX: number, angle: number) => {
    confetti({
      particleCount: 26,
      angle,
      spread: 55,
      startVelocity: 38,
      gravity: 0.7,
      drift: angle < 90 ? 0.4 : -0.4,
      scalar: 1.3,
      ticks: 260,
      shapes: [leaf],
      colors: LEAF_COLORS,
      origin: { x: originX, y: 0.34 },
      zIndex: 60,
      disableForReducedMotion: true,
    });
    confetti({
      particleCount: 14,
      angle,
      spread: 70,
      startVelocity: 32,
      scalar: 0.7,
      ticks: 180,
      shapes: ['circle'],
      colors: SPARK_COLORS,
      origin: { x: originX, y: 0.34 },
      zIndex: 60,
      disableForReducedMotion: true,
    });
  };
  burst(0.32, 70);
  burst(0.68, 110);
  hapticCelebrate();
  playDayComplete();
}

type Props = {
  humanName?: string | null;
  frogName: string;
  habitCount: number;
  firstGoal?: string;
  incomplete: boolean;
  loading: boolean;
  onDone: () => void;
};

export default function CelebrationStep({ humanName, frogName, habitCount, firstGoal, incomplete, loading, onDone }: Props) {
  const celebrated = useRef(false);
  useEffect(() => {
    if (celebrated.current) return;
    celebrated.current = true;
    celebrate();
  }, []);

  const together = humanName ? `${humanName} & ${frogName}` : `You & ${frogName}`;
  return (
    <div className={cn('relative flex flex-1 flex-col', ONBOARDING_SPLIT_STEP_CLASS)}>
      <OnboardingSpeechBubble message="You look after me. I’ll cheer you on, one goal at a time." />
      <div className={cn('relative z-20 mx-auto flex w-full max-w-md flex-col items-center', ONBOARDING_FLOW_TOP_CLASS)}>
        <OnboardingHeading
          title={together}
          subtitle={habitCount
            ? habitCount === 1
              ? `Your first goal is ready. When you finish, tap the fly to feed ${frogName}.`
              : `${habitCount} goals are on your list. Start with whichever feels easiest.`
            : 'Add something small to Today. When you finish, tap the fly to feed your frog.'}
        />
        {firstGoal && (
          <div className="mt-6 flex w-full items-center gap-3 rounded-2xl bg-primary/10 p-4">
            <Icon name="planner" className="size-9 shrink-0" />
            <div>
              <p className="text-sm font-bold text-primary">One place to start</p>
              <p className="mt-0.5 font-extrabold leading-snug">{firstGoal}</p>
            </div>
          </div>
        )}
        {incomplete && <p role="status" className="mt-4 text-center text-sm text-muted-foreground">
          Some goals couldn’t be added. You can add them from Today.
        </p>}
      </div>
      <div className="flex-1 lg:max-h-8" />
      <OnboardingFooter>
        <OnboardingButton onClick={onDone} loading={loading}>Continue</OnboardingButton>
      </OnboardingFooter>
    </div>
  );
}
