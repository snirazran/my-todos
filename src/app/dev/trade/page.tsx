'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import { TradeReveal, type TradeSession } from '@/components/ui/skins/trade/TradeReveal';
import type { TradeEntry, TradePrize } from '@/components/ui/skins/trade/tradeEntry';
import type { ItemDef, Rarity } from '@/lib/skins/catalog';

const item = (id: string, name: string, slot: ItemDef['slot'], rarity: Rarity, riveIndex: number): ItemDef => ({
  id, name, slot, rarity, riveIndex, icon: '', priceFlies: 0,
});

const PRIZES: ItemDef[] = [
  item('beret', 'Red Beret', 'hat', 'uncommon', 6),
  item('blue', 'Blue Frog', 'skin', 'rare', 1),
  item('viking', 'Viking Helmet', 'hat', 'epic', 3),
  item('wizard', 'Wizard Hat', 'hat', 'legendary', 2),
];
const GIVEN = [item('g1', 'Chef Hat', 'hat', 'common', 10), item('g2', 'Scarf', 'body', 'common', 4), item('g3', 'Cap', 'hat', 'common', 5)];

function sample(to: Rarity): TradeSession {
  const width = window.innerWidth;
  const middle = width / 2;
  return {
    to,
    stage: { left: 0, top: 0, width, height: 300 },
    lotus: { left: middle - 90, top: 90, width: 180, height: 138 },
    slots: GIVEN.map((given, index) => {
      const left = middle - 160 + index * 110;
      const entry: TradeEntry = { key: given.id, id: given.id, kind: 'item', rarity: 'common', owned: 2, name: given.name, item: given };
      return { entry, pad: { left, top: 250, width: 98, height: 44 }, item: { left: left + 20, top: 215, width: 56, height: 56 } };
    }),
  };
}

export default function TradePreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  const [session, setSession] = useState<TradeSession | null>(null);
  const [prize, setPrize] = useState<TradePrize | null>(null);
  const [options, setOptions] = useState({ golden: false, reroll: 'plus' as 'ad' | 'plus' | 'included' | null });

  const open = (id: string, owned = 1) => {
    const found = PRIZES.find((entry) => entry.id === id) ?? PRIZES[0];
    setPrize({ ...found, owned });
    setSession(sample(found.rarity));
  };
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const reroll = query.get('reroll');
    setOptions({ golden: !!query.get('golden'), reroll: reroll === 'none' ? null : (reroll as 'ad' | 'plus' | 'included' | null) ?? 'plus' });
    const id = query.get('prize');
    if (id) open(id, Number(query.get('owned') ?? 1));
  }, []);

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center gap-3 p-6">
      {PRIZES.map(({ id, name, rarity }) => (
        <button key={id} type="button" className="h-12 rounded-2xl bg-primary font-black text-primary-foreground" onClick={() => open(id)}>
          {name} ({rarity})
        </button>
      ))}
      {session && (
        <TradeReveal
          session={session}
          prize={prize}
          skinIndex={0}
          rolling={false}
          golden={options.golden}
          goldenStep={1}
          worn={false}
          paused={false}
          notice={null}
          reroll={options.reroll ? {
            mode: options.reroll,
            busy: false,
            onClick: () => setPrize({ ...PRIZES[1], id: 'skin_rare_3', name: 'Mint Frog', riveIndex: 3 }),
            onSkipAds: () => {},
          } : undefined}
          onDone={() => setSession(null)}
        />
      )}
    </main>
  );
}
