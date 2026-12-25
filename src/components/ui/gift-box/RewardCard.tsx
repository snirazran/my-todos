import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useReducedMotion,
  Variants,
} from 'framer-motion';
import { preload } from 'react-dom';
import { mutate as mutateGlobal } from 'swr';
import { Check, Loader2, Dices, Gift, Play } from 'lucide-react';
import { PlusBonusTag } from '@/components/ui/plus/PlusBonusTag';
import { Icon } from '@/components/ui/Icon';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { takePlusOfferAfterAd } from '@/lib/ads';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { afterAdPlacement } from '@/lib/plusPaywall';
import { queuePlusPaywall } from '@/lib/plus/queuedPaywall';
import { useRewardGate } from '@/hooks/useRewardGate';
import {
  beginEquipMutation,
  endEquipMutation,
  INVENTORY_KEY,
  INVENTORY_SUMMARY_KEY,
  mutateInventoryCaches,
  useInventory,
} from '@/hooks/useInventory';
import {
  BACKGROUNDS_KEY,
  mutateBackgrounds,
  useBackgrounds,
} from '@/hooks/useBackgrounds';
import { ItemDef, type Rarity } from '@/lib/skins/catalog';
import { hapticCelebrate, hapticSelect, hapticTick } from '@/lib/haptics';
import { playEquip } from '@/lib/catchSounds';
import { rarityEmote } from '@/lib/frogEmotes';
import { flyFliesToCounter, holdFlyCounter } from '@/lib/flyFlight';
import { canFlyToInventory, flyItemToInventory, type ItemParcel } from '@/lib/itemFlight';
import { ITEM_ART } from '@/lib/skins/itemArt.generated';
import { requestFrogStamp } from '@/lib/frogStampEngine';
import { cn } from '@/lib/utils';
import { RARITY_CONFIG } from './constants';
import { PackArt } from '@/components/ui/packs/PackArt';
import type { PackCard } from '@/components/ui/packs/PackOpening';
import packStyles from '@/components/ui/packs/PackOpening.module.css';
import { packTierForColor } from '@/lib/packs/tiers';
import { mutateRoomState, placeFurnitureById, useRoomCounts } from '@/hooks/useFurniture';
import { furnitureMatchesLook } from '@/lib/room/furniture';
import { useRoomStore } from '@/lib/room/roomStore';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { PrizeCard } from '@/components/ui/win/PrizeCard';
import { PrizeSticker } from '@/components/ui/win/PrizeSticker';
import { WinPrimary, WinSecondary } from '@/components/ui/win/WinButtons';
import { useHatRoom } from '@/components/ui/win/useHatRoom';
import { WearArt } from '@/components/ui/win/WearArt';
import { useSpareLine } from '@/components/ui/win/useSpareLine';
import { WinTitle } from '@/components/ui/win/WinTitle';
import { PlusBuddy } from '@/components/ui/win/PlusBonus';
import { throwWinConfetti } from '@/components/ui/win/winBurst';
import winStyles from '@/components/ui/win/Win.module.css';

type Prize = ItemDef & { kind?: 'item' | 'background' | 'furniture'; imageUrl?: string };

type RewardCardProps = {
  prize: Prize;
  claiming: boolean;
  onClaim: () => void;
  customPreview?: React.ReactNode;
  slotLabel?: string;
  onOpenLater?: () => void;
  openLaterLabel?: string;
  quantity?: number;
  baseQuantity?: number;
  /** Copies now owned, when this reveal was a duplicate. Reads as a spare,
   *  never as dust or a refund — a spare is trade-up progress. */
  spareCount?: number;
  isPremium?: boolean;
  showDoubleUpsell?: boolean;
  rewardAmount?: number;
  /** Grants the double. The card owns the price: a rewarded ad on native, the
   *  Plus paywall on web, and the action runs once either is paid. */
  onWatchAd?: () => void | Promise<void>;
  doublePlacement?: string;
  upsell?: React.ReactNode;
  bonus?: React.ReactNode;
  bonusAfterChoice?: boolean;
  reroll?: {
    mode: 'ad' | 'plus' | 'included';
    busy?: boolean;
    onClick: () => void;
    footer?: React.ReactNode;
  };
  paused?: boolean;
  flyCollectAmount?: number;
  offerEquip?: boolean;
  claimLabel?: string;
  pack?: PackCard;
  plusBonus?: boolean;
  behind?: Rarity;
  carried?: React.RefObject<ItemParcel[]>;
  moreToCome?: boolean;
};

const DRESS_MS = 150;
const WEAR_MS = 1350;
const NEXT_PARCEL_MS = 170;

const GIFT_BUTTON_PALETTE: Record<
  Rarity,
  { top: string; bottom: string; lip: string; glow: string }
> = {
  common: { top: '#4ade80', bottom: '#16a34a', lip: '#166534', glow: 'rgba(74,222,128,0.55)' },
  uncommon: { top: '#34d399', bottom: '#059669', lip: '#065f46', glow: 'rgba(52,211,153,0.55)' },
  rare: { top: '#38bdf8', bottom: '#0284c7', lip: '#075985', glow: 'rgba(56,189,248,0.6)' },
  epic: { top: '#a78bfa', bottom: '#7c3aed', lip: '#4c1d95', glow: 'rgba(167,139,250,0.6)' },
  legendary: { top: '#fcd34d', bottom: '#ea580c', lip: '#9a3412', glow: 'rgba(251,191,36,0.65)' },
};

const GIFT_SPARKLES = [
  { className: '-left-1.5 -top-2 h-4 w-4', delay: '0s' },
  { className: '-right-1 top-1 h-3 w-3', delay: '0.9s' },
  { className: 'right-10 -bottom-1 h-3.5 w-3.5', delay: '1.7s' },
];

export async function equipReward(prize: Prize) {
  if (prize.kind === 'furniture') {
    await placeFurnitureById(prize.id).catch(() => mutateRoomState());
    return;
  }
  beginEquipMutation();
  try {
    const res =
      prize.kind === 'background'
        ? await fetch('/api/backgrounds/equip', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: prize.id }),
          })
        : await fetch('/api/skins/inventory', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slot: prize.slot, itemId: prize.id }),
          });
    if (!res.ok) throw new Error('Failed to equip');
    if (prize.kind === 'background') {
      mutateGlobal(
        BACKGROUNDS_KEY,
        (curr: any) => (curr ? { ...curr, equipped: prize.id } : curr),
        { revalidate: false },
      );
      return;
    }
    const patch = (curr: any) =>
      curr?.wardrobe
        ? {
            ...curr,
            wardrobe: {
              ...curr.wardrobe,
              equipped: { ...curr.wardrobe.equipped, [prize.slot]: prize.id },
            },
          }
        : curr;
    mutateGlobal(INVENTORY_KEY, patch, { revalidate: false });
    mutateGlobal(INVENTORY_SUMMARY_KEY, patch, { revalidate: false });
  } catch {
    mutateInventoryCaches();
    mutateBackgrounds();
  } finally {
    endEquipMutation();
  }
}

