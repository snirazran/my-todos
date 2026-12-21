'use client';

import { useReducedMotion } from 'framer-motion';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import Fly from '@/components/ui/fly';
import { Icon, type IconName } from '@/components/ui/Icon';
import { PLUS_PERKS as perks } from '@/lib/plusPaywall';
import { DEFAULT_SHOP_SALES as shop, rerollsAllowed } from '@/lib/skins/shopSales';
import styles from './PlusComparison.module.css';

type Comparison = { label: string; icon: IconName; free: string; plus: string };

const rows: Comparison[] = [
  { label: 'Each gift', icon: 'closetGifts', free: `${perks.gifts.free} prize`, plus: `${perks.gifts.plus} prizes` },
  { label: 'Daily quests', icon: 'quests', free: `${perks.flies.free} flies`, plus: `${perks.flies.plus} flies` },
  { label: 'Weekly Leap goal', icon: 'leap', free: `${perks.league.free} gift`, plus: `${perks.league.plus} gifts` },
  { label: 'Lily Pad storage', icon: 'lilyPad', free: '2 pads', plus: '3 pads' },
  { label: 'Saved outfits', icon: 'closetSaved', free: `${perks.looks.free} looks`, plus: `${perks.looks.plus} looks` },
  { label: 'Wishlist', icon: 'saved', free: `${perks.wishlist.free} items`, plus: `${perks.wishlist.plus} items` },
  { label: 'Daily shop picks', icon: 'store', free: `${perks.special.free} items`, plus: `${perks.special.plus} items` },
  { ...perks.stickers, icon: 'buddyUp' },
  { label: 'Daily refreshes', icon: 'shuffle', free: `${shop.freeRerolls} free\n+${shop.adRerolls} with ad`, plus: `${rerollsAllowed(shop, true)} free` },
  { label: 'Trade rerolls', icon: 'trade', free: 'With ads', plus: 'No ads' },
  { label: 'Task tags', icon: 'planner', free: `${perks.tags.free} tags`, plus: `${perks.tags.plus} tags` },
];

const extras: { icon: IconName; text: string }[] = [
  { icon: 'lilyPad', text: 'A free Lily Pad every month to protect your streak' },
  { icon: 'wardrobe', text: 'Extra prizes on the Season Plus track' },
  { icon: 'discount', text: `${shop.saleDiscountPercent}% off one shop pick each day` },
  { icon: 'closetHats', text: 'A legendary item to shop for every day' },
  { icon: 'planner', text: 'Personal coaching based on your week' },
];

export function PlusComparison({ frogName, leaving = false }: { frogName?: string; leaving?: boolean }) {
  const reduced = useReducedMotion();
  return (
    <section className={styles.comparison}>
      {!leaving && <h2>Free vs Plus</h2>}
      <div className={styles.buddy}>
        <div className={styles.art} aria-hidden>
          <Fly premium interactive={false} alwaysPlay size={118} paused={!!reduced} />
        </div>
        <div>
          <h3>Golden fly companion</h3>
          <p>{leaving
            ? `When Plus ends, the golden fly will stop following ${frogName?.trim() || 'your frog'} at home and in the wardrobe.`
            : `Only with Plus, a little friend flutters beside ${frogName?.trim() || 'your frog'} at home and in the wardrobe.`}</p>
        </div>
      </div>
      <table className={styles.table}>
        <caption className="sr-only">Rewards and limits for Free and Plus</caption>
        <colgroup><col /><col /><col /></colgroup>
        <thead>
          <tr><th scope="col">{leaving ? 'What changes' : 'What you get'}</th><th scope="col">{leaving ? 'After Plus' : 'Free'}</th><th scope="col">{leaving ? 'Today' : 'Plus'}</th></tr>
        </thead>
        <tbody>
          {rows.map(({ label, icon, free, plus }) => (
            <tr key={label}>
              <th scope="row"><span><Icon name={icon} size={24} />{label}</span></th>
              <td>{free}</td>
              <td>{plus}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className={styles.extrasTitle}>More Plus exclusives</h3>
      <ul className={styles.extras}>
        <li><PondSticker id="royal" size={30} />Send 3 exclusive animated stickers that change daily. Friends can pin one beside their frog for 24 hours.</li>
        {extras.map(({ icon, text }) => (
          <li key={icon}><Icon name={icon} size={28} />{text}</li>
        ))}
      </ul>
    </section>
  );
}
