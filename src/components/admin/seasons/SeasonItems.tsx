'use client';

import { useMemo, useState } from 'react';
import {
  closestCenter, DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { Dices, Star, Undo2, X } from 'lucide-react';
import { Notice, PondButton, ToggleRow } from '@/components/admin/kit';
import { GiftArt } from '@/components/admin/grants/GiftArt';
import { GiftGrid, type GiftMark } from '@/components/admin/grants/GiftGrid';
import type { Cosmetic, GiftItem } from '@/components/admin/grants/grants';
import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { seasonMonthLabel, seasonMonthWindow } from '@/lib/quests/seasonCalendar';
import { SEASON_ITEM_TIERS, SEASON_PACK_IDS, SEASON_SKIN_POOL_SLOTS } from '@/lib/quests/seasonLadder';
import { isAvailableAt, isPuzzleLocked } from '@/lib/skins/availability';
import type { WardrobeSlot } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import {
  clearTier, isPack, nextEmptyTier, placeOnTier, swapTiers, tidy, usualPacks,
  type AdminSeason, type AdminTemplate, type CalendarPayload, type PlusPlan,
} from './season';

type Props = {
  season: AdminSeason;
  plan: PlusPlan;
  edited: boolean;
  locked: boolean;
  live: boolean;
  saving: boolean;
  template: AdminTemplate;
  itemMonths: Record<string, string>;
  itemWindows: NonNullable<CalendarPayload['itemWindows']>;
  currentMonth: string;
  recentUse: Map<string, string>;
  rewardItems: QuestRewardCatalogItem[];
  onChange: (plan: PlusPlan) => void;
  onUndo?: () => void;
};

const NOBODY: ReadonlySet<string> = new Set();
const underPointer: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length > 0 || args.pointerCoordinates ? hits : closestCenter(args);
};
const randomOf = <T,>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];

