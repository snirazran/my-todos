'use client';

import React, { useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ChevronRight, LayoutGrid, RotateCcw } from 'lucide-react';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import { dailyStickers, type Sticker } from '@/lib/friends/gifts';
import { Icon } from '@/components/ui/Icon';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { StarterFrogFrame } from '@/components/ui/StarterFrogFrame';
import { STARTER_SKINS } from '@/lib/skins/starterSkins';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { tricks } from '@/components/ui/companion/tricks';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import type { PlusPreviewPayload } from '@/hooks/usePlusPreview';
import { playEquip, playPop } from '@/lib/catchSounds';
import { hapticSelect } from '@/lib/haptics';
import { STOPS, type Journey, type Stop } from '@/lib/plus/journey';
import type { WorldSource, WorldWatch } from '@/lib/plus/worldLog';
import { PLUS_PERKS, prizeName, type PaywallContext } from '@/lib/plusPaywall';
import { DEFAULT_SHOP_SALES } from '@/lib/skins/shopSales';
import { seasonStops, type PlusFocus, type PreviewPrize } from '@/lib/plus/rewards';
import { BuddyFly, GoldenBuddy } from './GoldenBuddy';
import { LilyPadArt } from './PondArt';
import { PreviewStory, PreviewWardrobe } from './PreviewStory';
import { BuddyIcon } from './PrizeArt';
import { BonusWorld } from './worlds/BonusWorld';
import { CoachWorld } from './worlds/CoachWorld';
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
import { SAMPLE_SALE } from './worlds/samples';
import { WorldTouch } from './worlds/World';
import styles from './PlusPlayground.module.css';

export type DemoState = {
  stop: Stop | null;
  round: number;
  rewardIndex?: number;
  via?: WorldSource;
  done?: Stop[];
  seen?: Stop[];
  home?: Stop;
};

const TEASERS: Stop[] = ['rest', 'stickers', 'sale', 'leap'];

export const EMPTY_DEMO: DemoState = { stop: null, round: 0 };

export const openBonuses = (demo: DemoState, home: Stop, via: WorldSource): DemoState => ({ ...demo, stop: 'bonus', home, via });

function StopIcon({ stop, size }: { stop: Stop; size: number }) {
  const { icon } = STOPS[stop];
  return icon === 'buddy' ? <BuddyIcon size={size + 2} /> : <Icon name={icon} size={size} />;
}

export function BonusButton({ extras, onClick }: { extras: Stop[]; onClick: () => void }) {
  return (
    <button type="button" className={styles.bonusButton} onClick={onClick}>
      <span className={styles.bonusIcons} aria-hidden>
        {TEASERS.filter((stop) => extras.includes(stop)).slice(0, 3).map((stop) => <span key={stop}><StopIcon stop={stop} size={22} /></span>)}
      </span>
      +{extras.length} more bonuses
      <ChevronRight aria-hidden size={18} strokeWidth={2.8} />
    </button>
  );
}

