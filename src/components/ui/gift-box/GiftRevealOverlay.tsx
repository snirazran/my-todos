'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Fly from '@/components/ui/fly';
import { RewardCard } from '@/components/ui/gift-box/RewardCard';
import { PackOpening } from '@/components/ui/packs/PackOpening';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { packTierForRarity } from '@/lib/packs/tiers';
import { cn } from '@/lib/utils';
import type { ItemDef } from '@/lib/skins/catalog';

export function fliesPrize(flies: number): ItemDef {
  return {
    id: 'flies-gift',
    name: `${flies} Flies`,
    rarity: 'uncommon',
    priceFlies: 0,
    slot: 'hand_item',
    riveIndex: 0,
    icon: '',
  };
}

export function GiftRevealOverlay({
  eyebrow,
  headline,
  prize,
  fliesAmount,
  claiming,
  onClaim,
  claimLabel,
  contentClassName = '',
}: {
  eyebrow: string;
  headline: string;
  prize: ItemDef;
  fliesAmount?: number;
  claiming: boolean;
  onClaim: () => void;
  claimLabel?: string;
  contentClassName?: string;
}) {
  const [torn, setTorn] = useState(false);
  const rarity = RARITY_CONFIG[prize.rarity] ? prize.rarity : 'uncommon';
  useRegisterOpenSheet(true);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="gift-reveal"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[10001] overflow-hidden"
      >
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#151c2e_0%,#0f1524_52%,#0a0f1a_100%)]" />
        <PackOpening
          tier={packTierForRarity(rarity)}
          rarity={torn ? rarity : null}
          onRip={() => setTorn(true)}
          packLabel="gift"
          header={
            <>
              <p className="text-[14px] font-black text-emerald-300/90">{eyebrow}</p>
              <p className="mt-1 text-balance text-[26px] font-black leading-tight tracking-tight text-white">
                {headline}
              </p>
            </>
          }
          renderCard={(pack) => (
            <div className={cn('flex size-full items-center justify-center', contentClassName)}>
              <div className="flex w-full max-w-md flex-col items-center p-6">
                <RewardCard
                  prize={prize}
                  pack={pack}
                  claiming={claiming}
                  onClaim={onClaim}
                  claimLabel={claimLabel}
                  slotLabel={fliesAmount != null ? 'Spend them in the shop' : prize.slot.replace('_', ' ')}
                  flyCollectAmount={fliesAmount ?? undefined}
                  customPreview={
                    fliesAmount != null ? (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2">
                        <Fly size={84} interactive={false} alwaysPlay />
                        <span className="text-4xl font-black text-emerald-700">+{fliesAmount}</span>
                      </div>
                    ) : undefined
                  }
                />
              </div>
            </div>
          )}
        />
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}
