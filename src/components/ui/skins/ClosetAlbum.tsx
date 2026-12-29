'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Award, Check, Crown, Lock, Sparkles, Trophy } from 'lucide-react';
import type { SeasonSetSummary } from '@/lib/quests/seasonSets';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { DragScrollRow } from '@/components/ui/DragScrollRow';
import { Icon } from '@/components/ui/Icon';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { backgroundPreview } from '@/hooks/useBackgroundActions';
import { useBackgroundsHidden } from '@/hooks/useRoomConcept';
import type { BackgroundItem } from '@/hooks/useBackgrounds';
import {
  RARITY_ORDER,
  isTradeOnlyRarity,
  type ItemDef,
  type Rarity,
  type WardrobeSlot,
} from '@/lib/skins/catalog';
import { hapticSelect, hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { isPuzzleLocked, isSeasonLocked } from '@/lib/skins/availability';
import { FilterBar } from './FilterBar';
import { SlideSwap } from './SlideSwap';
import {
  BAR_TONE,
  BackgroundArt,
  ItemArt,
  ShelfHeader,
  TileArt,
  buildClosetEntries,
  entryId,
  entryName,
  entryRarity,
  entrySlotRank,
  groupVariants,
  isEntryEquipped,
  useShelfGrid,
  variantItems,
  variantKey,
  type ClosetEntry,
  type ClosetSlot,
} from './DressingRoom';
import { VariantDots, VariantSwatchButton } from './VariantSwatch';

const ALBUM_FILTERS: { id: ClosetSlot; label: string; icon: ReactNode }[] = [
  { id: 'all', label: 'All', icon: <Icon name="closetAll" /> },
  { id: 'skin', label: 'Skins', icon: <Icon name="closetSkins" /> },
  { id: 'hat', label: 'Hats', icon: <Icon name="closetHats" /> },
  { id: 'body', label: 'Body', icon: <Icon name="closetBody" /> },
  { id: 'hand_item', label: 'Held', icon: <Icon name="closetHeld" /> },
  {
    id: 'background',
    label: 'Backgrounds',
    icon: <Icon name="closetBackgrounds" />,
  },
];

const ALBUM_FILTERS_NO_BACKGROUNDS = ALBUM_FILTERS.filter(
  (filter) => filter.id !== 'background',
);

function entryKey(entry: ClosetEntry) {
  return `${entry.kind}:${entryId(entry)}`;
}

function tileKey(group: ClosetEntry[]) {
  return group.length > 1 ? `variant:${variantKey(group[0])}` : entryKey(group[0]);
}

const ALBUM_ORDER = ALBUM_FILTERS.map((filter) => filter.id);

const EMPTY_NOUN: Record<ClosetSlot, string> = {
  all: 'item',
  skin: 'skin',
  hat: 'hat',
  body: 'body item',
  hand_item: 'held item',
  background: 'background',
};

type Source = { label: string; icon: 'store' | 'closetPacks' | 'trade' | 'puzzle' };

const SHOP_SOURCE: Source = { label: 'Shop', icon: 'store' };
const SPECIAL_SOURCE: Source = { label: 'Special collection', icon: 'store' };
const GIFT_SOURCE: Source = { label: 'Packs', icon: 'closetPacks' };
const SEASON_SOURCE: Source = { label: 'Season', icon: 'closetPacks' };
const PUZZLE_SOURCE: Source = { label: 'Puzzle', icon: 'puzzle' };
const TRADE_SOURCE: Source = { label: 'Trade Up', icon: 'trade' };

function entrySources(entry: ClosetEntry, everydayIds?: ReadonlySet<string>): Source[] {
  if (entry.kind === 'item' && isSeasonLocked(entry.item)) return [SEASON_SOURCE];
  if (entry.kind === 'item' && isPuzzleLocked(entry.item)) return [PUZZLE_SOURCE];
  if (isTradeOnlyRarity(entryRarity(entry))) return [TRADE_SOURCE, GIFT_SOURCE];
  if (entry.price > 0) {
    const special = entry.kind === 'item' && !!everydayIds?.size && !everydayIds.has(entry.item.id);
    return [special ? SPECIAL_SOURCE : SHOP_SOURCE, GIFT_SOURCE, TRADE_SOURCE];
  }
  return [GIFT_SOURCE, TRADE_SOURCE];
}

function AlbumTile({
  entry,
  equipped,
  selected,
  variants,
  onTap,
}: {
  entry: ClosetEntry;
  equipped: boolean;
  selected: boolean;
  variants?: ItemDef[];
  onTap: () => void;
}) {
  const rarity = entryRarity(entry);
  const owned = entry.owned > 0;
  const name = entryName(entry);
  const faded = !owned && !selected;
  const art =
    entry.kind === 'item' ? (
      <ItemArt item={entry.item} faded={faded} />
    ) : owned ? (
      <BackgroundArt bg={entry.bg} />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={backgroundPreview(entry.bg)}
        alt=""
        draggable={false}
        loading="lazy"
        className={cn(
          'absolute inset-0 h-full w-full object-cover transition-[filter,opacity] duration-300',
          faded && 'opacity-50 grayscale dark:opacity-40',
        )}
      />
    );
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`${name}, ${RARITY_CONFIG[rarity].label}${variants && variants.length > 1 ? `, ${variants.length} colors` : ''}, ${owned ? 'collected' : 'not collected yet'}`}
      aria-pressed={selected}
      className="block w-full group"
    >
      <TileArt
        rarity={rarity}
        tone="closet"
        className={cn(
          'transition-transform duration-150 group-active:scale-95',
          selected
            ? 'ring-2 ring-foreground/80'
            : equipped && 'ring-2 ring-primary',
        )}
      >
        {art}
        {equipped && (
          <span className="absolute grid w-5 h-5 rounded-full shadow-sm right-1 top-1 place-items-center bg-primary text-primary-foreground">
            <Check className="w-3 h-3" strokeWidth={4} />
          </span>
        )}
        {variants && variants.length > 1 && <VariantDots items={variants} />}
      </TileArt>
    </button>
  );
}

