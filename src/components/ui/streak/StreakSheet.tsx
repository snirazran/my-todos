'use client';

import React, { useMemo, useState } from 'react';
import { useAuth } from '@/components/auth/AuthContext';
import type { QuestRewardCatalogItem } from '@/components/ui/QuestCards';
import { useInventory } from '@/hooks/useInventory';
import { openStreakSheet, useLoginStreak } from '@/hooks/useLoginStreak';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { CATALOG } from '@/lib/skins/catalog';
import type { CheckInResult } from '@/lib/streak/types';
import { StageOverlay } from './StageOverlay';
import {
  StreakFlow,
  pledgeTiers,
  promiseSnoozed,
  snoozePromiseAsk,
  type FrogIndices,
  type StreakStep,
} from './StreakFlow';

export function StreakSheet({
  open,
  onOpenChange,
  celebration,
  commitIntent = false,
  frogIndices,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  celebration: CheckInResult | null;
  commitIntent?: boolean;
  frogIndices?: FrogIndices;
}) {
  const { user } = useAuth();
  const { view: liveView, rescue: liveRescue } = useLoginStreak(open && !celebration?.view);
  const { data: inventoryData } = useInventory(open);
  const catalog = inventoryData?.catalog;
  const rewardCatalog = useMemo<Record<string, QuestRewardCatalogItem>>(
    () =>
      Object.fromEntries(
        (catalog?.length ? catalog : CATALOG).map((item) => [item.id, item]),
      ),
    [catalog],
  );
  const wardrobe = useWardrobeIndices(open && !frogIndices);
  const split = useMediaQuery('(min-width: 768px)');

  // The check-in belongs to this account. A cached response may still belong
  // to whoever was signed in on this device before onboarding.
  const view = celebration?.view ?? liveView;

  const [request, setRequest] = useState({ open, celebration, commitIntent, run: 0 });
  if (
    open !== request.open ||
    celebration !== request.celebration ||
    commitIntent !== request.commitIntent
  ) {
    setRequest({ open, celebration, commitIntent, run: request.run + 1 });
  }

  const entry: StreakStep =
    commitIntent && !view?.goal ? 'commit' : celebration?.extended ? 'reveal' : 'home';
  const offerCommitment =
    open && !!view && !view.goal && pledgeTiers(view).length > 0 && !promiseSnoozed(user?.uid);
  const rescue =
    liveRescue &&
    liveRescue.adEligible &&
    liveRescue.adsWatched < Math.max(1, liveRescue.adsRequired)
      ? liveRescue
      : null;
  const close = () => onOpenChange(false);

  return (
    <StageOverlay open={open && !!view} label="Daily streak" onClose={close} showClose={false}>
      {view && (
        <StreakFlow
          key={request.run}
          entry={entry}
          celebration={celebration}
          view={view}
          indices={frogIndices ?? wardrobe.indices}
          rewardCatalog={rewardCatalog}
          isPremium={inventoryData?.isPremium ?? false}
          split={split}
          rescue={rescue}
          offerCommitment={offerCommitment}
          commitReturnsHome={!celebration && !commitIntent}
          onPatch={() => {
            if (!rescue) return;
            close();
            openStreakSheet({ rescue });
          }}
          onSkipCommit={() => {
            if (celebration) snoozePromiseAsk(user?.uid);
          }}
          onClose={close}
        />
      )}
    </StageOverlay>
  );
}
