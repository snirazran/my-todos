'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Dices, Search, Star, X } from 'lucide-react';
import { Chip, Notice, PondButton } from '@/components/admin/kit';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { type QuestRewardCatalogItem, RewardTile } from '@/components/ui/QuestCards';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { seasonMonthLabel } from '@/lib/quests/seasonCalendar';
import { SEASON_ITEM_LIMITS, SEASON_SKIN_POOL_SLOTS, type SeasonSkinSlot } from '@/lib/quests/seasonLadder';
import type { Rarity, WardrobeSlot } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { dayOf, ownItems, seasonItemIds, slotOf, type AdminSeason, type RewardCatalog } from './season';

export const SLOT_LABELS: Record<WardrobeSlot, string> = {
  skin: 'Frog skins',
  hat: 'Hats',
  body: 'Outfits',
  hand_item: 'Hand items',
  container: 'Gifts',
};

type Props = {
  season: AdminSeason;
  locked: boolean;
  live: boolean;
  busy: string | null;
  itemMonths: Record<string, string>;
  currentMonth: string;
  recentUse: Map<string, string>;
  rewardItems: QuestRewardCatalogItem[];
  rewardCatalog: RewardCatalog;
  onSetItems: (itemIds: string[]) => void;
  onSetHero: (itemId: string) => void;
  onReroll: (slot?: SeasonSkinSlot) => void;
  onSwap: (slot: SeasonSkinSlot, itemId: string) => void;
};

