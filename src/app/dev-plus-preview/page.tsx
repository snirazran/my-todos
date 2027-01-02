'use client';
import { useEffect, useState } from 'react';
import { MeetCompanion } from '@/components/ui/companion/MeetCompanion';
import { useCompanionMeeting } from '@/lib/companion/meeting';
import { PlusUpgradeModal } from '@/components/ui/PlusUpgradeModal';
import { PlusPreviewIntro } from '@/components/ui/PlusPreview';
import { PlusMembershipSheet } from '@/components/ui/PlusMembershipSheet';
import { PlusWelcomeCelebration } from '@/components/ui/PlusWelcome';
import { presentRewardHaul } from '@/components/ui/questRewardReveal';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import type { EarnedOutfit, PlusFocus, Prize } from '@/lib/plus/rewards';
import type { SeasonOffer } from '@/lib/plus/seasonOffer';
import { CATALOG, byId, sortByRarity } from '@/lib/skins/catalog';
import type { PlusPreviewPayload } from '@/hooks/usePlusPreview';
import type { EarnedPrize, PlusStory } from '@/lib/plus/story';
import type { PlusStatus } from '@/lib/plusStatus';
import { dailyStickers } from '@/lib/friends/gifts';
import { DEFAULT_ROOM_LOOK } from '@/lib/room/catalog';

const PLACEMENTS = [
  'settings_menu',
  'insights_weekly',
  'friend_stickers',
  'friend_plus',
  'first_gift',
  'season_plus_track',
  'season_new_user',
  'season_locked_tier',
  'shop_plus_slot',
  'shop_plus_sale',
  'room_shop',
  'leap_leagues',
  'streak_rescue',
  'wardrobe_looks',
  'wishlist_slots',
  'shop_reroll',
  'trade_reroll',
  'gift_double',
  'quest_reward_double',
  'quick_add_tag_limit',
  'plus_preview_ended',
  'plus_preview_active',
];

const gift = (id: 'gift_box_rare' | 'gift_box_legendary', name: string): Prize => ({
  reward: { type: 'BOX', itemId: id, amount: 1 }, item: { ...byId[id], name, slot: 'container' },
});
const outfit = (name: string, slot: 'hat' | 'body' | 'hand_item', riveIndex: number): Prize => ({
  reward: { type: 'ITEM', itemId: name, amount: 1 }, item: { name, slot, riveIndex },
});
const flies = (amount: number): Prize => ({ reward: { type: 'FLIES', amount } });
const tiers = [
  { tier: 1, free: [flies(2)], plus: [outfit('Wizard Hat', 'hat', 2)] },
  { tier: 2, free: [gift('gift_box_rare', 'Moonglow Pack')], plus: [gift('gift_box_rare', 'Moonglow Pack')] },
  { tier: 3, free: [flies(3)], plus: [outfit('Aurora Staff', 'hand_item', 44)] },
  { tier: 4, free: [flies(2)], plus: [gift('gift_box_rare', 'Moonglow Pack')] },
  { tier: 5, free: [flies(5)], plus: [outfit('Cozy Scarf', 'body', 13)] },
  { tier: 6, free: [flies(2)], plus: [gift('gift_box_rare', 'Moonglow Pack')] },
  { tier: 7, free: [flies(3)], plus: [outfit('Aurora Crown', 'hat', 44)] },
];

const seasonAt = (tier: number, currentTier: number): PlusFocus => {
  const { free, plus } = tiers[tier - 1];
  return {
    kind: 'season', name: 'Starry Night', tier, reached: tier <= currentTier, ready: currentTier, prizes: plus,
    track: { currentTier, tiers, free, plus },
  };
};
const season = seasonAt(1, 4);

