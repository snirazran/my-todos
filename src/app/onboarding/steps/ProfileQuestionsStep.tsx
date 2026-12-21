'use client';

import { useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { TaskFrog } from '@/components/ui/buddy/TaskFrog';
import useSWR, { preload } from 'swr';
import { cn } from '@/lib/utils';
import type { OnboardingStepProps } from './types';
import type { MacroCategoryDefinition } from '@/lib/quests/types';
import {
  barrierQuestionId, STARTER_BARRIER_FOLLOW_UPS, type StarterBarrierPrompt,
} from '@/lib/quests/starterPlan';
import {
  OnboardingHeading, OnboardingSpeechBubble,
  ONBOARDING_FLOW_TOP_CLASS, ONBOARDING_SPLIT_STEP_CLASS,
} from './OnboardingFrogHeader';
import { OnboardingButton, OnboardingFooter } from './OnboardingFooter';
import { hapticSelect } from '@/lib/haptics';

type ProfileQuestion = {
  id: string;
  title: string;
  options: { id: string; label: string; icon?: string }[];
};

const PREFERENCES = [
  { key: 'goalLoad', value: 'light', title: 'Keep it simple', detail: 'Start with just one goal selected', look: 'sprout', reply: 'One little win is plenty for today.' },
  { key: 'eveningGoal', value: 'wind-down', title: 'Help me wind down', detail: 'Suggest a bedtime habit', look: 'wizard', reply: 'I’ll look for a little evening ritual.' },
  { key: 'movementStyle', value: 'gentle', title: 'Keep movement gentle', detail: 'Try a minute of easy movement', look: 'bubble', reply: 'You set the pace. I’ll keep it gentle.' },
  { key: 'goalCompany', value: 'solo', title: 'Just the two of us', detail: 'Choose goals I can do solo', look: 'shades', reply: 'Just us. No group plans needed.' },
] as const;

const preferences: ProfileQuestion = {
  id: 'preferences', title: 'What works for you?', options: [],
};

const FOCUS_AREAS_URL = '/api/onboarding/categories';

type FocusAreaCategory = MacroCategoryDefinition & {
  barriers?: StarterBarrierPrompt | null;
  support?: { emoji: string; label: string };
};

const fetcher = async (url: string) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Could not load focus areas');
  return response.json();
};

export function preloadFocusAreas() {
  preload(FOCUS_AREAS_URL, fetcher).catch(() => {});
}

export function useProfileQuestions(selections: Record<string, string[]>, enabled = true) {
  const { data, isLoading, mutate } = useSWR<{ macroCategories?: FocusAreaCategory[] }>(
    enabled ? FOCUS_AREAS_URL : null, fetcher, { revalidateOnFocus: false },
  );
  const picked = selections.focusAreas;
  const questions = useMemo(() => {
    const categories = data?.macroCategories ?? [];
    const focus: ProfileQuestion = {
      id: 'focusAreas',
      title: 'What would make your day easier?',
      options: categories.map((c) => ({
        id: c.id,
        label: c.support?.label || c.name,
        icon: c.support?.emoji,
      })),
    };
    const byId = new Map(categories.map((c) => [c.id, c]));
    const followUps = (picked ?? [])
      .map((id) => byId.get(id))
      .filter((c): c is FocusAreaCategory & { barriers: StarterBarrierPrompt } => !!c?.barriers)
      .slice(0, STARTER_BARRIER_FOLLOW_UPS)
      .map(
        (c): ProfileQuestion => ({
          id: barrierQuestionId(c.id),
          title: c.barriers.title,
          options: c.barriers.options.map((o) => ({ id: o.id, label: o.label, icon: o.emoji })),
        }),
      );
    return [focus, ...followUps, preferences];
  }, [data, picked]);

  return { questions, isLoading, retry: () => void mutate() };
}

type Props = OnboardingStepProps & ReturnType<typeof useProfileQuestions> & {
  subStep: number;
  onSubStepChange: (index: number) => void;
};

