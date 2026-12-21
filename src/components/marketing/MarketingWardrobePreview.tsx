'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Check, CircleSlash, Shuffle, Undo2 } from 'lucide-react';
import { FirstPond } from '@/components/auth/FirstPond';
import Frog from '@/components/ui/frog';
import { StarterFrogFrame } from '@/components/ui/StarterFrogFrame';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { STARTER_SKINS } from '@/lib/skins/starterSkins';
import s from './PondHome.module.css';

const slots = { hat: 'Hats', skin: 'Skins', body: 'Outfits', hand_item: 'Accessories' };
type Slot = keyof typeof slots;
type Look = Record<Slot, number>;
const tabs = Object.keys(slots) as Slot[];
const skins = [...STARTER_SKINS, { label: 'Red', image: '/skins/epic/skin3.webp', riveIndex: 3 }];
// Use the shipped Rive coordinates and artwork, independent of shop availability.
const wearables: Record<Exclude<Slot, 'skin'>, [number, string][]> = {
  hat: [[1, 'Crown'], [2, 'Wizard hat'], [12, 'Popcorn'], [44, 'Aurora crown'], [45, 'Space helmet']],
  body: [[1, 'Bandana'], [5, 'Wizard robe'], [7, 'Island shirt'], [60, 'Aurora cape'], [61, 'Space suit']],
  hand_item: [[1, 'Ice cream'], [4, 'Wand'], [3, 'Lollipop'], [44, 'Aurora staff'], [45, 'Planet']],
};
const items = (slot: Slot) => slot === 'skin' ? skins.map(skin => ({
  name: skin.label, riveIndex: skin.riveIndex, image: skin.image,
})) : [
  { name: 'None', riveIndex: 0, image: '' },
  ...wearables[slot].map(([riveIndex, name]) => ({ name, riveIndex, image: '' })),
];

export function MarketingWardrobePreview({ reduced }: { reduced: boolean }) {
  const [look, change] = useState<Look>({ skin: 1, hat: 2, body: 5, hand_item: 4 });
  const [slot, setSlot] = useState<Slot>('hat');
  const options = items(slot);
  function shuffle() {
    const next = { ...look };
    for (const key of tabs) {
      const choices = items(key).filter(item => item.riveIndex !== look[key]);
      next[key] = choices[Math.floor(Math.random() * choices.length)].riveIndex;
    }
    change(next);
  }
  return <section id="wardrobe" className={s.closet}>
    <div className={s.split}>
      <div className={s.copy}>
        <h2>What’s your frog <em>wearing?</em></h2>
        <p>Flies are spending money, too. Mix and match skins, outfits and accessories from the shop.</p>
      </div>
      <div className={s.mirror}>
        <div className={s.habitat} aria-hidden>
          <FirstPond scene="login" />
          <div className={s.pet}>
            <Frog indices={look} width="100%" height="100%" visualOffsetY={0} ambientBreathing paused={reduced}
              placeholder={<StarterFrogFrame src={skins[look.skin].image} />} />
          </div>
        </div>
        <div className={s.actions}>
          <button className={s.secondary} onClick={shuffle}><Shuffle size={18} /> Shuffle</button>
          <button className={s.textLink} onClick={() => change({ skin: 0, hat: 0, body: 0, hand_item: 0 })}><Undo2 size={17} /> Reset</button>
        </div>
      </div>
      <div className={s.rack}>
        <div className={s.tabs} role="group" aria-label="Wardrobe category">
          {tabs.map(t => <button key={t} aria-pressed={t === slot} onClick={() => setSlot(t)}>{slots[t]}</button>)}
        </div>
        <div className={s.items} role="group" aria-label={slots[slot]}>
          {options.map(item => {
            const selected = look[slot] === item.riveIndex;
            return <button key={item.name} aria-pressed={selected} onClick={() => change({ ...look, [slot]: item.riveIndex })}>
              <span>
                {item.image ? <Image unoptimized alt="" width={75} height={64} src={item.image} />
                  : item.riveIndex ? <ItemArt item={{ slot, riveIndex: item.riveIndex }} /> : <CircleSlash size={27} />}
              </span>
              {item.name}
              {selected && <Check size={19} strokeWidth={3.5} />}
            </button>;
          })}
        </div>
      </div>
    </div>
  </section>;
}