function GiftOpenButton({
  rarity,
  label,
  busy,
  busyLabel,
  disabled,
  onClick,
  icon = true,
}: {
  rarity: Rarity;
  label: string;
  busy: boolean;
  busyLabel: string;
  disabled?: boolean;
  onClick: () => void;
  icon?: boolean;
}) {
  const palette = GIFT_BUTTON_PALETTE[rarity] ?? GIFT_BUTTON_PALETTE.common;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-busy={busy || undefined}
      className="gift-open-btn group relative w-full pb-1.5 text-white outline-none disabled:cursor-not-allowed"
      style={
        {
          '--gift-top': palette.top,
          '--gift-bottom': palette.bottom,
          '--gift-lip': palette.lip,
          '--gift-glow': palette.glow,
        } as React.CSSProperties
      }
    >
      <span aria-hidden className="gift-open-halo" />
      <span aria-hidden className="gift-open-lip" />
      <span className="gift-open-face">
        <span aria-hidden className="gift-open-shine" />
        {busy ? (
          <Loader2 className="relative h-6 w-6 animate-spin" strokeWidth={2.75} />
        ) : icon ? (
          <Gift className="gift-open-icon relative h-6 w-6" strokeWidth={2.5} />
        ) : null}
        <span className="relative">{busy ? busyLabel : label}</span>
      </span>
      {!busy &&
        GIFT_SPARKLES.map((sparkle) => (
          <svg
            key={sparkle.delay}
            aria-hidden
            viewBox="0 0 16 16"
            className={cn('gift-open-sparkle absolute', sparkle.className)}
            style={{ animationDelay: sparkle.delay }}
          >
            <path
              d="M8 0c.4 3.9 1.1 4.6 5 5-3.9.4-4.6 1.1-5 5-.4-3.9-1.1-4.6-5-5 3.9-.4 4.6-1.1 5-5Z"
              transform="translate(0 3)"
              fill="#fff"
            />
          </svg>
        ))}
    </button>
  );
}

export function GoldenRewardButton({
  children,
  onClick,
  disabled,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-full flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-400 bg-[length:200%_100%] animate-[shimmer_2s_ease-in-out_infinite] py-3.5 text-[15px] font-black text-white shadow-lg shadow-amber-500/30 ring-2 ring-amber-400/40 transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
    >
      {children}
    </button>
  );
}

const AD_OFFER_PALETTE = {
  double: { top: '#fbbf24', bottom: '#f97316', lip: '#c2410c', glow: 'rgba(251,191,36,0.6)', ink: '#c2410c' },
  reroll: { top: '#a78bfa', bottom: '#7c3aed', lip: '#4c1d95', glow: 'rgba(167,139,250,0.6)', ink: '#6d28d9' },
} as const;

