import type { IconName } from '@/components/ui/Icon';
import { PLUS_PERKS, type PaywallContext } from '@/lib/plusPaywall';
import { DEFAULT_SHOP_SALES, rerollsAllowed } from '@/lib/skins/shopSales';
import type { PlusFocus } from './rewards';
import { BONUS_SHELF } from './worldLog';

export type Stop = 'companion' | 'gifts' | 'season' | 'quests' | 'rest' | 'leap' | 'coach' | 'stickers' | 'looks' | 'special' | 'sale'
  | 'refresh' | 'trade' | 'wishlist' | 'tags' | 'offer' | 'room' | 'recap' | 'bonus';
export type StopInfo = { world: string; icon: IconName | 'buddy'; label: string; promise: string; big: string; small: string };
export type Journey = { main: Stop[]; extras: Stop[] };

const MAIN = 3;
const refreshes = rerollsAllowed(DEFAULT_SHOP_SALES, true);

export const STOPS: Record<Stop, StopInfo> = {
  companion: { world: 'firefly', icon: 'buddy', label: 'Golden firefly', promise: 'Golden firefly', big: 'Firefly', small: 'your own buddy' },
  gifts: { world: 'packs', icon: 'closetPacks', label: `${PLUS_PERKS.gifts.plus} prizes a pack`, promise: `${PLUS_PERKS.gifts.plus} prizes per pack`, big: `${PLUS_PERKS.gifts.plus} prizes`, small: 'in every pack' },
  season: { world: 'season', icon: 'seasonPass', label: 'Season prizes', promise: 'Season rewards', big: 'Season', small: 'extra prizes' },
  quests: { world: 'quests', icon: 'quests', label: 'Double flies', promise: '2× quest flies', big: '2× flies', small: 'from quests' },
  coach: { world: 'coach', icon: 'patterns', label: 'AI coach', promise: 'Weekly AI coach', big: 'AI coach', small: 'every week' },
  leap: { world: 'leap', icon: 'leap', label: 'Leap gifts', promise: 'Extra Leap gifts', big: `${PLUS_PERKS.league.plus} gifts`, small: 'per Leap goal' },
  stickers: { world: 'stickers', icon: 'closetAlbum', label: 'Stickers', promise: 'Animated stickers', big: 'Stickers', small: 'that move' },
  rest: { world: 'days_off', icon: 'dayOff', label: 'Days off', promise: 'A day off a month', big: '1 day off', small: 'every month' },
  looks: { world: 'looks', icon: 'closetSaved', label: 'Saved looks', promise: `${PLUS_PERKS.looks.plus} saved looks`, big: `${PLUS_PERKS.looks.plus} looks`, small: 'saved to wear' },
  special: { world: 'specials', icon: 'store', label: 'Specials', promise: `${PLUS_PERKS.special.plus} Specials a day`, big: `${PLUS_PERKS.special.plus} Specials`, small: 'in the shop' },
  sale: { world: 'sale', icon: 'discount', label: 'Daily sale', promise: `${DEFAULT_SHOP_SALES.saleDiscountPercent}% off a daily pick`, big: `${DEFAULT_SHOP_SALES.saleDiscountPercent}% off`, small: 'one pick a day' },
  refresh: { world: 'shop_refresh', icon: 'shuffle', label: 'Fresh picks', promise: `${refreshes} shop refreshes`, big: `${refreshes} refreshes`, small: 'a day, no ads' },
  trade: { world: 'trade_reroll', icon: 'trade', label: 'Free rerolls', promise: 'Free trade rerolls', big: 'Rerolls', small: 'free on trades' },
  wishlist: { world: 'wishlist', icon: 'saved', label: 'Wishlist', promise: `${PLUS_PERKS.wishlist.plus} wishlist slots`, big: `${PLUS_PERKS.wishlist.plus} wishes`, small: 'on your list' },
  tags: { world: 'tags', icon: 'planner', label: 'Tags', promise: `${PLUS_PERKS.tags.plus} task tags`, big: `${PLUS_PERKS.tags.plus} tags`, small: 'for your tasks' },
  offer: { world: 'locked_item', icon: 'store', label: 'For you', promise: `${PLUS_PERKS.special.plus} Specials a day`, big: '', small: '' },
  room: { world: 'room', icon: 'store', label: 'For your room', promise: `${PLUS_PERKS.special.plus} Specials a day`, big: '', small: '' },
  recap: { world: 'recap', icon: 'frogPlus', label: 'Your recap', promise: '2× quest flies', big: '', small: '' },
  bonus: { world: BONUS_SHELF, icon: 'frogPlus', label: 'Bonuses', promise: '', big: '', small: '' },
};

const EXTRAS: Stop[] = ['season', 'quests', 'coach', 'leap', 'stickers', 'rest', 'looks', 'special', 'sale', 'refresh', 'trade', 'wishlist', 'tags'];
const SAME_AS: Partial<Record<Stop, Stop>> = { offer: 'special', room: 'special' };
const GIFT_PLACEMENTS = ['first_gift', 'gift_double'];
const QUEST_PLACEMENTS = ['quest_reward_double', 'streak_commitment_double', 'reward_double', 'daily_fly_limit'];

type Visitor = { placement: string; context: PaywallContext; focus?: PlusFocus; hasOffer: boolean; fromPreview: boolean; hasSeason: boolean };

function entryStop({ placement, context, focus, hasOffer, fromPreview }: Visitor): Stop {
  if (fromPreview) return 'recap';
  const settings = placement === 'settings_menu';
  if (!settings && (focus?.kind === 'season' || placement === 'season_plus_track')) return 'season';
  if (focus && focus.kind !== 'season') return focus.kind;
  const source = placement.replace(/^(skip_ads|after_ad)_/, '');
  if (GIFT_PLACEMENTS.includes(source)) return 'gifts';
  if (QUEST_PLACEMENTS.includes(source)) return 'quests';
  if (settings) return 'companion';
  switch (context.benefits[0]?.id) {
    case 'special': return hasOffer ? 'offer' : 'special';
    case 'sale': return hasOffer ? 'sale' : 'special';
    case 'looks': return 'looks';
    case 'wishlist': return 'wishlist';
    case 'tags': return 'tags';
    case 'shopRefresh': return 'refresh';
    case 'tradeReroll': return 'trade';
    case 'league': return 'leap';
    case 'coach': return 'coach';
    case 'lilyPad': return 'rest';
    default: return hasOffer ? 'offer' : 'companion';
  }
}

export const onJourney = ({ main, extras }: Journey, stop: Stop) => stop === 'bonus' || main.includes(stop) || extras.includes(stop);

export function planJourney(visitor: Visitor): Journey {
  const entry = entryStop(visitor);
  const stars: Stop[] = ['companion', 'gifts', visitor.hasSeason ? 'season' : 'rest'];
  const main = [entry, ...stars.filter((stop) => stop !== entry)].slice(0, MAIN);
  const shown = new Set<Stop>(main.flatMap((stop) => [stop, SAME_AS[stop] ?? stop]));
  return { main, extras: EXTRAS.filter((stop) => !shown.has(stop) && (stop !== 'season' || visitor.hasSeason)) };
}
