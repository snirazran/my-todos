'use client';

import { Check } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';
import { OnboardingButton, OnboardingFooter } from './OnboardingFooter';
import {
  OnboardingHeading,
  OnboardingSpeechBubble,
  ONBOARDING_FLOW_TOP_CLASS,
  ONBOARDING_SPLIT_STEP_CLASS,
} from './OnboardingFrogHeader';

const stages = [
  { id: 'account', icon: 'home' },
  { id: 'plan', icon: 'planner' },
  { id: 'streak', icon: 'date' },
] as const;

export type SavePhase = typeof stages[number]['id'];

export default function SavingStep({
  phase, error, humanName, frogName, goalCount, onRetry,
}: {
  phase: SavePhase;
  error: boolean;
  humanName?: string;
  frogName: string;
  goalCount: number;
  onRetry: () => void;
}) {
  const active = stages.findIndex((stage) => stage.id === phase);
  const status = {
    account: 'Saving your spot in the pond…',
    plan: goalCount === 0 ? 'Preparing your task list…'
      : goalCount === 1 ? 'Saving your first goal…' : `Saving your ${goalCount} goals…`,
    streak: 'Getting your first stamp…',
  };
  return (
    <div className={cn('relative flex flex-1 flex-col', ONBOARDING_SPLIT_STEP_CLASS)}>
      <OnboardingSpeechBubble message={error ? 'I’m still here with you.' :
        humanName && humanName.length <= 18 ? `I’m glad it’s you, ${humanName}.` : 'I’m glad it’s you.'} />
      <div className={cn('mx-auto flex w-full max-w-md flex-col items-center', ONBOARDING_FLOW_TOP_CLASS)}>
        {error ? (
          <div role="alert">
            <OnboardingHeading
              title="We couldn’t finish saving"
              subtitle="Your choices are still here. Check your connection and try again."
            />
          </div>
        ) : (
          <>
            <OnboardingHeading title={`Making a home for ${frogName}`} />
            <div className="mt-7 flex w-full max-w-[17rem] items-center" aria-hidden>
              {stages.map(({ id, icon }, index) => (
                <div key={id} className={cn('flex items-center', index > 0 && 'flex-1')}>
                  {index > 0 && <div className={cn('mx-2 flex-1 border-t-[3px] border-dotted',
                    index <= active ? 'border-primary/55' : 'border-primary/20')} />}
                  <div className={cn(
                    'relative grid size-14 place-items-center rounded-full',
                    index <= active ? 'bg-primary/10' : 'bg-muted opacity-60',
                  )}>
                    <Icon name={icon} className="size-9" />
                    {index === active && (
                      <span className="absolute inset-0 rounded-full border-[3px] border-primary/20 border-t-primary motion-safe:animate-spin" />
                    )}
                    {index < active && (
                      <span className="absolute -bottom-0.5 -right-0.5 grid size-[22px] place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-background">
                        <Check className="size-3.5" strokeWidth={3.5} />
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <p role="status" className="mt-5 text-center text-[15px] font-semibold text-muted-foreground">{status[phase]}</p>
          </>
        )}
      </div>
      {error && (
        <>
          <div className="flex-1 lg:max-h-8" />
          <OnboardingFooter>
            <OnboardingButton onClick={onRetry}>Try again</OnboardingButton>
          </OnboardingFooter>
        </>
      )}
    </div>
  );
}