export function SkipAdsLink({
  label,
  placement,
  visible = true,
  onClick,
  disabled,
  className,
}: {
  label: string;
  placement: string;
  visible?: boolean;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const trackedRef = useRef(false);

  useEffect(() => {
    if (!visible || trackedRef.current) return;
    trackedRef.current = true;
    trackAnalyticsEvent('skip_ads_offered', { placement });
  }, [visible, placement]);

  return (
    <PlusButton
      shape="small"
      title={label}
      disabled={disabled}
      aria-label={`${label}. Try it free.`}
      className={cn('mx-auto', className)}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    />
  );
}

export function PlusOfferButton({
  mode,
  visual,
  badge,
  title,
  anchor,
  busyLabel,
  busy,
  disabled,
  onClick,
  intent = 'double',
  rarity,
}: {
  mode: 'ad' | 'plus';
  visual: React.ReactNode;
  badge?: string;
  title?: string;
  anchor?: { from: number; to: number; unit: string; ready: boolean };
  busyLabel?: string;
  busy?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  intent?: 'double' | 'another' | 'reroll';
  rarity?: Rarity;
}) {
  const plus = mode === 'plus';
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(anchor?.from ?? 0);
  const [landed, setLanded] = useState(false);
  const anchorFrom = anchor?.from;
  const anchorTo = anchor?.to;
  const anchorReady = anchor?.ready ?? false;

  useEffect(() => {
    if (anchorFrom === undefined || anchorTo === undefined || !anchorReady) return;
    if (reduceMotion) {
      setShown(anchorTo);
      setLanded(true);
      return;
    }
    const controls = animate(anchorFrom, anchorTo, {
      duration: 0.75,
      delay: 0.3,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (value) => setShown(Math.round(value)),
      onComplete: () => setLanded(true),
    });
    return () => controls.stop();
  }, [anchorFrom, anchorTo, anchorReady, reduceMotion]);

  const gift = GIFT_BUTTON_PALETTE[rarity ?? 'common'] ?? GIFT_BUTTON_PALETTE.common;
  const palette = intent === 'another' ? { ...gift, ink: gift.lip } : AD_OFFER_PALETTE[intent];

  const subline = plus ? 'With Plus' : 'Watch a short ad';
  const label = anchor
    ? `Get ${anchor.to} ${anchor.unit} instead of ${anchor.from}. ${subline}`
    : `${title ?? ''}. ${subline}`;

  if (plus) {
    return (
      <PlusButton
        title={busy ? busyLabel ?? 'Loading...' : anchor ? `Get ${shown} ${anchor.unit} with Plus` : title}
        sub={anchor ? `Instead of ${anchor.from}` : 'With Plus'}
        trailing={visual}
        busy={busy}
        disabled={disabled}
        aria-label={label}
        onClick={onClick}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-label={label}
      data-busy={busy || undefined}
      className="gift-open-btn group relative w-full pb-1.5 text-left text-white outline-none disabled:cursor-not-allowed disabled:opacity-70"
      style={
        {
          '--gift-top': palette.top,
          '--gift-bottom': palette.bottom,
          '--gift-lip': palette.lip,
          '--gift-glow': palette.glow,
        } as React.CSSProperties
      }
    >
      <span aria-hidden className="gift-open-halo" />
      <span aria-hidden className="gift-open-lip" />
      <span className="gift-open-face ad-offer-face">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px]"
        >
          <span className="gift-open-shine" />
        </span>

        <span aria-hidden className="relative h-11 w-11 shrink-0">
          <span
            className={cn(
              'grid h-full w-full place-items-center rounded-full shadow-[inset_0_-3px_0_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.22)] bg-white/95',
              intent === 'reroll' && 'ad-offer-dice',
              intent === 'another' && 'gift-open-icon',
            )}
            style={{ color: palette.ink }}
          >
            {visual}
          </span>
          {badge && (
            <span className="ad-offer-badge absolute -bottom-1 -right-2">
              <motion.span
                initial={false}
                animate={landed ? { scale: [1, 1.35, 1], rotate: [-12, 6, -8] } : { scale: 1, rotate: -8 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="block rounded-lg bg-white px-1.5 py-0.5 text-[12px] font-black leading-none shadow-[inset_0_-2px_0_rgba(0,0,0,0.12),0_2px_4px_rgba(0,0,0,0.3)] [text-shadow:none]"
                style={{ color: palette.ink }}
              >
                {badge}
              </motion.span>
            </span>
          )}
        </span>

        <span className="relative flex min-w-0 flex-1 flex-col leading-tight">
          {busy ? (
            <span className="truncate text-[21px] font-black tracking-tight">
              {busyLabel ?? 'Loading...'}
            </span>
          ) : anchor ? (
            <span className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span
                className="text-[16px] font-black tabular-nums text-white/75 line-through decoration-white/80 decoration-2"
              >
                {anchor.from}
              </span>
              <motion.span
                initial={false}
                animate={landed ? { scale: [1, 1.18, 1] } : { scale: 1 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className="origin-left text-[28px] font-black tabular-nums leading-none tracking-tight"
              >
                {shown}
              </motion.span>
              <span className="text-[16px] font-black">{anchor.unit}</span>
            </span>
          ) : (
            <span className="truncate whitespace-nowrap text-[21px] font-black tracking-tight">
              {title}
            </span>
          )}
        </span>

        <span
          aria-hidden
          className={cn(
            'relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white shadow-[inset_0_-3px_0_rgba(0,0,0,0.14),0_2px_5px_rgba(0,0,0,0.2)] [text-shadow:none]',
            !busy && 'ad-offer-play',
          )}
          style={{ color: palette.ink }}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={3} />
          ) : (
            <Play className="ml-0.5 h-4 w-4" fill="currentColor" strokeWidth={0} />
          )}
        </span>
      </span>
      {!busy &&
        GIFT_SPARKLES.map((sparkle) => (
          <svg
            key={sparkle.delay}
            aria-hidden
            viewBox="0 0 16 16"
            className={cn('gift-open-sparkle absolute', sparkle.className)}
            style={{ animationDelay: sparkle.delay }}
          >
            <path
              d="M8 0c.4 3.9 1.1 4.6 5 5-3.9.4-4.6 1.1-5 5-.4-3.9-1.1-4.6-5-5 3.9-.4 4.6-1.1 5-5Z"
              transform="translate(0 3)"
              fill="#fff"
            />
          </svg>
        ))}
    </button>
  );
}

export type BonusPart = { kind: 'gift' | 'flies'; amount: number };

const BONUS_PART_ICON: Record<BonusPart['kind'], string> = {
  gift: '/packs/pack-simple-holo.webp',
  flies: '/widgets/Fly.svg',
};

export function BonusHeroButton({
  mode,
  visual,
  title,
  parts,
  busy,
  busyLabel,
  disabled,
  onClick,
}: {
  mode: 'ad' | 'plus';
  visual: React.ReactNode;
  title: string;
  parts?: BonusPart[];
  busy?: boolean;
  busyLabel?: string;
  disabled?: boolean;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const plus = mode === 'plus';
  const palette = AD_OFFER_PALETTE.double;
  const subline = plus ? 'With Plus' : 'Watch a short ad';
  const spoken = parts?.length
    ? `: ${parts
        .map((part) =>
          part.kind === 'gift'
            ? `${part.amount} more ${part.amount === 1 ? 'gift' : 'gifts'}`
            : `${part.amount} more flies`,
        )
        .join(' and ')}`
    : '';

  const chips = parts?.length ? (
    <span className={cn('mt-1 flex items-center gap-1.5 whitespace-nowrap', plus && 'justify-center')}>
      {parts.map((part) => (
        <span
          key={part.kind}
          className="flex h-[22px] items-center gap-1 rounded-full bg-black/15 pl-[3px] pr-2 text-[13px] font-black tabular-nums"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={BONUS_PART_ICON[part.kind]}
            alt=""
            className="h-[17px] w-[17px] object-contain"
          />
          +{part.amount}
        </span>
      ))}
    </span>
  ) : null;

  if (plus) {
    return (
      <PlusButton
        title={busy ? busyLabel ?? 'Loading...' : `${title} with Plus`}
        sub={chips}
        trailing={visual}
        busy={busy}
        disabled={disabled}
        aria-label={`${title}${spoken}. ${subline}`}
        onClick={onClick}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-label={`${title}${spoken}. ${subline}`}
      data-busy={busy || undefined}
      className={cn(
        'gift-open-btn group relative w-full min-w-0 pb-1.5 text-left text-white outline-none disabled:cursor-not-allowed disabled:opacity-70',
      )}
      style={
        {
          '--gift-top': palette.top,
          '--gift-bottom': palette.bottom,
          '--gift-lip': palette.lip,
          '--gift-glow': palette.glow,
        } as React.CSSProperties
      }
    >
      <span aria-hidden className="gift-open-halo" />
      <span aria-hidden className="gift-open-lip" />
      <span className="gift-open-face ad-offer-face !gap-2.5">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px]"
        >
          <span className="gift-open-shine" />
        </span>

        <span aria-hidden className="relative h-11 w-11 shrink-0">
          <span className="absolute inset-0 rounded-full bg-white/30 shadow-[inset_0_-3px_0_rgba(0,0,0,0.1)]" />
          <span className="pointer-events-none absolute bottom-[3px] left-1/2 -ml-[25px] h-[68px] w-[50px] drop-shadow-[0_3px_3px_rgba(0,0,0,0.25)]">
            {visual}
          </span>
        </span>

        <span className="relative flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate whitespace-nowrap text-[17px] font-black tracking-tight">
            {busy ? (busyLabel ?? 'Loading...') : title}
          </span>
          {chips}
        </span>

        <span
          aria-hidden
          className={cn(
            'relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white shadow-[inset_0_-3px_0_rgba(0,0,0,0.14),0_2px_5px_rgba(0,0,0,0.2)] [text-shadow:none]',
            !busy && 'ad-offer-play',
          )}
          style={{ color: palette.ink }}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={3} />
          ) : (
            <Play className="ml-0.5 h-4 w-4" fill="currentColor" strokeWidth={0} />
          )}
        </span>
      </span>
      {!busy &&
        GIFT_SPARKLES.map((sparkle) => (
          <svg
            key={sparkle.delay}
            aria-hidden
            viewBox="0 0 16 16"
            className={cn('gift-open-sparkle absolute', sparkle.className)}
            style={{ animationDelay: sparkle.delay }}
          >
            <path
              d="M8 0c.4 3.9 1.1 4.6 5 5-3.9.4-4.6 1.1-5 5-.4-3.9-1.1-4.6-5-5 3.9-.4 4.6-1.1 5-5Z"
              transform="translate(0 3)"
              fill="#fff"
            />
          </svg>
        ))}
    </button>
  );
}

const DECISION_PALETTE = {
  keep: { top: '#4ade80', bottom: '#16a34a', lip: '#166534', glow: 'rgba(74,222,128,0.5)', ink: '#15803d', beat: '0.6s' },
  reroll: { top: '#a78bfa', bottom: '#7c3aed', lip: '#4c1d95', glow: 'rgba(167,139,250,0.5)', ink: '#6d28d9', beat: '2s' },
} as const;

function DecisionTile({
  tone,
  icon,
  label,
  hint,
  badge,
  ariaLabel,
  busy,
  busyLabel,
  disabled,
  onClick,
}: {
  tone: keyof typeof DECISION_PALETTE;
  icon: React.ReactNode;
  label: string;
  hint: string;
  badge?: 'ad' | 'plus';
  ariaLabel: string;
  busy?: boolean;
  busyLabel?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  const palette = DECISION_PALETTE[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-label={ariaLabel}
      data-busy={busy || undefined}
      className="gift-open-btn group relative w-full pb-1.5 text-white outline-none disabled:cursor-not-allowed disabled:opacity-70"
      style={
        {
          '--gift-top': palette.top,
          '--gift-bottom': palette.bottom,
          '--gift-lip': palette.lip,
          '--gift-glow': palette.glow,
        } as React.CSSProperties
      }
    >
      <span aria-hidden className="gift-open-halo" />
      <span aria-hidden className="gift-open-lip" />
      <span className="gift-open-face decision-face">
        <span aria-hidden className="gift-open-shine" style={{ animationDelay: palette.beat }} />
        <span aria-hidden className="relative">
          <span
            className="decision-icon grid h-11 w-11 place-items-center rounded-full bg-white/95 shadow-[inset_0_-3px_0_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.22)] [text-shadow:none]"
            style={{ color: palette.ink, animationDelay: palette.beat }}
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" strokeWidth={3} /> : icon}
          </span>
          {badge && !busy ? (
            <span
              className={cn(
                'absolute -bottom-1 -right-2 grid h-6 w-6 place-items-center rounded-full shadow-[inset_0_-2px_0_rgba(0,0,0,0.14),0_2px_4px_rgba(0,0,0,0.3)]',
                badge === 'ad' ? 'bg-white' : 'bg-[#fff8dc] ring-2 ring-[#fbbf24]',
              )}
              style={badge === 'ad' ? { color: palette.ink } : undefined}
            >
              {badge === 'ad' ? (
                <Play className="ml-px h-3 w-3" fill="currentColor" strokeWidth={0} />
              ) : (
                <Icon name="frogPlus" className="h-4 w-4" />
              )}
            </span>
          ) : null}
        </span>
        <span className="relative flex flex-col items-center leading-none">
          <span className="text-[18px] font-black tracking-tight">
            {busy ? (busyLabel ?? 'Loading...') : label}
          </span>
          <span className="mt-1 text-[12px] font-bold text-white/85">{hint}</span>
        </span>
      </span>
    </button>
  );
}

const STAGE_ITEM: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.94, transition: { duration: 0.12, ease: 'easeIn' } },
  shown: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 440, damping: 26 } },
};

