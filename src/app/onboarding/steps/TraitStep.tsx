'use client';

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TraitFrog } from './TraitFrog';
import {
  FROG_TRAITS, FROG_TRAIT_ONBOARDING_BOOST, findFrogTrait, type FrogTraitId,
} from '@/lib/frogTraits';
import { hapticSelect } from '@/lib/haptics';
import type { OnboardingStepProps } from './types';
import {
  OnboardingHeading, OnboardingSpeechBubble,
  ONBOARDING_FLOW_TOP_CLASS, ONBOARDING_SPLIT_STEP_CLASS,
} from './OnboardingFrogHeader';
import { OnboardingButton, OnboardingFooter } from './OnboardingFooter';

const replies: Record<FrogTraitId, string> = {
  curiosity: 'What could we try together today?',
  resilience: 'Miss a day? We can always start again.',
  compassion: 'Let’s be kind to each other, especially on hard days.',
  logic: 'Big task? Let’s find the smallest piece.',
  confidence: 'I’ll cheer for every win. Even the tiny ones!',
  security: 'We can take it slow. I’m right here.',
};

export default function TraitStep({ selections, onSelect, onNext, saving }: OnboardingStepProps) {
  const frogName = selections.frogName?.[0]?.trim() || 'Cookie';
  const trait = findFrogTrait(selections.frogTrait?.[0]);

  return (
    <div className={cn('relative flex flex-1 flex-col', ONBOARDING_SPLIT_STEP_CLASS)}>
      <OnboardingSpeechBubble message={trait ? replies[trait.id] : 'What should we grow together?'} />
      <div className={cn('relative z-20 flex flex-col', ONBOARDING_FLOW_TOP_CLASS)}>
        <OnboardingHeading
          title={`What’s ${frogName} like?`}
          subtitle="Try a trait to hear how your frog responds."
        />
        <div className="mx-auto mt-5 grid w-full max-w-md grid-cols-2 gap-3 short:mt-3 short:gap-2">
          {FROG_TRAITS.map((option) => {
            const selected = trait?.id === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  hapticSelect();
                  onSelect('frogTrait', option.id);
                }}
                disabled={saving}
                className={cn(
                  'relative flex min-h-[84px] flex-col items-center justify-center gap-0.5 rounded-2xl border-2 bg-card py-1.5 text-[15px] font-extrabold leading-tight transition-[background-color,border-color,transform] active:scale-[0.97] focus-visible:outline-primary short:min-h-[72px] short:py-1 lg:min-h-24',
                  selected
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border/70 [@media(hover:hover)]:hover:border-primary/50',
                )}
              >
                <TraitFrog trait={option.id} />
                {option.label}
                {selected && (
                  <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-3" strokeWidth={3.5} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p aria-live="polite" className="mt-1.5 min-h-5 text-center text-sm font-bold text-primary lg:mt-4">
          {trait && `+${FROG_TRAIT_ONBOARDING_BOOST} ${trait.label} to start`}
        </p>
      </div>
      <div className="flex-1 lg:max-h-4" />
      <OnboardingFooter className="mt-0 lg:mt-3">
        <OnboardingButton onClick={onNext} disabled={!trait} loading={saving}>
          {trait ? `Choose ${trait.label.toLowerCase()}` : 'Choose a trait'}
        </OnboardingButton>
      </OnboardingFooter>
    </div>
  );
}
