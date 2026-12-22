import type { IconName } from '@/components/ui/Icon';
import { DAILY_PER_TIER } from '@/lib/friends/gifts';
import { SAVED_LOOKS_FREE, SAVED_LOOKS_PLUS } from '@/lib/skins/looks';
import { FREE_TAG_LIMIT, PREMIUM_TAG_LIMIT } from '@/lib/tags/limits';
import { DEFAULT_SHOP_SALES } from '@/lib/skins/shopSales';
import { seasonStops, type PlusFocus, type PreviewPrize, type Prize } from '@/lib/plus/rewards';
import { PLUS_PREVIEW_DAYS } from '@/lib/plus/preview';

export type PlusBenefit = { icon: IconName; title: string; body: string; id?: PerkId };
export type PlusPerk = { label: string; free: string; plus: string };
export type PaywallContext = {
  headline: string;
  accent: string;
  sub: string;
  benefits: PlusBenefit[];
  perks: PlusPerk[];
};

export const TRIAL_REMINDER_LEAD_MS = 48 * 60 * 60 * 1000;

export const ONBOARDING_PLUS_OFFERING = 'onboarding_welcome';

export function trialReminderPush(renewDate: string) {
  return {
    title: `Your free trial ends on ${renewDate}`,
    body: 'Plus renews automatically. Tap to manage your subscription before renewal.',
  };
}

export function skipAdsPlacement(placement: string): string {
  return `skip_ads_${placement}`;
}

export function afterAdPlacement(placement: string): string {
  return `after_ad_${placement}`;
}

const SHOP_TOTAL = DEFAULT_SHOP_SALES.freeSlots + DEFAULT_SHOP_SALES.plusSlots;
export const INCLUDED = 'Included';
export const NOT_INCLUDED = '—';

export const PLUS_PERKS = {
  flies: { label: 'Flies from quests', free: '1×', plus: '2×' },
  gifts: { label: 'Prizes in every gift', free: '1', plus: '2' },
  stickers: { label: 'Daily stickers', free: String(DAILY_PER_TIER), plus: String(2 * DAILY_PER_TIER) },
  special: {
    label: 'Special items a day',
    free: String(DEFAULT_SHOP_SALES.freeSlots),
    plus: String(SHOP_TOTAL),
  },
  sale: {
    label: `Daily ${DEFAULT_SHOP_SALES.saleDiscountPercent}% off pick`,
    free: NOT_INCLUDED,
    plus: INCLUDED,
  },
  season: { label: 'Season Plus rewards', free: NOT_INCLUDED, plus: INCLUDED },
  lilyPad: { label: 'Free Lily Pads a month', free: NOT_INCLUDED, plus: '1' },
  league: { label: 'Weekly league gifts', free: '1', plus: '2' },
  coach: { label: 'Weekly coach read', free: NOT_INCLUDED, plus: INCLUDED },
  looks: {
    label: 'Saved looks',
    free: String(SAVED_LOOKS_FREE),
    plus: String(SAVED_LOOKS_PLUS),
  },
  wishlist: { label: 'Wishlist slots', free: '4', plus: '10' },
  tags: {
    label: 'Tags for your tasks',
    free: String(FREE_TAG_LIMIT),
    plus: String(PREMIUM_TAG_LIMIT),
  },
  tradeReroll: { label: 'Trade rerolls', free: 'Ad', plus: 'Free' },
  shopRefresh: {
    label: 'Shop refreshes a day',
    free: `${DEFAULT_SHOP_SALES.adRerolls} ad`,
    plus: String(DEFAULT_SHOP_SALES.plusRefreshes),
  },
} satisfies Record<string, PlusPerk>;

type PerkId = keyof typeof PLUS_PERKS;
const CORE: PerkId[] = ['flies', 'gifts', 'special', 'season'];