const STAGE_ITEM_STILL: Variants = {
  hidden: { opacity: 0, transition: { duration: 0.12 } },
  shown: { opacity: 1, transition: { duration: 0.2 } },
};

function ActionStages({
  advanced,
  first,
  second,
}: {
  advanced: boolean;
  first: React.ReactNode;
  second: React.ReactNode[];
}) {
  const reduceMotion = useReducedMotion();
  const item = reduceMotion ? STAGE_ITEM_STILL : STAGE_ITEM;
  return (
    <div className="grid grid-cols-1">
      <motion.div
        initial={false}
        animate={advanced ? { opacity: 0, scale: reduceMotion ? 1 : 0.96 } : { opacity: 1, scale: 1 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className={cn('col-start-1 row-start-1 min-w-0 self-start', advanced && 'pointer-events-none')}
      >
        <div inert={advanced} className="flex flex-col gap-1">
          {first}
        </div>
      </motion.div>
      <motion.div
        initial={false}
        animate={advanced ? 'shown' : 'hidden'}
        variants={{
          hidden: { transition: { staggerChildren: 0.02, staggerDirection: -1 } },
          shown: { transition: { delayChildren: 0.1, staggerChildren: 0.09 } },
        }}
        className={cn('col-start-1 row-start-1 min-w-0 self-start', !advanced && 'pointer-events-none')}
      >
        <div inert={!advanced} className="flex flex-col items-center gap-2">
          {second.map((node, index) => (
            <motion.div key={index} variants={item} className="flex w-full justify-center">
              {node}
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

export function FlyGlyph() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/widgets/Fly.svg" alt="" className="h-6 w-6" />
  );
}

export const RewardCard = ({
  prize,
  claiming,
  onClaim,
  customPreview,
  slotLabel,
  onOpenLater,
  openLaterLabel = 'Open Later',
  quantity,
  baseQuantity,
  spareCount,
  isPremium,
  showDoubleUpsell,
  rewardAmount,
  onWatchAd,
  doublePlacement = 'double_reward',
  upsell,
  bonus,
  bonusAfterChoice = false,
  reroll,
  paused = false,
  flyCollectAmount,
  offerEquip = false,
  claimLabel,
  pack,
  plusBonus = false,
  behind,
  carried,
  moreToCome = false,
}: RewardCardProps) => {
  const [flipped, setFlipped] = useState(false);
  const showContent = pack ? pack.ready : flipped;
  const showArt = !!pack || flipped;
  const [localClaiming, setLocalClaiming] = useState(false);
  const [launched, setLaunched] = useState(false);
  const [claimChoice, setClaimChoice] = useState<'wear' | 'keep' | null>(null);
  const [held, setHeld] = useState(false);
  const [worn, setWorn] = useState(false);
  const [dressed, setDressed] = useState(false);
  const artRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLParagraphElement | null>(null);
  const room = useHatRoom({ worn, dressed, title: titleRef, art: artRef });
  const frogRef = useRef<FrogHandle | null>(null);
  const [holdFrog] = useState(() => (node: FrogHandle | null) => {
    frogRef.current = node;
  });
  const stampRef = useRef<HTMLCanvasElement | null>(null);
  const releaseHoldRef = useRef<(() => void) | null>(null);
  const timersRef = useRef<number[]>([]);
  const collectsFlies = !!flyCollectAmount && flyCollectAmount > 0;
  const itemFlight =
    !customPreview && !(flyCollectAmount && flyCollectAmount > 0) && prize.slot !== 'container';
  const isBackgroundPrize = prize.kind === 'background';
  const isFurniturePrize = prize.kind === 'furniture';
  const isImagePrize = isBackgroundPrize || isFurniturePrize;
  const flightArt = isImagePrize ? prize.imageUrl : ITEM_ART[`${prize.slot}:${prize.riveIndex}`];
  const equippable = offerEquip && itemFlight;
  const { data: inventoryData } = useInventory(equippable && !isImagePrize, true);
  const { data: backgroundsData } = useBackgrounds(equippable && isBackgroundPrize);
  const roomData = useRoomCounts(isFurniturePrize);
  const roomLook = useRoomStore((s) => s.look);
  const furniturePiece = isFurniturePrize
    ? roomData?.catalog.find((entry) => entry.id === prize.id) ?? null
    : null;
  const alreadyWearing = isFurniturePrize
    ? !!furniturePiece && furnitureMatchesLook(furniturePiece, roomLook)
    : isBackgroundPrize
      ? backgroundsData?.equipped === prize.id
      : inventoryData?.wardrobe?.equipped?.[prize.slot] === prize.id;
  const showEquip = equippable && (!alreadyWearing || claimChoice === 'wear');
  const holdForBonus = held || (bonusAfterChoice && !!bonus && showEquip);
  const config = RARITY_CONFIG[prize.rarity];
  const isSpare = !quantity && !!spareCount && spareCount > 1;
  const packLanded = !!pack?.landed;
  const { ownedIndices } = useWardrobeIndices(!!pack && equippable && !isImagePrize);
  const spareLine = useSpareLine(prize.rarity, spareCount, !!pack && equippable);

  const later = (run: () => void, delay: number) => {
    timersRef.current.push(window.setTimeout(run, delay));
  };

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  useEffect(() => {
    if (!packLanded) return;
    const timer = window.setTimeout(() => frogRef.current?.fireEmote(rarityEmote(prize.rarity)), 380);
    return () => window.clearTimeout(timer);
  }, [packLanded, prize.rarity]);

  useEffect(() => {
    setHeld(false);
    setClaimChoice(null);
    setWorn(false);
    setDressed(false);
  }, [prize]);

  useEffect(() => {
    // If the parent says we are done claiming, reset our local loading state
    if (!claiming) {
      setLocalClaiming(false);
    }
  }, [claiming]);

  useEffect(() => {
    if (!showArt || !itemFlight) return;
    if (flightArt) {
      preload(flightArt, { as: 'image' });
      return;
    }
    if (isImagePrize) return;
    const canvas = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(120 * dpr);
    canvas.height = Math.round(135 * dpr);
    stampRef.current = canvas;
    return requestFrogStamp(canvas, {
      skin: prize.slot === 'skin' ? prize.riveIndex : 0,
      hat: prize.slot === 'hat' ? prize.riveIndex : 0,
      body: prize.slot === 'body' ? prize.riveIndex : 0,
      hand_item: prize.slot === 'hand_item' ? prize.riveIndex : 0,
    });
  }, [showArt, itemFlight, flightArt, isImagePrize, prize.slot, prize.riveIndex]);

  useEffect(() => {
    if (!collectsFlies) return;
    const release = holdFlyCounter();
    releaseHoldRef.current = release;
    return () => {
      window.setTimeout(release, 1500);
    };
  }, [collectsFlies]);

  const packParcel = (): ItemParcel | null => {
    const visual = document.createElement('div');
    if (flightArt) {
      const image = document.createElement('img');
      image.src = flightArt;
      image.alt = '';
      image.style.cssText = `width:100%;height:100%;object-fit:${isBackgroundPrize ? 'cover' : 'contain'};display:block`;
      visual.appendChild(image);
    } else if (stampRef.current) {
      const canvas = stampRef.current;
      canvas.style.cssText = 'position:absolute;left:0;top:4%;width:100%;height:112.5%;display:block';
      visual.appendChild(canvas);
    } else {
      return null;
    }
    return { visual, rarity: prize.rarity, framed: isBackgroundPrize };
  };

  const launchCollect = () => {
    const from = artRef.current?.getBoundingClientRect();
    if (!from || launched) return;
    if (flyCollectAmount && flyCollectAmount > 0) {
      setLaunched(true);
      const release = releaseHoldRef.current;
      flyFliesToCounter({
        from,
        count: flyCollectAmount,
        onFirstLand: () => release?.(),
      });
      return;
    }
    const parcels = carried?.current ?? [];
    if (!worn && itemFlight) {
      const parcel = packParcel();
      if (parcel) parcels.push(parcel);
    }
    if (moreToCome) return;
    if (carried) carried.current = [];
    if (parcels.length === 0 || !canFlyToInventory()) return;
    if (!worn) setLaunched(true);
    parcels.reverse().forEach((parcel, index) => {
      if (index === 0) flyItemToInventory({ from, ...parcel });
      else window.setTimeout(() => flyItemToInventory({ from, ...parcel }), index * NEXT_PARCEL_MS);
    });
  };

  const finishClaim = () => {
    setLocalClaiming(true);
    launchCollect();
    setTimeout(() => {
      onClaim();
    }, 200);
  };

  const handleKeep = () => {
    if (!showEquip) {
      finishClaim();
      return;
    }
    setClaimChoice('keep');
    hapticSelect();
    setHeld(true);
  };

  const wearAndFinish = () => {
    setClaimChoice('wear');
    void equipReward(prize);
    finishClaim();
  };

  const showOff = () => {
    const holds = holdForBonus;
    setClaimChoice('wear');
    setWorn(true);
    hapticSelect();
    void equipReward(prize);
    later(() => {
      setDressed(true);
      playEquip();
      hapticCelebrate();
      const from = artRef.current?.getBoundingClientRect();
      if (from) throwWinConfetti(prize.rarity, from);
      frogRef.current?.fireEmote('celebrate');
    }, DRESS_MS);
    later(() => {
      if (holds) setHeld(true);
      else {
        launchCollect();
        onClaim();
      }
    }, WEAR_MS);
  };

  const handleClaimClick = (wear = false) => {
    if (pack && wear && showEquip) {
      if (!worn) showOff();
      return;
    }
    if (holdForBonus && !held) {
      setClaimChoice(wear ? 'wear' : 'keep');
      if (wear) void equipReward(prize);
      hapticSelect();
      setHeld(true);
      return;
    }
    setLocalClaiming(true);
    if (showEquip) setClaimChoice(wear ? 'wear' : 'keep');
    if (showEquip && wear) void equipReward(prize);
    launchCollect();
    setTimeout(() => {
      onClaim();
    }, 200);
  };

  const {
    mode,
    run,
    busy: watchingAd,
    error: doubleError,
    plusModal,
    openPlus,
    skipAds,
  } = useRewardGate(doublePlacement, {
    preload: !!showDoubleUpsell && !!onWatchAd,
  });
  const canWatchAd = mode === 'ad' && !!onWatchAd;

  const handleDoubleClick = () => {
    if (watchingAd) return;
    if (!onWatchAd) {
      openPlus();
      return;
    }
    void run(async () => {
      await onWatchAd();
      if (canWatchAd && takePlusOfferAfterAd()) queuePlusPaywall(afterAdPlacement(doublePlacement));
    });
  };

  const cardVariants: Variants = {
    hidden: { opacity: 0, scale: 0.5, rotateY: 90 },
    visible: {
      opacity: 1,
      scale: 1,
      rotateY: 0,
      transition: {
        type: 'spring',
        stiffness: 300,
        damping: 20,
        mass: 0.8,
        delay: 0.1,
      },
    },
  };

  const isProcessing = claiming || localClaiming;
  const hasUpsell = !!showDoubleUpsell || !!upsell;
  const wearLabel = isFurniturePrize ? 'Place it' : isBackgroundPrize ? 'Use it' : 'Wear it';
  const wearBusyLabel = isFurniturePrize
    ? 'Placing it...'
    : isBackgroundPrize
      ? 'Using it...'
      : 'Putting it on...';
  const chipText = reroll
    ? `${prize.name} is yours`
    : claimChoice === 'wear'
      ? isFurniturePrize
        ? `${prize.name} is in your room`
        : isBackgroundPrize
          ? `${prize.name} is your pond now`
          : 'Now wearing it'
      : `${prize.name} is in your closet`;
  const choiceChip = (
    <p
      key="chip"
      className="mb-3 flex h-8 max-w-full items-center gap-1.5 rounded-full bg-white/10 pl-1.5 pr-3.5 text-[13.5px] font-black text-white ring-1 ring-inset ring-white/15"
    >
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400 text-emerald-950">
        <Check aria-hidden className="h-3.5 w-3.5" strokeWidth={3.5} />
      </span>
      <span className="truncate">{chipText}</span>
    </p>
  );
  const doneButton = (
    <button
      key="done"
      type="button"
      onClick={finishClaim}
      disabled={isProcessing}
      className="mx-auto flex min-h-11 items-center rounded-2xl px-6 text-[15px] font-black text-white/70 transition hover:bg-white/10 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
    >
      Done
    </button>
  );
  const wearFirst = pack ? (
    <div className="flex flex-col gap-3">
      <WinPrimary look={prize.rarity} disabled={isProcessing || worn || !showContent} onClick={() => handleClaimClick(true)}>
        {wearLabel}
      </WinPrimary>
      <WinSecondary
        icon={<Icon name="wardrobe" className="size-6" />}
        disabled={isProcessing || worn || !showContent}
        onClick={() => handleClaimClick(false)}
      >
        Keep in closet
      </WinSecondary>
    </div>
  ) : (
    <>
      <GiftOpenButton
        rarity={prize.rarity}
        icon={false}
        label={wearLabel}
        busy={isProcessing && claimChoice === 'wear'}
        busyLabel={wearBusyLabel}
        disabled={isProcessing || !showContent}
        onClick={() => handleClaimClick(true)}
      />
      <button
        type="button"
        onClick={() => handleClaimClick(false)}
        disabled={isProcessing || !showContent}
        className="mx-auto flex min-h-11 items-center rounded-2xl px-4 text-[15px] font-black text-white/70 transition hover:bg-white/10 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
      >
        Keep in closet
      </button>
    </>
  );

  const shownSlot =
    slotLabel ??
    (isFurniturePrize ? 'Furniture' : isBackgroundPrize ? 'Background' : prize.slot.replace('_', ' '));
  const wornTitle = isFurniturePrize ? 'Nice spot!' : isBackgroundPrize ? 'New view!' : 'Looking good!';
  const packTitle = worn
    ? wornTitle
    : collectsFlies
      ? 'Yum!'
      : prize.rarity === 'common'
        ? 'Nice find!'
        : `${config.label}!`;

  const packCard = ({ slotRef, cardRef }: PackCard) => (
    <>
      <WinTitle text={packTitle} rarity={prize.rarity} shown={showContent} lifted={worn} lift={room.lift} titleRef={titleRef} className={plusBonus ? 'mb-10 short-screen:mb-8' : 'mb-4 short-screen:mb-3'} />
      <PrizeCard
        slotRef={slotRef}
        cardRef={cardRef}
        artRef={artRef}
        rarity={prize.rarity}
        name={prize.name}
        live={showContent}
        behind={behind}
        buddy={plusBonus ? <PlusBuddy shown={showContent} cheering={worn} /> : null}
        ribbon={plusBonus ? <PlusBonusTag>bonus</PlusBonusTag> : null}
        worn={worn}
        grow={room.grow}
        gone={launched}
        fill={isBackgroundPrize}
        sticker={itemFlight ? <PrizeSticker copies={isSpare ? spareCount : undefined} /> : null}
        detail={spareLine ?? <span className="block first-letter:uppercase">{shownSlot}</span>}
      >
        {customPreview ? (
          customPreview
        ) : isBackgroundPrize ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={prize.imageUrl} alt="" draggable={false} className="h-full w-full object-cover" />
        ) : isFurniturePrize ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={prize.imageUrl} alt="" draggable={false} className={winStyles.piece} />
        ) : prize.slot === 'container' ? (
          <span className="flex h-full justify-center py-4">
            <PackArt tier={packTierForColor(prize.riveIndex)} lively className="h-full" />
          </span>
        ) : (
          <WearArt
            key={`${prize.slot}:${prize.riveIndex}`}
            item={prize}
            outfit={ownedIndices}
            dressed={dressed}
            frogReady={packLanded && equippable}
            frogRef={holdFrog}
            paused={paused}
          />
        )}
      </PrizeCard>
    </>
  );

  return (
    <motion.div
      key="card"
      className="relative flex flex-col items-center w-full"
      variants={cardVariants}
      initial={pack ? false : 'hidden'}
      animate="visible"
      onAnimationComplete={() => setFlipped(true)}
    >
      {/* Premium Multiplier Banner — positioned above card without affecting layout */}
      <AnimatePresence>
        {isPremium && showContent && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.3 }}
            className="absolute left-0 right-0 flex flex-col items-center gap-1 -top-[4.5rem] z-30"
          >
            <PlusBonusTag>×2</PlusBonusTag>
          </motion.div>
        )}
      </AnimatePresence>

      {pack ? (
        packCard(pack)
      ) : (
        <div
          className={cn(
            'relative flex flex-col items-center p-1 rounded-[32px] bg-gradient-to-br shadow-2xl transition-all duration-500',
            config.border,
            config.glow
          )}
        >
          <div
            className={cn(
              'relative flex flex-col w-[280px] md:w-[320px] h-auto rounded-[28px] overflow-hidden border-[4px]',
              config.bg,
              config.border
            )}
          >
            {/* Top Badge */}
            <div
              className={cn(
                'absolute top-4 left-0 z-50 px-4 py-1.5 rounded-r-xl text-[13px] font-black shadow-sm border-y border-r',
                config.bg,
                config.text,
                config.border
              )}
            >
              {config.label}
            </div>

            {/* Main Frog Display */}
            <div className="flex items-center justify-center flex-1 w-full p-3 mt-4 short-screen:mt-2 short-screen:p-2">
              <div
                className={cn(
                  'w-full aspect-[1.1/1] md:aspect-[1.2/1] short-screen:aspect-[1.4/1] rounded-[20px] relative overflow-hidden flex items-center justify-center',
                  'bg-gradient-to-b shadow-inner',
                  config.gradient
                )}
              >
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white/40 to-transparent opacity-60" />

                {/* Quantity Badge */}
                {quantity && quantity > 1 && (
                  <QuantityBadge
                    quantity={quantity}
                    baseQuantity={baseQuantity}
                    showContent={showContent}
                  />
                )}

                {/* Spare badge — a second copy is trade-up progress, not a dud */}
                {isSpare && (
                  <SpareBadge count={spareCount ?? 0} showContent={showContent} />
                )}

                {/* === LAYER 1: CINEMATIC EFFECTS (Centered) === */}
                <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                  <AnimatePresence>
                    {!flipped && (
                      <CardRays key="rays" rarity={prize.rarity} />
                    )}
                  </AnimatePresence>
                </div>

                {/* === LAYER 2: ACTUAL CONTENT (Bottom Aligned for Gift, Centered for Frog) === */}
                <div
                  ref={artRef}
                  className={cn(
                    'absolute inset-0 z-30 flex justify-center pointer-events-none transition-opacity duration-150',
                    launched && 'opacity-0',
                  )}
                >
                  {flipped && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9, y: 20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{
                        type: 'spring',
                        damping: 12,
                        stiffness: 200,
                        delay: 0.1,
                      }}
                      className={cn(
                        'relative w-full h-full flex justify-center',
                        prize.slot === 'container' ? 'items-end' : 'items-center'
                      )}
                    >
                      {customPreview ? (
                        customPreview
                      ) : prize.kind === 'background' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={prize.imageUrl}
                          alt={prize.name}
                          className="h-full w-full rounded-[16px] object-cover"
                        />
                      ) : prize.kind === 'furniture' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={prize.imageUrl}
                          alt={prize.name}
                          className="h-[82%] w-[82%] object-contain drop-shadow-[0_8px_14px_rgba(15,23,42,0.28)]"
                        />
                      ) : prize.slot === 'container' ? (
                        <PackArt
                          tier={packTierForColor(prize.riveIndex)}
                          lively
                          className="my-auto h-[86%]"
                        />
                      ) : (
                        <Frog
                          className="object-contain -translate-y-16"
                          indices={{
                            skin: prize.slot === 'skin' ? prize.riveIndex : 0,
                            hat: prize.slot === 'hat' ? prize.riveIndex : 0,
                            body: prize.slot === 'body' ? prize.riveIndex : 0,
                            hand_item:
                              prize.slot === 'hand_item' ? prize.riveIndex : 0,
                          }}
                          width={300}
                          height={300}
                          paused={paused}
                          arrive="pop"
                          greet={rarityEmote(prize.rarity)}
                          ref={frogRef}
                        />
                      )}
                    </motion.div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Info */}
            <motion.div
              initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={
                flipped
                  ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                  : { opacity: 0, y: 10, filter: 'blur(4px)' }
              }
              transition={{ duration: 0.5, delay: 0.2, ease: 'easeOut' }}
              className="flex min-h-24 flex-col items-center justify-center border-t border-black/5 bg-white/50 p-4 backdrop-blur-sm short-screen:min-h-0 short-screen:p-3 dark:border-white/5 dark:bg-black/20"
            >
              <h3 className="mb-1.5 text-balance text-2xl font-black leading-[1.12] tracking-tight text-center text-slate-800 dark:text-white short-screen:text-xl">
                {prize.name}
              </h3>
              <p className="text-sm font-bold capitalize text-slate-500 dark:text-slate-400">
                {slotLabel ??
                  (prize.kind === 'furniture'
                    ? 'Furniture'
                    : prize.kind === 'background'
                      ? 'Background'
                      : prize.slot.replace('_', ' '))}
              </p>
              {isSpare && (
                <p className="mt-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Counts toward trade-ups
                </p>
              )}
            </motion.div>
          </div>
        </div>
      )}

      {/* Claim Button - Simplified animation for better performance */}
      <div
        className={cn(
          'mt-10 flex w-full max-w-[300px] flex-col gap-3 transition-opacity duration-200 short-screen:mt-7',
          worn && !held && 'pointer-events-none opacity-0',
          pack ? packStyles.actions : 'transition-all duration-500',
          !pack && (showContent
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-4 pointer-events-none'),
        )}
        data-ready={(pack && showContent) || undefined}
      >
        {showDoubleUpsell && (
          <PlusOfferButton
            mode={canWatchAd ? 'ad' : 'plus'}
            intent="double"
            visual={<FlyGlyph />}
            badge="×2"
            title="Double your reward"
            anchor={
              rewardAmount
                ? { from: rewardAmount, to: rewardAmount * 2, unit: 'flies', ready: showContent }
                : undefined
            }
            busy={watchingAd}
            busyLabel={canWatchAd ? 'Loading ad...' : 'Claiming...'}
            disabled={isProcessing || !showContent}
            onClick={handleDoubleClick}
          />
        )}
        {showDoubleUpsell && canWatchAd && onWatchAd && (
          <SkipAdsLink
            label="Double it with Plus"
            placement={doublePlacement}
            visible={showContent}
            disabled={watchingAd || isProcessing || !showContent}
            onClick={() => skipAds(async () => { await onWatchAd(); })}
          />
        )}
        {upsell}
        {prize.slot === 'container' && !hasUpsell ? (
          <GiftOpenButton
            rarity={prize.rarity}
            label={
              quantity && quantity > 1 ? `Open all ${quantity}` : 'Open now'
            }
            busy={isProcessing}
            busyLabel={
              quantity && quantity > 1 ? `Opening ${quantity}...` : 'Opening...'
            }
            disabled={isProcessing || !showContent}
            onClick={() => handleClaimClick()}
            icon={false}
          />
        ) : reroll ? (
          <ActionStages
            advanced={held}
            first={
              <>
                <div className="grid grid-cols-2 gap-3">
                  <DecisionTile
                    tone="keep"
                    icon={<Check className="h-6 w-6" strokeWidth={3.25} />}
                    label="Keep it"
                    hint="It’s yours"
                    ariaLabel={`Keep ${prize.name}`}
                    disabled={isProcessing || !showContent || !!reroll.busy}
                    onClick={handleKeep}
                  />
                  <DecisionTile
                    tone="reroll"
                    icon={<Dices className="h-6 w-6" strokeWidth={2.5} />}
                    label="Reroll"
                    hint={reroll.mode === 'included' ? 'Free with Plus' : 'Swap for another'}
                    badge={reroll.mode === 'ad' ? 'ad' : 'plus'}
                    ariaLabel={`Reroll for another item. ${
                      reroll.mode === 'ad'
                        ? 'Watch a short ad'
                        : 'With Plus'
                    }`}
                    busy={reroll.busy}
                    busyLabel={reroll.mode === 'ad' ? 'Loading...' : 'Rolling...'}
                    disabled={isProcessing || !showContent}
                    onClick={reroll.onClick}
                  />
                </div>
                {reroll.footer}
              </>
            }
            second={
              showEquip
                ? [
                    choiceChip,
                    <GiftOpenButton
                      key="wear"
                      rarity={prize.rarity}
                      icon={false}
                      label={wearLabel}
                      busy={isProcessing && claimChoice === 'wear'}
                      busyLabel={wearBusyLabel}
                      disabled={isProcessing}
                      onClick={wearAndFinish}
                    />,
                    doneButton,
                  ]
                : []
            }
          />
        ) : holdForBonus ? (
          <ActionStages
            advanced={held}
            first={wearFirst}
            second={[choiceChip, ...React.Children.toArray(bonus), doneButton]}
          />
        ) : showEquip ? (
          <div className="flex flex-col gap-1">{wearFirst}</div>
        ) : pack ? (
          <WinPrimary
            look={prize.rarity}
            busy={isProcessing}
            busyLabel="Claiming..."
            disabled={isProcessing || !showContent}
            onClick={() => handleClaimClick()}
          >
            {claimLabel ?? (collectsFlies ? 'Collect' : 'Keep it')}
          </WinPrimary>
        ) : (
          <button
            onClick={() => handleClaimClick()}
            disabled={isProcessing || !showContent}
            className={cn(
              'group relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-2xl font-black transition-all duration-500 active:scale-95 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-80',
              hasUpsell
                ? 'bg-white py-3.5 text-base text-slate-900 shadow-[0_4px_0_0_rgba(255,255,255,0.22),0_10px_24px_-10px_rgba(255,255,255,0.45)]'
                : cn('py-4 text-lg shadow-xl', config.button),
            )}
          >
            {isProcessing ? (
              <>
                <Loader2 className="relative z-20 w-5 h-5 animate-spin" />
                <span className="relative z-20">
                  {prize.slot === 'container'
                    ? quantity && quantity > 1
                      ? `Opening ${quantity}...`
                      : 'Opening...'
                    : 'Claiming...'}
                </span>
              </>
            ) : (
              <>
                <span className="relative z-20">
                  {prize.slot === 'container'
                    ? quantity && quantity > 1
                      ? `Open All (${quantity})`
                      : 'Open Now'
                    : rewardAmount
                      ? `Claim ${rewardAmount}`
                      : claimLabel ?? 'Claim Reward'}
                </span>
              </>
            )}
          </button>
        )}
        {prize.slot === 'container' && onOpenLater && (
          <button
            type="button"
            onClick={onOpenLater}
            disabled={isProcessing || !showContent}
            className="w-full rounded-2xl py-3 text-[15px] font-black text-white/70 transition hover:bg-white/10 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {openLaterLabel}
          </button>
        )}
        {bonus && !holdForBonus ? <div className="mt-2 flex flex-col gap-1">{bonus}</div> : null}
      </div>
      {doubleError && (
        <p className="mt-2 text-center text-xs font-bold text-red-300">
          {doubleError}
        </p>
      )}
      {plusModal}
    </motion.div>
  );
};

