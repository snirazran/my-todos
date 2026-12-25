'use client';

import type { FrogStampIndices } from '@/lib/frogStampEngine';
import type { PrizeItem } from '@/lib/plus/rewards';
import { FireflyWorld } from './FireflyWorld';
import { OfferWorld, type Offer } from './OfferWorld';
import { PackWorld } from './PackWorld';
import type { WorldProps } from './World';

export type RecapPrize = { item?: Omit<PrizeItem, 'name'> & { name?: string }; mine: boolean };

const wearable = (item?: RecapPrize['item']): item is Offer => !!item && ['skin', 'hat', 'body', 'hand_item'].includes(item.slot);

export function RecapWorld({ slot, onDone, look, prize }: WorldProps & { look: FrogStampIndices; prize?: RecapPrize }) {
  if (wearable(prize?.item)) {
    return <OfferWorld slot={slot} onDone={onDone} item={prize.item} look={look} mode={prize.mine ? 'earned' : 'locked'}
      label={prize.mine ? 'The frog puts on a prize you earned with Plus' : 'Plus unlocks the next prize and the frog puts it on'} />;
  }
  return prize ? <PackWorld slot={slot} onDone={onDone} /> : <FireflyWorld slot={slot} onDone={onDone} look={look} />;
}
