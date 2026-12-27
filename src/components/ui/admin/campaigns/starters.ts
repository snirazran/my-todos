import {
  createElement,
  type CampaignElement,
  type ElementType,
} from '@/lib/campaigns/types';
import type { CampaignRow } from './types';

export type CampaignStarter = {
  key: string;
  label: string;
  description: string;
  build: (base: CampaignRow) => CampaignRow;
};

type Layout = [ElementType, Partial<CampaignElement>][];

const elementsFrom = (layout: Layout) =>
  layout.map(([type, partial], index) => ({ ...createElement(type, index), ...partial }));

const eyebrow = (text: string, color: string): [ElementType, Partial<CampaignElement>] => [
  'text',
  { label: 'Eyebrow', text, y: 11, h: 6, fontSize: 3.6, letterSpacing: 0.12, uppercase: true, color },
];

const headline = (text: string, y = 18): [ElementType, Partial<CampaignElement>] => [
  'text',
  { label: 'Headline', text, x: 8, w: 84, y, h: 16, fontSize: 8 },
];

const body = (text: string, y: number): [ElementType, Partial<CampaignElement>] => [
  'text',
  { label: 'Body', text, x: 10, w: 80, y, h: 12, fontSize: 4.2, fontWeight: 700, color: 'rgba(255,255,255,0.82)' },
];

const close: [ElementType, Partial<CampaignElement>] = ['close', {}];

const later = (text: string): [ElementType, Partial<CampaignElement>] => [
  'text_button',
  { label: 'Not now', text, y: 88, h: 8, color: 'rgba(255,255,255,0.7)' },
];

const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

function bundleStarter(choice: boolean): CampaignStarter {
  return {
    key: choice ? 'choice' : 'single',
    label: choice ? 'Choose one · 2PO' : 'Single offer · 1PO',
    description: choice ? 'Compare two bundles side by side. The buyer picks one.' : 'One bundle with flies, a cosmetic and a personal timer.',
    build: (base) => ({
      ...base,
      name: choice ? 'Choose one' : 'Starter offer',
      tier: 'timed_offer',
      offer: { layout: choice ? 'choice' : 'single', customArtwork: true, recommended: choice ? 1 : -1 },
      copy: { ...base.copy, headline: choice ? 'Choose your bundle' : 'Starter bundle' },
      caps: { ...base.caps, perUser: 0, perDay: 1, cooldownHours: 12, suppressAfterDismissals: 0 },
      canvas: {
        ...base.canvas,
        elements: elementsFrom([
          close,
          ['timer', { timerMinutes: 2880, timerMode: 'per_user', timerExpiry: 'close', text: 'Ends in {time}', x: 12, w: 76, y: 58, h: 8, fontSize: 4, background: '#193d2d', radius: 12 }],
          ['button', { label: choice ? 'Left bundle' : 'Bundle', text: '{price}', action: 'buy_product', x: choice ? 4 : 12, w: choice ? 44 : 76 }],
          ...(choice ? [['button', { label: 'Right bundle', text: '{price}', action: 'buy_product', x: 52, w: 44 }]] as Layout : []),
        ]),
      },
    }),
  };
}