const BENEFITS: Record<PerkId, PlusBenefit> = {
  flies: { icon: 'x2', title: 'Double flies on daily quests', body: 'Save up for outfits and furniture faster.' },
  gifts: { icon: 'closetGifts', title: 'Two prizes in every gift', body: 'Open one gift and get two surprises.' },
  stickers: { icon: 'buddyUp', title: 'Animated stickers', body: 'Send friends a new selection of animated stickers every day.' },
  special: { icon: 'store', title: `${SHOP_TOTAL} Special picks a day`, body: `Get ${DEFAULT_SHOP_SALES.saleDiscountPercent}% off one shop pick every day.` },
  season: { icon: 'wardrobe', title: 'Extra season rewards', body: 'Unlock the Plus track as you finish tasks.' },
  sale: { icon: 'discount', title: `${DEFAULT_SHOP_SALES.saleDiscountPercent}% off a daily pick`, body: 'Spend fewer flies on today’s deal.' },
  lilyPad: { icon: 'lilyPad', title: 'Keep your streak on a day off', body: 'Get a free Lily Pad every month to cover a missed day.' },
  league: { icon: 'leap', title: 'Two weekly league gifts', body: 'Hit your Leap goal to earn both gifts.' },
  coach: { icon: 'planner', title: 'Weekly coaching', body: 'Get a personal tip based on your week.' },
  looks: { icon: 'closetSaved', title: `Save ${SAVED_LOOKS_PLUS} looks`, body: 'Switch between your favorite outfits.' },
  wishlist: { icon: 'saved', title: `${PLUS_PERKS.wishlist.plus} wishlist slots`, body: 'Keep track of more of your favorites.' },
  tags: { icon: 'planner', title: `Up to ${PREMIUM_TAG_LIMIT} tags`, body: 'Sort tasks by project, routine or mood.' },
  tradeReroll: { icon: 'trade', title: 'Free trade rerolls', body: 'Try another reward without an ad.' },
  shopRefresh: { icon: 'shuffle', title: `${PLUS_PERKS.shopRefresh.plus} daily shop refreshes`, body: 'See new picks without watching ads.' },
};

function perksLed(...lead: PerkId[]) {
  const ids = [...lead, ...CORE.filter((id) => lead.indexOf(id) < 0)].slice(0, 4);
  const benefits = ids.map((id) => {
    if (id === 'special' && ids.includes('sale')) {
      return { ...BENEFITS.special, body: `Browse ${DEFAULT_SHOP_SALES.plusSlots} more items than on Free.` };
    }
    return BENEFITS[id];
  });
  return { perks: ids.map((id) => PLUS_PERKS[id]), benefits: benefits.map((benefit, i) => ({ ...benefit, id: ids[i] })) };
}

