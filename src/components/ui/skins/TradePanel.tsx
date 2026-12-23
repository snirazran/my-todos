'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  generateLinearEasing,
  spring,
  supportsLinearEasing,
  useReducedMotion,
} from 'framer-motion';
import { ArrowRight, ChevronLeft, Heart, Plus, Shirt, X } from 'lucide-react';
import { hapticImpact, hapticSelect, hapticTick } from '@/lib/haptics';
import { playPop, playTick } from '@/lib/catchSounds';
import {
  creditRewardedAd,
  rewardedAdFailureMessage,
  rewardedAdsAvailable,
  showRewardedAd,
} from '@/lib/ads';
import { useRewardedAdPreload } from '@/hooks/useRewardedAdPreload';
import { PlusUpgradeModal } from '@/components/ui/PlusUpgradeModal';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { skipAdsPlacement } from '@/lib/plusPaywall';
import { useAutoPopupHold } from '@/lib/popupGate';
import { useTradeConfig } from '@/hooks/useTradeConfig';
import { warmFrogStamps } from '@/lib/frogStampEngine';
import { preloadFrogFile, riveDevicePixelRatio } from '@/lib/riveLoader';
import { useWishlist } from '@/hooks/useWishlist';
import type { BackgroundItem } from '@/hooks/useBackgrounds';
import { DEFAULT_BACKGROUND_ID } from '@/lib/backgrounds/constants';
import { isObtainableAt } from '@/lib/skins/availability';
import { rarityRank, type ItemDef, type Rarity, type WardrobeSlot } from '@/lib/skins/catalog';
import { sparesOf } from '@/lib/skins/tradeModifiers';
import { cn } from '@/lib/utils';
import { ClosetEmptyPrompt, ClosetFlyIcon, TileArt } from './DressingRoom';
import { mutateRoomState } from '@/hooks/useFurniture';
import { isTradeableFurniture, type FurnitureItem } from '@/lib/room/furniture';
import { footGap, learnFootGap, seated } from './trade/footGap';
import { TradeFlight } from './trade/TradeFlight';
import { PondBackdrop, PondDecor, SlotPad, TradeLotus } from './trade/TradePondArt';
import { TradeReveal, type TradeSession } from './trade/TradeReveal';
import { EntryArt, type Box, type TradeEntry as Entry, type TradePrize } from './trade/tradeEntry';
import pond from './trade/TradePond.module.css';

type Slot = { key: string; uid: number };
type Flight = { uid: number; entry: Entry; from: Box; to: Box; delay: number; step: number; back: boolean };

type Outcome = { fresh: Entry[]; wished: Entry[] };

const SLIDE_SHIFT = 36;
const slideTo = (px: number) => `translateX(${px}px)`;

let slideSpring: { duration: number; easing: string } | null = null;
const getSlideSpring = () => {
  if (slideSpring) return slideSpring;
  const generator = spring({ keyframes: [0, 1], visualDuration: 0.36, bounce: 0.18 });
  let duration = 0;
  while (!generator.next(duration).done && duration < 2000) duration += 10;
  slideSpring = {
    duration,
    easing: supportsLinearEasing()
      ? generateLinearEasing(
          (progress) => generator.next(progress * duration).value as number,
          duration,
        )
      : 'cubic-bezier(0.22, 1.15, 0.36, 1)',
  };
  return slideSpring;
};

const runSlide = (el: HTMLElement, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
  const animation = el.animate(keyframes, { ...options, fill: 'both' });
  animation.onfinish = () => {
    try {
      animation.commitStyles();
    } catch {}
    animation.cancel();
  };
  return animation;
};

const PRIMARY_BUTTON =
  'rounded-2xl bg-[#447d3f] font-black text-white shadow-[0_4px_0_0_#2c511a] transition-[transform,box-shadow] active:translate-y-1 active:shadow-none disabled:opacity-60';

const AUTOFILL_GAP_MS = 110;
const COVER_MS = 500;

const CHIP: Record<Rarity, { idle: string; active: string }> = {
  common: {
    idle: 'bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-200',
    active: 'bg-slate-600 text-white dark:bg-slate-200 dark:text-slate-900',
  },
  uncommon: {
    idle: 'bg-[#dffbed] text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
    active: 'bg-emerald-700 text-white dark:bg-emerald-300 dark:text-emerald-950',
  },
  rare: {
    idle: 'bg-[#e6f5fe] text-sky-800 dark:bg-sky-500/20 dark:text-sky-200',
    active: 'bg-sky-700 text-white dark:bg-sky-300 dark:text-sky-950',
  },
  epic: {
    idle: 'bg-violet-100 text-violet-800 dark:bg-violet-500/25 dark:text-violet-200',
    active: 'bg-violet-700 text-white dark:bg-violet-300 dark:text-violet-950',
  },
  legendary: {
    idle: 'bg-amber-100 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200',
    active: 'bg-amber-600 text-white dark:bg-amber-300 dark:text-amber-950',
  },
};