function SpareBadge({
  count,
  showContent,
}: {
  count: number;
  showContent: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.7 }}
      animate={showContent ? { opacity: 1, scale: 1 } : {}}
      transition={{ type: 'spring', stiffness: 400, damping: 18, delay: 0.5 }}
      className="absolute right-3 top-3 z-40 flex flex-col items-end gap-0.5"
    >
      <span className="rounded-xl border border-white/20 bg-black/45 px-3 py-1 text-sm font-black text-white shadow-sm backdrop-blur-sm">
        x{count}
      </span>
      <span className="rounded-lg bg-amber-400/90 px-2 py-0.5 text-[11px] font-black tracking-wide text-slate-900 shadow-sm">
        Spare
      </span>
    </motion.div>
  );
}

function QuantityBadge({
  quantity,
  baseQuantity,
  showContent,
}: {
  quantity: number;
  baseQuantity?: number;
  showContent: boolean;
}) {
  const [displayQty, setDisplayQty] = useState(baseQuantity ?? quantity);
  const [bumped, setBumped] = useState(false);

  useEffect(() => {
    if (!baseQuantity || !showContent || baseQuantity >= quantity) return;
    const timer = setTimeout(() => {
      hapticTick();
      setDisplayQty(quantity);
      setBumped(true);
    }, 800);
    return () => clearTimeout(timer);
  }, [baseQuantity, quantity, showContent]);

  return (
    <motion.span
      animate={bumped ? { scale: [1.4, 1] } : {}}
      transition={{ type: 'spring', stiffness: 400, damping: 15 }}
      className="absolute z-40 px-3 py-1 text-sm font-black text-white border shadow-sm right-3 top-3 rounded-xl border-white/20 bg-black/45 backdrop-blur-sm"
    >
      x{displayQty}
    </motion.span>
  );
}

