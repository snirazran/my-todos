'use client';

import { useRef, useState, type RefObject } from 'react';
import { BreathGuide } from './BreathGuide';
import { Check } from 'lucide-react';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { TASK_CARD_SURFACE, TASK_FLY_SLOT, TASK_PADDING, TASK_TITLE } from '@/components/ui/taskSurfaces';
import { cn } from '@/lib/utils';
import { useFrogTongue } from '@/hooks/useFrogTongue';
import { CatchOverlay } from '@/components/auth/CatchOverlay';
import type { FrogHandle } from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { hapticSelect } from '@/lib/haptics';
import type { OnboardingStepProps } from './types';
import {
  OnboardingSpeechBubble,
  ONBOARDING_FLOW_TOP_CLASS, ONBOARDING_SPLIT_STEP_CLASS,
} from './OnboardingFrogHeader';
import { OnboardingButton, OnboardingFooter } from './OnboardingFooter';

const task = 'Take one slow breath';

type Props = OnboardingStepProps & {
  frogRef: RefObject<FrogHandle | null>;
  frogBoxRef: RefObject<HTMLDivElement | null>;
  onCatching: (active: boolean) => void;
};

export default function AboutIntroStep({ selections, onSelect, onNext, frogRef, frogBoxRef, onCatching }: Props) {
  const human = selections.humanName?.[0]?.trim();
  const frog = selections.frogName?.[0]?.trim() || 'Cookie';
  const flyRefs = useRef<Record<string, HTMLElement | null>>({});
  // Make the first catch easy to follow without slowing down everyday tasks.
  const catchState = useFrogTongue({
    frogRef, frogBoxRef, flyRefs, originYOffset: 0, reactAfterSwallow: true, allowCameraFollow: false, trackMovingTarget: true, durationMs: 1450,
  });
  const [pending, setPending] = useState(false);
  const fed = selections.firstCatch?.[0] === 'done';
  const checked = fed || pending;
  const caught = fed || catchState.visuallyDone.has('breath');
  const greeting = human && human.length <= 18 ? `${human}, take one slow breath with me.` : 'Take one slow breath with me.';
  const feed = () => {
    if (checked) return;
    hapticSelect();
    setPending(true);
    onCatching(true);
    void catchState.triggerTongue({
      key: 'breath',
      completed: true,
      progress: () => ({ done: 1, total: 1 }),
      onPersist() {
        onCatching(false);
        setPending(false);
        onSelect('firstCatch', 'done');
        trackAnalyticsEvent('onboarding_step_viewed', { step: 'firstCatch', step_index: 2.5 });
      },
    });
  };

  return (
    <div className={cn('relative flex flex-1 flex-col', ONBOARDING_SPLIT_STEP_CLASS)}>
      <OnboardingSpeechBubble
        message={fed ? 'A fly for me, a flower for you!' : greeting}
      />
      <div className={cn('relative z-20 flex flex-col items-center', ONBOARDING_FLOW_TOP_CLASS)}>
        <BreathGuide fed={fed} pending={pending} frog={frog} />
        <div className="w-full max-w-md">
          <div
            data-tongue-tug
            className={cn('flex w-full items-center gap-3 narrow:gap-2', TASK_CARD_SURFACE, TASK_PADDING)}
          >
            <GoalArt text={task} taskRow />
            <span className={cn(TASK_TITLE, 'flex-1', caught && 'text-muted-foreground line-through decoration-muted-foreground/60 decoration-2')}>
              {task}
            </span>
            <button
              type="button"
              data-completion-target
              aria-label={caught ? `Completed, ${task}` : `Mark done, ${task}`}
              aria-describedby={checked ? undefined : 'first-fly-hint'}
              aria-disabled={checked}
              onClick={feed}
              className="relative grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-primary motion-safe:active:scale-95 md:size-12"
            >
              {caught ? (
                <span key="done" className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary dark:bg-primary/[0.14]">
                  <Check aria-hidden className="size-5 md:size-[22px]" strokeWidth={3.5} />
                </span>
              ) : (
                <span
                  key="fly"
                  data-fly-slot
                  aria-hidden
                  ref={(el) => { flyRefs.current.breath = el; }}
                  className={cn('relative flex size-full items-center justify-center', TASK_FLY_SLOT)}
                >
                  <Fly size={40} y={-3} interactive={false} />
                  {!checked && <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-primary/35 motion-safe:animate-[ping_1.65s_ease-out_9.25s_2]" />}
                </span>
              )}
            </button>
          </div>
          {!checked && (
            <p id="first-fly-hint" className="pointer-events-none mt-2 flex items-end justify-end gap-2 pr-6 text-right text-[15px] font-bold leading-snug text-primary md:pr-7">
              <span className="min-w-0 break-words">Tap the fly to feed {frog}</span>
              <svg aria-hidden viewBox="0 0 48 36" fill="none" className="h-9 w-12 shrink-0" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 26C22 27 37 19 38 4m-8 7 8-8 6 10" />
              </svg>
            </p>
          )}
          {fed && (
            <p className="mx-auto mt-4 max-w-xs text-balance text-center text-[15px] font-medium leading-snug text-muted-foreground">
              Every time you finish a goal, tap the fly to feed {frog}.
            </p>
          )}
        </div>
      </div>
      <div className="flex-1 lg:max-h-10" />
      {fed && (
        <OnboardingFooter>
          <OnboardingButton onClick={onNext}>Choose my goals</OnboardingButton>
        </OnboardingFooter>
      )}
      <CatchOverlay catchState={catchState} />
    </div>
  );
}
