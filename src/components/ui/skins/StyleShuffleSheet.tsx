'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Undo2 } from 'lucide-react';
import { mutate as mutateSWR } from 'swr';
import { useRouter } from 'next/navigation';
import { BaseSheet, type BaseSheetRenderProps } from '@/components/ui/BaseSheet';
import { CloseButton } from '@/components/ui/CloseButton';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { Icon } from '@/components/ui/Icon';
import { RoomScene } from '@/components/room/RoomScene';
import { useBackgrounds } from '@/hooks/useBackgrounds';
import { INVENTORY_SUMMARY_KEY } from '@/hooks/useInventory';
import { useLooks } from '@/hooks/useLooks';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { playEquip } from '@/lib/catchSounds';
import { pickEmote } from '@/lib/frogEmotes';
import { hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import { roomFrogBox, type RoomMetrics } from '@/lib/room/geometry';
import type { ItemDef } from '@/lib/skins/catalog';
import { looksMatch } from '@/lib/skins/looks';
import type { RotationInterval, ShuffleSource } from '@/lib/skins/styleShuffle';
import {
  SHUFFLE_TIMEOUT_MS,
  autoStatus,
  closeStyleShuffle,
  markShuffleUsed,
  rotateOnce,
  useShuffleInterval,
  useStyleShuffleStore,
  withTimeout,
  type RotateResult,
} from '@/lib/skins/styleShuffleClient';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';
import { PurchaseBurst } from './PurchaseBurst';
import { ShuffleReel } from './ShuffleReel';

type Slot = 'skin' | 'hat' | 'body' | 'hand_item';
type FrogIndices = Record<Slot, number>;

const SLOTS: { slot: Slot; label: string; icon: Parameters<typeof Icon>[0]['name'] }[] = [
  { slot: 'skin', label: 'Skin', icon: 'closetSkins' },
  { slot: 'hat', label: 'Hat', icon: 'closetHats' },
  { slot: 'body', label: 'Body', icon: 'wardrobe' },
  { slot: 'hand_item', label: 'Held', icon: 'closetHeld' },
];

const AUTO_OPTIONS: { value: RotationInterval; label: string }[] = [
  { value: 'disabled', label: 'Off' },
  { value: '1d', label: 'Daily' },
  { value: '1h', label: 'Hourly' },
];

const SOURCE_OPTIONS: { value: ShuffleSource; label: string }[] = [
  { value: 'wardrobe', label: 'Closet' },
  { value: 'looks', label: 'Saved outfits' },
];

const GREEN_FROG = { slot: 'skin', riveIndex: 0 };
const NO_SLOTS: ReadonlySet<Slot> = new Set();
const FAILED: RotateResult = { ok: false, shuffled: false, tryOn: null };
const REFRESH_WAIT_MS = 3000;
const MIN_SPIN_MS = 700;
const FROG_STEP_MS = 95;
const REEL_STOP_MS = 190;

const SHEET_OVERLAP = 28;
const HERO_ROOM_SPAN = 740;
const HERO_ROOM_ROWS = 560;
const HERO_FLOOR_Y = 1062;
const HERO_MAX_HEIGHT = 340;

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

const refreshOutfit = (refresh: () => Promise<unknown>) =>
  withTimeout<unknown>(
    Promise.all([refresh(), mutateSWR(INVENTORY_SUMMARY_KEY)]),
    REFRESH_WAIT_MS,
    null,
  );

function heroMetrics(width: number, viewportHeight: number): { height: number; metrics: RoomMetrics } {
  const height = Math.round(Math.min(HERO_MAX_HEIGHT, viewportHeight * 0.4));
  const visible = height - SHEET_OVERLAP;
  const scale = Math.min(width / HERO_ROOM_SPAN, visible / HERO_ROOM_ROWS);
  const top = visible - HERO_FLOOR_Y * scale;
  return {
    height,
    metrics: {
      placement: 'closet',
      wide: false,
      sides: false,
      scale,
      top,
      sheetTop: visible,
      ...roomFrogBox(scale, top),
      frogScale: 1,
      bubbleTop: 0,
    },
  };
}

function useDialogFocus(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => ref.current?.focus({ preventScroll: true }));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !ref.current) return;
      const nodes = Array.from(
        ref.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]):not([tabindex="-1"]), [href], [tabindex="0"]',
        ),
      );
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === ref.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, [onClose]);
  return ref;
}

export function StyleShuffleSheet() {
  const open = useStyleShuffleStore((state) => state.open);
  return (
    <BaseSheet
      open={open}
      onOpenChange={(next) => !next && closeStyleShuffle()}
      zIndex={1500}
      showClose={false}
      hideHandle
      className="sm:max-w-md"
    >
      {(sheet) => <ShuffleRoom sheet={sheet} />}
    </BaseSheet>
  );
}

