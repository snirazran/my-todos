'use client';

import { useAuth } from '@/components/auth/AuthContext';
import { useInventory } from '@/hooks/useInventory';

export function useWardrobeBadges() {
  const { user } = useAuth();
  const { unseenCount, unseenContainerCount, unseenFurnitureCount, data } = useInventory(!!user, true);
  const clothesBadge = unseenCount + unseenContainerCount;
  return {
    clothesBadge,
    furnitureBadge: unseenFurnitureCount,
    inventoryBadge: clothesBadge + unseenFurnitureCount,
    shopGiftReady: !!data?.shopGift?.available,
  };
}