export default function ProfileQuestionsStep({
  selections, onSelect, onNext, saving, subStep, onSubStepChange, questions, isLoading, retry,
}: Props) {
  const index = Math.min(subStep, questions.length - 1);
  const question = questions[index];
  const focus = index === 0;
  const tailoring = question.id === 'preferences';
  const selected = selections[question.id] ?? [];
  const empty = question.options.length === 0;
  const advance = () => index < questions.length - 1 ? onSubStepChange(index + 1) : onNext();
  const [lastKey, setLastKey] = useState<string>();
  const selectedPreferences = PREFERENCES.filter((pref) => selections[pref.key]?.[0] === pref.value);
  const lastPreference = selectedPreferences.find((pref) => pref.key === lastKey) ?? selectedPreferences.at(-1);
  const message = tailoring
    ? lastPreference?.reply ?? 'I’ll use this to choose your first goals.'
    : focus ? 'I’ll find small goals that fit your day.' : 'I’ll use this to pick a place to start.';

  return (
    <div className={cn('relative flex flex-1 flex-col', ONBOARDING_SPLIT_STEP_CLASS)}>
      <OnboardingSpeechBubble message={message} />
      <div className={cn('relative z-20 mx-auto flex w-full max-w-md flex-col', ONBOARDING_FLOW_TOP_CLASS)}>
        <OnboardingHeading
          title={question.title}
          subtitle={tailoring ? 'Pick any that fit. I’ll adjust your plan.' : focus ? 'Pick one or more, or start with the basics.' : 'Choose any that sound familiar.'}
        />
        <div className="mt-5 flex w-full flex-col gap-2.5">
          {tailoring && PREFERENCES.map((pref) => {
            const active = selections[pref.key]?.[0] === pref.value;
            return (
              <button
                key={pref.key}
                type="button"
                aria-pressed={active}
                disabled={saving}
                onClick={() => {
                  hapticSelect();
                  setLastKey(pref.key);
                  onSelect(pref.key, active ? '__clear__' : pref.value);
                }}
                className={cn(
                  'flex min-h-[66px] items-center gap-3 rounded-[18px] border-2 px-3.5 py-2 text-left transition-colors narrow:gap-2 narrow:px-2',
                  active ? 'border-primary bg-primary/10' : 'border-border/70 bg-card hover:border-primary/50',
                )}
              >
                <span aria-hidden className="shrink-0 text-[35px] narrow:text-[28px]"><TaskFrog look={pref.look} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold leading-tight">{pref.title}</span>
                  <span className="mt-1 block text-[13px] font-medium leading-tight text-muted-foreground">{pref.detail}</span>
                </span>
                <span aria-hidden className={cn('grid size-7 shrink-0 place-items-center rounded-full', active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                  {active ? <Check className="size-4" strokeWidth={3.5} /> : <Plus className="size-4" />}
                </span>
              </button>
            );
          })}
          {!tailoring && empty && (isLoading ? (
            <p role="status" className="py-6 text-center text-sm text-muted-foreground">Finding ideas…</p>
          ) : (
            <div role="status" className="text-center">
              <p className="text-sm text-muted-foreground">We couldn’t load the choices. You can still start with a simple plan.</p>
              <OnboardingButton variant="ghost" className="mx-auto" onClick={retry}>Try again</OnboardingButton>
            </div>
          ))}
          {question.options.map((option) => {
            const active = selected.includes(option.id);
            return (
              <button
                type="button"
                key={option.id}
                aria-pressed={active}
                disabled={saving}
                onClick={() => {
                  hapticSelect();
                  onSelect(question.id, option.id, true);
                }}
                className={cn(
                  'flex min-h-[60px] items-center gap-3 rounded-2xl border-2 px-3.5 py-2 text-left text-[15px] font-extrabold leading-snug transition-[background-color,border-color,transform] active:scale-[0.98] focus-visible:outline-primary',
                  active ? 'border-primary bg-primary/10 text-primary' : 'border-border/70 bg-card [@media(hover:hover)]:hover:border-primary/50',
                )}
              >
                {option.icon && <span aria-hidden className="text-[26px]">{option.icon}</span>}
                <span className="flex-1">{option.label}</span>
                <span aria-hidden className={cn('grid size-7 shrink-0 place-items-center rounded-full', active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                  {active ? <Check className="size-4" strokeWidth={3.5} /> : <Plus className="size-4" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex-1 lg:max-h-6" />
      <OnboardingFooter>
        <OnboardingButton onClick={advance} disabled={saving} variant={!focus && !tailoring && selected.length === 0 ? 'secondary' : 'primary'}>
          {tailoring ? 'See my plan' : selected.length > 0 ? 'Continue' : focus ? 'Start with the basics' : 'Skip this question'}
        </OnboardingButton>
      </OnboardingFooter>
    </div>
  );
}
