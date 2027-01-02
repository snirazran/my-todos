'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import { GiftOddsSheet } from '@/components/ui/skins/GiftOddsSheet';
import { PrizeThumb } from '@/components/ui/win/PrizeThumb';
import { openPrizePeek, peekTile, type PeekEntry, type PeekItem } from '@/components/ui/win/prizePeek';

const wizard: PeekItem = { id: 'wizard', name: 'Wizard Hat', slot: 'hat', rarity: 'legendary', riveIndex: 2 };
const viking: PeekItem = { id: 'viking', name: 'Viking Helmet', slot: 'hat', rarity: 'epic', riveIndex: 3 };
const blue: PeekItem = { id: 'blue', name: 'Blue Frog', slot: 'skin', rarity: 'rare', riveIndex: 1 };
const pack = (riveIndex: number, name: string): PeekItem => ({ id: `gift_box_${riveIndex + 1}`, name, slot: 'container', rarity: 'rare', riveIndex });
const progress = { have: 2, total: 5 };

const ENTRIES: Record<string, PeekEntry> = {
  hat: { prize: { kind: 'item', item: wizard, amount: 1 }, status: 'win', how: 'Finish 5 goals today to win it', progress, tag: 'Tier 4' },
  skin: { prize: { kind: 'item', item: blue, amount: 1 }, status: 'plus', how: 'You already reached Tier 5. It’s waiting for you.', tag: 'Tier 5', upgrade: { title: 'Unlock with Plus', sub: '3 rewards ready for you', run: () => {} } },
  pack: { prize: { kind: 'item', item: pack(1, 'Moonglow Pack'), amount: 1 }, status: 'win', how: 'Invite 5 friends to win it', progress, tag: 'Tier 6' },
  gold: { prize: { kind: 'item', item: pack(2, 'Sunburst Pack'), amount: 1 }, status: 'ready', how: 'Quest done. Go get it!', action: { label: 'Claim', run: () => {} } },
  plain: { prize: { kind: 'item', item: pack(0, 'Dewdrop Pack'), amount: 2 }, status: 'won', how: 'Yours since you reached Tier 2' },
  flies: { prize: { kind: 'flies', amount: '50' }, status: 'win', how: 'Finish 5 goals today to win them', progress },
  lily: { prize: { kind: 'lily', amount: 1 }, status: 'missed', how: 'There isn’t enough time left to reach Tier 9' },
  mystery: { prize: { kind: 'mystery', rarity: 'epic', pool: [viking, { ...viking, id: 'v2', slot: 'skin', riveIndex: 4 }, { ...viking, id: 'v3', slot: 'body', riveIndex: 5 }] }, status: 'win', how: 'Finish 20 tasks this week to win it', progress: { have: 12, total: 20 } },
};

const SHELF = Object.entries(ENTRIES).map(([name, entry]) => ({ name, entry: { ...entry, source: entry } }));

export default function PrizesPreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  const [odds, setOdds] = useState(false);
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.get('odds')) setOdds(true);
  }, []);
  return (
    <main className="mx-auto grid min-h-[100dvh] max-w-md content-start gap-4 bg-background p-6">
      <div className="grid grid-cols-4 gap-3">
        {SHELF.map(({ name, entry }) => (
          <button key={name} ref={peekTile(entry.source)} type="button" data-peek={name} className="relative aspect-square rounded-2xl border-2 border-[#bcd9a9] bg-[#f3faee]"
            onClick={(event) => openPrizePeek({ entries: [entry], from: event.currentTarget })}>
            <PrizeThumb prize={entry.prize} />
          </button>
        ))}
      </div>
      <button type="button" data-peek="all" className="h-12 rounded-2xl bg-primary font-black text-primary-foreground"
        onClick={(event) => openPrizePeek({ entries: SHELF.map(({ entry }) => entry), from: event.currentTarget })}>
        All of them
      </button>
      <button type="button" data-peek="odds" className="h-12 rounded-2xl bg-primary font-black text-primary-foreground" onClick={() => setOdds(true)}>
        Chances
      </button>
      <GiftOddsSheet open={odds} onClose={() => setOdds(false)} giftId="gift_box_2" name="Moonglow Pack" color={1} />
    </main>
  );
}
