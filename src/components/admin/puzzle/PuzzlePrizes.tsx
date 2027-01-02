'use client';

import { useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { AdminCard, IconTile, PondButton, Segmented, ToggleRow } from '@/components/admin/kit';
import { GiftArt } from '@/components/admin/grants/GiftArt';
import { GiftGrid } from '@/components/admin/grants/GiftGrid';
import type { GiftItem } from '@/components/admin/grants/grants';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { FlyMark } from '@/components/ui/FlyAmount';
import { Icon } from '@/components/ui/Icon';
import { PLAIN_TONE } from '@/components/ui/skins/DressingRoom';
import { PUZZLE_LIMITS, type PuzzleEvent, type PuzzlePrize } from '@/lib/quests/puzzleEvent';
import { cn } from '@/lib/utils';
import { prizeKey } from './puzzle';

const FIRST_FLIES = 500;
const FLY_STEP = 100;

export type PrizeShelves = Record<GiftItem['kind'], GiftItem[] | null>;

function Stepper({ value, max, step, name, onChange }: {
  value: number; max: number; step: number; name: string; onChange: (next: number) => void;
}) {
  const set = (next: number) => onChange(Math.min(max, Math.max(1, Math.round(next) || 1)));
  const button = 'grid h-9 w-8 shrink-0 place-items-center text-muted-foreground transition hover:text-foreground disabled:opacity-30';
  return (
    <span className="flex w-full items-center rounded-xl border border-border bg-background">
      <button type="button" aria-label={`Less ${name}`} disabled={value <= 1} onClick={() => set(value - step)} className={button}>
        <Minus className="size-4" strokeWidth={3} />
      </button>
      <input
        inputMode="numeric"
        aria-label={`Amount of ${name}`}
        value={value}
        onChange={(event) => set(Number(event.target.value.replace(/\D/g, '')))}
        className="h-9 w-0 min-w-0 flex-1 bg-transparent text-center text-[14px] font-black tabular-nums outline-none"
      />
      <button type="button" aria-label={`More ${name}`} disabled={value >= max} onClick={() => set(value === 1 && step > 1 ? step : value + step)} className={button}>
        <Plus className="size-4" strokeWidth={3} />
      </button>
    </span>
  );
}

export function PuzzlePrizes({ event, shelves, items, onChange }: {
  event: PuzzleEvent;
  shelves: PrizeShelves;
  items: Record<string, GiftItem>;
  onChange: (patch: Partial<PuzzleEvent>) => void;
}) {
  const [picking, setPicking] = useState<GiftItem['kind'] | null>(null);
  const { prizes } = event;
  const loaded = !!shelves.item && !!shelves.furniture;
  const full = prizes.length >= PUZZLE_LIMITS.maxPrizes;
  const wardrobe = prizes.some((prize) => {
    const item = items[prizeKey(prize)];
    return item?.kind === 'item' && item.slot !== 'container';
  });
  const setPrizes = (next: PuzzlePrize[]) => onChange({ prizes: next });
  const toggle = (item: GiftItem) => {
    const key = prizeKey(item);
    if (prizes.some((prize) => prizeKey(prize) === key)) setPrizes(prizes.filter((prize) => prizeKey(prize) !== key));
    else if (!full) setPrizes([...prizes, { kind: item.kind, id: item.id, amount: 1 }]);
  };

  return (
    <AdminCard
      title="Prizes"
      subtitle="Whoever finishes the puzzle gets everything here."
      icon={<Icon name="closetPacks" />}
      tone="sun"
    >
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(108px,1fr))] gap-3">
        {prizes.map((prize) => {
          const key = prizeKey(prize);
          const item = items[key];
          const flies = prize.kind === 'flies';
          const name = flies ? 'Flies' : item?.name ?? (loaded ? 'Not in the catalog' : 'Loading');
          return (
            <li key={key} className="relative flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-border/70 p-2.5 text-center">
              {flies ? (
                <span className={cn('grid aspect-square w-full place-items-center rounded-2xl', PLAIN_TONE)}><FlyMark size={64} /></span>
              ) : item ? (
                <GiftArt item={item} className="w-full" />
              ) : (
                <span className={cn('aspect-square w-full rounded-2xl bg-muted', !loaded && 'animate-pulse')} />
              )}
              <span className={cn('line-clamp-2 min-h-8 text-[12.5px] font-bold leading-tight', loaded && !flies && !item && 'text-red-600 dark:text-red-400')}>{name}</span>
              <Stepper
                name={name}
                value={prize.amount}
                step={flies ? FLY_STEP : 1}
                max={flies ? PUZZLE_LIMITS.maxFlies : PUZZLE_LIMITS.maxAmount}
                onChange={(amount) => setPrizes(prizes.map((other) => (prizeKey(other) === key ? { ...other, amount } : other)))}
              />
              <button
                type="button"
                aria-label={`Remove ${name}`}
                onClick={() => setPrizes(prizes.filter((other) => prizeKey(other) !== key))}
                className="absolute right-1 top-1 grid size-9 place-items-center rounded-full bg-card/90 text-muted-foreground transition hover:bg-red-500 hover:text-white"
              >
                <X className="size-4" strokeWidth={3} />
              </button>
            </li>
          );
        })}
        {!prizes.length && (
          <li className="col-span-full rounded-2xl border-2 border-dashed border-border px-4 py-8 text-center text-[13px] font-bold text-muted-foreground">
            No prizes yet. Add the first one below.
          </li>
        )}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <PondButton variant="secondary" onClick={() => setPicking('item')} disabled={full}>
          <Plus className="size-4" strokeWidth={3} /> Cosmetics
        </PondButton>
        <PondButton variant="secondary" onClick={() => setPicking('furniture')} disabled={full}>
          <Plus className="size-4" strokeWidth={3} /> Furniture
        </PondButton>
        <PondButton
          variant="secondary"
          disabled={full || prizes.some((prize) => prize.kind === 'flies')}
          onClick={() => setPrizes([...prizes, { kind: 'flies', amount: FIRST_FLIES }])}
        >
          <Plus className="size-4" strokeWidth={3} /> Flies
        </PondButton>
        <span className="text-[12px] font-bold tabular-nums text-muted-foreground">{prizes.length} of {PUZZLE_LIMITS.maxPrizes}</span>
      </div>
      {wardrobe && (
        <div className="mt-5 border-t border-border/70 pt-4">
          <ToggleRow
            title="Only from the puzzle"
            description="Until the event ends, these clothes stay out of the shop, the packs and the trades."
            checked={event.exclusive}
            onChange={(exclusive) => onChange({ exclusive })}
          />
        </div>
      )}

      <Dialog open={!!picking} onOpenChange={(open) => !open && setPicking(null)}>
        <DialogContent
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="flex h-dvh w-full max-w-none flex-col rounded-none border-0 bg-card px-4 pb-0 pt-[calc(8px+env(safe-area-inset-top))] sm:p-4 sm:pb-0 lg:h-[86dvh] lg:max-w-4xl lg:rounded-[24px] lg:p-5 lg:pb-0"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 pb-3">
            <DialogTitle className="text-[18px] font-black">Choose prizes</DialogTitle>
            <button type="button" onClick={() => setPicking(null)} aria-label="Close" className="-mr-2 grid size-11 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground">
              <X className="size-5" />
            </button>
          </div>
          {picking && (
            <>
              <div className="pb-3">
                <Segmented
                  value={picking}
                  onChange={setPicking}
                  options={[{ value: 'item', label: 'Cosmetics' }, { value: 'furniture', label: 'Furniture' }]}
                />
              </div>
              <GiftGrid
                key={picking}
                kind={picking}
                items={shelves[picking] ?? []}
                loaded={!!shelves[picking]}
                picked={new Set(prizes.flatMap((prize) => (prize.kind === picking && prize.id ? [prize.id] : [])))}
                player={null}
                onToggle={toggle}
                className="flex-1"
              />
            </>
          )}
          <div className="-mx-4 flex shrink-0 items-center gap-3 border-t border-border bg-card px-4 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5 lg:-mx-5 lg:rounded-b-[24px] lg:px-5">
            <ul className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]">
              {prizes.map((prize) => {
                const item = items[prizeKey(prize)];
                return (
                  <li key={prizeKey(prize)} className="shrink-0">
                    {item ? <GiftArt item={item} className="size-12" /> : <IconTile className="size-12"><FlyMark size={28} /></IconTile>}
                  </li>
                );
              })}
            </ul>
            {full && <span className="text-[12px] font-bold text-muted-foreground">That is the most, {PUZZLE_LIMITS.maxPrizes}</span>}
            <PondButton onClick={() => setPicking(null)} className="shrink-0">Done</PondButton>
          </div>
        </DialogContent>
      </Dialog>
    </AdminCard>
  );
}

