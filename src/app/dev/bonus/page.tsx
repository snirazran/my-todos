'use client';

import { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import { FloatingTag } from '@/components/ui/bonus/BonusHost';
import { BonusMoment } from '@/components/ui/bonus/BonusMoment';
import { BonusIcon, BonusTag, bonusWords, DeepFocusBonus } from '@/components/ui/bonus/BonusTag';
import { CandyDrop } from '@/components/ui/candy/CandyDrop';
import { CandyJarCard } from '@/components/ui/candy/CandyJarCard';
import { CandyTime } from '@/components/ui/candy/CandyTime';
import { JarWin } from '@/components/ui/candy/JarWin';
import { openWonPack } from '@/components/ui/questRewardReveal';
import { FlyPad } from '@/components/ui/FlyPad';
import { landCandy, useCandy } from '@/lib/bonus/candy';
import { TaskMetaLine } from '@/components/ui/TaskMeta';
import { CATALOG } from '@/lib/skins/catalog';
import type { Bonus, StreakStop } from '@/lib/bonus/types';

const early: StreakStop[] = [
  { day: 3, flies: 2, gift: false }, { day: 7, flies: 5, gift: false },
  { day: 14, flies: 10, gift: false }, { day: 30, flies: 20, gift: true },
];
const late: StreakStop[] = [30, 60, 90, 120].map((day) => ({ day, flies: 20, gift: true }));

const BONUSES: Record<string, Bonus> = {
  day3: { id: 'day3', kind: 'streak', flies: 2, day: 3, stops: early, taskText: 'Read for 20 minutes' },
  day7: { id: 'day7', kind: 'streak', flies: 5, day: 7, stops: early, taskText: 'Drink water' },
  day30: { id: 'day30', kind: 'streak', flies: 20, day: 30, stops: [...early.slice(1), { day: 60, flies: 20, gift: true }], giftItemId: 'gift_box_rare', shields: 1, taskText: 'Morning walk with the dog before breakfast and coffee' },
  day60: { id: 'day60', kind: 'streak', flies: 20, day: 60, stops: late, giftItemId: 'gift_box_rare', taskText: 'Go for a run' },
  duo: { id: 'duo', kind: 'duo', flies: 0, giftItemId: 'gift_box_1' },
  pond: { id: 'pond', kind: 'pond', flies: 0, day: 5, giftItemId: 'gift_box_1' },
  steps: { id: 'steps', kind: 'steps', flies: 1, finished: true },
  half: { id: 'half', kind: 'steps', flies: 1, finished: false },
  buddy: { id: 'buddy', kind: 'buddy', flies: 1, taskId: 'preview' },
  rate: { id: 'rate', kind: 'rate', flies: 1, day: 8, taskId: 'preview' },
  later: { id: 'later', kind: 'later', flies: 0, day: 7, left: 5, taskId: 'preview' },
};
const PREVIEW_COLORS = [0, 2, 4, 1, 3, 5, 5, 0, 3, 2, 1, 4, 0, 3, 5, 2, 4, 1, 0, 3];
const CANDY = ['candytime', 'candy', 'jarwin'];
const SMALL = ['steps', 'half', 'buddy', 'rate', 'later'];

export default function BonusPreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => setShown(new URLSearchParams(window.location.search).get('show')), []);
  useEffect(() => {
    const have = Number(new URLSearchParams(window.location.search).get('have') ?? 7);
    useCandy.setState({ open: true, held: false, fliesToday: 24, jar: { have, need: 20, waiting: false, colors: PREVIEW_COLORS, giftItemId: 'gift_box_1' } });
  }, []);
  const openPack = (giftId: string) => (rect: DOMRect, hidePack: () => void) =>
    openWonPack(giftId, {
      catalog: Object.fromEntries(CATALOG.map((item) => [item.id, item])),
      isPremium: false,
      arrive: { rect, onShown: () => { hidePack(); window.setTimeout(() => setShown(null), 650); } },
    });
  const bonus = shown ? BONUSES[shown] : undefined;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start gap-4 bg-card p-5 pt-32 text-foreground">
      <div data-row data-task-id="preview" className="w-full">
        <div data-task-card className="w-full rounded-2xl border border-border p-4 font-bold">
          Read for 20 minutes
          <TaskMetaLine streak={2} streakBonus={{ day: 3, flies: 2, gift: false }} />
        </div>
      </div>
      <TaskMetaLine streak={29} startTime="09:00" tags={[{ id: 'a', name: 'Health' }]} streakBonus={{ day: 30, flies: 20, gift: true }} />
      {SMALL.map((key) => (
        <BonusTag key={key} flies={BONUSES[key].flies} icon={<BonusIcon {...BONUSES[key]} />}>
          {bonusWords(BONUSES[key])}
        </BonusTag>
      ))}
      <DeepFocusBonus />
      <div className="flex gap-4"><FlyPad /><FlyPad /><FlyPad /><FlyPad done /></div>
      <CandyJarCard />
      <div className="flex flex-wrap gap-2">
        {[...Object.keys(BONUSES), ...CANDY].map((key) => (
          <button key={key} type="button" onClick={() => setShown(key)} className="min-h-11 rounded-xl bg-muted px-4 font-bold">{key}</button>
        ))}
      </div>
      {shown === 'candytime' && <CandyTime tier="simple" celebrate onDone={() => setShown(null)} />}
      {shown === 'candy' && <CandyDrop index={2} from={null} onLand={landCandy} onDone={() => setShown(null)} />}
      {shown === 'jarwin' && <JarWin tier="simple" need={20} colors={PREVIEW_COLORS} from={null} onOpen={openPack('gift_box_1')} />}
      {bonus && shown && (SMALL.includes(shown)
        ? <FloatingTag key={shown} bonus={{ ...bonus, away: false }} onLand={() => {}} onDone={() => setShown(null)} />
        : <BonusMoment key={shown} bonus={bonus} packTier="fancy" onCollect={() => setShown(null)} onOpen={openPack(bonus.giftItemId ?? 'gift_box_1')} />)}
    </main>
  );
}