export function PlusPromise({ journey, className, disabled, onMore }: {
  journey: Journey;
  className: string;
  disabled?: boolean;
  onMore: () => void;
}) {
  return (
    <ul className={className} aria-label="Included with either plan">
      {journey.main.map((stop) => <li key={stop}><StopIcon stop={stop === 'recap' ? 'quests' : stop} size={29} />{STOPS[stop].promise}</li>)}
      <li>
        <button type="button" disabled={disabled} onClick={onMore} aria-label={`See ${journey.extras.length} more bonuses`}>
          <Icon name="frogPlus" size={29} />See {journey.extras.length} more<ChevronRight aria-hidden size={16} strokeWidth={2.75} />
        </button>
      </li>
    </ul>
  );
}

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
  demo, onChange, look, name, context, focus, offer, journey, seasonPrize, loadingSeason, recap, ended, endDate, loadingRecap, fromPreview, placement, watch,
}: {
  demo: DemoState;
  onChange: (value: DemoState) => void;
  look: FrogStampIndices;
  name?: string;
  context: PaywallContext;
  focus?: PlusFocus;
  offer?: Offer | null;
  journey: Journey;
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
  const season: PreviewPrize | undefined = focus?.kind === 'season' && focus.prizes[0]
    ? { ...focus.prizes[0], season: focus.name, reached: focus.reached, tier: focus.tier, track: focus.track }
    : seasonPrize;
  const pass = React.useMemo(() => season && seasonStops(season), [season]);
  const ready = pass?.ready.length ?? 0;
  const intro = placement === 'plus_preview_intro';
  const { main, extras } = journey;
  const stop = demo.stop ?? main[0];
  const shelf = stop === 'bonus';
  const bonus = extras.includes(stop);
  const [todayStickers] = React.useState(() => dailyStickers().stickers.filter(({ plus }) => plus));
  const stickers = focus?.kind === 'stickers' ? focus.stickers : todayStickers;
  const showPreview = stop === 'recap';
  const outfits = recap?.earned.outfits ?? [];
  const count = outfits.length + Number(!!recap?.nextPrize);
  const rewardIndex = Math.min(demo.rewardIndex ?? 0, Math.max(0, count - 1));
  const pet = name?.trim() || 'your frog';
  const meetBuddy = ended ? 'Meet the firefly' : 'Meet your firefly';
  const lapsed = placement === 'plus_trial_ended';
  const story: { title: string; text: string } = {
    companion: lapsed ? { title: context.headline, text: context.accent } : { title: `A golden firefly for ${pet}`, text: 'Only with Plus. Your friends see it too!' },
    gifts: { title: 'Two prizes in every pack', text: 'Free gives one. Plus adds another.' },
    season: {
      title: !ready ? 'Extra season prizes' : ready === 1 ? 'A prize is waiting' : `${ready} prizes are waiting`,
      text: !season ? 'Finish tasks and collect more with Plus.'
        : ready ? `You already reached Tier\u00a0${pass!.current}. Plus collects ${ready === 1 ? 'it' : 'them all'}.`
        : `${prizeName(season)} waits at Tier ${season.tier}.`,
    },
    quests: { title: 'Quests pay double', text: 'Every fly you earn comes out as two.' },
    rest: { title: 'Keep your streak', text: 'A free Lily Pad covers one day off a month.' },
    looks: { title: `Save ${PLUS_PERKS.looks.plus} looks`, text: `Free keeps ${PLUS_PERKS.looks.free}. Change outfits in one tap.` },
    wishlist: { title: `${PLUS_PERKS.wishlist.plus} wishlist slots`, text: `Free holds ${PLUS_PERKS.wishlist.free} favorites.` },
    tags: { title: `Up to ${PLUS_PERKS.tags.plus} tags`, text: `Free stops at ${PLUS_PERKS.tags.free}.` },
    special: { title: `${PLUS_PERKS.special.plus} Specials every day`, text: `Free opens ${PLUS_PERKS.special.free}. Plus opens the whole shelf.` },
    offer: { title: `${offer?.name ?? 'This look'} for ${pet}`, text: 'Plus opens this Special. Buy it with flies.' },
    sale: { title: offer ? `${offer.name ?? 'This look'} on sale` : `${DEFAULT_SHOP_SALES.saleDiscountPercent}% off every day`, text: offer?.price && offer.salePrice
      ? `${offer.salePrice} flies instead of ${offer.price} with Plus.` : 'Plus marks down one shop pick every day.' },
    refresh: { title: 'Fresh picks, no ads', text: `Refresh your shop ${PLUS_PERKS.shopRefresh.plus} times a day with Plus.` },
    trade: { title: 'Free trade rerolls', text: 'Try again until you love it. No ads.' },
    leap: { title: 'Extra gifts every week', text: 'Reach your weekly goal and Plus adds more.' },
    room: { title: `${context.headline} ${context.accent}`, text: context.sub },
    stickers: { title: 'Stickers that move', text: `Send ${stickers.length} new ones to friends every day.` },
    coach: { title: 'Your weekly AI coach', text: 'It finds your pattern and builds a plan on it.' },
    bonus: { title: `And ${extras.length} more bonuses`, text: 'All of it comes with Plus. Tap one to try it.' },
    recap: { title: '', text: '' },
  }[stop];
  const done = demo.done ?? [];
  const here = main.indexOf(stop);
  const seen = demo.seen ?? [];
  const upcoming = [...main.slice(here + 1), ...main.slice(0, Math.max(0, here))].find((id) => id !== 'recap' && !seen.includes(id));

  const place = showPreview && intro ? 'welcome' : STOPS[stop].world;
  const visit = `${place}-${demo.round}-${showPreview ? rewardIndex : ''}`;
  const via = demo.via ?? 'entry';
  React.useEffect(() => {
    watch.enter(place, via);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit, watch]);

  const select = (id: Stop, source: WorldSource) => {
    if (id === stop) return;
    hapticSelect();
    onChange({ ...(id === 'bonus' ? openBonuses(demo, here < 0 ? demo.home ?? main[0] : stop, source) : { ...demo, stop: id, via: source }), seen: seen.includes(stop) ? seen : [...seen, stop] });
  };
  const latest = useRef({ demo, onChange });
  React.useEffect(() => { latest.current = { demo, onChange }; });
  const finished = () => {
    const { demo: now, onChange: change } = latest.current;
    const finishedStops = now.done ?? [];
    watch.finish();
    if (!finishedStops.includes(stop)) change({ ...now, stop, done: [...finishedStops, stop] });
  };
  const replay = () => {
    hapticSelect();
    onChange({ ...demo, stop, round: demo.round + 1, via: 'replay' });
  };
  const base = { slot, onDone: finished };
  const world = (): React.ReactNode => {
    switch (stop) {
      case 'recap': return intro ? <FireflyWorld {...base} look={look} />
        : <RecapWorld {...base} look={look} prize={recap && (outfits[rewardIndex] ? { item: outfits[rewardIndex], mine: true } : recap.nextPrize && { item: recap.nextPrize.item, mine: false })} />;
      case 'gifts': return <PackWorld {...base} onAgain={replay} />;
      case 'quests': return <QuestWorld {...base} />;
      case 'rest': return <StreakWorld {...base} />;
      case 'season': return season && pass && <SeasonWorld {...base} pass={pass} season={season} />;
      case 'stickers': return <StickerWorld {...base} stickers={stickers} />;
      case 'coach': return <CoachWorld {...base} />;
      case 'leap': return <LeapWorld {...base} prizes={focus?.kind === 'leap' ? focus.prizes : []} />;
      case 'looks': return <LooksWorld {...base} />;
      case 'special': case 'wishlist': case 'tags': return <WallWorld {...base} kind={stop} />;
      case 'refresh': case 'trade': return <SpinWorld {...base} trade={stop === 'trade'} />;
      case 'room': return focus?.kind === 'room' && <RoomWorld {...base} room={focus} />;
      case 'offer': return offer && <OfferWorld {...base} item={offer} look={look} mode="locked" label="The lock breaks and the frog puts it on" />;
      case 'sale': return <OfferWorld {...base} item={offer ?? SAMPLE_SALE} look={look} mode="sale" label="The price is sliced and the frog puts it on" />;
      case 'bonus': return <BonusWorld {...base} bonuses={extras} seen={done} quick={done.includes('bonus')} onPick={(id) => { watch.touch(); select(id, 'bonus'); }} />;
      default: return <FireflyWorld {...base} look={look} />;
    }
  };

  return (
    <div className={styles.play} data-scene={stop} data-preview={showPreview || undefined} data-bonus={shelf || bonus || undefined}>
      <section className={styles.page}>
        <WorldTouch.Provider value={watch.touch}>
          <React.Fragment key={`${stop}-${demo.round}-${showPreview ? rewardIndex : ''}`}>{world()}</React.Fragment>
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
        {!shelf && <div className={styles.controls}>
          {showPreview && !intro && recap && count > 0 ? (
            <PreviewWardrobe recap={recap} index={rewardIndex} change={index => {
              playEquip();
              onChange({ ...demo, stop, rewardIndex: index, via: 'reward' });
            }} />
          ) : loadingSeason && stop === 'season' ? (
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
              {bonus ? (
                <button type="button" className={styles.next} onClick={() => select('bonus', 'back')}>
                  <LayoutGrid size={19} strokeWidth={2.8} aria-hidden />All bonuses
                </button>
              ) : (
                <button type="button" className={styles.next} onClick={() => select(upcoming ?? 'bonus', 'next')}>
                  Next: {upcoming ? STOPS[upcoming].label : `${extras.length} more bonuses`}
                  <ArrowRight size={19} strokeWidth={2.8} aria-hidden />
                </button>
              )}
            </>
          )}
        </div>}
      </section>
      <nav aria-label="Explore Plus" className={styles.switcher}>
        {main.map((id) => (
          <button key={id} type="button" aria-pressed={id === stop} onClick={() => select(id, 'tab')}>
            {id === stop && <motion.span layoutId={frozen ? undefined : 'selected-plus-scene'}
              className={styles.selection} transition={{ duration: 0.18, ease: 'easeOut' }} />}
            <StopIcon stop={id} size={36} />
            <span>{id === 'recap' && intro ? 'Your gift' : STOPS[id].label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
