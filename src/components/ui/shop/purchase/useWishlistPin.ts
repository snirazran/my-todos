import { useWishlist } from '@/hooks/useWishlist';
import { useTradeConfig } from '@/hooks/useTradeConfig';
import { emitCampaignTrigger } from '@/lib/campaigns/orchestrator';
import type { WishlistKind } from '@/lib/skins/wishlist';

export function useWishlistPin({
  target,
  enabled,
  open,
  isPremium,
  onUpgrade,
}: {
  target: { id: string; kind?: WishlistKind } | null;
  enabled: boolean;
  open: boolean;
  isPremium: boolean;
  onUpgrade?: () => void;
}) {
  const { has, add, remove, slots, isFull, busy, error } = useWishlist(open && enabled);
  const { wishlistSlotsPlus } = useTradeConfig(open);
  const pinned = !!target && has(target.id, target.kind ?? 'item');
  const locked = !pinned && isFull;
  const upsell = locked && !isPremium && !!onUpgrade;

  const toggle = async () => {
    if (!target) return;
    if (upsell) {
      onUpgrade?.();
      return;
    }
    if (locked) return;
    const kind = target.kind ?? 'item';
    if (pinned) {
      await remove(target.id, kind);
      return;
    }
    if (await add(target.id, kind)) emitCampaignTrigger('wishlist_pinned');
  };

  return {
    pinned,
    upsell,
    toggle,
    disabled: busy || (locked && !upsell),
    busy,
    label: (base: string) =>
      upsell ? `Wishlist full: get ${wishlistSlotsPlus} slots` : locked ? 'Wishlist full' : base,
    hint: error
      ?? (locked
        ? upsell
          ? 'Your wishlist is full. Free a slot by removing one.'
          : 'Your wishlist is full. Remove one to save this instead.'
        : null),
    trailing: !pinned && !upsell && slots.max > 0 ? `${slots.used}/${slots.max}` : undefined,
  };
}