const CARD_RAY_COLOR: Record<string, string> = {
  common: 'text-slate-400',
  uncommon: 'text-emerald-500',
  rare: 'text-sky-500',
  epic: 'text-violet-500',
  legendary: 'text-amber-500',
};

const CARD_RAY_INTENSITY: Record<string, number> = {
  common: 0.7,
  uncommon: 0.8,
  rare: 0.9,
  epic: 1,
  legendary: 1.1,
};

const CARD_RAYS_WIDE =
  'repeating-conic-gradient(from 0deg, transparent 0deg, currentColor 8deg, transparent 16deg 30deg)';
const CARD_RAYS_THIN =
  'repeating-conic-gradient(from 7deg, transparent 0deg 7deg, rgb(255 255 255 / 0.9) 9deg 10deg, transparent 12deg 20deg)';
const CARD_RAYS_MASK = 'radial-gradient(circle, black 18%, transparent 66%)';
const CARD_CORE_GLOW =
  'radial-gradient(circle, rgb(255 255 255 / 0.95) 0%, rgb(255 255 255 / 0.45) 22%, transparent 58%)';

const CARD_SPARKLES = [
  { left: '16%', top: '22%', size: 14, delay: 0 },
  { left: '80%', top: '18%', size: 10, delay: 0.7 },
  { left: '86%', top: '70%', size: 12, delay: 1.4 },
  { left: '12%', top: '74%', size: 9, delay: 2.1 },
  { left: '54%', top: '9%', size: 8, delay: 2.8 },
];

