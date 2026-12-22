'use client';

import { useEffect, useRef, useState } from 'react';
import { notFound } from 'next/navigation';
import { FlyCounter } from '@/components/ui/FlyCounter';
import { revealSweepClaim } from '@/components/ui/RewardRoll';
import { isFlyCounterHeld, subscribeFlyCounterHold } from '@/lib/flyFlight';
import type { SweepRollEntry } from '@/lib/models/QuestStreakConfig';

const flies = (id: string, chance: number, amount: number): SweepRollEntry => ({
  id,
  chance,
  reward: { type: 'FLIES', amountMode: 'fixed', amount },
});

const SMALL = [flies('a', 70, 1), flies('b', 25, 2), flies('c', 5, 4)];
const BIG = [flies('a', 60, 25), flies('b', 30, 50), flies('c', 10, 100)];
const MIXED: SweepRollEntry[] = [
  ...SMALL,
  { id: 'd', chance: 5, reward: { type: 'BOX', itemId: 'gift_box_rare', amount: 1 } },
];

const SAMPLES: [string, SweepRollEntry[], number, boolean][] = [
  ['1 fly', SMALL, 0, false],
  ['2 flies', SMALL, 1, false],
  ['4 flies', SMALL, 2, false],
  ['4 flies with Plus', SMALL, 2, true],
  ['100 flies', BIG, 2, false],
  ['Mixed table reel', MIXED, 1, false],
];

export default function LotusBonusPreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  const [balance, setBalance] = useState(20);
  const gain = useRef(0);
  useEffect(
    () =>
      subscribeFlyCounterHold(() => {
        if (!isFlyCounterHeld()) return;
        setBalance((current) => current + gain.current);
        gain.current = 0;
      }),
    [],
  );
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-sm flex-col justify-center gap-3 p-6">
      <div className="fixed right-4 top-4">
        <FlyCounter balance={balance} flyTarget />
      </div>
      {SAMPLES.map(([label, table, index, isPremium]) => (
        <button
          key={label}
          type="button"
          className="h-12 rounded-2xl bg-primary font-black text-primary-foreground"
          onClick={() => {
            const reward = table[index].reward;
            const amount = (reward.amount ?? 0) * (isPremium ? 2 : 1);
            gain.current = amount;
            revealSweepClaim(
              {
                fliesGranted: amount,
                flyBalanceBefore: balance,
                flyBalanceAfter: balance + amount,
                rolled: { tier: 'standard', mega: false, reward, megaRewards: [], table },
              },
              { catalog: {}, isPremium },
            );
          }}
        >
          {label}
        </button>
      ))}
    </main>
  );
}