export function getPlusContext(placement: string, frogName?: string): PaywallContext {
  const base = placement.replace(/^(skip_ads|after_ad)_/, '');
  if (base !== placement) return getPlusContext(base, frogName);
  const name = frogName?.trim() || 'your frog';
  const context: PaywallContext = {
    headline: 'More for',
    accent: name,
    sub: '',
    ...perksLed(),
  };
  if (placement === 'onboarding') return {
    ...context,
    headline: `Dress up ${name}`,
    accent: 'as you finish tasks',
    sub: 'Climb season tiers to unlock extra rewards with Plus.',
    benefits: [
      { icon: 'wardrobe', title: 'Season rewards', body: `Finish tasks to unlock extra prizes for ${name} as you climb.` },
      { icon: 'x2', title: 'Double quest flies', body: 'Spend them on outfits and furniture in the shop.' },
      { icon: 'closetGifts', title: 'Two prizes per gift', body: 'Hit your weekly Leap goal for an extra gift, too.' },
    ],
  };
  if (placement === 'plus_preview_ended') return {
    ...context,
    headline: `Your ${PLUS_PREVIEW_DAYS}-day preview ended`,
    accent: 'Nothing was charged',
    sub: `You keep what you earned for ${name}.`,
  };
  if (placement.startsWith('plus_preview')) return {
    ...context,
    headline: 'Enjoying Plus?',
    accent: 'Keep it after your preview.',
    sub: 'Your preview ends by itself. Join to keep earning double.',
  };
  if (placement === 'plus_trial_ended') return {
    ...context,
    headline: 'Miss the extras?',
    accent: `Bring Plus back for ${name}.`,
  };
  if (placement === 'friend_stickers') return {
    ...context,
    headline: 'Send any',
    accent: 'sticker',
    sub: `Plus adds ${DAILY_PER_TIER} animated stickers each day. Friends can pin one beside their frog for 24 hours.`,
    ...perksLed('stickers'),
  };
  if (placement === 'first_gift') return {
    ...context,
    headline: 'One gift.',
    accent: 'Two surprises.',
    ...perksLed('gifts'),
  };
  if (placement === 'wardrobe_looks') return {
    ...context,
    headline: 'A look for',
    accent: 'every mood',
    ...perksLed('looks', 'special'),
  };
  if (placement === 'season_plus_track') return {
    ...context,
    headline: 'Earn more',
    accent: 'each season',
    ...perksLed('season'),
  };
  if (placement === 'leap_leagues') return {
    ...context,
    headline: 'Make every',
    accent: 'Leap count',
    ...perksLed('league', 'flies', 'lilyPad'),
  };
  if (placement === 'streak_rescue' || placement === 'shield_offer') return {
    ...context,
    headline: 'Take a day off.',
    accent: 'Keep your streak.',
    ...perksLed('lilyPad'),
  };
  if (placement === 'trade_reroll' || placement === 'shop_reroll') return {
    ...context,
    headline: 'Not quite your style?',
    accent: 'Try something new.',
    sub: placement === 'trade_reroll' ? 'Another chance to find a trade reward you love.' : 'Refresh today’s picks and find your next look.',
    ...(placement === 'trade_reroll' ? perksLed('tradeReroll') : perksLed('shopRefresh', 'special', 'sale')),
  };
  if (placement === 'shop_plus_slot' || placement === 'shop_plus_sale') return {
    ...context,
    headline: 'More looks for',
    accent: name,
    sub: 'Unlock every Special slot and shop with flies.',
    ...(placement === 'shop_plus_sale' ? perksLed('sale', 'special') : perksLed('special', 'sale')),
  };
  if (placement.includes('tag_limit')) return {
    ...context,
    headline: 'Room for',
    accent: 'all your plans',
    ...perksLed('tags', 'flies', 'gifts', 'coach'),
  };
  if (placement.includes('wishlist')) return {
    ...context,
    headline: 'A bigger wishlist',
    accent: `for ${name}`,
    ...perksLed('wishlist', 'special'),
  };
  if (placement === 'insights_weekly') return {
    ...context,
    headline: 'Your weekly',
    accent: 'AI coach',
    sub: 'Turn your patterns into a plan that fits even on busy days.',
    ...perksLed('coach'),
  };
  if (placement === 'membership' || placement === 'plus_ending') return context;
  return {
    ...context, headline: 'Same tasks.', accent: 'More rewards.',
    ...perksLed('gifts', 'flies', 'lilyPad', 'special'),
  };
}

export function prizeName({ reward, item }: Prize): string {
  const amount = reward.amount ?? 1;
  if (reward.type === 'FLIES') {
    if (reward.amountMode === 'random') return `${reward.minAmount ?? 1}–${reward.maxAmount ?? reward.minAmount ?? 1} flies`;
    return amount === 1 ? '1 fly' : `${amount} flies`;
  }
  if (reward.type === 'SHIELD') return amount === 1 ? 'Lily Pad' : `${amount} Lily Pads`;
  if (reward.type === 'RARITY_ITEM') return `${amount} ${reward.rarity} ${amount === 1 ? 'item' : 'items'}`;
  const name = item?.name || (reward.type === 'BOX' ? 'Gift' : reward.type === 'BACKGROUND' ? 'Background' : 'Item');
  return amount > 1 ? `${amount} × ${name}` : name;
}