function CardRays({ rarity }: { rarity?: string }) {
  const reduceMotion = useReducedMotion();
  const key = rarity && CARD_RAY_COLOR[rarity] ? rarity : 'common';
  const intensity = CARD_RAY_INTENSITY[key];
  const spin = (deg: number, duration: number) =>
    reduceMotion
      ? {}
      : {
          initial: { transform: 'rotate(0deg)' },
          animate: { transform: `rotate(${deg}deg)` },
          transition: { duration, repeat: Infinity, ease: 'linear' as const },
        };

  return (
    <motion.div
      initial={{ opacity: 0, transform: 'scale(0.85)' }}
      animate={{ opacity: 1, transform: 'scale(1)' }}
      exit={{
        opacity: 0,
        transform: 'scale(1.8)',
        transition: { duration: 0.5, ease: [0.4, 0, 1, 1] },
      }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={cn('absolute inset-0 flex items-center justify-center', CARD_RAY_COLOR[key])}
      style={{ willChange: 'transform, opacity' }}
    >
      <motion.div
        {...spin(360, 32)}
        className="absolute aspect-square w-[160%] max-w-[600px] rounded-full"
        style={{
          background: CARD_RAYS_WIDE,
          maskImage: CARD_RAYS_MASK,
          WebkitMaskImage: CARD_RAYS_MASK,
          opacity: 0.55 * intensity,
          willChange: 'transform',
        }}
      />
      <motion.div
        {...spin(-360, 20)}
        className="absolute aspect-square w-[160%] max-w-[600px] rounded-full"
        style={{
          background: CARD_RAYS_THIN,
          maskImage: CARD_RAYS_MASK,
          WebkitMaskImage: CARD_RAYS_MASK,
          opacity: 0.35 * intensity,
          willChange: 'transform',
        }}
      />
      <motion.div
        initial={{ opacity: 0.55, transform: 'scale(0.92)' }}
        animate={
          reduceMotion
            ? { opacity: 0.7, transform: 'scale(1)' }
            : { opacity: 0.85, transform: 'scale(1.06)' }
        }
        transition={{
          duration: 2.4,
          repeat: Infinity,
          repeatType: 'mirror',
          ease: 'easeInOut',
        }}
        className="absolute aspect-square w-[85%] rounded-full"
        style={{ background: CARD_CORE_GLOW, willChange: 'transform, opacity' }}
      />
      {!reduceMotion &&
        CARD_SPARKLES.map((sparkle) => (
          <motion.svg
            key={`${sparkle.left}-${sparkle.top}`}
            viewBox="0 0 24 24"
            width={sparkle.size}
            height={sparkle.size}
            className="absolute text-white drop-shadow-[0_0_4px_rgba(255,255,255,0.8)]"
            style={{ left: sparkle.left, top: sparkle.top, willChange: 'transform, opacity' }}
            initial={{ opacity: 0, transform: 'scale(0) rotate(0deg)' }}
            animate={{
              opacity: [0, 1, 0],
              transform: [
                'scale(0) rotate(0deg)',
                'scale(1) rotate(45deg)',
                'scale(0) rotate(90deg)',
              ],
            }}
            transition={{
              duration: 1.6,
              delay: sparkle.delay,
              repeat: Infinity,
              repeatDelay: 1.6,
              ease: 'easeInOut',
            }}
          >
            <path
              d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z"
              fill="currentColor"
            />
          </motion.svg>
        ))}
    </motion.div>
  );
}