export function SeasonItems({
  season, plan, edited, locked, live, saving, template, itemMonths, itemWindows, currentMonth, recentUse, rewardItems, onChange, onUndo,
}: Props) {
  const { tierCount, monthKey } = season;
  const [selected, setSelected] = useState(() => nextEmptyTier(plan, 0, tierCount) ?? 1);
  const [dragged, setDragged] = useState<GiftItem | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );
  const usual = useMemo(() => usualPacks(tierCount), [tierCount]);
  const items = useMemo(
    () =>
      rewardItems
        .filter((item) => SEASON_PACK_IDS.includes(item.id) || SEASON_SKIN_POOL_SLOTS.includes(item.slot as WardrobeSlot))
        .map((item) => ({ ...item, kind: 'item' }) as Cosmetic),
    [rewardItems],
  );
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const tierOf = new Map(Object.entries(plan.tiers).filter(([, id]) => !isPack(id)).map(([tier, id]) => [id, Number(tier)]));
  const elsewhere = (id: string) => {
    const month = itemMonths[id];
    return month && month !== monthKey && month >= currentMonth ? month : null;
  };

  const itemTiers = Math.min(SEASON_ITEM_TIERS, tierCount);
  const tiers = Array.from({ length: tierCount }, (_, index) => index + 1);
  const filled = tiers.slice(0, itemTiers).filter((tier) => plan.tiers[tier] && !isPack(plan.tiers[tier])).length;
  const empty = tiers.slice(0, itemTiers).filter((tier) => !plan.tiers[tier]);
  const current = Math.min(selected, tierCount);
  const pick = plan.tiers[current];
  const shownId = pick ?? usual[current - 1];
  const shown = byId.get(shownId);
  const frozen = locked || saving;

  const pool = useMemo(() => {
    const starts = monthKey ? seasonMonthWindow(monthKey).startsAt : new Date(season.startsAt);
    return items.filter((item) => {
      const windows = { id: item.id, ...itemWindows[item.id] };
      return template.skinPool.includes(item.slot) && isAvailableAt(windows, starts) && !isPuzzleLocked(windows, starts);
    });
  }, [itemWindows, items, monthKey, season.startsAt, template.skinPool]);
  const randomItem = (taken: Set<string>) => {
    const open = pool.filter((item) => !taken.has(item.id) && !elsewhere(item.id));
    const fresh = open.filter((item) => !recentUse.has(item.id));
    const rarity = randomOf(Object.values(template.slotRarities));
    return randomOf(fresh.filter((item) => item.rarity === rarity)) ?? randomOf(fresh) ?? randomOf(open);
  };
  const placed = () => new Set(Object.values(plan.tiers));

  const pickItem = (item: GiftItem) => {
    const before = plan.tiers[current];
    const next = placeOnTier(plan, current, item.id, usual);
    onChange(next);
    if (!before) setSelected(nextEmptyTier(next, current, tierCount) ?? current);
  };
  const fillEmpty = () => {
    const taken = placed();
    const next = { ...plan.tiers };
    for (const tier of empty) {
      const item = randomItem(taken);
      if (!item) break;
      taken.add(item.id);
      next[tier] = item.id;
    }
    onChange(tidy({ ...plan, tiers: next }, usual));
  };
  const clearAll = () => {
    onChange(tidy({ ...plan, tiers: {} }, usual));
    setSelected(1);
  };

  const startDrag = ({ active }: DragStartEvent) => {
    const { tier, item } = active.data.current ?? {};
    setDragged(item ?? byId.get(plan.tiers[tier] ?? usual[tier - 1]) ?? null);
  };
  const endDrag = ({ active, over }: DragEndEvent) => {
    setDragged(null);
    const to = over?.data.current?.tier as number | undefined;
    const { tier: from, item } = active.data.current ?? {};
    if (!to || frozen || from === to) return;
    onChange(item ? placeOnTier(plan, to, item.id, usual) : swapTiers(plan, from, to, usual));
    setSelected(to);
  };

  const markOf = (item: GiftItem): GiftMark | null => {
    const month = elsewhere(item.id);
    if (month) return { text: seasonMonthLabel(month).split(' ')[0], blocked: true };
    const tier = tierOf.get(item.id);
    if (tier) return { text: `Tier ${tier}` };
    const used = recentUse.get(item.id);
    return used ? { text: `In ${used}` } : null;
  };
  const freshOnly = useMemo(
    () => ({
      label: 'Not used yet',
      used: (item: GiftItem) => recentUse.has(item.id) || Object.values(plan.tiers).includes(item.id),
    }),
    [plan.tiers, recentUse],
  );

  const board = (list: number[]) =>
    list.map((tier) => (
      <TierTile
        key={tier}
        tier={tier}
        item={byId.get(plan.tiers[tier] ?? usual[tier - 1])}
        missingId={plan.tiers[tier]}
        empty={tier <= itemTiers && !plan.tiers[tier]}
        hero={!!plan.heroId && plan.tiers[tier] === plan.heroId}
        selected={!locked && tier === current}
        frozen={frozen}
        onSelect={() => setSelected(tier)}
      />
    ));
  const beside = tierCount - itemTiers <= 4;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={underPointer}
      onDragStart={startDrag}
      onDragEnd={endDrag}
      onDragCancel={() => setDragged(null)}
    >
      {live && (
        <Notice type="info" className="mb-4">
          This season is live. A change only reaches days that players have not collected yet.
        </Notice>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-md text-[13.5px] font-medium leading-snug text-muted-foreground">
          <strong className="font-black text-foreground">{filled} of {itemTiers} tiers have an item.</strong>{' '}
          {locked
            ? 'This season has ended, so its prizes are locked.'
            : 'Choose a tier, then an item below. Drag to move things around.'}
        </p>
        {!locked && (
          <div className="flex flex-wrap gap-2">
            {onUndo && (
              <PondButton size="sm" variant="ghost" disabled={saving} onClick={onUndo}>
                <Undo2 className="size-4" /> Undo
              </PondButton>
            )}
            <PondButton size="sm" variant="ghost" disabled={saving || Object.keys(plan.tiers).length === 0} onClick={clearAll}>
              Clear all
            </PondButton>
            <PondButton size="sm" variant="secondary" disabled={saving || empty.length === 0 || pool.length === 0} onClick={fillEmpty}>
              <Dices className="size-4" /> Fill empty tiers
            </PondButton>
          </div>
        )}
      </div>

      <div className={cn('grid gap-4', beside && '2xl:grid-cols-[minmax(0,1fr)_calc((100%-4.75rem)/5+0.5rem)] 2xl:gap-3')}>
        <section aria-label={`Tiers 1 to ${itemTiers}`}>
          <h3 className={GROUP_TITLE}>Tiers 1 to {itemTiers}</h3>
          <ul className={cn(BOARD, '2xl:grid-cols-8')}>{board(tiers.slice(0, itemTiers))}</ul>
        </section>
        {tierCount > itemTiers && (
          <section aria-label={`After tier ${itemTiers}`}>
            <h3 className={GROUP_TITLE}>After tier {itemTiers}</h3>
            <ul className={cn(BOARD, beside && '2xl:grid-cols-2')}>{board(tiers.slice(itemTiers))}</ul>
          </section>
        )}
      </div>

      {!locked && (
        <>
          <div className="my-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-muted/60 p-2.5">
            {shown ? <GiftArt item={shown} className="size-12 rounded-xl" /> : <span className="size-12 shrink-0 rounded-xl bg-muted" />}
            <div className="min-w-0 flex-1 basis-40">
              <p className="text-[12.5px] font-bold text-muted-foreground">
                Tier {current}{!pick && ', the usual pack'}
              </p>
              <p className="truncate text-[15px] font-black text-foreground">
                {shown?.name ?? shownId}
                {pick && shown && !isPack(pick) && (
                  <span className="font-bold text-muted-foreground"> {RARITY_CONFIG[shown.rarity].label}</span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {pick && !isPack(pick) && (
                <PondButton
                  size="sm"
                  variant="ghost"
                  disabled={saving || pick === plan.heroId}
                  className={cn(pick === plan.heroId && 'text-amber-600 disabled:opacity-100 dark:text-amber-400')}
                  onClick={() => onChange({ ...plan, heroId: pick })}
                >
                  <Star className={cn('size-4 text-amber-500', pick === plan.heroId && 'fill-amber-400')} strokeWidth={2.5} />
                  {pick === plan.heroId ? 'The big prize' : 'Make it the big prize'}
                </PondButton>
              )}
              <PondButton
                size="sm"
                variant="ghost"
                disabled={saving || pool.length === 0}
                onClick={() => {
                  const item = randomItem(placed());
                  if (item) onChange(placeOnTier(plan, current, item.id, usual));
                }}
              >
                <Dices className="size-4" /> Random
              </PondButton>
              {pick && (
                <PondButton size="sm" variant="ghost" disabled={saving} onClick={() => onChange(clearTier(plan, current, usual))}>
                  <X className="size-4" /> Remove
                </PondButton>
              )}
            </div>
          </div>

          <GiftGrid
            kind="item"
            items={items}
            loaded
            picked={pick ? new Set([pick]) : NOBODY}
            player={null}
            markOf={markOf}
            freshOnly={freshOnly}
            draggable={!saving}
            compact
            onToggle={(item) => !saving && item.id !== pick && pickItem(item)}
            className="h-[30rem]"
          />

          {monthKey && (edited || season.plusTiers || plan.exclusive) && (
            <div className="mt-4 border-t border-border/60 pt-4">
              <ToggleRow
                title="Only this season gives these items"
                description={`While this is on, they stay out of the shop and packs until ${seasonMonthLabel(monthKey).split(' ')[0]} ends.`}
                checked={plan.exclusive}
                onChange={(exclusive) => !saving && onChange({ ...plan, exclusive })}
              />
            </div>
          )}
        </>
      )}
      <DragOverlay dropAnimation={null} zIndex={80}>
        {dragged && <GiftArt item={dragged} className="w-full cursor-grabbing bg-card shadow-[0_10px_28px_rgba(0,0,0,0.25)] ring-2 ring-primary" />}
      </DragOverlay>
    </DndContext>
  );
}

const GROUP_TITLE = 'mb-2 text-[12.5px] font-black text-muted-foreground';
const BOARD = 'grid grid-cols-4 gap-2 xl:grid-cols-8';

function TierTile({ tier, item, missingId, empty, hero, selected, frozen, onSelect }: {
  tier: number;
  item?: Cosmetic;
  missingId?: string;
  empty: boolean;
  hero: boolean;
  selected: boolean;
  frozen: boolean;
  onSelect: () => void;
}) {
  const drop = useDroppable({ id: `tier:${tier}`, data: { tier }, disabled: frozen });
  const drag = useDraggable({ id: `tier:${tier}`, data: { tier }, disabled: frozen || empty });
  const name = item?.name ?? (missingId ? 'Hidden item' : '');
  return (
    <li ref={drop.setNodeRef} className="min-w-0">
      <button
        type="button"
        ref={drag.setNodeRef}
        {...drag.attributes}
        {...drag.listeners}
        aria-disabled={frozen}
        aria-pressed={selected}
        aria-label={`Tier ${tier}: ${empty ? `no item, pays a ${name}` : name}${hero ? ', the big prize' : ''}`}
        title={name}
        onClick={onSelect}
        className={cn(
          'group flex w-full select-none flex-col items-center rounded-2xl border-2 px-0.5 pb-1.5 pt-1 text-center outline-none transition-colors [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-primary',
          empty ? 'border-dashed border-border' : 'border-transparent bg-muted/40',
          hero && 'border-amber-400 bg-amber-400/10',
          selected && 'border-solid border-primary bg-primary/10',
          drop.isOver && 'border-solid border-primary bg-primary/20',
          drag.isDragging && 'opacity-40',
        )}
      >
        <span className="flex h-5 w-full items-center justify-between px-1 text-[12px] font-black tabular-nums text-foreground">
          {tier}
          {hero && <Star className="size-3.5 fill-amber-400 text-amber-500" strokeWidth={2.5} />}
        </span>
        {item ? (
          <GiftArt item={item} className={cn('w-full max-w-20 rounded-xl', empty && 'opacity-35')} />
        ) : (
          <span className="block aspect-square w-full max-w-20 rounded-xl bg-muted" />
        )}
        <span className={cn('mt-1 line-clamp-2 h-7 w-full hyphens-auto break-words text-[11px] font-bold leading-[0.875rem] tracking-tight', empty ? 'text-muted-foreground' : 'text-foreground')}>
          {empty ? 'No item' : name}
        </span>
      </button>
    </li>
  );
}