const boxOf = (node: Element): Box => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return { left, top, width, height };
};

const emptySlots = (length: number): (Slot | null)[] => Array.from({ length }, () => null);

function shopLine(balance: number, label: string, noun = 'items') {
  const kind = label.toLowerCase();
  if (balance <= 0) return `Finish tasks to earn flies for ${kind} ${noun} at the Shop!`;
  const flies = balance === 1 ? '1 fly' : `${balance.toLocaleString()} flies`;
  return `Spend your ${flies} on ${kind} ${noun} at the Shop!`;
}

export function TradePanel({
  inventory,
  catalog,
  backgrounds = [],
  backgroundInventory = {},
  equipped = {},
  equippedBackgroundId = null,
  onTradeSuccess,
  paused = false,
  isPremium = false,
  balance = 0,
  onGoToShop,
  furniture = null,
  furnitureInventory = {},
  isFurniturePlaced,
  onBack,
  backBadge = 0,
  departmentSwitch,
}: {
  inventory: Record<string, number>;
  catalog: ItemDef[];
  backgrounds?: BackgroundItem[];
  backgroundInventory?: Record<string, number>;
  equipped?: Partial<Record<WardrobeSlot, string | null>>;
  equippedBackgroundId?: string | null;
  onTradeSuccess?: () => void;
  paused?: boolean;
  isPremium?: boolean;
  balance?: number;
  onGoToShop?: () => void;
  furniture?: FurnitureItem[] | null;
  furnitureInventory?: Record<string, number>;
  isFurniturePlaced?: (id: string) => boolean;
  onBack?: () => void;
  backBadge?: number;
  departmentSwitch?: ReactNode;
}) {
  const furnitureMode = !!furniture;
  const modifiers = useTradeConfig();
  const { items: wishlistItems } = useWishlist(true);
  const [chosenFrom, setChosenFrom] = useState<Rarity | null>(null);
  const [leavingFrom, setLeavingFrom] = useState<Rarity | null>(null);
  const panelRefs = useRef(new Map<Rarity, HTMLDivElement>());
  const shownFrom = useRef<Rarity | null>(null);
  const slideAnimations = useRef<Animation[]>([]);
  const reduceMotion = useReducedMotion();
  const [slots, setSlots] = useState<(Slot | null)[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [, setMeasured] = useState(0);
  const [session, setSession] = useState<TradeSession | null>(null);
  const uidRef = useRef(0);
  const tileRefs = useRef(new Map<string, HTMLElement>());
  const slotRefs = useRef<(HTMLElement | null)[]>([]);
  const itemSpotRefs = useRef<(HTMLElement | null)[]>([]);
  const stageRef = useRef<HTMLElement | null>(null);
  const lotusRef = useRef<HTMLSpanElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rewardQueue, setRewardQueue] = useState<TradePrize[]>([]);
  const [wasGolden, setWasGolden] = useState(false);
  const [rerollClaimId, setRerollClaimId] = useState<string | null>(null);
  const [rerollBusy, setRerollBusy] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [rerollError, setRerollError] = useState<string | null>(null);
  const [showPlusOffer, setShowPlusOffer] = useState(false);
  const [plusPlacement, setPlusPlacement] = useState('trade_reroll');
  const [mounted, setMounted] = useState(false);
  const tradeResult = rewardQueue[0] ?? null;
  const isTrading = !!session;
  useAutoPopupHold('trade-reward', isTrading);
  useRewardedAdPreload('trade_reroll', !isPremium && !!tradeResult);

  useEffect(() => {
    setMounted(true);
    if (!furnitureMode) void preloadFrogFile();
  }, [furnitureMode]);

  const ladder = useMemo(
    () => [...modifiers.recipes].sort((a, b) => rarityRank[a.from] - rarityRank[b.from]),
    [modifiers.recipes],
  );

  const entriesByRarity = useMemo(() => {
    const map = new Map<Rarity, Entry[]>();
    const add = (entry: Entry) => {
      const list = map.get(entry.rarity) ?? [];
      list.push(entry);
      map.set(entry.rarity, list);
    };
    if (furniture) {
      for (const piece of furniture) {
        const owned = furnitureInventory[piece.id] ?? 0;
        if (owned <= 0 || !isTradeableFurniture(piece)) continue;
        add({
          key: `furniture:${piece.id}`,
          id: piece.id,
          kind: 'furniture',
          rarity: piece.rarity,
          owned,
          name: piece.name,
          furniture: piece,
        });
      }
      map.forEach((list) => list.sort((a, b) => b.owned - a.owned || a.name.localeCompare(b.name)));
      return map;
    }
    for (const item of catalog) {
      const owned = inventory[item.id] ?? 0;
      if (owned <= 0 || item.slot === 'container') continue;
      add({
        key: `item:${item.id}`,
        id: item.id,
        kind: 'item',
        rarity: item.rarity,
        owned,
        name: item.name,
        item,
      });
    }
    for (const bg of backgrounds) {
      const owned = backgroundInventory[bg.id] ?? 0;
      if (owned <= 0 || bg.id === DEFAULT_BACKGROUND_ID) continue;
      add({
        key: `background:${bg.id}`,
        id: bg.id,
        kind: 'background',
        rarity: bg.rarity,
        owned,
        name: bg.name,
        bg,
      });
    }
    map.forEach((list) => list.sort((a, b) => b.owned - a.owned || a.name.localeCompare(b.name)));
    return map;
  }, [catalog, inventory, backgrounds, backgroundInventory, furniture, furnitureInventory]);

  const readyByRarity = useMemo(() => {
    const map = new Map<Rarity, number>();
    for (const step of ladder) {
      const spares = (entriesByRarity.get(step.from) ?? []).reduce(
        (sum, entry) => sum + sparesOf(entry.owned),
        0,
      );
      map.set(step.from, Math.floor(spares / Math.max(1, step.itemCount)));
    }
    return map;
  }, [ladder, entriesByRarity]);

  const warmList = useMemo(() => {
    const list: Record<string, number>[] = [];
    entriesByRarity.forEach((entries) => {
      for (const entry of entries) {
        if (entry.item) list.push({ [entry.item.slot]: entry.item.riveIndex });
      }
    });
    return list;
  }, [entriesByRarity]);

  useEffect(() => {
    if (warmList.length === 0) return;
    let cancel: (() => void) | null = null;
    const timer = window.setTimeout(() => {
      const tile = Math.min(150, (window.innerWidth - 56) / 4);
      cancel = warmFrogStamps(warmList, Math.round(tile * 1.3 * riveDevicePixelRatio()));
    }, 250);
    return () => {
      window.clearTimeout(timer);
      cancel?.();
    };
  }, [warmList]);

  const defaultFrom =
    ladder.find((step) => (readyByRarity.get(step.from) ?? 0) > 0)?.from ??
    ladder.find((step) => (entriesByRarity.get(step.from)?.length ?? 0) > 0)?.from ??
    ladder[0]?.from ??
    'common';
  const activeFrom = chosenFrom ?? defaultFrom;
  const recipe = ladder.find((step) => step.from === activeFrom) ?? ladder[0];
  const need = recipe?.itemCount ?? 3;
  const entries = useMemo(
    () => entriesByRarity.get(activeFrom) ?? [],
    [entriesByRarity, activeFrom],
  );

  useLayoutEffect(() => {
    const from = shownFrom.current;
    shownFrom.current = activeFrom;
    if (!from || from === activeFrom) return;
    slideAnimations.current.forEach((animation) => {
      try {
        animation.commitStyles();
      } catch {}
      animation.cancel();
    });
    slideAnimations.current = [];
    const incoming = panelRefs.current.get(activeFrom);
    const outgoing = panelRefs.current.get(from);
    if (incoming) {
      incoming.style.transform = slideTo(0);
      incoming.style.opacity = '1';
    }
    if (!incoming || reduceMotion) {
      setLeavingFrom(null);
      return;
    }
    const dir = rarityRank[activeFrom] > rarityRank[from] ? 1 : -1;
    const { duration, easing } = getSlideSpring();
    slideAnimations.current.push(
      runSlide(incoming, [{ transform: slideTo(dir * SLIDE_SHIFT) }, { transform: slideTo(0) }], {
        duration,
        easing,
      }),
      runSlide(incoming, [{ opacity: 0 }, { opacity: 1 }], {
        duration: 200,
        delay: 60,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
      }),
    );
    if (!outgoing) return;
    outgoing.style.transform = slideTo(-dir * SLIDE_SHIFT);
    outgoing.style.opacity = '0';
    const exitMove = runSlide(
      outgoing,
      [{ transform: slideTo(0) }, { transform: slideTo(-dir * SLIDE_SHIFT) }],
      { duration: 200, easing: 'cubic-bezier(0.3, 0, 1, 1)' },
    );
    slideAnimations.current.push(
      exitMove,
      runSlide(outgoing, [{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: 'linear' }),
    );
    exitMove.finished
      .then(() => setLeavingFrom((current) => (current === from ? null : current)))
      .catch(() => {});
  }, [activeFrom, reduceMotion]);

  const wishlistKeys = useMemo(
    () =>
      new Set(wishlistItems.filter((pin) => !pin.owned).map((pin) => `${pin.kind}:${pin.itemId}`)),
    [wishlistItems],
  );

  const outcome = useMemo<Outcome>(() => {
    if (!recipe) return { fresh: [], wished: [] };
    const fresh: Entry[] = [];
    if (furniture) {
      for (const piece of furniture) {
        if (piece.rarity !== recipe.to || !isTradeableFurniture(piece)) continue;
        if ((furnitureInventory[piece.id] ?? 0) > 0) continue;
        fresh.push({
          key: `furniture:${piece.id}`,
          id: piece.id,
          kind: 'furniture',
          rarity: piece.rarity,
          owned: 0,
          name: piece.name,
          furniture: piece,
        });
      }
      return { fresh, wished: [] };
    }
    for (const item of catalog) {
      if (item.rarity !== recipe.to || item.slot === 'container' || !isObtainableAt(item)) continue;
      if ((inventory[item.id] ?? 0) > 0) continue;
      fresh.push({
        key: `item:${item.id}`,
        id: item.id,
        kind: 'item',
        rarity: item.rarity,
        owned: 0,
        name: item.name,
        item,
      });
    }
    for (const bg of backgrounds) {
      if (bg.rarity !== recipe.to || bg.id === DEFAULT_BACKGROUND_ID) continue;
      if ((backgroundInventory[bg.id] ?? 0) > 0) continue;
      fresh.push({
        key: `background:${bg.id}`,
        id: bg.id,
        kind: 'background',
        rarity: bg.rarity,
        owned: 0,
        name: bg.name,
        bg,
      });
    }
    return {
      fresh,
      wished: fresh.filter((entry) => wishlistKeys.has(entry.key)),
    };
  }, [recipe, catalog, inventory, backgrounds, backgroundInventory, wishlistKeys, furniture, furnitureInventory]);

  const byKey = useMemo(() => new Map(entries.map((entry) => [entry.key, entry])), [entries]);
  const board = slots.length === need ? slots : emptySlots(need);
  const airborne = new Set(flights.filter((flight) => !flight.back).map((flight) => flight.uid));
  const filled = board.filter(Boolean).length;
  const settled = board.filter((slot) => slot && !airborne.has(slot.uid)).length;
  const pickedCount = (key: string) => board.filter((slot) => slot?.key === key).length;
  const returning = (key: string) => flights.filter((flight) => flight.back && flight.entry.key === key).length;
  const full = filled >= need;

  useEffect(() => {
    setSlots((prev) => {
      const used = new Map<string, number>();
      let changed = false;
      const next = prev.map((slot) => {
        if (!slot) return null;
        const count = (used.get(slot.key) ?? 0) + 1;
        used.set(slot.key, count);
        if (count <= (byKey.get(slot.key)?.owned ?? 0)) return slot;
        changed = true;
        return null;
      });
      return changed ? next : prev;
    });
  }, [byKey]);

  const chooseRarity = (rarity: Rarity) => {
    if (isTrading || rarity === activeFrom) return;
    hapticSelect();
    setLeavingFrom(activeFrom);
    setChosenFrom(rarity);
    setSlots([]);
    setFlights([]);
    setError(null);
  };

  const place = (chosen: Entry[]) => {
    const next = [...board];
    const air: Flight[] = [];
    chosen.forEach((entry, step) => {
      const index = next.indexOf(null);
      if (index < 0) return;
      const uid = ++uidRef.current;
      next[index] = { key: entry.key, uid };
      const tile = tileRefs.current.get(entry.key);
      const spot = itemSpotRefs.current[index];
      if (tile) learnFootGap(entry.key, tile);
      if (reduceMotion || !tile || !spot) return;
      air.push({ uid, entry, from: boxOf(tile), to: seated(boxOf(spot), entry.key), delay: step * AUTOFILL_GAP_MS, step: index, back: false });
    });
    setError(null);
    setSlots(next);
    if (air.length > 0) setFlights((prev) => [...prev, ...air]);
    else playTick();
  };

  const land = (flight: Flight) => {
    setFlights((prev) => prev.filter((other) => other !== flight));
    if (flight.back) return;
    playPop(flight.step);
    hapticImpact();
  };

  const takeOut = (indexes: number[]) => {
    const air: Flight[] = [];
    const removed = new Set<number>();
    indexes.forEach((index) => {
      const slot = board[index];
      const entry = slot ? byKey.get(slot.key) : undefined;
      if (!slot) return;
      removed.add(slot.uid);
      const tile = tileRefs.current.get(slot.key);
      const spot = itemSpotRefs.current[index];
      if (!entry || reduceMotion || !tile || !spot || airborne.has(slot.uid)) return;
      air.push({ uid: slot.uid, entry, from: seated(boxOf(spot), slot.key), to: boxOf(tile), delay: 0, step: index, back: true });
    });
    hapticTick();
    playTick();
    setError(null);
    setSlots(board.map((slot, index) => (indexes.includes(index) ? null : slot)));
    setFlights((prev) => [...prev.filter((flight) => !removed.has(flight.uid)), ...air]);
  };

  const tapEntry = (entry: Entry) => {
    if (isTrading) return;
    const count = pickedCount(entry.key);
    if (count > 0 && (count >= entry.owned || full)) {
      takeOut([board.map((slot) => slot?.key).lastIndexOf(entry.key)]);
      return;
    }
    if (full || count >= entry.owned) {
      hapticTick();
      return;
    }
    hapticSelect();
    place([entry]);
  };

  const isWorn = (entry: Entry) =>
    entry.kind === 'furniture'
      ? !!isFurniturePlaced?.(entry.id)
      : entry.kind === 'background'
        ? equippedBackgroundId === entry.id
        : Object.values(equipped).includes(entry.id);

  const suggest = (amount: number) => {
    const chosen: Entry[] = [];
    const taken = (key: string) => pickedCount(key) + chosen.filter((entry) => entry.key === key).length;
    const fill = (list: Entry[], limit: (entry: Entry) => number) => {
      for (const entry of list) {
        while (chosen.length < amount && taken(entry.key) < limit(entry)) chosen.push(entry);
      }
    };
    fill(
      [...entries].sort((a, b) => sparesOf(b.owned) - sparesOf(a.owned)),
      (entry) => sparesOf(entry.owned),
    );
    fill(
      [...entries].sort((a, b) => Number(isWorn(a)) - Number(isWorn(b))),
      (entry) => entry.owned,
    );
    return chosen;
  };

  const autofill = (amount: number) => {
    if (isTrading || full) return;
    const chosen = suggest(amount);
    if (chosen.length === 0) return;
    hapticSelect();
    place(chosen);
  };

  const handleTrade = async () => {
    const chosen = board.map((slot) => (slot ? byKey.get(slot.key) : undefined));
    const stage = stageRef.current;
    const lotus = lotusRef.current;
    if (!recipe || isTrading || !stage || !lotus || chosen.some((entry) => !entry)) return;
    hapticSelect();
    setFlights([]);
    setError(null);
    setRerollError(null);
    setRewardQueue([]);
    setSession({
      to: recipe.to,
      stage: boxOf(stage),
      lotus: boxOf(lotus),
      slots: chosen.map((entry, index) => ({
        entry: entry as Entry,
        pad: boxOf(slotRefs.current[index] ?? stage),
        item: seated(boxOf(itemSpotRefs.current[index] ?? stage), (entry as Entry).key),
      })),
    });
    try {
      const [res] = await Promise.all([
        fetch('/api/skins/trade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            picks: chosen.map((entry) => ({ id: entry?.id, kind: entry?.kind })),
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }),
        }),
        new Promise((resolve) => window.setTimeout(resolve, COVER_MS)),
      ]);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((res.status < 500 && data.error) || 'The trade didn’t go through. You still have your items.');
      }
      setSlots([]);
      setRewardQueue(
        Array.isArray(data.rewards) && data.rewards.length > 0 ? data.rewards : [data.reward],
      );
      setWasGolden(!!data.golden);
      setRerollClaimId(data.rerollClaimId ?? null);
      onTradeSuccess?.();
      if (furnitureMode) void mutateRoomState();
    } catch (err) {
      setSession(null);
      setError(
        err instanceof Error && !(err instanceof TypeError)
          ? err.message
          : 'Could not reach the server. Check your connection and try again.',
      );
    }
  };

  const openPlusOffer = (placement: string) => {
    setPlusPlacement(placement);
    setShowPlusOffer(true);
  };

  const handleClaimReward = () => {
    const rest = rewardQueue.slice(1);
    setRewardQueue(rest);
    setRerollClaimId(null);
    setRerollError(null);
    if (rest.length === 0) setSession(null);
  };

  const handleReroll = async (viaPlus = false) => {
    if (rerollBusy || !rerollClaimId) return;
    setRerollBusy(true);
    setRerollError(null);
    try {
      if (!isPremium && !viaPlus) {
        const adResult = await showRewardedAd('trade_reroll');
        if (adResult !== 'rewarded') {
          if (adResult === 'failed') setRerollError(rewardedAdFailureMessage());
          return;
        }
      }
      setRolling(true);
      const res = await fetch('/api/skins/trade/reroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claimId: rerollClaimId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.granted || !data.reward) {
        if (!isPremium && !viaPlus) creditRewardedAd('trade_reroll');
        setRerollError(data.error ?? 'Could not reroll. Try again.');
        return;
      }
      setRerollClaimId(null);
      setRewardQueue((prev) => [data.reward, ...prev.slice(1)]);
      onTradeSuccess?.();
      if (furnitureMode) void mutateRoomState();
    } catch {
      if (!isPremium && !viaPlus) creditRewardedAd('trade_reroll');
      setRerollError('Could not reroll. Try again.');
    } finally {
      setRolling(false);
      setRerollBusy(false);
    }
  };

  if (!recipe) return null;
  const to = RARITY_CONFIG[recipe.to];
  const from = RARITY_CONFIG[recipe.from];
  const available = entries.reduce((total, entry) => total + entry.owned, 0);
  const shortfall = Math.max(0, need - available);
  const lastCopies = entries.filter((entry) => pickedCount(entry.key) >= entry.owned);
  const note = error
    ? error
    : shortfall
      ? `You need ${shortfall} more ${from.label} to trade.`
      : lastCopies.length === 1
        ? `This gives away your only ${lastCopies[0].name}.`
        : lastCopies.length > 1
          ? `${lastCopies.length} of these are your only copies.`
          : null;
  const wish = modifiers.wishlistRedirectPercent >= 100 ? outcome.wished[0] : undefined;
  const skinIndex = catalog.find((item) => item.id === equipped.skin)?.riveIndex ?? 0;
  const prizeWorn =
    !!tradeResult &&
    (tradeResult.kind === 'furniture'
      ? !!isFurniturePlaced?.(tradeResult.id)
      : tradeResult.kind === 'background'
        ? equippedBackgroundId === tradeResult.id
        : equipped[tradeResult.slot] === tradeResult.id);
  const rerollMode = isPremium ? 'included' : rewardedAdsAvailable() ? 'ad' : 'plus';

  const actions = (
    <>
      {note && (
        <p
          key={note}
          role={error ? 'alert' : undefined}
          className={cn(
            'mb-2 text-center text-[13px] font-bold leading-5 motion-safe:animate-in motion-safe:fade-in',
            error ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {note}
        </p>
      )}
      <div className="flex gap-2.5 pb-1">
        {filled > 0 && (
          <button
            type="button"
            aria-label="Clear selection"
            onClick={() => takeOut(board.flatMap((slot, index) => (slot ? [index] : [])))}
            className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-muted text-foreground transition-transform motion-safe:animate-in motion-safe:zoom-in-75 active:scale-95"
          >
            <X className="h-5 w-5" strokeWidth={3} />
          </button>
        )}
        {shortfall && !full ? (
          onGoToShop && (
            <button type="button" onClick={onGoToShop} className={cn(PRIMARY_BUTTON, 'h-[52px] flex-1 text-[16px]')}>
              Visit shop
            </button>
          )
        ) : (
          <button
            type="button"
            disabled={isTrading}
            onClick={() => (full ? void handleTrade() : autofill(need))}
            className={cn(PRIMARY_BUTTON, 'flex h-[52px] min-w-0 flex-1 items-center justify-center gap-2 text-[17px]')}
          >
            {full ? `Trade for 1 ${to.label}` : 'Auto-fill'}
          </button>
        )}
      </div>
    </>
  );

  const renderTile = (entry: Entry, rarity: Rarity, shown: boolean) => {
    const count = shown ? pickedCount(entry.key) : 0;
    const left = entry.owned - count - (shown ? returning(entry.key) : 0);
    return (
      <button
        key={entry.key}
        ref={(node) => {
          if (node) tileRefs.current.set(entry.key, node);
          else tileRefs.current.delete(entry.key);
        }}
        type="button"
        aria-pressed={count > 0}
        aria-label={`${entry.name}${entry.owned > 1 ? `, ${left} left` : ''}`}
        onClick={() => tapEntry(entry)}
        disabled={isTrading || !shown}
        className={cn(
          'relative rounded-2xl outline-none transition-[transform,opacity] duration-200 focus-visible:ring-4 focus-visible:ring-primary/40 active:scale-95',
          full && !count && 'opacity-45',
        )}
      >
        <TileArt rarity={rarity} tone="closet">
          <span className={cn('absolute inset-0', left <= 0 && 'opacity-20 grayscale')}>
            <EntryArt entry={entry} />
          </span>
          {count > 0 && <span className="absolute inset-0 rounded-2xl ring-[3px] ring-inset ring-[#447d3f] dark:ring-[#8fd47f]" />}
          {isWorn(entry) && (
            <span className="absolute left-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-sky-600 text-white">
              <Shirt className="h-3 w-3" strokeWidth={3} />
            </span>
          )}
        </TileArt>
        {left > 1 && (
          <span className="absolute right-1 top-1 rounded-full bg-background px-1.5 text-[12px] font-black leading-[19px] tabular-nums text-foreground">
            ×{left}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      className={cn(
        'md:pb-10 md:pt-4',
        entries.length > 0
          ? 'pb-[calc(188px+env(safe-area-inset-bottom))]'
          : 'pb-[calc(92px+env(safe-area-inset-bottom))]',
      )}
    >
      <div className="md:grid md:grid-cols-[320px_minmax(0,1fr)] md:items-start md:gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-8">
        <div className="sticky top-[calc(-52px-var(--lotus-room))] z-30 [--lotus-h:min(var(--lotus-room),208px)] [--lotus-room:calc(var(--sheet-line)-148px-env(safe-area-inset-top))] md:top-[188px] md:z-auto md:[--lotus-room:196px]">
          <section
            ref={stageRef}
            aria-label="Trade"
            data-rarity={recipe.to}
            className={cn(
              pond.stage,
              'relative isolate -mx-4 overflow-hidden pb-9 pt-[env(safe-area-inset-top)] md:mx-0 md:rounded-[28px] md:pb-6 md:pt-0',
            )}
          >
            <span className="absolute inset-0 -z-10">
              <PondBackdrop rarity={recipe.to} rarities={ladder.map((step) => step.to)} />
              <PondDecor open className="-left-9 top-[calc(env(safe-area-inset-top)+92px)] md:top-[78px]" />
              <PondDecor open={false} className="-right-8 top-[calc(env(safe-area-inset-top)+122px)] md:top-[116px]" style={{ animationDelay: '-2s' }} />
            </span>

            <header className="relative z-10 flex h-[52px] items-center justify-center md:hidden">
              {onBack && (
                <button
                  type="button"
                  aria-label="Back to Closet"
                  onClick={() => {
                    hapticTick();
                    onBack();
                  }}
                  className="absolute left-3 flex h-10 items-center gap-0.5 rounded-full bg-black/20 pl-2 pr-3.5 text-[14px] font-black text-white transition-transform active:scale-95"
                >
                  <ChevronLeft aria-hidden className="size-5" strokeWidth={3} />
                  Closet
                  {backBadge > 0 && (
                    <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[11px] font-black text-amber-950">
                      {backBadge > 9 ? '9+' : backBadge}
                    </span>
                  )}
                </button>
              )}
              <h1 className="text-[21px] font-black tracking-tight text-white">Trade Up</h1>
            </header>

            <p className="relative z-10 flex h-6 items-center justify-center gap-1.5 text-[15px] font-black text-white md:mt-5 md:text-[17px]">
              <span>{need} {from.label}</span>
              <ArrowRight className="size-4 opacity-80" strokeWidth={3.5} aria-label="for" />
              <span className="text-[color:var(--accent)]">1 {outcome.fresh.length > 0 && 'new '}{to.label}</span>
            </p>

            <div className="relative mb-[calc((var(--lotus-room)-var(--lotus-h))/2)] mt-[calc((var(--lotus-room)-var(--lotus-h))/2-1.5rem)] h-[var(--lotus-h)] md:mb-0 md:-mt-4">
              <TradeLotus
                ref={lotusRef}
                open={0.2 + (settled / need) * 0.18}
                mood={full && settled === need ? 'eager' : 'rest'}
                className="left-1/2 w-[calc(var(--lotus-h)*1.33)] -translate-x-1/2"
              />
              {wish && (
                <span className="absolute left-1/2 top-[22%] ml-[calc(var(--lotus-h)*0.34)] block size-[58px] rounded-full bg-white p-1.5 motion-safe:animate-in motion-safe:zoom-in-50 short:size-12">
                  <span className="relative block size-full overflow-hidden rounded-full">
                    <EntryArt entry={wish} />
                  </span>
                  <Heart aria-hidden className="absolute -right-1 -top-1 size-6 fill-rose-500 text-white" strokeWidth={2.5} />
                  <span className="sr-only">From your wishlist: {wish.name}</span>
                </span>
              )}
            </div>

            <div
              className="relative z-10 flex justify-center gap-2 px-3"
              style={{ '--slot-item': need > 3 ? '58px' : '66px', '--slot-foot': need > 3 ? '14px' : '17px' } as React.CSSProperties}
            >
              {board.map((slot, index) => {
                const entry = slot ? byKey.get(slot.key) : undefined;
                const here = !!slot && !!entry && !airborne.has(slot.uid);
                return (
                  <button
                    key={index}
                    type="button"
                    disabled={isTrading || (!entry && !!shortfall)}
                    aria-label={entry ? `Take out ${entry.name}` : `Add a ${from.label} item`}
                    onClick={() => (entry ? takeOut([index]) : autofill(1))}
                    data-filled={here || undefined}
                    className={cn(
                      pond.slot,
                      'h-[80px] rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-white/50',
                      need > 3 ? 'w-[78px]' : 'w-[96px]',
                    )}
                  >
                    <span
                      className={cn(pond.slotFloat, 'absolute inset-0')}
                      style={{ '--float-delay': `${index * -0.9}s` } as React.CSSProperties}
                    >
                      <span
                        ref={(node) => { slotRefs.current[index] = node; }}
                        className="absolute inset-x-0 bottom-0 block"
                      >
                        <SlotPad flipped={index % 2 === 1} />
                        <span key={here ? slot.uid : 'empty'} className={pond.slotRing} />
                      </span>
                      {!entry && (
                        <span className="absolute inset-x-0 bottom-[14px] grid place-items-center text-[#33691e]">
                          <Plus className="size-6" strokeWidth={4} />
                        </span>
                      )}
                      <span
                        ref={(node) => { itemSpotRefs.current[index] = node; }}
                        className="absolute bottom-[var(--slot-foot)] left-1/2 -ml-[calc(var(--slot-item)/2)] block size-[var(--slot-item)]"
                      />
                      {here && (
                        <span
                          key={slot.uid}
                          className={cn(pond.slotItem, 'block')}
                          style={{ '--foot-gap': footGap(entry.key) } as React.CSSProperties}
                          onLoadCapture={(event) => {
                            if (learnFootGap(entry.key, event.currentTarget)) setMeasured((count) => count + 1);
                          }}
                        >
                          <EntryArt entry={entry} />
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="relative -mx-4 -mt-5 rounded-t-[24px] bg-background px-4 pb-2.5 pt-4 md:mx-0 md:mt-0 md:bg-transparent md:px-0">
            {departmentSwitch && <div className="mb-3 [container-type:inline-size] md:hidden">{departmentSwitch}</div>}
            <div role="tablist" aria-label="Rarity to trade" className="flex gap-2 narrow:gap-1.5">
              {ladder.map((step) => {
                const active = step.from === activeFrom;
                const ready = readyByRarity.get(step.from) ?? 0;
                const config = RARITY_CONFIG[step.from];
                return (
                  <button
                    key={step.from}
                    type="button"
                    role="tab"
                    disabled={isTrading}
                    aria-selected={active}
                    aria-label={config.label + (ready ? `, ${ready} ready` : '')}
                    onClick={() => chooseRarity(step.from)}
                    className={cn(
                      'relative h-10 flex-auto rounded-full px-2 text-[13px] font-black tracking-tight transition-[transform,background-color,color] duration-200 active:scale-95 narrow:text-[12px]',
                      active ? CHIP[step.from].active : CHIP[step.from].idle,
                    )}
                  >
                    {config.label}
                    {ready > 0 && (
                      <span className="absolute -right-0.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[11px] font-black leading-none text-amber-950 ring-2 ring-background">
                        {ready > 9 ? '9+' : ready}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {entries.length > 0 && <div className="mt-3 hidden md:block">{actions}</div>}
        </div>

        <div className="relative overflow-x-clip pt-1 md:pt-0">
          {ladder.map((step) => {
            const list = entriesByRarity.get(step.from) ?? [];
            const shown = step.from === activeFrom;
            const leaving = !shown && step.from === leavingFrom;
            const groups = [
              { title: 'Extras', list: list.filter((entry) => entry.owned > 1) },
              { title: 'You have one', list: list.filter((entry) => entry.owned === 1) },
            ].filter((group) => group.list.length > 0);
            return (
              <div
                key={step.from}
                ref={(node) => {
                  if (node) panelRefs.current.set(step.from, node);
                  else panelRefs.current.delete(step.from);
                }}
                role="tabpanel"
                aria-label={RARITY_CONFIG[step.from].label}
                aria-hidden={!shown || undefined}
                className={cn(
                  !shown && 'pointer-events-none absolute inset-x-0 top-0',
                  !shown && !leaving && 'invisible h-0 overflow-hidden',
                )}
              >
                {groups.length > 0 ? (
                  groups.map((group) => (
                    <section key={group.title} className="mb-5">
                      <h2 className="mb-2 text-[15px] font-black text-foreground">{group.title}</h2>
                      <div className="grid grid-cols-4 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-5 xl:grid-cols-6">
                        {group.list.map((entry) => renderTile(entry, step.from, shown))}
                      </div>
                    </section>
                  ))
                ) : (
                  <ClosetEmptyPrompt
                    icon={<ClosetFlyIcon />}
                    line={shopLine(balance, RARITY_CONFIG[step.from].label, furnitureMode ? 'furniture' : 'items')}
                    action={onGoToShop ? { label: 'Visit shop', onClick: onGoToShop } : undefined}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {mounted &&
        entries.length > 0 &&
        createPortal(
          <div
            data-fly-fade
            className="fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-50 border-t border-border/50 bg-background md:hidden"
          >
            <div className="mx-auto max-w-md px-4 pb-2 pt-2.5">{actions}</div>
          </div>,
          document.body,
        )}

      {mounted &&
        flights.length > 0 &&
        createPortal(
          <div aria-hidden className="pointer-events-none fixed inset-0 z-[60]">
            {flights.map((flight) => (
              <TradeFlight
                key={`${flight.uid}:${flight.back}`}
                entry={flight.entry}
                from={flight.from}
                to={flight.to}
                delay={flight.delay}
                duration={flight.back ? 300 : 440}
                spin={flight.back ? 0 : flight.step % 2 ? 360 : -360}
                onLand={() => land(flight)}
              />
            ))}
          </div>,
          document.body,
        )}

      {mounted &&
        createPortal(
          <AnimatePresence>
            {session && (
              <TradeReveal
                key="trade-reveal"
                session={session}
                prize={tradeResult}
                furniture={furniture?.find((piece) => piece.id === tradeResult?.id) ?? null}
                skinIndex={skinIndex}
                rolling={rolling}
                golden={wasGolden}
                goldenStep={rewardQueue.length > 1 ? 1 : 2}
                worn={prizeWorn}
                paused={paused}
                notice={rerollError}
                reroll={
                  rerollClaimId
                    ? {
                        mode: rerollMode,
                        busy: rerollBusy,
                        onClick: () => {
                          if (rerollMode === 'plus') openPlusOffer('trade_reroll');
                          else void handleReroll();
                        },
                        onSkipAds: () => openPlusOffer(skipAdsPlacement('trade_reroll')),
                      }
                    : undefined
                }
                onDone={handleClaimReward}
              />
            )}
          </AnimatePresence>,
          document.body,
        )}

      <PlusUpgradeModal
        open={showPlusOffer}
        placement={plusPlacement}
        onStartTrial={async () => {
          if (rerollClaimId) await handleReroll(true);
        }}
        onClose={() => setShowPlusOffer(false)}
      />
    </div>
  );
}