export function SeasonItems({
  season, locked, live, busy, itemMonths, currentMonth, recentUse, rewardItems, rewardCatalog,
  onSetItems, onSetHero, onReroll, onSwap,
}: Props) {
  const [picking, setPicking] = useState<{ slot: SeasonSkinSlot | null } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const own = ownItems(season, itemMonths);
  const heroId = season.set?.heroId ?? null;
  const ids = seasonItemIds(season);
  const ordered = [...ids].sort((a, b) => (dayOf(season, a) ?? 999) - (dayOf(season, b) ?? 999));
  const ask = (key: string, action: () => void) => {
    if (live && asking !== key) {
      setAsking(key);
      return;
    }
    setAsking(null);
    action();
  };
  const working = busy !== null;

  return (
    <div>
      {live && (
        <Notice type="info" className="mb-4">
          This season is live. A change only reaches days that players have not collected yet.
        </Notice>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-md text-[13.5px] font-medium leading-snug text-muted-foreground">
          {own
            ? 'You picked these items. They stay out of the shop and packs until the month ends.'
            : 'These were picked at random from the shop. Pick your own to make them a set that only this season gives.'}
        </p>
        {!locked && season.monthKey && (
          <div className="flex flex-wrap gap-2">
            <PondButton size="sm" disabled={working} loading={busy === 'items'} onClick={() => setPicking({ slot: null })}>
              {own ? 'Change items' : 'Pick my own items'}
            </PondButton>
            {own ? (
              <PondButton size="sm" variant="ghost" disabled={working} onClick={() => ask('random', () => onSetItems([]))}>
                {asking === 'random' ? 'Yes, use random items' : 'Use random items'}
              </PondButton>
            ) : (
              <PondButton size="sm" variant="secondary" disabled={working} loading={busy === 'reroll'} onClick={() => ask('reroll', () => onReroll())}>
                <Dices className="size-4" /> {asking === 'reroll' ? 'Yes, shuffle all' : 'Shuffle all'}
              </PondButton>
            )}
          </div>
        )}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {ordered.map((id) => {
          const item = rewardCatalog[id];
          const hero = id === heroId;
          const day = dayOf(season, id);
          const slot = own ? null : slotOf(season, id);
          const rolling = busy === 'reroll' || (slot && busy === `reroll:${slot}`) || (hero && busy === 'hero');
          return (
            <li
              key={id}
              className={cn(
                'relative flex min-w-0 flex-col rounded-[20px] border-2 p-3',
                hero ? 'border-amber-400 bg-amber-400/10' : 'border-border/60 bg-background/60',
              )}
            >
              <div className="flex items-start justify-between gap-1">
                <span className="rounded-lg bg-card px-2 py-1 text-[12px] font-black leading-none text-foreground shadow-[0_1px_0_0_hsl(var(--border))]">
                  {day ? `Tier ${day}` : 'Not placed'}
                </span>
                <button
                  type="button"
                  disabled={locked || working || hero}
                  onClick={() => ask(`hero:${id}`, () => onSetHero(id))}
                  aria-label={hero ? `${item?.name ?? id} is the big prize` : `Make ${item?.name ?? id} the big prize`}
                  title={hero ? 'The big prize' : 'Make this the big prize'}
                  className="-mr-2 -mt-2 grid size-10 place-items-center rounded-full text-amber-500 transition enabled:hover:bg-amber-400/20"
                >
                  <Star className={cn('size-5', hero && 'fill-amber-400')} strokeWidth={2.5} />
                </button>
              </div>
              <div className={cn('mx-auto my-1 size-20', rolling && 'animate-pulse opacity-40')}>
                {item ? (
                  <RewardTile reward={{ type: 'ITEM', itemId: id }} rewardCatalog={rewardCatalog} isPremium={false} compact still className="size-20 rounded-2xl" />
                ) : (
                  <span className="grid size-20 place-items-center rounded-2xl border-2 border-dashed border-border text-center text-[11px] font-bold text-muted-foreground">Hidden item</span>
                )}
              </div>
              <p className="mt-1.5 truncate text-center text-[13px] font-black text-foreground">{item?.name ?? id}</p>
              <p className="truncate text-center text-[12px] font-medium text-muted-foreground">
                {asking === `hero:${id}` ? 'Tap the star again' : hero ? 'The big prize' : item ? RARITY_CONFIG[item.rarity as Rarity]?.label : ''}
              </p>
              {slot && !locked && season.monthKey && (
                <div className="mt-2 flex justify-center gap-1.5">
                  <PondButton size="sm" variant="ghost" className="px-2.5" disabled={working} onClick={() => setPicking({ slot })}>Swap</PondButton>
                  <PondButton size="sm" variant="ghost" className="px-2.5" disabled={working} onClick={() => ask(`reroll:${slot}`, () => onReroll(slot))}>
                    {asking === `reroll:${slot}` ? 'Sure?' : <><Dices className="size-4" /><span className="sr-only">Shuffle this one</span></>}
                  </PondButton>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <ItemPicker
        open={picking !== null}
        onClose={() => setPicking(null)}
        single={!!picking?.slot}
        live={live}
        monthKey={season.monthKey}
        chosen={picking?.slot ? [season.skinIds[picking.slot]].filter((id): id is string => !!id) : own ?? []}
        taken={picking?.slot ? ids : []}
        itemMonths={itemMonths}
        currentMonth={currentMonth}
        recentUse={recentUse}
        rewardItems={rewardItems}
        rewardCatalog={rewardCatalog}
        onSave={(picked) => {
          if (picking?.slot) onSwap(picking.slot, picked[0]);
          else onSetItems(picked);
          setPicking(null);
        }}
      />
    </div>
  );
}

function ItemPicker({
  open, onClose, single, live, monthKey, chosen, taken, itemMonths, currentMonth, recentUse, rewardItems, rewardCatalog, onSave,
}: {
  open: boolean;
  onClose: () => void;
  single: boolean;
  live: boolean;
  monthKey: string | null;
  chosen: string[];
  taken: string[];
  itemMonths: Record<string, string>;
  currentMonth: string;
  recentUse: Map<string, string>;
  rewardItems: QuestRewardCatalogItem[];
  rewardCatalog: RewardCatalog;
  onSave: (itemIds: string[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [slot, setSlot] = useState<WardrobeSlot | 'all'>('all');
  const [picked, setPicked] = useState<string[]>([]);
  const { min, max } = SEASON_ITEM_LIMITS;

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSlot('all');
    setPicked(chosen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const options = useMemo(() => {
    const words = query.trim().toLowerCase();
    return rewardItems.filter(
      (item) =>
        SEASON_SKIN_POOL_SLOTS.includes(item.slot as WardrobeSlot) &&
        (slot === 'all' || item.slot === slot) &&
        item.name.toLowerCase().includes(words),
    );
  }, [query, rewardItems, slot]);

  const toggle = (id: string) => {
    if (single) onSave([id]);
    else setPicked((list) => (list.includes(id) ? list.filter((entry) => entry !== id) : list.length < max ? [...list, id] : list));
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[88dvh] max-w-3xl flex-col gap-3">
        <DialogHeader>
          <DialogTitle>{single ? 'Swap this item' : 'Pick the season items'}</DialogTitle>
          <DialogDescription>
            {single
              ? 'The item stays in the shop too.'
              : `Pick ${min} to ${max}. They leave the shop and packs until the month ends.${live ? ' This season is live, so players will see the change right away.' : ''}`}
          </DialogDescription>
        </DialogHeader>
        <label className="flex shrink-0 items-center gap-2 rounded-xl border border-border bg-background px-3">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name"
            className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none md:text-sm"
          />
        </label>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          {(['all', ...SEASON_SKIN_POOL_SLOTS] as const).map((key) => (
            <Chip key={key} active={slot === key} onClick={() => setSlot(key)}>{key === 'all' ? 'All' : SLOT_LABELS[key]}</Chip>
          ))}
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-3 content-start gap-2 overflow-y-auto p-1 sm:grid-cols-5">
          {options.map((item) => {
            const month = itemMonths[item.id];
            const elsewhere = !!month && month !== monthKey && month >= currentMonth;
            const on = !single && picked.includes(item.id);
            const blocked = elsewhere || (single && taken.includes(item.id));
            const used = recentUse.get(item.id);
            return (
              <button
                key={item.id}
                type="button"
                disabled={blocked}
                aria-pressed={single ? undefined : on}
                onClick={() => toggle(item.id)}
                className={cn(
                  'relative flex min-w-0 flex-col items-center gap-1 rounded-2xl border-2 p-2 text-center transition disabled:opacity-45',
                  on ? 'border-primary bg-primary/10' : 'border-border/50 hover:border-primary/40',
                )}
              >
                {on && (
                  <span className="absolute right-1.5 top-1.5 z-10 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-4" strokeWidth={4} />
                  </span>
                )}
                <RewardTile reward={{ type: 'ITEM', itemId: item.id }} rewardCatalog={rewardCatalog} isPremium={false} compact still className="size-16 rounded-xl" />
                <span className="w-full truncate text-[12px] font-black text-foreground">{item.name}</span>
                <span className="w-full truncate text-[11.5px] font-medium text-muted-foreground">
                  {elsewhere
                    ? seasonMonthLabel(month)
                    : single && taken.includes(item.id)
                      ? 'Already in'
                      : used
                        ? `Used in ${used}`
                        : RARITY_CONFIG[item.rarity as Rarity]?.label}
                </span>
              </button>
            );
          })}
          {options.length === 0 && (
            <p className="col-span-full py-10 text-center text-sm text-muted-foreground">No item matches. Try another name.</p>
          )}
        </div>
        {!single && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border pt-3">
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {picked.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggle(id)}
                  className="inline-flex max-w-40 items-center gap-1 rounded-lg bg-muted px-2 py-1 text-[12px] font-bold text-foreground"
                >
                  <span className="truncate">{rewardCatalog[id]?.name ?? id}</span>
                  <X className="size-3.5 shrink-0" />
                  <span className="sr-only">Remove</span>
                </button>
              ))}
            </div>
            <PondButton disabled={picked.length < min} onClick={() => onSave(picked)}>
              {picked.length < min ? `Pick ${min - picked.length} more` : `Use ${picked.length} items`}
            </PondButton>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
