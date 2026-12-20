import type { IconName } from '@/components/ui/Icon';
import { SAVED_LOOKS_FREE, SAVED_LOOKS_PLUS } from '@/lib/skins/looks';
import { FREE_TAG_LIMIT, PREMIUM_TAG_LIMIT } from '@/lib/tags/limits';
import { DEFAULT_SHOP_SALES } from '@/lib/skins/shopSales';
import type { PlusFocus, PreviewPrize, Prize } from '@/lib/plus/rewards';
import { PLUS_PREVIEW_DAYS } from '@/lib/plus/preview';

export type PlusBenefit = { icon: IconName; title: string; body: string };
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

export function trialReminderPush(when: string, renewDate: string) {
  return {
    title: `Your free trial ends ${when}`,
    body: `As promised, a heads-up: Plus renews on ${renewDate}. Staying? Do nothing. Leaving? Cancel before then in Settings → Frogress Plus.`,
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

function perksLed(...lead: PerkId[]): PlusPerk[] {
  const ids = [...lead, ...CORE.filter((id) => lead.indexOf(id) < 0)].slice(0, 4);
  return ids.map((id) => PLUS_PERKS[id]);
}

export function getPlusContext(placement: string, frogName?: string): PaywallContext {
  const base = placement.replace(/^(skip_ads|after_ad)_/, '');
  if (base !== placement) return getPlusContext(base, frogName);
  const name = frogName?.trim() || 'your frog';
  const context: PaywallContext = {
    headline: `Spoil ${name}.`,
    accent: 'Twice the goodies.',
    sub: 'Double quest flies, two prizes per gift and more Special shop picks.',
    benefits: [],
    perks: perksLed(),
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
  if (placement === 'first_gift') return {
    ...context,
    headline: 'Loved that gift?',
    accent: 'Get two prizes every time.',
    sub: `Two prizes in every gift, double flies and every Special outfit for ${name}.`,
    perks: perksLed('gifts'),
  };
  if (placement === 'wardrobe_looks') return {
    ...context,
    headline: 'A look for every mood.',
    accent: 'Keep your favorites.',
    sub: 'More room for the outfits you’ve made your own.',
    perks: perksLed('looks', 'special'),
  };
  if (placement === 'season_plus_track') return {
    ...context,
    headline: 'Same progress.',
    accent: 'More season rewards.',
    sub: `Open the Plus track for ${name} at the tiers you reach.`,
    perks: perksLed('season'),
  };
  if (placement === 'leap_leagues') return {
    ...context,
    headline: 'Meet your weekly goal',
    accent: 'for an extra gift',
    sub: `A second gift for ${name} every week you hit your goal.`,
    perks: perksLed('league', 'flies', 'lilyPad'),
  };
  if (placement === 'streak_rescue' || placement === 'shield_offer') return {
    ...context,
    headline: 'Life happens.',
    accent: 'Your streak can stay.',
    sub: 'Take a day off. A free Lily Pad every month keeps your streak safe.',
    perks: perksLed('lilyPad'),
  };
  if (placement === 'trade_reroll' || placement === 'shop_reroll') return {
    ...context,
    headline: 'Not quite your style?',
    accent: 'Try something new.',
    sub: placement === 'trade_reroll' ? 'Another chance to find a trade reward you love.' : 'Refresh today’s picks and find your next look.',
    perks: placement === 'trade_reroll' ? perksLed('tradeReroll') : perksLed('shopRefresh', 'special', 'sale'),
  };
  if (placement === 'shop_plus_slot' || placement === 'shop_plus_sale') return {
    ...context,
    headline: placement === 'shop_plus_sale' ? `${DEFAULT_SHOP_SALES.saleDiscountPercent}% off, every day.` : 'Love that look?',
    accent: placement === 'shop_plus_sale' ? 'Only with Plus.' : 'Unlock every Special slot.',
    sub: `All ${SHOP_TOTAL} Special items and a daily sale for ${name}.`,
    perks: placement === 'shop_plus_sale' ? perksLed('sale', 'special') : perksLed('special', 'sale'),
  };
  if (placement.includes('tag_limit')) return {
    ...context,
    headline: 'Room for all your plans.',
    accent: `Up to ${PREMIUM_TAG_LIMIT} tags.`,
    sub: 'Keep your tasks organized as your routine grows.',
    perks: perksLed('tags', 'flies', 'gifts', 'coach'),
  };
  if (placement.includes('wishlist')) return {
    ...context,
    headline: 'So many looks to love.',
    accent: 'Make room for more.',
    sub: 'Keep your next outfit goals close as you get things done.',
    perks: perksLed('wishlist', 'special'),
  };
  if (placement === 'insights_weekly') return {
    ...context,
    headline: 'Know what keeps you going.',
    accent: 'A coach read every week.',
    sub: 'One clear read of your own week, with one thing to try next.',
    perks: perksLed('coach'),
  };
  return context;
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
    const { current, league, landed, target, days } = focus;
    return {
      ...base, headline: landed ? 'Weekly goal met!' : league || 'Weekly Leap',
      accent: landed ? 'Unlock your Plus gift' : 'An extra weekly gift',
      sub: !current ? 'Meet the weekly goal in this league with Plus.'
        : landed ? 'Upgrade to collect this week’s extra gift.'
        : target ? `Complete ${target} habits across ${days} or more days this week with Plus.`
        : 'Meet your weekly Leap goal with Plus to earn this gift.',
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
      ...base, headline: shopItem,
      sub: placement === 'shop_plus_sale' ? 'Use Plus to buy this look with flies at the sale price.'
        : 'Buy this look with flies once you unlock Plus.',
    };
  }
  if (placement === 'settings_menu' && next) {
    return {
      ...base, headline: next.season, accent: 'Season rewards',
      sub: next.reached ? `Tier ${next.tier} reached. Collect this prize with Plus.`
        : `Reach tier ${next.tier} with Plus to collect this prize.`,
      perks: perksLed('season'),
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