const SAMPLE_FOCUS: Record<string, PlusFocus> = {
  settings_menu: season,
  friend_stickers: { kind: 'stickers', stickers: dailyStickers().stickers.filter((s) => s.plus) },
  season_plus_track: season,
  season_new_user: seasonAt(1, 0),
  season_locked_tier: seasonAt(7, 4),
  room_shop: {
    kind: 'room', name: 'Seashell Bed', spot: 'bed', night: false, look: { ...DEFAULT_ROOM_LOOK, bed: { theme: 'seashell-cove' } },
  },
  leap_leagues: {
    kind: 'leap', league: 'Lily Garden', current: true, landed: true, target: 20, days: 3,
    prizes: [gift('gift_box_legendary', 'Sunburst Pack'), gift('gift_box_rare', 'Moonglow Pack'), flies(4)],
  },
};

const DAY = 86_400_000;
const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();

function mockStatus(kind: 'trial' | 'active' | 'preview'): PlusStatus {
  if (kind === 'preview') {
    return {
      isPremium: true,
      premiumUntil: at(2),
      source: 'gift',
      subscription: null,
      earned: { flies: 180, rareItems: 1 },
      preview: { phase: 'active', startedAt: at(-1), endsAt: at(2), offerUntil: null, offer: true },
    };
  }
  return {
    isPremium: true,
    premiumUntil: at(kind === 'trial' ? 6 : 200),
    source: 'subscription',
    subscription: {
      plan: 'yearly',
      store: 'app_store',
      periodType: kind === 'trial' ? 'trial' : 'normal',
      expiresAt: at(kind === 'trial' ? 6 : 200),
      startedAt: at(kind === 'trial' ? -1 : -165),
      willRenew: true,
      billingIssue: false,
      managementUrl: null,
      productId: 'io.frog.tasks.plus.yearly',
    },
    earned: kind === 'trial' ? { flies: 240, rareItems: 2 } : { flies: 5120, rareItems: 14 },
  };
}

const EARNED: EarnedPrize[] = [
  { id: 'crown', name: 'Aurora Crown', slot: 'hat', riveIndex: 44, rarity: 'legendary' },
  { id: 'staff', name: 'Aurora Staff', slot: 'hand_item', riveIndex: 44, rarity: 'epic' },
  { id: 'scarf', name: 'Cozy Scarf', slot: 'body', riveIndex: 13, rarity: 'rare' },
  { id: 'pan', name: 'Frying Pan', slot: 'hand_item', riveIndex: 13, rarity: 'uncommon' },
];
const STORIES: Record<'full' | 'little' | 'empty', PlusStory> = {
  full: {
    days: 3, goals: 14, flies: 48, prizeCount: 4, prizes: EARNED, saved: 12,
    uses: [{ source: 'quests', times: 9, flies: 31 }, { source: 'packs', times: 3, flies: 0 }, { source: 'friends', times: 2, flies: 8 }],
  },
  little: { days: 3, goals: 2, flies: 3, prizeCount: 1, prizes: EARNED.slice(2, 3), saved: 0, uses: [{ source: 'quests', times: 1, flies: 3 }] },
  empty: { days: 3, goals: 0, flies: 0, prizeCount: 0, prizes: [], saved: 0, uses: [] },
};

function samplePreview(ended: boolean, empty: boolean, story: PlusStory | null = null): PlusPreviewPayload {
  return {
    preview: {
      phase: ended ? 'offer' : 'active', startedAt: at(ended ? -3 : -1),
      endsAt: at(ended ? 0 : 2), offerUntil: ended ? at(2) : null, offer: true,
    },
    earned: empty ? { flies: 0, rareItems: 0 } : {
      flies: ended ? 48 : 16,
      rareItems: ended ? 2 : 1,
      outfits: ([
        { id: 'crown', name: 'Aurora Crown', slot: 'hat', riveIndex: 44 },
        { id: 'staff', name: 'Aurora Staff', slot: 'hand_item', riveIndex: 44 },
      ] satisfies EarnedOutfit[]).slice(0, ended ? 2 : 1),
    },
    story,
    seasonSet: { name: 'Starry Night', have: 2, total: 5 },
    nextPrize: {
      season: 'Starry Night', tier: 6, reached: false,
      reward: { type: 'ITEM', itemId: 'wizard' },
      item: { name: 'Wizard Hat', slot: 'hat', riveIndex: 2 },
    },
  };
}

