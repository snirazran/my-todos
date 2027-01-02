'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useDraggable, type DraggableAttributes, type DraggableSyntheticListeners } from '@dnd-kit/core';
import { Check, Search, X } from 'lucide-react';
import { Chip } from '@/components/admin/kit';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { RARITY_ORDER, rarityRank, type Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { GiftArt } from './GiftArt';
import { SHELVES, ownedCount, shelfOf, type GiftItem, type Player } from './grants';

export type GiftMark = { text: string; blocked?: boolean };

type Props = {
  kind: GiftItem['kind'];
  items: GiftItem[];
  loaded: boolean;
  picked: ReadonlySet<string>;
  player: Player | null;
  onToggle: (item: GiftItem) => void;
  markOf?: (item: GiftItem) => GiftMark | null;
  freshOnly?: { label: string; used: (item: GiftItem) => boolean };
  draggable?: boolean;
  compact?: boolean;
  className?: string;
};

const NOUN = { item: 'cosmetics', furniture: 'furniture' };

export function GiftGrid({ kind, items, loaded, picked, player, onToggle, markOf, freshOnly, draggable = false, compact = false, className }: Props) {
  const [query, setQuery] = useState('');
  const [slot, setSlot] = useState('all');
  const [rarity, setRarity] = useState<Rarity | 'all'>('all');
  const [hideOwned, setHideOwned] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const fresh = freshOnly ?? (player?.inventory ? { label: 'Not owned', used: (item: GiftItem) => ownedCount(player, item) > 0 } : null);
  const ownedMark = (item: GiftItem): GiftMark | null => {
    const owned = ownedCount(player, item);
    return owned > 0 ? { text: `Has ${owned > 1 ? owned : 'it'}` } : null;
  };
  const grid = compact ? COMPACT_GRID : GRID;
  const order = compact ? [...SHELVES[kind].slice(1), SHELVES[kind][0]] : SHELVES[kind];
  const GridTile = draggable ? DragTile : Tile;

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [query, slot, rarity, hideOwned]);

  const matching = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      if (rarity !== 'all' && item.rarity !== rarity) return false;
      if (hideOwned && fresh?.used(item)) return false;
      const text = `${item.name} ${item.id} ${item.rarity} ${SHELVES[kind].find((shelf) => shelf.key === shelfOf(item))?.label}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, kind, query, rarity, hideOwned, player, freshOnly]);

  const shelves = useMemo(
    () =>
      order.map((shelf) => ({
        ...shelf,
        items: matching
          .filter((item) => shelfOf(item) === shelf.key)
          .sort((a, b) =>
            a.kind === 'item' && b.kind === 'item'
              ? a.slot === 'container'
                ? a.riveIndex - b.riveIndex
                : rarityRank[b.rarity] - rarityRank[a.rarity] || a.name.localeCompare(b.name)
              : a.name.localeCompare(b.name),
          ),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [matching, kind, compact],
  );
  const shown = shelves.filter((shelf) => shelf.items.length > 0 && (slot === 'all' || shelf.key === slot));
  const filtered = query !== '' || slot !== 'all' || rarity !== 'all' || hideOwned;

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className="flex shrink-0 gap-2">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-background px-3 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${NOUN[kind]}`}
            aria-label={`Search ${NOUN[kind]}`}
            autoComplete="off"
            className="h-full min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="-mr-2 grid size-9 place-items-center rounded-lg text-muted-foreground hover:text-foreground">
              <X className="size-4" />
            </button>
          )}
        </label>
        <select
          value={rarity}
          onChange={(event) => setRarity(event.target.value as Rarity | 'all')}
          aria-label="Rarity"
          className="h-11 w-[134px] shrink-0 rounded-xl border border-border bg-background px-2.5 text-sm font-semibold text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
        >
          <option value="all">Any rarity</option>
          {RARITY_ORDER.map((key) => <option key={key} value={key}>{RARITY_CONFIG[key].label}</option>)}
        </select>
      </div>
      <div className="-mx-4 mt-2.5 flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-2.5 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0 [&::-webkit-scrollbar]:hidden [&>button]:min-h-9 [&>button]:shrink-0">
        <Chip active={slot === 'all'} onClick={() => setSlot('all')}>All <Count value={matching.length} /></Chip>
        {shelves.map((shelf) => (
          <Chip key={shelf.key} active={slot === shelf.key} onClick={() => setSlot(shelf.key)}>
            {shelf.label} <Count value={shelf.items.length} />
          </Chip>
        ))}
        {fresh && (
          <Chip active={hideOwned} onClick={() => setHideOwned((on) => !on)}>
            {hideOwned && <Check className="size-3.5" strokeWidth={3.5} />} {fresh.label}
          </Chip>
        )}
      </div>
      <div ref={scroller} className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 lg:-mx-2 lg:px-2">
        {!loaded && (
          <div className={grid}>
            {Array.from({ length: 12 }, (_, index) => <span key={index} className="aspect-square animate-pulse rounded-2xl bg-muted/60" />)}
          </div>
        )}
        {loaded && shown.length === 0 && (
          <div className="py-12 text-center text-sm font-semibold text-muted-foreground">
            <p>{items.length ? 'Nothing matches.' : `The ${NOUN[kind]} could not load. Refresh the page.`}</p>
            {filtered && items.length > 0 && (
              <button
                type="button"
                onClick={() => { setQuery(''); setSlot('all'); setRarity('all'); setHideOwned(false); }}
                className="mt-2 min-h-11 px-3 font-black text-primary"
              >
                Show everything
              </button>
            )}
          </div>
        )}
        {shown.map((shelf) => (
          <section key={shelf.key} className="pb-4">
            <h3 className="pb-2 pt-1 text-[13px] font-black text-foreground">{shelf.label}</h3>
            <div className={grid}>
              {shelf.items.map((item) => {
                const mark = (markOf ?? ownedMark)(item);
                return <GridTile key={item.id} item={item} on={picked.has(item.id)} mark={mark?.text} blocked={mark?.blocked} onToggle={onToggle} />;
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(98px,1fr))] gap-x-2 gap-y-3 lg:grid-cols-[repeat(auto-fill,minmax(112px,1fr))]';
const COMPACT_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-x-2 gap-y-3';

function Count({ value }: { value: number }) {
  return <span className="tabular-nums opacity-60">{value}</span>;
}

type TileProps = { item: GiftItem; on: boolean; mark?: string; blocked?: boolean; onToggle: (item: GiftItem) => void };
type TileDrag = {
  innerRef?: (node: HTMLElement | null) => void;
  listeners?: DraggableSyntheticListeners;
  attributes?: DraggableAttributes;
  lifted?: boolean;
};

const MemoTile = memo(Tile);

function DragTile(props: TileProps) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: `item:${props.item.id}`,
    data: { item: props.item },
    disabled: props.blocked,
  });
  return <MemoTile {...props} innerRef={setNodeRef} listeners={listeners} attributes={attributes} lifted={isDragging} />;
}

function Tile({ item, on, mark, blocked = false, onToggle, innerRef, listeners, attributes, lifted = false }: TileProps & TileDrag) {
  return (
    <button
      type="button"
      ref={innerRef}
      {...attributes}
      {...listeners}
      aria-pressed={on}
      disabled={blocked}
      onClick={() => onToggle(item)}
      title={`${item.name} · ${item.id}`}
      className={cn(
        'group flex min-w-0 select-none flex-col text-center outline-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] disabled:opacity-45',
        lifted && 'opacity-40',
      )}
    >
      <span className="relative block w-full transition-transform duration-150 group-active:scale-95">
        <GiftArt
          item={item}
          className={cn(
            'w-full ring-inset transition-shadow group-focus-visible:ring-2 group-focus-visible:ring-primary',
            on ? 'bg-primary/10 dark:bg-primary/20' : 'group-hover:bg-primary/10',
          )}
        />
        {on && (
          <>
            <span className="pointer-events-none absolute inset-0 rounded-2xl ring-[3px] ring-inset ring-primary" />
            <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
              <Check className="size-4" strokeWidth={4} />
            </span>
          </>
        )}
        {mark && (
          <span className="absolute left-1.5 top-1.5 max-w-[calc(100%-0.75rem)] truncate rounded-full bg-card/95 px-1.5 py-0.5 text-[11px] font-black leading-tight text-primary shadow-sm">
            {mark}
          </span>
        )}
      </span>
      <span className="mt-1.5 line-clamp-2 w-full px-0.5 text-[12.5px] font-bold leading-tight text-foreground">{item.name}</span>
      <span className={cn('mt-0.5 text-[11px] font-bold', item.rarity === 'common' ? 'text-muted-foreground' : RARITY_CONFIG[item.rarity].text)}>
        {RARITY_CONFIG[item.rarity].label}
      </span>
    </button>
  );
}