export const CAMPAIGN_STARTERS: CampaignStarter[] = [
  bundleStarter(false),
  bundleStarter(true),
  {
    key: 'rating', label: 'Native rating request',
    description: 'The store’s own rating dialog, right after a good moment you choose.',
    build: (base) => ({
      ...base, name: 'Rating request', triggers: [{ event: 'streak_milestone', minStreak: 7 }],
      targeting: { ...base.targeting, platform: 'native' },
      caps: { ...base.caps, nativeReview: true, perUser: 1 },
    }),
  },
  {
    key: 'sale',
    label: 'Sale',
    description: 'A discounted product with its old price struck out and a real end date.',
    build: (base) => ({
      ...base,
      name: 'Sale',
      tier: 'timed_offer',
      endAt: daysFromNow(7),
      caps: { ...base.caps, perUser: 3, perDay: 1, cooldownHours: 24 },
      canvas: {
        ...base.canvas,
        fill: '#1f4a2a',
        corner: 7,
        elements: elementsFrom([
          close,
          eyebrow('Limited-time sale', '#b9f5a8'),
          headline("{frog}'s fly sale"),
          ['discount', { label: 'Was price', x: 30, w: 40, y: 40, h: 7, color: 'rgba(255,255,255,0.65)' }],
          ['text', { label: 'Price', text: '{price}', y: 47, h: 12, fontSize: 11 }],
          ['timer', { label: 'Countdown', timerMode: 'schedule', text: 'Ends in {time}', y: 61, h: 7, fontSize: 4, color: '#b9f5a8' }],
          ['button', { label: 'Buy', text: 'Get it for {price}', action: 'buy_product', productId: '', x: 12, w: 76, y: 72, h: 11 }],
          later('Not now'),
        ]),
      },
    }),
  },
  {
    key: 'bundle',
    label: 'Bundle',
    description: 'Several things for one price — flies, items, a background — paid with real money.',
    build: (base) => ({
      ...base,
      name: 'Bundle',
      tier: 'timed_offer',
      caps: { ...base.caps, perUser: 3, perDay: 1, cooldownHours: 48 },
      canvas: {
        ...base.canvas,
        fill: '#21364f',
        corner: 7,
        elements: elementsFrom([
          close,
          eyebrow('Bundle', '#a8d8ff'),
          headline('The Pond Starter Pack'),
          body('Flies, a hat and a fresh pond — all in one go.', 36),
          ['text', { label: 'Price', text: '{price}', y: 52, h: 12, fontSize: 11 }],
          ['button', { label: 'Buy', text: 'Get the bundle', action: 'buy_product', productId: '', x: 12, w: 76, y: 72, h: 11, background: '#2f7fd1' }],
          later('Maybe later'),
        ]),
      },
    }),
  },
  {
    key: 'plus',
    label: 'Plus offer',
    description: 'The real Plus subscription at its introductory price, with the renewal price spelled out.',
    build: (base) => ({
      ...base,
      name: 'Plus offer',
      tier: 'timed_offer',
      targeting: { ...base.targeting, plus: 'not_plus' },
      caps: { ...base.caps, perUser: 2, perDay: 1, cooldownHours: 72 },
      canvas: {
        ...base.canvas,
        fill: '#2a2210',
        corner: 7,
        elements: elementsFrom([
          close,
          eyebrow('Frogress Plus', '#ffd66b'),
          headline('{save} off your first {period}'),
          ['discount', { label: 'Regular price', x: 30, w: 40, y: 38, h: 7, color: 'rgba(255,255,255,0.6)' }],
          ['text', { label: 'Price', text: '{price}', y: 45, h: 12, fontSize: 11, color: '#ffd66b' }],
          body('Then {regular_price} a {period}. Cancel anytime.', 58),
          ['button', { label: 'Subscribe', text: 'Start Plus', action: 'buy_product', productId: '', x: 12, w: 76, y: 72, h: 11, background: '#d89b16' }],
          later('Not now'),
        ]),
      },
    }),
  },
  {
    key: 'announcement',
    label: 'Announcement',
    description: 'News about the app — a feature, a season, a change — with one button to see it.',
    build: (base) => ({
      ...base,
      name: 'Announcement',
      tier: 'announcement',
      caps: { ...base.caps, perUser: 1, perDay: 1 },
      canvas: {
        ...base.canvas,
        fill: '#1f4a2a',
        corner: 7,
        elements: elementsFrom([
          close,
          eyebrow('New', '#b9f5a8'),
          headline('Something new in the pond', 20),
          body("Say what changed and why {frog} will like it.", 40),
          ['button', { label: 'See it', text: 'Take a look', action: 'navigate', path: '', x: 12, w: 76, y: 72, h: 11 }],
          later('Later'),
        ]),
      },
    }),
  },
  {
    key: 'nudge',
    label: 'Action nudge',
    description: 'A small banner asking for one thing, without blocking the screen.',
    build: (base) => ({
      ...base,
      name: 'Action nudge',
      template: 'nudge-banner',
      tier: 'nudge',
      copy: {
        ...base.copy,
        headline: '{frog} has an idea',
        body: 'Pick one task and finish it today.',
        ctaLabel: "Let's go",
      },
      cta: { action: 'navigate', path: '/' },
    }),
  },
];