const OUTFITS = sortByRarity(CATALOG.filter(({ slot }) => slot !== 'container')).reverse();
const GIFTS = ['gift_box_legendary', 'gift_box_rare', 'gift_box_rare', 'gift_box_1'];

const SEASON: SeasonOffer = {
  id: 'sample', kind: 'active', name: 'Starry Night', count: 13,
  prizes: [...OUTFITS.slice(0, 3), byId.gift_box_legendary, byId.gift_box_rare].map((item) => ({
    reward: { type: item.slot === 'container' ? 'BOX' : 'ITEM', itemId: item.id, amount: 1 }, item,
  })),
};

function sampleClaim(outfits: number, gifts: number) {
  const items = OUTFITS.slice(0, outfits).map(({ id }) => id);
  const boxes = GIFTS.slice(0, gifts);
  return {
    rewardSummary: { fliesGranted: 640, flyBalanceAfter: 1880, grantedItemIds: [...items, ...boxes], shieldsGranted: 2 },
    plusSummary: { fliesGranted: 400, grantedItemIds: [...items.filter((_, i) => i % 2 === 0), ...boxes.slice(0, 2)] },
    rewardCatalog: byId,
  };
}

export default function PlusPreview() {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<PlusPreviewPayload>();
  const showPreview = (kind: 'full' | 'little' | 'empty', ended = true) => {
    setPlacement(ended ? 'plus_preview_ended' : 'plus_preview_active');
    setSnapshot(samplePreview(ended, kind === 'empty', STORIES[kind]));
    setOpen(true);
  };
  const [sampleSeason] = useState<PlusPreviewPayload>(() => ({
    ...samplePreview(false, true),
    nextPrize: { ...tiers[0].plus[0], season: 'Starry Night', tier: 1, reached: true, track: { currentTier: 4, tiers, free: tiers[0].free, plus: tiers[0].plus } },
    preview: { phase: 'closed', startedAt: at(-9), endsAt: at(-6), offerUntil: null, offer: false },
  }));
  const [intro, setIntro] = useState(false);
  const asked = useCompanionMeeting((s) => s.asked);
  useEffect(() => { useCompanionMeeting.setState({ owed: true, ready: true }); }, []);
  const [membership, setMembership] = useState<PlusStatus | null>(null);
  const [welcome, setWelcome] = useState<PlusStatus | null>(null);
  const [season, setSeason] = useState<SeasonOffer | null>(null);
  const showWelcome = (kind: 'trial' | 'active', offer: SeasonOffer | null = null) => {
    setSeason(offer);
    setWelcome(mockStatus(kind));
  };
  const showHaul = (outfits: number, gifts: number) =>
    presentRewardHaul(sampleClaim(outfits, gifts), { title: SEASON.name, isPremium: true });
  const [wearing, setWearing] = useState(false);
  const [placement, setPlacement] = useState(PLACEMENTS[0]);
  const [endsAt] = useState(() => at(3));
  const openMembership = (kind: 'trial' | 'active' | 'preview') => setMembership(mockStatus(kind));
  return (
    <main className="relative z-10 flex flex-wrap items-center gap-3 p-10">
      <section className="flex w-full flex-wrap gap-2 text-sm font-bold">
        <h1 className="w-full text-lg">3 days of Plus · Sample data</h1>
        <button className="rounded-xl bg-muted p-3" id="dev-open-intro" onClick={() => setIntro(true)}>Day 1 · Gift</button>
        <button className="rounded-xl bg-muted p-3" id="dev-preview-active" onClick={() => showPreview('full', false)}>Day 2 · Progress</button>
        <button className="rounded-xl bg-muted p-3" id="dev-preview-ended" onClick={() => showPreview('full')}>Day 4 · Recap</button>
        <button className="rounded-xl bg-muted p-3" id="dev-preview-empty" onClick={() => showPreview('empty')}>No bonuses</button>
        <button className="rounded-xl bg-muted p-3" id="dev-preview-little" onClick={() => showPreview('little')}>Few bonuses</button>
        <button className="rounded-xl bg-muted p-3" id="dev-trial-ended" onClick={() => {
          setPlacement('plus_trial_ended');
          setSnapshot({ ...samplePreview(true, false, { ...STORIES.full, days: 7, flies: 1240, prizeCount: 9 }), preview: { phase: 'none', startedAt: null, endsAt: null, offerUntil: null, offer: false } });
          setOpen(true);
        }}>7-day trial ended</button>
      </section>
      <select aria-label="Placement" value={placement} onChange={(e) => setPlacement(e.target.value)}>
        {PLACEMENTS.map((p) => <option key={p}>{p}</option>)}
      </select>
      <label className="flex items-center gap-1.5 text-sm">
        <input type="checkbox" checked={wearing} onChange={(e) => setWearing(e.target.checked)} /> wearing an item
      </label>
      <button id="dev-open-paywall" onClick={() => setOpen(true)}>Preview Plus</button>
      <button id="dev-open-trial" onClick={() => openMembership('trial')}>Membership: trial</button>
      <button id="dev-open-active" onClick={() => openMembership('active')}>Membership: member</button>
      <button id="dev-open-preview" onClick={() => openMembership('preview')}>Membership: preview</button>
      <button id="dev-open-welcome" onClick={() => showWelcome('trial')}>Welcome: trial</button>
      <button id="dev-open-welcome-paid" onClick={() => showWelcome('active')}>Welcome: member</button>
      <button id="dev-open-welcome-season" onClick={() => showWelcome('active', SEASON)}>Welcome: season</button>
      <button id="dev-open-welcome-season-trial" onClick={() => showWelcome('trial', SEASON)}>Welcome: season trial</button>
      <button id="dev-open-haul" onClick={() => showHaul(7, 4)}>Haul</button>
      <button id="dev-open-haul-small" onClick={() => showHaul(2, 0)}>Haul: small</button>
      <button id="dev-open-haul-big" onClick={() => showHaul(18, 4)}>Haul: big</button>
      <div id="dev-buttons" className="flex w-full max-w-sm flex-col gap-5 pt-6">
        <PlusButton title="Try Frogress Plus" sub="2× rewards, every Special item" />
        <PlusButton title="Open it with Plus" />
        <PlusButton shape="small" title="Unlock with Plus" className="self-start" />
        <PlusButton shape="tile" title="12 looks with Plus" className="w-24" />
      </div>
      <PlusUpgradeModal
        open={open}
        onClose={() => { setOpen(false); setSnapshot(undefined); }}
        previewSnapshot={snapshot ?? sampleSeason}
        placement={placement === 'room_shop' ? 'shop_plus_slot' : placement.startsWith('season_') ? 'season_plus_track' : placement}
        focus={wearing ? undefined : SAMPLE_FOCUS[placement]}
        frogName="Pebble"
        previewItem={wearing ? { slot: 'hat', riveIndex: 44, name: 'Aurora Crown', price: 480, salePrice: 240 } : null}
      />
      <PlusPreviewIntro frogName="Pebble" open={intro} endsAt={endsAt} onClose={() => setIntro(false)} />
      <MeetCompanion open={asked} rename={false} straight onClose={() => useCompanionMeeting.setState({ asked: false })} />
      <PlusMembershipSheet open={!!membership} previewStatus={membership} onClose={() => setMembership(null)} />
      <PlusWelcomeCelebration open={!!welcome} status={welcome} season={season} onDone={() => setWelcome(null)} />
    </main>
  );
}
