'use client';

import { useEffect, useState } from 'react';
import { Chip, Field, Notice, NumberInput, PondButton, Segmented, inputClass } from '@/components/admin/kit';
import {
  SEASON_PASS_LIMITS,
  SEASON_SKIN_POOL_SLOTS,
  SEASON_SKIN_SLOTS,
} from '@/lib/quests/seasonLadder';
import { RARITY_ORDER, type Rarity, type WardrobeSlot } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import type { AdminTemplate } from './season';

const SLOT_LABELS: Record<WardrobeSlot, string> = {
  skin: 'Frog skins',
  hat: 'Hats',
  body: 'Outfits',
  hand_item: 'Hand items',
  container: 'Gifts',
};

const NUMBERS: Array<[keyof typeof SEASON_PASS_LIMITS, string, string]> = [
  ['tierCount', 'Tiers', 'How many prize steps a season has.'],
  ['tasksPerStep', 'Tasks a day', 'Finished tasks that earn one step.'],
  ['stepsPerTier', 'Steps per tier', 'Days it takes to reach the next tier.'],
  ['graceHours', 'Extra hours after the month', 'How long people can still finish and collect.'],
];

export function SeasonRules({ template, busy, onSave }: {
  template: AdminTemplate;
  busy: string | null;
  onSave: (rules: AdminTemplate) => void;
}) {
  const [draft, setDraft] = useState(template);
  useEffect(() => setDraft(template), [template]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(template);
  const steps = draft.tierCount * draft.stepsPerTier;
  const shortest = 28 + (draft.graceMode === 'climb' ? Math.floor(draft.graceHours / 24) : 0);
  const spare = shortest - steps;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {NUMBERS.map(([key, label, hint]) => (
          <Field key={key} label={label} hint={hint}>
            <NumberInput
              min={SEASON_PASS_LIMITS[key].min}
              max={SEASON_PASS_LIMITS[key].max}
              value={draft[key]}
              onChange={(value) => setDraft({ ...draft, [key]: Math.floor(value) })}
            />
          </Field>
        ))}
      </div>
      <Notice type={spare < 0 ? 'error' : 'info'}>
        {spare < 0
          ? `The pass takes ${steps} days and February gives ${shortest}, so nobody could finish it.`
          : `The pass takes ${steps} days. Even in February, people can miss ${spare} ${spare === 1 ? 'day' : 'days'} and still finish.`}
      </Notice>
      <div className="grid gap-2">
        <p className="text-[12px] font-black text-muted-foreground">After the month ends</p>
        <Segmented
          value={draft.graceMode}
          onChange={(graceMode) => setDraft({ ...draft, graceMode })}
          options={[
            { value: 'climb', label: 'Keep climbing' },
            { value: 'claim', label: 'Only collect' },
          ]}
        />
      </div>
      <div className="grid gap-2">
        <p className="text-[12px] font-black text-muted-foreground">Random items come from</p>
        <div className="flex flex-wrap gap-2">
          {SEASON_SKIN_POOL_SLOTS.map((slot) => {
            const on = draft.skinPool.includes(slot);
            return (
              <Chip
                key={slot}
                active={on}
                onClick={() => {
                  const skinPool = on ? draft.skinPool.filter((entry) => entry !== slot) : [...draft.skinPool, slot];
                  if (skinPool.length > 0) setDraft({ ...draft, skinPool });
                }}
              >
                {SLOT_LABELS[slot]}
              </Chip>
            );
          })}
        </div>
      </div>
      <div className="grid gap-2">
        <p className="text-[12px] font-black text-muted-foreground">How rare each random item is</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
          {SEASON_SKIN_SLOTS.map((slot, index) => (
            <Field key={slot.key} label={index === 0 ? 'Big prize' : `Item ${index + 1}`}>
              <select
                value={draft.slotRarities[slot.key]}
                onChange={(event) =>
                  setDraft({ ...draft, slotRarities: { ...draft.slotRarities, [slot.key]: event.target.value as Rarity } })
                }
                className={cn(inputClass, 'capitalize')}
              >
                {RARITY_ORDER.map((rarity) => <option key={rarity} value={rarity}>{rarity}</option>)}
              </select>
            </Field>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <p className="mr-auto text-[12.5px] font-medium text-muted-foreground">Saving updates months that have not started. The live one keeps its rules.</p>
        <PondButton variant="ghost" disabled={!dirty || busy !== null} onClick={() => setDraft(template)}>Undo</PondButton>
        <PondButton disabled={!dirty || busy !== null} loading={busy === 'rules'} onClick={() => onSave(draft)}>Save rules</PondButton>
      </div>
    </div>
  );
}
