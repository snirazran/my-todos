'use client';

import React, { useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import type { Sticker } from '@/lib/friends/gifts';
import { Icon, type IconName } from '@/components/ui/Icon';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { StarterFrogFrame } from '@/components/ui/StarterFrogFrame';
import { STARTER_SKINS } from '@/lib/skins/starterSkins';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { tricks } from '@/components/ui/companion/tricks';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import type { PlusPreviewPayload } from '@/hooks/usePlusPreview';
import { playEquip, playPop } from '@/lib/catchSounds';
import { hapticSelect } from '@/lib/haptics';
import type { WorldSource, WorldWatch } from '@/lib/plus/worldLog';
import { PLUS_PERKS, prizeName, type PaywallContext, type PlusBenefit } from '@/lib/plusPaywall';
import { seasonStops, type PlusFocus, type PreviewPrize } from '@/lib/plus/rewards';
import { BuddyFly, GoldenBuddy } from './GoldenBuddy';
import { LilyPadArt } from './PondArt';
import { PreviewStory, PreviewWardrobe } from './PreviewStory';
import { BuddyIcon } from './PrizeArt';
import { CoachWorld } from './worlds/CoachWorld';
import { FinaleWorld } from './worlds/FinaleWorld';
import { FireflyWorld } from './worlds/FireflyWorld';
import { LeapWorld } from './worlds/LeapWorld';
import { LooksWorld } from './worlds/LooksWorld';
import { OfferWorld, type Offer } from './worlds/OfferWorld';
import { PackWorld } from './worlds/PackWorld';
import { QuestWorld } from './worlds/QuestWorld';
import { RecapWorld } from './worlds/RecapWorld';
import { RoomWorld } from './worlds/RoomWorld';
import { SeasonWorld } from './worlds/SeasonWorld';
import { SpinWorld } from './worlds/SpinWorld';
import { StickerWorld } from './worlds/StickerWorld';
import { StreakWorld } from './worlds/StreakWorld';
import { WallWorld } from './worlds/WallWorld';
import { WorldTouch } from './worlds/World';
import styles from './PlusPlayground.module.css';

type Scene = 'companion' | 'gifts' | 'quests' | 'rest' | 'season' | 'feature' | 'finale';

export type DemoState = {
  scene: Scene | null;
  round: number;
  rewardIndex?: number;
  via?: WorldSource;
  done?: Scene[];
};

export const EMPTY_DEMO: DemoState = { scene: null, round: 0 };

const scenes: Array<{ id: Scene; label: string; icon: IconName | 'buddy' }> = [
  { id: 'companion', label: 'Buddy', icon: 'buddy' },
  { id: 'gifts', label: 'Packs', icon: 'closetPacks' },
  { id: 'quests', label: 'Quests', icon: 'quests' },
  { id: 'rest', label: 'Days off', icon: 'dayOff' },
];

type Moment = 'looks' | 'wishlist' | 'special' | 'tags' | 'offer' | 'sale' | 'refresh' | 'trade' | 'leap' | 'room' | 'stickers' | 'coach';

const benefitMoments: Partial<Record<NonNullable<PlusBenefit['id']>, Moment>> = {
  looks: 'looks', wishlist: 'wishlist', tags: 'tags', special: 'special', sale: 'special',
  shopRefresh: 'refresh', tradeReroll: 'trade', league: 'leap', coach: 'coach',
};
const sceneNames: Record<Exclude<Scene, 'feature'>, string> = {
  companion: 'firefly', gifts: 'packs', quests: 'quests', rest: 'days_off', season: 'season', finale: 'finale',
};
const momentNames: Record<Moment | 'firefly', string> = {
  firefly: 'firefly', looks: 'looks', wishlist: 'wishlist', tags: 'tags', special: 'specials', offer: 'locked_item', sale: 'sale',
  refresh: 'shop_refresh', trade: 'trade_reroll', leap: 'leap', room: 'room', stickers: 'stickers', coach: 'coach',
};
const giftPlacements = ['first_gift', 'gift_double'];
const questPlacements = ['quest_reward_double', 'streak_commitment_double', 'reward_double', 'daily_fly_limit'];

function PlusPad() {
  return (
    <>
      <svg className={styles.wakes} viewBox="0 0 440 255" fill="none" stroke="#d9fff0" strokeWidth="4" strokeLinecap="round" aria-hidden>
        <path d="M58 176C84 212 300 222 372 196" opacity=".55" />
        <path d="M14 122h38M392 214h34M20 226h26M384 104h40" opacity=".34" />
      </svg>
      <LilyPadArt className={styles.padArt} />
    </>
  );
}

export function PlanPond({ look, sticker, membership }: { look: FrogStampIndices; sticker?: Sticker; membership?: boolean }) {
  return (
    <div className={`${styles.play} ${styles.planPond}`} data-membership={membership} aria-hidden>
      <div className={styles.actors}>
        <PlusPad />
        <div className={styles.pet} data-hat={look.hat || undefined}>
          <FrogSnapshot indices={look} width="100%" height="100%" visualOffsetY={0} />
          {!sticker && <span className={styles.companion}><BuddyFly /></span>}
        </div>
        {sticker && <span className={styles.planSticker}><PondSticker id={sticker.id} size={110} tilt={8} /></span>}
      </div>
    </div>
  );
}

export function ThanksPond({ look, frog, trick, playId, onPlay, mystery }: {
  mystery?: boolean;
  look: FrogStampIndices;
  frog: React.RefObject<FrogHandle | null>;
  trick: number | null;
  playId: number;
  onPlay: () => void;
}) {
  const frozen = !!useReducedMotion();
  return (
    <div className={styles.thanksPond}>
      <div className={styles.actors} data-loop={(trick !== null && tricks[trick].emote === 'flip') || undefined}>
        <PlusPad />
        <Pet look={look} frog={frog} frozen={frozen} />
        <GoldenBuddy mystery={mystery} trick={trick === null ? undefined : tricks[trick]} playId={playId} onPlay={onPlay} />
      </div>
    </div>
  );
}

function Pet({ look, frog, frozen }: {
  look: FrogStampIndices;
  frog: React.RefObject<FrogHandle | null>;
  frozen: boolean;
}) {
  const src = !look.hat && !look.body && !look.hand_item
    ? STARTER_SKINS.find(skin => skin.riveIndex === (look.skin ?? 0))?.image : undefined;
  const frame = src ? <StarterFrogFrame src={src} /> : (
    <div className="absolute inset-0">
      <FrogSnapshot indices={look} width="100%" height="100%" visualOffsetY={0} />
    </div>
  );
  return (
    <div className={styles.pet} data-hat={look.hat || undefined} aria-hidden>
      {frozen ? frame : (
        <Frog ref={frog} indices={look} width="100%" height="100%" visualOffsetY={0} placeholder={frame} mouthOffset="auto" />
      )}
    </div>
  );
}

export function PlusPlayground({
  demo, onChange, look, name, context, focus, offer, seasonPrize, loadingSeason, recap, ended, endDate, loadingRecap, fromPreview, placement, watch,
}: {
  demo: DemoState;
  onChange: (value: DemoState) => void;
  look: FrogStampIndices;
  name?: string;
  context: PaywallContext;
  focus?: PlusFocus;
  offer?: Offer | null;
  seasonPrize?: PreviewPrize;
  loadingSeason: boolean;
  recap?: PlusPreviewPayload;
  ended: boolean;
  endDate?: string;
  loadingRecap?: boolean;
  fromPreview: boolean;
  placement: string;
  watch: WorldWatch;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const frozen = !!useReducedMotion();
  const first = context.benefits[0];
  const season: PreviewPrize | undefined = focus?.kind === 'season' && focus.prizes[0]
    ? { ...focus.prizes[0], season: focus.name, reached: focus.reached, tier: focus.tier, track: focus.track }
    : seasonPrize;
  const pass = React.useMemo(() => season && seasonStops(season), [season]);
  const ready = pass?.ready.length ?? 0;
  const intro = placement === 'plus_preview_intro';
  const seasonTab = !fromPreview && (!!season || loadingSeason || placement === 'season_plus_track');
  const seasonFirst = !fromPreview && placement !== 'settings_menu' && (focus?.kind === 'season' || placement === 'season_plus_track');
  const coach = first?.id === 'coach' && !focus && !seasonFirst && !fromPreview;
  const stickers = focus?.kind === 'stickers' ? focus.stickers : undefined;
  const feature = !seasonFirst && ((!!focus && focus.kind !== 'season') || fromPreview || (placement !== 'settings_menu' && first?.id !== 'gifts' && first?.id !== 'lilyPad'));
  const source = placement.replace(/^(skip_ads|after_ad)_/, '');
  const scene = demo.scene ?? (seasonFirst ? 'season' : feature ? 'feature'
    : first?.id === 'lilyPad' ? 'rest' : giftPlacements.includes(source) ? 'gifts'
    : questPlacements.includes(source) ? 'quests' : 'companion');
  const moment: Moment | undefined = scene !== 'feature' || fromPreview ? undefined
    : stickers ? 'stickers'
    : focus?.kind === 'room' ? 'room'
    : offer && (first?.id === 'special' || first?.id === 'sale') ? first.id === 'sale' ? 'sale' : 'offer'
    : first?.id ? benefitMoments[first.id] : undefined;
  const seasonStop = { id: 'season' as const, icon: 'seasonPass' as const, label: 'Season' };
  const options: typeof scenes = [
    ...(feature ? [{
      id: 'feature' as const,
      icon: stickers ? 'closetAlbum' as const : fromPreview ? 'frogPlus' as const : first?.icon ?? 'frogPlus' as const,
      label: intro ? 'Plus' : stickers ? 'Stickers' : coach ? 'Coach' : first?.id === 'league' ? 'Leap' : fromPreview ? 'Recap' : 'For you',
    }] : []),
    ...(seasonFirst ? [seasonStop] : []),
    ...scenes,
    ...(seasonTab && !seasonFirst ? [seasonStop] : []),
  ];
  const benefitLabels: Record<Scene, string> = {
    feature: intro ? 'Your Plus gift' : stickers ? 'Animated stickers' : coach ? 'Weekly AI coach' : fromPreview ? 'Your recap' : 'For you',
    companion: 'Golden firefly buddy',
    gifts: 'Two prizes per pack',
    quests: 'Double quest flies',
    rest: 'Streak protection',
    season: 'Season rewards',
    finale: 'Everything in Plus',
  };
  const showPreview = scene === 'feature' && fromPreview;
  const outfits = recap?.earned.outfits ?? [];
  const count = outfits.length + Number(!!recap?.nextPrize);
  const rewardIndex = Math.min(demo.rewardIndex ?? 0, Math.max(0, count - 1));
  const pet = name?.trim() || 'your frog';
  const meetBuddy = ended ? 'Meet the firefly' : 'Meet your firefly';
  const featureStory: { title: string; text: string } = {
    looks: { title: `Save ${PLUS_PERKS.looks.plus} looks`, text: `Free keeps ${PLUS_PERKS.looks.free}. Change outfits in one tap.` },
    wishlist: { title: `${PLUS_PERKS.wishlist.plus} wishlist slots`, text: `Free holds ${PLUS_PERKS.wishlist.free} favorites.` },
    tags: { title: `Up to ${PLUS_PERKS.tags.plus} tags`, text: `Free stops at ${PLUS_PERKS.tags.free}.` },
    special: { title: `${PLUS_PERKS.special.plus} Specials every day`, text: `Free opens ${PLUS_PERKS.special.free}. Plus opens the whole shelf.` },
    offer: { title: `${offer?.name ?? 'This look'} for ${pet}`, text: 'Plus opens this Special. Buy it with flies.' },
    sale: { title: `${offer?.name ?? 'This look'} on sale`, text: offer?.price && offer.salePrice
      ? `${offer.salePrice} flies instead of ${offer.price} with Plus.` : 'Plus marks down one pick every day.' },
    refresh: { title: 'Fresh picks, no ads', text: `Refresh your shop ${PLUS_PERKS.shopRefresh.plus} times a day with Plus.` },
    trade: { title: 'Free trade rerolls', text: 'Try again until you love it. No ads.' },
    leap: { title: 'Extra gifts every week', text: 'Reach your weekly goal and Plus adds more.' },
    room: { title: `${context.headline} ${context.accent}`, text: context.sub },
    stickers: { title: 'Stickers that move', text: `Send ${stickers?.length ?? 3} new ones to friends every day.` },
    coach: { title: 'Your weekly AI coach', text: 'It finds your pattern and builds a plan on it.' },
  }[moment ?? 'room'];
  const story = {
    companion: { title: `A golden firefly for ${pet}`, text: 'Only with Plus. Your friends see it too!' },
    gifts: { title: 'Two prizes in every pack', text: 'Free gives one. Plus adds another.' },
    quests: { title: 'Quests pay double', text: 'Every fly you earn comes out as two.' },
    rest: { title: 'Keep your streak', text: 'A free Lily Pad covers one day off a month.' },
    finale: { title: 'Everything in Plus', text: `Same tasks. More for ${pet}.` },
    season: {
      title: !ready ? 'Extra season prizes' : ready === 1 ? 'A prize is waiting' : `${ready} prizes are waiting`,
      text: !season ? 'Finish tasks and collect more with Plus.'
        : ready ? `You already reached Tier\u00a0${pass!.current}. Plus collects ${ready === 1 ? 'it' : 'them all'}.`
        : `${prizeName(season)} waits at Tier ${season.tier}.`,
    },
    feature: featureStory,
  }[scene];
  const journey = options.map(({ id }) => id).filter(id => id !== 'feature' || !fromPreview);
  const done = demo.done ?? [];
  const here = journey.indexOf(scene);
  const upcoming = [...journey.slice(here + 1), ...journey.slice(0, Math.max(0, here))].find(id => !done.includes(id));
  const nextStop = options.find(({ id }) => id === upcoming);

  const place = showPreview ? intro ? 'welcome' : 'recap' : scene === 'feature' ? momentNames[moment ?? 'firefly'] : sceneNames[scene];
  const visit = `${place}-${demo.round}-${showPreview ? rewardIndex : ''}`;
  const via = demo.via ?? 'entry';
  React.useEffect(() => {
    watch.enter(place, via);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit, watch]);

  const select = (id: Scene, source: WorldSource, seen = done) => {
    if (id === scene) return;
    hapticSelect();
    onChange({ ...demo, scene: id, done: seen, via: source });
  };
  const latest = useRef({ demo, onChange });
  React.useEffect(() => { latest.current = { demo, onChange }; });
  const finished = () => {
    const { demo: now, onChange: change } = latest.current;
    const seen = now.done ?? [];
    watch.finish();
    if (!seen.includes(scene)) change({ ...now, scene, done: [...seen, scene] });
  };
  const replay = () => {
    hapticSelect();
    onChange({ ...demo, scene, round: demo.round + 1, via: 'replay' });
  };
  const base = { slot, onDone: finished };
  const world = showPreview ? intro ? <FireflyWorld {...base} look={look} />
      : <RecapWorld {...base} look={look} prize={recap && (outfits[rewardIndex] ? { item: outfits[rewardIndex], mine: true } : recap.nextPrize && { item: recap.nextPrize.item, mine: false })} />
    : scene === 'companion' ? <FireflyWorld {...base} look={look} />
    : scene === 'gifts' ? <PackWorld {...base} />
    : scene === 'quests' ? <QuestWorld {...base} />
    : scene === 'rest' ? <StreakWorld {...base} />
    : scene === 'season' ? season && pass && <SeasonWorld {...base} pass={pass} season={season} />
    : scene === 'finale' ? <FinaleWorld {...base} />
    : moment === 'stickers' ? <StickerWorld {...base} stickers={stickers!} />
    : moment === 'coach' ? <CoachWorld {...base} />
    : moment === 'leap' ? <LeapWorld {...base} prizes={focus?.kind === 'leap' ? focus.prizes : []} />
    : moment === 'looks' ? <LooksWorld {...base} />
    : moment === 'special' || moment === 'wishlist' || moment === 'tags' ? <WallWorld {...base} kind={moment} />
    : moment === 'refresh' || moment === 'trade' ? <SpinWorld {...base} trade={moment === 'trade'} />
    : moment === 'room' && focus?.kind === 'room' ? <RoomWorld {...base} room={focus} />
    : offer ? <OfferWorld {...base} item={offer} look={look} mode={moment === 'sale' ? 'sale' : 'locked'}
        label={moment === 'sale' ? 'The price is sliced and the frog puts it on' : 'The lock breaks and the frog puts it on'} /> : <FireflyWorld {...base} look={look} />;

  return (
    <div className={styles.play} data-scene={scene} data-preview={showPreview || undefined}>
      <section className={styles.page}>
        <WorldTouch.Provider value={watch.touch}>
          {world && <React.Fragment key={`${scene}-${demo.round}-${showPreview ? rewardIndex : ''}`}>{world}</React.Fragment>}
        </WorldTouch.Provider>
        {showPreview ? (
          <PreviewStory intro={intro} ended={ended} pet={pet} endDate={endDate} recap={recap} loading={loadingRecap} />
        ) : (
          <div className={styles.story} aria-live="polite">
            <h2>{story.title}</h2>
            <p>{story.text}</p>
          </div>
        )}
        <div ref={slot} className={styles.slot} />
        <div className={styles.controls}>
          {showPreview && !intro && recap && count > 0 ? (
            <PreviewWardrobe recap={recap} index={rewardIndex} change={index => {
              playEquip();
              onChange({ ...demo, scene, rewardIndex: index, via: 'reward' });
            }} />
          ) : loadingSeason && scene === 'season' ? (
            <span className={styles.sampleAction} role="status">Loading season rewards…</span>
          ) : showPreview ? (
            <button type="button" className={styles.sampleAction} onClick={() => { playPop(2); select('companion', 'next'); }}>
              {meetBuddy}<ArrowRight size={19} strokeWidth={2.6} aria-hidden />
            </button>
          ) : (
            <>
              <button type="button" className={styles.replay} aria-label="Play it again" onClick={replay}>
                <RotateCcw size={20} strokeWidth={2.6} aria-hidden />
              </button>
              <button type="button" className={styles.next} onClick={() => scene === 'finale' ? select(journey[0], 'next', []) : select(upcoming ?? 'finale', 'next', done.includes(scene) ? done : [...done, scene])}>
                {scene === 'finale' ? 'Start again' : nextStop ? <>Next: {nextStop.label}</> : 'See it all together'}
                <ArrowRight size={19} strokeWidth={2.8} aria-hidden />
              </button>
            </>
          )}
        </div>
      </section>
      <nav aria-label="Explore Plus" className={styles.switcher}
        data-tabs={options.length >= 5 ? Math.min(options.length, 6) : undefined}>
        {options.map(({ id, icon, label }) => (
          <button key={id} type="button" aria-pressed={id === scene} onClick={() => select(id, 'tab')}>
            {id === scene && <motion.span layoutId={frozen ? undefined : 'selected-plus-scene'}
              className={styles.selection} transition={{ duration: 0.18, ease: 'easeOut' }} />}
            {icon === 'buddy' ? <BuddyIcon size={34} /> : <Icon name={icon} size={32} />}
            <span className={styles.shortLabel}>{label}</span>
            <span className={styles.fullLabel}>{benefitLabels[id]}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
