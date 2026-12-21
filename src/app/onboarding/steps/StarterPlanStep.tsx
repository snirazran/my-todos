'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Pencil, Plus, Repeat2, Sparkles } from 'lucide-react';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { GoalEditor } from './GoalEditor';
import useSWR, { preload } from 'swr';
import { cn } from '@/lib/utils';
import type { OnboardingStepProps } from './types';
import {
  applyStarterGoalEdits,
  barrierQuestionId,
  type StarterGoalEdit,
  parseStarterProfile,
  STARTER_BASICS_CATEGORY_ID,
  STARTER_PLAN_DEFAULT_CONFIG,
  STARTER_PROFILE_KEYS,
  type StarterPlanItem,
} from '@/lib/quests/starterPlan';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { hapticSelect } from '@/lib/haptics';
import { OnboardingHeading, OnboardingSpeechBubble, ONBOARDING_FLOW_TOP_CLASS, ONBOARDING_SPLIT_STEP_CLASS } from './OnboardingFrogHeader';
import { OnboardingButton, OnboardingFooter } from './OnboardingFooter';

type PlanResponse = {
  isActive?: boolean;
  copy?: {
    headline?: string;
    subheadline?: string;
    acceptLabel?: string;
    declineLabel?: string;
    footnote?: string;
  };
  items?: StarterPlanItem[];
};

const fetcher = (url: string) =>
  fetch(url, { signal: AbortSignal.timeout(12000) }).then((r) => {
    if (!r.ok) throw new Error(`Starter plan ${r.status}`);
    return r.json();
  });

export function readStarterEdits(selections: Record<string, string[]>): StarterGoalEdit[] {
  try {
    const edits = JSON.parse(selections.starterGoalEdits?.[0] ?? '[]');
    return Array.isArray(edits) ? edits.filter((e) => typeof e?.id === 'string') : [];
  } catch {
    return [];
  }
}

export function starterPlanParams(selections: Record<string, string[]>) {
  const areas = selections.focusAreas ?? [];
  const barriers = areas.flatMap((id) =>
    (selections[barrierQuestionId(id)] ?? [])
      .filter((answer) => answer !== 'other')
      .map((answer) => `${id}:${answer}`),
  );
  const profile = parseStarterProfile((key) => selections[key]?.[0]);
  return { areas, barriers, profile };
}

export function starterPlanUrl(selections: Record<string, string[]>) {
  const { areas, barriers, profile } = starterPlanParams(selections);
  const params = new URLSearchParams({ areas: areas.join(',') });
  if (barriers.length > 0) params.set('barriers', barriers.join(','));
  STARTER_PROFILE_KEYS.forEach((key) => {
    const value = profile[key];
    if (value) params.set(key, value);
  });
  return `/api/onboarding/starter-plan?${params.toString()}`;
}

export function preloadStarterPlan(url: string) {
  preload(url, fetcher).catch(() => {});
}