function SeasonPage({
  season, inventory, groups, equipped, selectedKey, onSelect,
}: {
  season: SeasonSetSummary;
  inventory: Record<string, number>;
  groups: Map<string, ClosetEntry[]>;
  equipped: Partial<Record<WardrobeSlot, string | null>>;
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) {
  const have = season.ids.filter((id) => inventory[id] > 0).length;
  const complete = have === season.ids.length;
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const cover = season.image !== failedImage ? season.image : null;
  return (
    <>
      <header className={cn(
        'relative isolate mb-3 flex items-end overflow-hidden rounded-2xl',
        cover ? 'min-h-32 bg-slate-900 px-4 pb-3.5 pt-12 text-white' : 'gap-3 py-2 pr-10',
      )}>
        {cover ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cover}
              alt=""
              loading="lazy"
              onError={() => setFailedImage(cover)}
              className="absolute inset-0 -z-20 size-full object-cover"
            />
            <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/50 to-transparent" />
          </>
        ) : (
          <Award aria-hidden className="size-9 shrink-0 self-center text-primary" />
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-balance break-words text-xl font-black leading-tight">{season.name}</h2>
          <p className={cn('mt-1 flex items-center gap-1.5 text-sm font-bold tabular-nums', !cover && 'text-muted-foreground')}>
            {complete && <Trophy aria-hidden className="size-4 fill-amber-300 text-amber-700" />}
            {complete ? 'Set complete' : `${have} of ${season.ids.length} collected`}
          </p>
        </div>
      </header>
      <div className="grid grid-cols-4 gap-2.5 max-[359px]:grid-cols-3">
        {season.ids.map((id) => {
          const key = `item:${id}`;
          const entry = groups.get(key)?.[0];
          if (entry?.kind !== 'item') {
            return (
              <span key={id} className="grid aspect-square place-items-center rounded-2xl bg-muted text-muted-foreground">
                <Lock aria-hidden className="size-5" />
                <span className="sr-only">Mystery item</span>
              </span>
            );
          }
          const owned = entry.owned > 0;
          const worn = isEntryEquipped(entry, equipped, null);
          const selected = selectedKey === key;
          return (
            <button
              key={id}
              type="button"
              aria-label={`${entry.item.name}, ${worn ? 'wearing' : owned ? 'collected' : 'not collected yet'}`}
              aria-pressed={selected}
              onClick={() => onSelect(key)}
              className={cn(
                'relative aspect-square overflow-hidden rounded-2xl transition-transform active:scale-95',
                owned ? 'bg-primary/10' : 'bg-muted/70',
                selected && 'ring-2 ring-primary ring-offset-2 ring-offset-card',
              )}
            >
              <ItemArt item={entry.item} faded={!owned && !selected} />
              {owned ? (
                <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-2.5" strokeWidth={4} />
                </span>
              ) : (
                <Lock className="absolute right-1.5 top-1.5 size-3 text-muted-foreground" />
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}

export function ClosetAlbum({
  open,
  seasons,
  initialSlot,
  catalog,
  backgrounds,
  inventory,
  bgInventory,
  equipped,
  equippedBgId,
  onClose,
  onWear,
  onSeeInShop,
  onTradeUp,
  title = 'Album',
  shopActionLabel = 'See in Shop',
  everydayIds,
  buyableIds,
}: {
  open: boolean;
  seasons?: SeasonSetSummary[];
  initialSlot: ClosetSlot;
  catalog: ItemDef[];
  backgrounds: BackgroundItem[];
  inventory: Record<string, number>;
  bgInventory: Record<string, number>;
  equipped: Partial<Record<WardrobeSlot, string | null>>;
  equippedBgId: string | null;
  onClose: () => void;
  onWear: (entry: ClosetEntry) => void;
  onSeeInShop: (entry: ClosetEntry) => void;
  onTradeUp: () => void;
  title?: string;
  shopActionLabel?: string;
  everydayIds?: ReadonlySet<string>;
  buyableIds?: ReadonlySet<string>;
}) {
  const { gridClass } = useShelfGrid();
  const albumFilters = useBackgroundsHidden() ? ALBUM_FILTERS_NO_BACKGROUNDS : ALBUM_FILTERS;
  const inShopToday = (entry: ClosetEntry) =>
    entry.kind !== 'item' || !buyableIds || buyableIds.has(entry.item.id);
  const [slot, setSlot] = useState<ClosetSlot>(initialSlot);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [pickedKey, setPickedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSlot(initialSlot);
    setSelectedKey(null);
  }, [open, initialSlot]);

  const entries = useMemo(
    () =>
      buildClosetEntries(
        slot,
        catalog,
        backgrounds,
        inventory,
        bgInventory,
        new Map(),
      ),
    [slot, catalog, backgrounds, inventory, bgInventory],
  );
  const total = useMemo(() => {
    const all = buildClosetEntries(
      'all',
      catalog,
      backgrounds,
      inventory,
      bgInventory,
      new Map(),
    );
    return {
      owned: all.filter((entry) => entry.owned > 0).length,
      count: all.length,
    };
  }, [catalog, backgrounds, inventory, bgInventory]);
  const sections = useMemo(
    () =>
      (RARITY_ORDER as readonly Rarity[])
        .map((rarity) => {
          const list = entries
            .filter((entry) => entryRarity(entry) === rarity)
            .sort(
              (a, b) =>
                entrySlotRank(a) - entrySlotRank(b) ||
                entryName(a).localeCompare(entryName(b)),
            );
          return {
            rarity,
            list,
            tiles: groupVariants(list),
            owned: list.filter((entry) => entry.owned > 0).length,
          };
        })
        .filter(
          (section) =>
            section.list.length > 0 || section.rarity === 'legendary',
        ),
    [entries],
  );
  const tileGroups = useMemo(() => {
    if (seasons) {
      // A set tracks each color separately, even within a variant family.
      return new Map<string, ClosetEntry[]>(entries.map((entry) => [entryKey(entry), [entry]]));
    }
    return new Map(
      sections.flatMap((section) =>
        section.tiles.map((group) => [tileKey(group), group] as const),
      ),
    );
  }, [seasons, entries, sections]);
  const selectedGroup = selectedKey ? (tileGroups.get(selectedKey) ?? null) : null;
  const selected = selectedGroup
    ? (selectedGroup.find((entry) => entryKey(entry) === pickedKey) ?? selectedGroup[0])
    : null;
  const shownEntry = (group: ClosetEntry[]) => {
    if (group.length === 1) return group[0];
    if (selected && selectedKey === tileKey(group)) return selected;
    return (
      group.find((entry) => isEntryEquipped(entry, equipped, equippedBgId)) ??
      group.find((entry) => entry.owned > 0) ??
      group[0]
    );
  };
  const selectedRarity = selected ? entryRarity(selected) : null;
  const selectedWorn = selected
    ? isEntryEquipped(selected, equipped, equippedBgId)
    : false;

  return (
    <BaseSheet
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
      className={seasons
        ? 'max-h-[88dvh] select-none sm:max-w-[500px]'
        : 'h-[88dvh] select-none sm:h-[84dvh] sm:max-w-[640px]'}
      zIndex={1150}
      closeAriaLabel={seasons ? 'Close sets' : `Close ${title.toLowerCase()}`}
      closeButtonClassName={seasons ? 'h-11 w-11 bg-card text-foreground shadow-sm ring-1 ring-border' : undefined}
    >
      {({ bindScroll }) => (
        <div className="flex flex-col flex-1 min-h-0">
          {seasons ? (
            <div ref={bindScroll} className="min-h-0 divide-y divide-border/60 overflow-y-auto overscroll-contain px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] sm:px-6">
              {seasons.map((season) => (
                <section key={season.seasonId} className="py-4 first:pt-0 last:pb-0 sm:first:pt-6">
                  <SeasonPage
                    season={season}
                    inventory={inventory}
                    groups={tileGroups}
                    equipped={equipped}
                    selectedKey={selectedKey}
                    onSelect={(key) => {
                      hapticTick();
                      setSelectedKey((prev) => prev === key ? null : key);
                    }}
                  />
                </section>
              ))}
            </div>
          ) : (
            <>
              <div className="px-5 pt-3 pb-1 shrink-0 sm:px-6 sm:pt-6">
                <div className="flex items-center gap-2 pr-12 sm:pr-14">
                  <Icon name="closetAlbum" className="h-7 w-7 shrink-0" />
                  <h2 className="text-xl font-black tracking-tight text-foreground">
                    {title}
                  </h2>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-black tabular-nums text-muted-foreground">
                    {total.owned}/{total.count}
                  </span>
                </div>
                <div className="mt-3">
                  <FilterBar
                    active={slot}
                    onChange={(next: ClosetSlot) => {
                      if (next !== slot) hapticSelect();
                      setSlot(next);
                      setSelectedKey(null);
                    }}
                    options={albumFilters}
                    compact
                    centerActiveOnMount
                  />
                </div>
              </div>

              <div
                ref={bindScroll}
                className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-2 sm:px-6 sm:pb-6"
              >
                <SlideSwap id={slot} order={ALBUM_ORDER}>
                  <div className="flex flex-col gap-5">
                    {sections.map((section) => (
                      <section
                        key={section.rarity}
                        aria-label={RARITY_CONFIG[section.rarity].label}
                      >
                        <ShelfHeader
                          icon={
                            section.rarity === 'legendary' ? (
                              <Crown
                                className="h-3.5 w-3.5"
                                strokeWidth={2.5}
                                fill="currentColor"
                              />
                            ) : section.rarity === 'epic' ? (
                              <Sparkles className="h-3.5 w-3.5" strokeWidth={2.75} />
                            ) : undefined
                          }
                          label={RARITY_CONFIG[section.rarity].label}
                          tone={RARITY_CONFIG[section.rarity].text}
                          meta={
                            <span>
                              {section.owned}
                              <span className="opacity-60">
                                /{section.list.length}
                              </span>
                            </span>
                          }
                          progress={
                            section.list.length
                              ? section.owned / section.list.length
                              : 0
                          }
                          barTone={BAR_TONE[section.rarity]}
                        />
                        <div className={gridClass}>
                          {section.list.length === 0 && (
                            <>
                              <TileArt rarity="legendary" tone="closet">
                                <span className="absolute inset-0 grid place-items-center text-amber-500/70 dark:text-amber-300/70">
                                  <Crown
                                    className="h-7 w-7"
                                    strokeWidth={2.25}
                                    fill="currentColor"
                                  />
                                </span>
                              </TileArt>
                              <p
                                className="self-center pl-1 text-[13px] font-bold leading-snug text-muted-foreground"
                                style={{ gridColumn: '2 / -1' }}
                              >
                                No legendary {EMPTY_NOUN[slot]} yet
                              </p>
                            </>
                          )}
                          {section.tiles.map((group) => {
                            const key = tileKey(group);
                            const entry = shownEntry(group);
                            return (
                              <AlbumTile
                                key={key}
                                entry={entry}
                                equipped={isEntryEquipped(
                                  entry,
                                  equipped,
                                  equippedBgId,
                                )}
                                selected={selectedKey === key}
                                variants={group.length > 1 ? variantItems(group) : undefined}
                                onTap={() => {
                                  hapticTick();
                                  setPickedKey(entryKey(entry));
                                  setSelectedKey((prev) =>
                                    prev === key ? null : key,
                                  );
                                }}
                              />
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                </SlideSwap>
              </div>
            </>
          )}

          {selected && selectedRarity && (
            <div className="shrink-0 border-t border-border/60 bg-background px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 sm:px-6 sm:pb-5">
              {selectedGroup && selectedGroup.length > 1 && (
                <DragScrollRow wheel role="group" aria-label="Colors" className="-mx-1 mb-2.5 gap-2 px-1 py-1">
                  {selectedGroup.map((entry) =>
                    entry.kind === 'item' ? (
                      <VariantSwatchButton
                        key={entry.item.id}
                        item={entry.item}
                        selected={entryKey(entry) === entryKey(selected)}
                        marked={entry.owned > 0}
                        onSelect={() => {
                          if (entryKey(entry) !== entryKey(selected)) hapticSelect();
                          setPickedKey(entryKey(entry));
                        }}
                      />
                    ) : null,
                  )}
                </DragScrollRow>
              )}
              <div className="flex items-center gap-3">
                {seasons ? (
                  <span className="min-w-0 flex-1 break-words text-base font-black leading-tight">
                    {entryName(selected)}
                  </span>
                ) : (
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-[16px] font-black leading-tight text-foreground">
                        {entryName(selected)}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black leading-none',
                          RARITY_CONFIG[selectedRarity].bg,
                          RARITY_CONFIG[selectedRarity].text,
                        )}
                      >
                        {RARITY_CONFIG[selectedRarity].label}
                      </span>
                    </span>
                    {selected.owned > 0 ? (
                      <span className="mt-1.5 flex items-center gap-1 text-[12.5px] font-extrabold text-primary">
                        <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                        In your closet
                      </span>
                    ) : (
                      <span className="mt-1.5 flex flex-wrap items-center gap-1">
                        <span className="mr-0.5 text-[12px] font-bold text-muted-foreground">
                          Get it from
                        </span>
                        {entrySources(selected, everydayIds).map((source) => (
                          <span
                            key={source.label}
                            className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-[3px] text-[11.5px] font-extrabold leading-none text-foreground/80"
                          >
                            <Icon name={source.icon} className="h-3.5 w-3.5" />
                            {source.label}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                )}
                {selected.owned > 0 ? (
                  <button
                    type="button"
                    disabled={selectedWorn}
                    onClick={() => onWear(selected)}
                    className="flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-[#447d3f] px-4 text-[14px] font-black text-white shadow-[0_3px_0_0_#2c511a] transition-[transform,box-shadow] active:translate-y-0.5 active:shadow-none disabled:bg-primary/10 disabled:text-primary disabled:shadow-none"
                  >
                    {selectedWorn && (
                      <Check className="w-4 h-4" strokeWidth={3.5} />
                    )}
                    {selectedWorn ? 'Wearing' : 'Wear'}
                  </button>
                ) : selected.kind === 'item' && (isSeasonLocked(selected.item) || isPuzzleLocked(selected.item)) ? null
                  : isTradeOnlyRarity(selectedRarity) ? (
                  <button
                    type="button"
                    onClick={onTradeUp}
                    className="flex h-11 shrink-0 items-center rounded-2xl bg-amber-400 px-4 text-[14px] font-black text-amber-950 shadow-[0_3px_0_0_#b45309] transition-[transform,box-shadow] active:translate-y-0.5 active:shadow-none"
                  >
                    Trade up
                  </button>
                ) : selected.price > 0 && inShopToday(selected) ? (
                  <button
                    type="button"
                    onClick={() => onSeeInShop(selected)}
                    className="flex h-11 shrink-0 items-center rounded-2xl bg-[#447d3f] px-4 text-[14px] font-black text-white shadow-[0_3px_0_0_#2c511a] transition-[transform,box-shadow] active:translate-y-0.5 active:shadow-none"
                  >
                    {shopActionLabel}
                  </button>
                ) : null}
              </div>
            </div>
          )}
        </div>
      )}
    </BaseSheet>
  );
}
