'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { starterCadenceLabel, type StarterGoalEdit, type StarterPlanItem } from '@/lib/quests/starterPlan';
import { cn } from '@/lib/utils';
import { OnboardingButton } from './OnboardingFooter';

type Props = {
  original: StarterPlanItem;
  item: StarterPlanItem;
  onSave: (edit: StarterGoalEdit) => void;
  onClose: () => void;
};

export function GoalEditor({ original, item, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(item.text);
  const [cadence, setCadence] = useState(item.cadence);
  const options = ['daily', 'weekdays', 'weekend'] as const;

  useLayoutEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="goal-edit-title"
      onCancel={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-32px)] max-w-md overflow-y-auto rounded-[28px] bg-background p-0 text-foreground backdrop:bg-[#0d3328]/45 backdrop:backdrop-blur-sm"
    >
      <form
        className="p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim() && text.trim().length <= 100) onSave({ id: item.id, text: text.trim(), cadence });
        }}
      >
        <header className="flex items-center gap-3">
          <GoalArt text={text || item.text} taskRow />
          <h2 id="goal-edit-title" className="flex-1 text-xl font-bold tracking-tight">Make it yours</h2>
          <button type="button" aria-label="Cancel changes" className="grid size-11 place-items-center rounded-full bg-muted" onClick={onClose}>
            <X className="size-5" />
          </button>
        </header>
        <label className="mt-6 block text-sm font-bold">
          Your goal
          <textarea
            className="mt-2 block w-full resize-none rounded-2xl border-2 border-border bg-card p-3 text-base font-semibold focus:border-primary"
            rows={3}
            maxLength={100}
            required
            value={text}
            onChange={(e) => setText(e.target.value.replace(/[\r\n]+/g, ' '))}
          />
        </label>
        <fieldset className="mt-5 flex flex-wrap gap-2">
          <legend className="mb-2 text-sm font-bold">Repeat</legend>
          {([...options, ...(original.cadence === 'custom' ? ['custom' as const] : [])]).map((value) => (
            <label key={value} className={cn(
              'flex min-h-11 flex-auto cursor-pointer items-center justify-center rounded-xl border-2 px-2 text-[13px] font-bold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary',
              cadence === value ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card',
            )}>
              <input type="radio" name="repeat" className="sr-only" checked={cadence === value} onChange={() => setCadence(value)} />
              {starterCadenceLabel(value, original.days)}
            </label>
          ))}
        </fieldset>
        <OnboardingButton type="submit" className="mt-6 mb-1 md:w-full" disabled={!text.trim() || text.trim().length > 100}>
          Use this goal
        </OnboardingButton>
      </form>
    </dialog>
  );
}