function fill(
  template: string | undefined,
  fallback: string,
  vars: { n: number; name: string; frog: string },
) {
  return (template ?? fallback)
    .replace(/\{habits\}/g, vars.n === 1 ? '1 habit' : `${vars.n} habits`)
    .replace(/\{n\}/g, String(vars.n))
    .replace(/\{name\}'s/g, vars.name ? `${vars.name}'s` : 'Your')
    .replace(/\{name\}/g, vars.name)
    .replace(/\{frog\}/g, vars.frog)
    .replace(/\s*,\s*$/, '')
    .trim();
}

export default function StarterPlanStep({ selections, onSelect, onNext, saving }: OnboardingStepProps) {
  const frog = selections.frogName?.[0]?.trim() || 'Cookie';
  const name = selections.humanName?.[0]?.trim() || '';
  const { areas, profile } = starterPlanParams(selections);
  const { data, error, mutate } = useSWR<PlanResponse>(starterPlanUrl(selections), fetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  const [editing, setEditing] = useState<string | null>(null);
  const [edits, setEdits] = useState(() => readStarterEdits(selections));
  const items = useMemo(() => {
    // A recommendation for the chosen area should stay ahead of the generic ideas,
    // even when the user leaves the follow-up question blank.
    const rank = (item: StarterPlanItem) =>
      (item.categoryId === STARTER_BASICS_CATEGORY_ID ? 1 : 0) + (item.reason ? 0 : 2);
    return [...applyStarterGoalEdits(data?.items ?? [], edits)].sort((a, b) => rank(a) - rank(b));
  }, [data, edits]);
  const [expanded, setExpanded] = useState(false);
  const [checked, setChecked] = useState<string[] | null>(null);
  const [committed, setCommitted] = useState(false);
  const seenRef = useRef(false);
  const advanced = useRef(false);

  useEffect(() => {
    if (seenRef.current || !items.length) return;
    seenRef.current = true;
    trackAnalyticsEvent('starter_plan_shown', {
      offered: items.length,
      areas: areas.length,
      barriers: items.filter((item) => !!item.reason).length,
      ...(profile.overwhelm ? { plan_load: profile.overwhelm } : {}),
    });
  }, [items, areas.length, profile.overwhelm]);

  useEffect(() => {
    if (!committed || saving || advanced.current) return;
    advanced.current = true;
    onNext();
  }, [committed, saving, onNext]);

  const commit = (ids: string[]) => {
    if (committed || saving) return;
    onSelect('starterPlanChoice', ids.length ? 'accept' : 'skip');
    const accepted = edits.filter((edit) => ids.includes(edit.id));
    const first = items.find((item) => item.id === ids[0]);
    onSelect('starterGoalEdits', accepted.length ? JSON.stringify(accepted) : '__clear__');
    onSelect('starterGoalPreview', first ? JSON.stringify([first.text, first.cadenceLabel]) : '__clear__');
    onSelect('starterPlan', '__clear__');
    ids.forEach((id) => onSelect('starterPlan', id, true));
    setCommitted(true);
  };

  const loading = !data && !error;
  const busy = saving || committed;
  const empty = !loading && !items.length;
  const previous = selections.starterPlanChoice ? selections.starterPlan ?? [] : null;
  const defaults = items.filter((item) =>
    item.categoryId !== STARTER_BASICS_CATEGORY_ID && item.reason,
  ).map((item) => item.id);
  if (!defaults.length && items.length) defaults.push(items[0].id);
  const chosen = checked ?? previous ?? (profile.goalLoad ? defaults.slice(0, 1) : defaults);
  const editingItem = items.find((item) => item.id === editing);
  const original = data?.items?.find((item) => item.id === editing);
  const ids = items.filter((item) => chosen.includes(item.id)).map((item) => item.id);
  const visible = expanded ? items : items.filter((item, index) => index < 2 || ids.includes(item.id));
  const vars = { n: ids.length, name, frog };
  const copy = data?.copy;
  const base = STARTER_PLAN_DEFAULT_CONFIG;
  const headline = copy?.headline && copy.headline !== base.headline
    ? fill(copy.headline, base.headline, vars)
    : 'What feels doable?';
  const sub = copy?.subheadline && copy.subheadline !== base.subheadline
    ? fill(copy.subheadline, base.subheadline, vars)
    : 'Pick a goal or make it your own.';
  const accept = copy?.acceptLabel && copy.acceptLabel !== base.acceptLabel
    ? fill(copy.acceptLabel, base.acceptLabel, vars)
    : ids.length === 1 ? 'Start with one goal' : `Start with ${ids.length} goals`;
  const challenges = areas.flatMap((id) => selections[barrierQuestionId(id)] ?? []);
  const message = checked && !ids.length
    ? 'We can try something else, too.'
    : checked && ids.length > 1
      ? 'You can change these anytime.'
      : profile.goalLoad || profile.overwhelm === 'weekly'
    ? 'On busy days, we can start with just one.'
    : challenges.includes('distracted') || challenges.includes('focus')
      ? 'When focus slips, let’s try one small change.'
      : challenges.includes('low-energy') || profile.support === 'just-me'
        ? 'I’m here to cheer you on. Let’s start small.'
        : items.some((item) => item.reason)
          ? 'I found a small way to get started.'
          : 'One small goal is plenty to start.';

  return (
    <div className={cn('relative flex flex-1 flex-col', ONBOARDING_SPLIT_STEP_CLASS)}>
      <OnboardingSpeechBubble message={message} />
      <div className={cn('relative z-20 mx-auto flex w-full max-w-md flex-col', ONBOARDING_FLOW_TOP_CLASS)}>
        <OnboardingHeading
          title={empty ? 'Start your own list' : headline}
          subtitle={loading ? 'Finding a few ideas…' : empty
            ? error ? 'We couldn’t load your goals. Try again or add your own in Today.' : 'You can add your first goal in Today.'
            : sub}
        />
        {loading && <div role="status" className="mt-6 h-16 rounded-2xl bg-muted motion-safe:animate-pulse" />}
        <ul aria-label="Suggested goals" className="mt-4 flex flex-col gap-2.5">
          {visible.map((item, index) => {
            const active = ids.includes(item.id);
            const edited = edits.some((edit) => edit.id === item.id);
            const reason = !edited && item.reason;
            return (
              <li
                key={item.id}
                className={cn(
                  'relative rounded-[20px] border-2 bg-card transition-colors',
                  active ? 'border-primary bg-primary/[0.055] shadow-[0_3px_0_hsl(var(--primary)/.16)]' : 'border-border/70',
                )}
              >
                {index === 0 && (
                  <div className="flex items-center gap-1.5 px-4 pt-3 text-[13px] font-bold leading-tight text-primary">
                    <Sparkles aria-hidden className="size-4 shrink-0 fill-amber-300 text-amber-600 dark:text-amber-300" />
                    <span className="break-words">{edited ? 'Your own version' : `${frog}’s pick`}{reason && ` · ${reason}`}</span>
                  </div>
                )}
                <div className="flex items-center">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={active}
                    aria-label={[item.text, reason, item.cadenceLabel].filter(Boolean).join(', ')}
                    onClick={() => {
                      hapticSelect();
                      setChecked(active ? ids.filter((id) => id !== item.id) : [...ids, item.id]);
                    }}
                    disabled={busy}
                    className="flex min-h-[72px] min-w-0 flex-1 items-center gap-3 rounded-[18px] py-2.5 pl-3.5 text-left transition-transform active:scale-[0.985] narrow:gap-2 narrow:pl-2"
                  >
                    <GoalArt text={item.text} taskRow />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-[16px] font-semibold leading-snug narrow:text-sm">{item.text}</span>
                      <span className="mt-1 flex items-center gap-1.5 text-[13px] font-medium leading-tight text-muted-foreground">
                        <Repeat2 aria-hidden className="size-4 shrink-0" />
                        {item.cadenceLabel}{index > 0 && reason && ` · ${reason}`}
                      </span>
                    </span>
                    <span aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-full', active ? 'bg-primary text-primary-foreground' : 'bg-muted text-primary')}>
                      {active ? <Check className="size-[18px]" strokeWidth={3.25} /> : <Plus className="size-[18px]" strokeWidth={2.75} />}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${item.text}`}
                    aria-haspopup="dialog"
                    disabled={busy}
                    className="mx-0.5 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-primary"
                    onClick={() => setEditing(item.id)}
                  >
                    <Pencil aria-hidden className="size-[17px]" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        {editingItem && original && (
          <GoalEditor
            item={editingItem}
            original={original}
            onClose={() => setEditing(null)}
            onSave={(edit) => {
              hapticSelect();
              const others = edits.filter((e) => e.id !== edit.id);
              setEdits(edit.text === original.text && edit.cadence === original.cadence ? others : [...others, edit]);
              if (!ids.includes(edit.id)) setChecked([...ids, edit.id]);
              setEditing(null);
            }}
          />
        )}
        {visible.length < items.length && (
          <button
            type="button"
            className="mt-1 flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-bold text-primary hover:bg-primary/5"
            onClick={() => setExpanded(true)}
          >
            See {items.length - visible.length} more {items.length - visible.length === 1 ? 'idea' : 'ideas'}
            <ChevronDown className="size-4" aria-hidden />
          </button>
        )}
        {error && <OnboardingButton variant="ghost" className="mx-auto" onClick={() => void mutate()}>Try again</OnboardingButton>}
      </div>
      <div className="flex-1 lg:max-h-5" />
      <OnboardingFooter className="mt-2" hint={copy?.footnote && copy.footnote !== base.footnote ? fill(copy.footnote, '', vars) : undefined}>
        {ids.length > 0 && (
          <OnboardingButton onClick={() => commit(ids)} disabled={busy}>{accept}</OnboardingButton>
        )}
        <OnboardingButton
          variant={ids.length || loading ? 'ghost' : 'primary'}
          onClick={() => commit([])}
          disabled={busy}
        >
          {copy?.declineLabel && copy.declineLabel !== base.declineLabel
            ? fill(copy.declineLabel, base.declineLabel, vars) : 'I’ll add my own goals'}
        </OnboardingButton>
      </OnboardingFooter>
    </div>
  );
}