export function focusedOffer(
  base: PaywallContext, placement: string, focus?: PlusFocus, shopItem?: string, next?: PreviewPrize,
): PaywallContext {
  if (placement === 'season_plus_track' && focus?.kind === 'season') {
    const { ready, reached, tier, name } = focus;
    const count = `${ready} ${ready === 1 ? 'reward' : 'rewards'}`;
    return {
      ...base,
      headline: reached ? `Unlock ${count}` : `Reach tier ${tier}`,
      accent: reached ? 'with Plus' : 'on the Plus track',
      sub: reached
        ? `Collect from ${name} as soon as you upgrade.`
        : ready ? `${count} from earlier tiers will unlock as soon as you upgrade.` : `Finish tasks to climb the ${name} pass.`,
    };
  }
  if (placement === 'leap_leagues' && focus?.kind === 'leap') {
    const { current, landed, target } = focus;
    return {
      ...base, headline: landed ? 'Weekly goal met!' : 'Every week,',
      accent: landed ? 'Unlock your Plus gift' : 'an extra gift',
      sub: !current ? 'Meet the weekly goal in this league with Plus.'
        : landed ? 'You hit your goal. Join Plus to collect this extra gift before the week ends.'
        : target ? `Finish ${target} tasks this week to open both your league gift and your Plus gift.`
        : 'Meet your weekly Leap goal with Plus to earn this gift.',
    };
  }
  if (placement === 'shop_plus_sale' && focus?.kind === 'room') {
    return {
      ...base, headline: focus.name, accent: 'Today’s furniture deal',
      sub: 'Get today’s lower price with Plus. Buy this piece with flies in the shop.',
    };
  }
  if (placement === 'shop_plus_slot' && focus?.kind === 'room') {
    return {
      ...base, headline: focus.name, accent: 'in your room',
      sub: 'Plus opens this Special pick. Buy it with flies in the shop.',
    };
  }
  if (shopItem && (placement === 'shop_plus_slot' || placement === 'shop_plus_sale')) {
    return {
      ...base, headline: shopItem, accent: placement === 'shop_plus_sale' ? 'on sale' : 'for your frog',
      sub: placement === 'shop_plus_sale' ? 'Use Plus to buy this look with flies at the sale price.'
        : 'Buy this look with flies once you unlock Plus.',
    };
  }
  if (placement === 'settings_menu' && next) {
    const waiting = seasonStops(next).ready.length;
    const { perks, benefits } = perksLed('season', 'gifts', 'flies', 'lilyPad');
    return {
      ...base,
      perks,
      benefits: [{
        icon: 'wardrobe', id: 'season',
        title: next.reached ? `Claim ${prizeName(next)} with Plus` : `Earn ${prizeName(next)} at tier ${next.tier}`,
        body: waiting > 1 ? `${waiting} prizes are waiting in ${next.season}. Collect them all.`
          : next.reached ? `You reached tier ${next.tier} in ${next.season}.` : `Finish tasks on the ${next.season} Plus track.`,
      }, ...benefits.slice(1)],
    };
  }
  return base;
}

export type TrialPeriod = { unit: 'D' | 'W' | 'M' | 'Y'; count: number };

/** Store periods are calendar units; never turn a month into a made-up day count. */
export function parseTrialPeriod(period: string | null | undefined, cycles = 1): TrialPeriod | null {
  const match = period?.match(/^P(\d+)([DWMY])$/);
  if (!match || !Number.isFinite(cycles) || cycles < 1) return null;
  const count = Number(match[1]) * cycles;
  if (!count) return null;
  return { unit: match[2] as TrialPeriod['unit'], count };
}

export function formatTrialPeriod(trial: TrialPeriod | null): string | null {
  if (!trial) return null;
  const unit = { D: 'day', W: 'week', M: 'month', Y: 'year' }[trial.unit];
  return `${trial.count} ${unit}${trial.count === 1 ? '' : 's'}`;
}

export function trialDays(trial: TrialPeriod | null | undefined): number | null {
  if (!trial) return null;
  if (trial.unit === 'D') return trial.count;
  if (trial.unit === 'W') return trial.count * 7;
  return null;
}

export function trialEndsAt(trial: TrialPeriod, from: Date): Date {
  const end = new Date(from);
  if (trial.unit === 'D') end.setDate(end.getDate() + trial.count);
  else if (trial.unit === 'W') end.setDate(end.getDate() + trial.count * 7);
  else if (trial.unit === 'M') end.setMonth(end.getMonth() + trial.count);
  else end.setFullYear(end.getFullYear() + trial.count);
  return end;
}
