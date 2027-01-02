'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import GiftBoxOpening from '@/components/ui/gift-box/GiftBoxOpening';
import { GiftRevealOverlay } from '@/components/ui/gift-box/GiftRevealOverlay';
import { fliesPrize } from '@/lib/fliesPrize';
import { RewardCard } from '@/components/ui/gift-box/RewardCard';
import { PackArt } from '@/components/ui/packs/PackArt';
import { PackOpening } from '@/components/ui/packs/PackOpening';
import type { ItemDef } from '@/lib/skins/catalog';
import type { PackTier } from '@/lib/packs/tiers';

const TIERS: PackTier[] = ['simple', 'fancy', 'amazing'];
const PRIZES: ItemDef[] = [
  { id: 'chef', name: 'Chef Hat', slot: 'hat', rarity: 'common', riveIndex: 10, icon: '', priceFlies: 0 },
  { id: 'beret', name: 'Red Beret', slot: 'hat', rarity: 'uncommon', riveIndex: 6, icon: '', priceFlies: 0 },
  { id: 'blue', name: 'Blue Frog', slot: 'skin', rarity: 'rare', riveIndex: 1, icon: '', priceFlies: 0 },
  { id: 'viking', name: 'Viking Helmet', slot: 'hat', rarity: 'epic', riveIndex: 3, icon: '', priceFlies: 0 },
  { id: 'wizard', name: 'Wizard Hat', slot: 'hat', rarity: 'legendary', riveIndex: 2, icon: '', priceFlies: 0 },
];

type Sample = { tier: PackTier; prize: string };

export default function PacksPreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  const [sample, setSample] = useState<Sample | null>(null);
  const [torn, setTorn] = useState(false);
  const [flies, setFlies] = useState(false);
  const [gift, setGift] = useState<string | null>(null);
  const [delay, setDelay] = useState(0);
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    setDelay(Number(query.get('delay') ?? 0));
    if (query.get('flies')) setFlies(true);
    setGift(query.get('gift'));
    const tier = query.get('tier') as PackTier | null;
    if (tier) setSample({ tier, prize: query.get('prize') ?? 'wizard' });
  }, []);
  const close = () => {
    setSample(null);
    setTorn(false);
  };
  const prize = sample ? PRIZES.find(({ id }) => id === sample.prize) : null;
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center gap-4 p-6">
      {TIERS.map((tier, index) => (
        <div key={tier} className="flex items-center gap-4">
          <PackArt tier={tier} lively className="h-28" />
          <div className="flex flex-wrap gap-2">
            {PRIZES.map(({ id, name, rarity }) => (
              <button key={id} type="button" className="rounded-xl bg-primary px-3 py-2 text-sm font-black text-primary-foreground"
                onClick={() => setSample({ tier, prize: id })}>
                {name} ({rarity})
              </button>
            ))}
          </div>
        </div>
      ))}
      <button type="button" className="h-12 rounded-2xl bg-primary font-black text-primary-foreground" onClick={() => setFlies(true)}>
        Pack with flies
      </button>
      {sample && prize && (
        <div className="fixed inset-0 z-[9999] bg-[linear-gradient(180deg,#151c2e_0%,#0f1524_52%,#0a0f1a_100%)]">
          <PackOpening tier={sample.tier} rarity={torn ? prize.rarity : null}
            onRip={() => window.setTimeout(() => setTorn(true), delay)}
            renderCard={(pack) => (
              <div className="flex size-full items-center justify-center">
                <div className="flex w-full max-w-md flex-col items-center p-6">
                  <RewardCard prize={prize} pack={pack} claiming={false} offerEquip onClaim={close} />
                </div>
              </div>
            )} />
        </div>
      )}
      {gift && <GiftBoxOpening giftBoxId={gift} onClose={() => setGift(null)} />}
      {flies && (
        <GiftRevealOverlay eyebrow="You hopped into the app!" headline="Your gift is here" prize={fliesPrize(50)} fliesAmount={50}
          claiming={false} onClaim={() => setFlies(false)} />
      )}
    </main>
  );
}