function ShuffleRoom({ sheet }: { sheet: BaseSheetRenderProps }) {
  const { entered, isDesktop, dragControls, bindScroll } = sheet;
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const dialogRef = useDialogFocus(closeStyleShuffle);
  const frogRef = useRef<FrogHandle>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const [hero, setHero] = useState<ReturnType<typeof heroMetrics> | null>(null);
  const [busy, setBusy] = useState(false);
  const [spinning, setSpinning] = useState<ReadonlySet<Slot>>(NO_SLOTS);
  const [preview, setPreview] = useState<FrogIndices | null>(null);
  const [burst, setBurst] = useState(0);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);

  const shuffle = useShuffleInterval();
  const { value: interval, eligible, shuffleableSlots, lockedSlots, source, looksCount, loaded, refresh } = shuffle;
  const { looks, save, isFull, isPremium, busy: saving } = useLooks(true);
  const { ownedIndices, wardrobeData } = useWardrobeIndices(true);
  const { data: backgrounds } = useBackgrounds(true);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const node = heroRef.current;
    if (!node) return;
    const measure = () => {
      if (node.clientWidth > 0) setHero(heroMetrics(node.clientWidth, window.innerHeight));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const equipped = wardrobeData?.wardrobe?.equipped;
  const equippedBg = backgrounds?.equipped ?? null;
  const inventory = (wardrobeData?.wardrobe as { inventory?: Record<string, number> } | undefined)?.inventory;
  const catalog = wardrobeData?.catalog;
  const owned = useMemo(() => {
    const bySlot: Record<Slot, ItemDef[]> = { skin: [], hat: [], body: [], hand_item: [] };
    for (const item of catalog ?? []) {
      if ((inventory?.[item.id] ?? 0) > 0 && item.slot in bySlot) bySlot[item.slot as Slot].push(item);
    }
    return bySlot;
  }, [catalog, inventory]);
  const worn = (slot: Slot) => owned[slot].find((item) => item.id === equipped?.[slot]) ?? null;

  const { skin, hat, body, hand_item } = ownedIndices;
  const wearing = useMemo<FrogIndices>(() => ({ skin, hat, body, hand_item }), [skin, hat, body, hand_item]);
  const wearingRef = useRef(wearing);
  useEffect(() => {
    wearingRef.current = wearing;
  }, [wearing]);

  const saved =
    !!equipped &&
    looks.some((look) => looksMatch(look.equipped, equipped, look.backgroundId, equippedBg));
  const usableSlots = SLOTS.map(({ slot }) => slot).filter((slot) => shuffleableSlots.includes(slot));
  const moving = usableSlots.filter((slot) => !lockedSlots.includes(slot));
  const allKept = loaded && eligible && moving.length === 0;
  const empty = loaded && !eligible;

  const toggleLock = (slot: Slot) => {
    hapticTick();
    setStatus(null);
    void shuffle.setLockedSlots(
      lockedSlots.includes(slot)
        ? lockedSlots.filter((entry) => entry !== slot)
        : [...lockedSlots, slot],
    );
  };

  const runShuffle = async () => {
    if (busy || !moving.length) return;
    const reels = moving;
    const live = new Set<Slot>(reels);
    setBusy(true);
    setStatus(null);
    markShuffleUsed();
    hapticImpact();

    let ticker = 0;
    const step = () => {
      const next = { ...wearingRef.current };
      live.forEach((slot) => {
        const pool = owned[slot];
        next[slot] = pool[Math.floor(Math.random() * pool.length)]?.riveIndex ?? 0;
      });
      setPreview(next);
    };
    if (!reduceMotion) {
      setSpinning(new Set(live));
      step();
      ticker = window.setInterval(step, FROG_STEP_MS);
    }

    const [result] = await Promise.all([
      withTimeout(rotateOnce(), SHUFFLE_TIMEOUT_MS, FAILED).then(async (outcome) => {
        if (outcome.shuffled) await refreshOutfit(refresh);
        return outcome;
      }),
      sleep(reduceMotion ? 0 : MIN_SPIN_MS),
    ]);

    if (!reduceMotion) {
      for (const slot of reels) {
        live.delete(slot);
        setSpinning(new Set(live));
        step();
        hapticTick();
        await sleep(REEL_STOP_MS);
      }
      window.clearInterval(ticker);
    }
    setPreview(null);
    setBusy(false);

    if (!result.ok) {
      setStatus({ text: 'Couldn’t shuffle. Check your connection.', error: true });
      return;
    }
    if (!result.shuffled) {
      setStatus({ text: 'Nothing new to try. Let go of a piece.' });
      return;
    }
    trackAnalyticsEvent('style_shuffle_used', { source, kept: usableSlots.length - reels.length });
    setBurst((key) => key + 1);
    frogRef.current?.fireEmote(pickEmote('equip'));
    hapticSuccess();
    playEquip();
  };

  const undo = async () => {
    if (busy) return;
    setBusy(true);
    setStatus(null);
    hapticTick();
    const result = await withTimeout(rotateOnce({ undo: true }), SHUFFLE_TIMEOUT_MS, FAILED);
    await refreshOutfit(refresh);
    setBusy(false);
    if (!result.ok) setStatus({ text: 'Couldn’t undo. Try again.', error: true });
  };

  const keepLook = async () => {
    if (saved || saving) return;
    if (isFull) {
      if (isPremium) {
        setStatus({ text: 'Your saved outfits are full.' });
        return;
      }
      closeStyleShuffle();
      useUIStore.getState().setPremiumModalOpen(true, 'wardrobe_looks');
      return;
    }
    const result = await save();
    if (result.ok) {
      setStatus({ text: 'Saved to your outfits.' });
      void refresh();
    } else if (result.error) {
      setStatus({ text: result.error, error: true });
    }
  };

  const setAuto = (next: RotationInterval) => {
    trackAnalyticsEvent('style_shuffle_auto_set', { interval: next });
    void shuffle.setValue(next);
  };

  const runRef = useRef(runShuffle);
  useEffect(() => {
    runRef.current = runShuffle;
  });
  const spinRequested = useStyleShuffleStore((state) => state.spin);
  const canSpin = entered && loaded && !!catalog && moving.length > 0;
  useEffect(() => {
    if (!spinRequested || !canSpin) return;
    useStyleShuffleStore.setState({ spin: false });
    void runRef.current();
  }, [spinRequested, canSpin]);

  const startDrag = useCallback(
    (event: React.PointerEvent) => {
      if (isDesktop || (event.target as Element).closest('button')) return;
      dragControls.start(event);
    },
    [isDesktop, dragControls],
  );

  const line = status?.text ?? (allKept ? 'Everything stays on. Let go of a piece.' : 'Tap a piece to keep it on');

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="style-shuffle-title"
      tabIndex={-1}
      className="relative flex max-h-[94dvh] min-h-0 flex-col outline-none sm:max-h-[calc(100dvh-3rem)]"
    >
      <div
        ref={heroRef}
        onPointerDown={startDrag}
        className="relative shrink-0 touch-none overflow-hidden"
        style={{ height: hero?.height ?? HERO_MAX_HEIGHT }}
      >
        {hero && (
          <>
            <RoomScene metrics={hero.metrics} active={entered} className="absolute inset-0" />
            {burst > 0 && (
              <div
                className="pointer-events-none absolute inset-x-0"
                style={{ top: hero.metrics.frogArtTop, height: hero.metrics.scale * 184 }}
              >
                <PurchaseBurst key={burst} rarity="legendary" size={320} />
              </div>
            )}
            <div
              role="img"
              aria-label="Your frog’s look"
              className="pointer-events-none absolute"
              style={{
                left: `calc(50% - ${hero.metrics.frogWidth / 2}px)`,
                top: hero.metrics.frogTop,
                width: hero.metrics.frogWidth,
                height: hero.metrics.frogHeight,
              }}
            >
              <Frog
                ref={frogRef}
                indices={preview ?? wearing}
                width={hero.metrics.frogWidth}
                height={hero.metrics.frogHeight}
                visualOffsetY={0}
                arrive="pop"
              />
            </div>
          </>
        )}
        {!isDesktop && (
          <span aria-hidden className="absolute left-1/2 top-2 h-1.5 w-12 -translate-x-1/2 rounded-full bg-white/75 shadow-sm" />
        )}
        {shuffle.canUndo && !busy && (
          <button
            type="button"
            onClick={() => void undo()}
            className="absolute left-3 top-3 z-20 flex h-11 items-center gap-1.5 rounded-full bg-card/90 pl-3 pr-4 text-[13px] font-black text-foreground shadow-sm backdrop-blur transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Undo2 aria-hidden className="h-4 w-4" strokeWidth={2.75} />
            Undo
          </button>
        )}
        <CloseButton
          onClick={closeStyleShuffle}
          className="h-11 w-11 bg-card/90 text-foreground shadow-sm backdrop-blur hover:bg-card"
        />
      </div>

      <div className="relative z-10 -mt-7 flex min-h-0 flex-col overflow-hidden rounded-t-[28px] bg-card shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)]">
        <div
          ref={bindScroll}
          className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 sm:px-5"
        >
          <h2 id="style-shuffle-title" className="text-center text-xl font-black tracking-tight text-foreground">
            {empty ? 'One more piece to go' : 'Style Shuffle'}
          </h2>
          {empty ? (
            <>
              <p className="mx-auto mt-1 max-w-[30ch] text-center text-sm font-semibold text-muted-foreground">
                Get another outfit and your frog can start mixing looks.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeStyleShuffle();
                  router.push('/shop');
                }}
                className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-[20px] bg-[#447d3f] text-[17px] font-black text-white shadow-[0_4px_0_0_#2c511a] transition-[transform,box-shadow] active:translate-y-1 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                Visit the shop
              </button>
            </>
          ) : (
            <>
              <p
                aria-live="polite"
                className={cn(
                  'mt-0.5 text-center text-[13px] font-semibold',
                  status?.error ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground',
                )}
              >
                {line}
              </p>

              <div role="group" aria-label="Pieces to keep on" className="mt-3.5 grid grid-cols-4 gap-3">
                {SLOTS.map(({ slot, label, icon }) => (
                  <ShuffleReel
                    key={slot}
                    label={label}
                    icon={icon}
                    bare={slot === 'skin' ? GREEN_FROG : undefined}
                    item={worn(slot)}
                    owned={owned[slot]}
                    spinning={spinning.has(slot)}
                    locked={lockedSlots.includes(slot)}
                    usable={usableSlots.includes(slot) || lockedSlots.includes(slot)}
                    disabled={busy}
                    onToggle={() => toggleLock(slot)}
                  />
                ))}
              </div>

              <div className="mt-4 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => void runShuffle()}
                  disabled={busy || !moving.length}
                  aria-busy={busy}
                  className="flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-[20px] bg-[#447d3f] text-[17px] font-black text-white shadow-[0_4px_0_0_#2c511a] transition-[transform,box-shadow,opacity] active:translate-y-1 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:translate-y-1 disabled:opacity-70 disabled:shadow-none"
                >
                  <Icon
                    name="shuffle"
                    className={cn(
                      'h-8 w-8 shrink-0 [&_path:first-child]:fill-[#a8d98c]',
                      busy && 'motion-safe:animate-spin',
                    )}
                  />
                  Shuffle
                </button>
                <button
                  type="button"
                  onClick={() => void keepLook()}
                  disabled={busy || saving}
                  aria-pressed={saved}
                  aria-label={saved ? 'Outfit saved' : 'Save this outfit'}
                  className="grid h-14 w-14 shrink-0 place-items-center rounded-[20px] bg-muted shadow-[0_4px_0_0_rgba(15,23,42,0.1)] transition-[transform,box-shadow] active:translate-y-1 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:shadow-[0_4px_0_0_rgba(0,0,0,0.4)]"
                >
                  <Icon
                    key={saved ? 'saved' : 'idle'}
                    name={saved ? 'closetSaved' : 'closetSavedEmpty'}
                    className={cn('h-8 w-8', saved && 'chip-pop')}
                  />
                </button>
              </div>

              <div className="mt-5 space-y-3 rounded-[22px] bg-muted/50 p-3.5">
                <Choice
                  title="Surprise me"
                  hint={autoStatus(interval, shuffle.lastAutoAt)}
                  value={interval}
                  options={AUTO_OPTIONS}
                  onChange={setAuto}
                />
                {looksCount >= 2 && (
                  <Choice
                    title="Mix from"
                    value={source}
                    options={SOURCE_OPTIONS}
                    onChange={(next) => void shuffle.setSource(next)}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Choice<T extends string>({
  title,
  hint,
  value,
  options,
  onChange,
}: {
  title: string;
  hint?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (from: number, step: number) => {
    const index = (from + step + options.length) % options.length;
    onChange(options[index].value);
    refs.current[index]?.focus();
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h3 className="shrink-0 text-[15px] font-black text-foreground">{title}</h3>
        <div role="radiogroup" aria-label={title} className="flex min-w-0 rounded-[14px] bg-foreground/[0.07] p-1">
          {options.map((option, index) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                ref={(node) => {
                  refs.current[index] = node;
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => {
                  if (selected) return;
                  hapticTick();
                  onChange(option.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                    event.preventDefault();
                    move(index, 1);
                  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    move(index, -1);
                  }
                }}
                className={cn(
                  'relative h-9 whitespace-nowrap rounded-[10px] px-3 text-[13px] font-black transition-colors narrow:px-2 narrow:text-xs before:absolute before:-inset-y-1 before:inset-x-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  selected
                    ? 'bg-card text-primary shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
      {hint && <p className="mt-1 text-[13px] font-semibold text-muted-foreground">{hint}</p>}
    </div>
  );
}
