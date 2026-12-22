'use client';

import React, { useContext, useRef } from 'react';
import dynamic from 'next/dynamic';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Lock, RotateCcw, Send, Shirt } from 'lucide-react';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import type { Sticker } from '@/lib/friends/gifts';
import { Icon, type IconName } from '@/components/ui/Icon';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { StarterFrogFrame } from '@/components/ui/StarterFrogFrame';
import { STARTER_SKINS } from '@/lib/skins/starterSkins';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import Fly from '@/components/ui/fly';
import { PurchaseBurst } from '@/components/ui/skins/PurchaseBurst';
import { BuddyFly, GiftExample, giftPairs, giftTiming, GoldenBuddy, QuestExample, SeasonIcon, StreakExample, tricks, type GiftPhase } from './PlusExamples';
import { PhoneArt, needsPhoneArt, SeasonExample } from './SeasonExample';
import {
  boardLook, boards, LeapGifts, LimitBoard, MedalRow, OfferTile, RefreshBoard, refreshes, StickerFriend,
  type BoardId, type Medal, type Offer, type Phase,
} from './PlusMoments';
import { Splash, WaterLily } from './PondArt';
import {
  playBoxPop, playBoxShake, playCelebrate, playComboChime, playEquip, playFlyLand, playPop, playQuestReady, playSuccess, playTaskDone, playThwip, playTick,
} from '@/lib/catchSounds';
import { SheetEnteredContext } from '@/lib/sheetEntered';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import type { PlusPreviewPayload } from '@/hooks/usePlusPreview';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticSelect, hapticSuccess, hapticTick } from '@/lib/haptics';
import { PLUS_PERKS, prizeName, type PaywallContext, type PlusBenefit } from '@/lib/plusPaywall';
import { DEFAULT_ROOM_LOOK } from '@/lib/room/catalog';
import { seasonPrizeAtTier, type PlusFocus, type PreviewPrize } from '@/lib/plus/rewards';
import { PreviewStory, PreviewWardrobe } from './PreviewStory';
import { PrizeArt } from './PrizeArt';
import { CoachExample, CoachControl } from './CoachExample';
import styles from './PlusPlayground.module.css';

const RoomPreview = dynamic(() => import('@/components/room/RoomPreview').then((mod) => mod.RoomPreview), { ssr: false });

type Scene = 'companion' | 'gifts' | 'quests' | 'rest' | 'feature' | 'finale';
export type DemoState = {
  scene: Scene | null;
  trick: number | null;
  gift: number | null;
  quest: boolean;
  covered: boolean;
  tier?: number;
  prizeIndex?: number;
  wearing: boolean;
  coachStep?: number;
  stickerIndex?: number;
  rewardIndex?: number;
  played?: boolean;
  pick?: number;
  turn?: number;
  done?: Scene[];
};

export const EMPTY_DEMO: DemoState = { scene: null, trick: null, gift: null, quest: false, covered: false, wearing: false };

const scenes: Array<{ id: Scene; label: string; icon: IconName }> = [
  { id: 'companion', label: 'Buddy', icon: 'frogPlus' },
  { id: 'gifts', label: 'Gifts', icon: 'closetGifts' },
  { id: 'quests', label: 'Quests', icon: 'quests' },
  { id: 'rest', label: 'Days off', icon: 'lilyPad' },
];

type Moment = BoardId | 'offer' | 'sale' | 'refresh' | 'trade' | 'leap' | 'room';

const benefitBoards: Partial<Record<NonNullable<PlusBenefit['id']>, Moment>> = {
  looks: 'looks', wishlist: 'wishlist', tags: 'tags', special: 'special', sale: 'special',
  shopRefresh: 'refresh', tradeReroll: 'trade', league: 'leap',
};
const giftPlacements = ['first_gift', 'gift_double'];
const questPlacements = ['quest_reward_double', 'streak_commitment_double', 'reward_double', 'daily_fly_limit'];

function Pond() {
  const shore = React.useId();
  return (
    <>
      <svg className={styles.skyArt} viewBox="0 0 440 255" aria-hidden>
        <g className={styles.sun}>
          <circle cx="220" cy="-15" r="52" fill="#ffdf82" opacity=".33" />
          <circle cx="220" cy="-15" r="42" fill="#fff5c3" opacity=".7" />
          <circle cx="220" cy="-15" r="36" fill="#ffbf56" />
          <circle cx="220" cy="-15" r="36" fill="#ffdf64" opacity="var(--midday)" />
          <circle cx="220" cy="-15" r="36" fill="#fff0aa" opacity="var(--sunset)" />
        </g>
        <g className={styles.clouds} fill="#fffdf1">
          <path d="M-36 4q7-12 24-9a25 25 0 0 1 46 7q13-4 28 9H-36Z" />
          <path d="M340 -25q8-11 23-9a19 19 0 0 1 36-3q12-2 17 10l17 4H340Z" />
        </g>
        <g className={styles.moon} fill="#fff5c3">
          <circle cx="313" cy="-17" r="58" opacity=".1" />
          <circle cx="313" cy="-17" r="43" opacity=".14" />
          <path d="M322-48a33 33 0 1 0 22 46a33 33 0 0 1-22-46Z" />
        </g>
        <g className={styles.stars} fill="#fff8ce">
          <path d="m47-12 3 8 8 3-8 3-3 8-3-8-8-3 8-3zm131-36 2 6 6 2-6 2-2 6-2-6-6-2 6-2zm205 46 2 6 7 3-7 2-2 6-2-6-6-2 6-3z" />
          <circle cx="104" cy="-34" r="2.5" /><circle cx="145" cy="14" r="2" />
          <circle cx="85" cy="54" r="2" /><circle cx="251" cy="-18" r="3" />
          <circle cx="347" cy="-46" r="2" /><circle cx="410" cy="-26" r="3" />
        </g>
      </svg>
      <svg className={styles.water} viewBox="0 0 440 255" preserveAspectRatio="none" aria-hidden>
        <defs>
          <g id={shore}>
            <path fill="var(--far)" d="M0 43Q78 26 139 72T270 80Q366 21 440 45V130H0Z" />
            <path fill="var(--near)" d="M0 64C93 54 126 117 262 92S370 57 440 68V130H0Z" />
            <path fill="var(--lake)" d="M0 99Q110 107 223 100T440 100V1100H0Z" />
            <g fill="none" stroke="var(--ripple)" strokeLinecap="round" strokeWidth="4">
              <path className={styles.ripples} d="M42 121h50m-25 10h18m246-15h41m-15 9h28M9 192h44m324 11h39m-86 21h32M55 215h39" />
              <ellipse className={styles.wake} cx="220" cy="168" rx="162" ry="39" />
            </g>
            <path fill="var(--leaf-edge)" d="M80 165a140 35 0 1 1 280 0 140 35 0 0 1-126 35l-18-16-29 15Q80 193 80 165" />
            <path fill="var(--leaf)" d="M80 157a140 35 0 1 1 280 0 140 35 0 0 1-126 35l-18-16-29 15Q80 185 80 157" />
            <ellipse cx="220" cy="156" rx="89" ry="16" fill="#2e633a" opacity=".2" />
            <path d="M100 154q22-17 72-20m100 47q43-6 64-18" stroke="#fffcd0" strokeWidth="4" strokeLinecap="round" opacity=".46" fill="none" />
            <g className={styles.grassLeft} fill="var(--reed)">
              <path d="M0 180Q7 102 45 77Q18 118 16 141Q28 121 59 120Q29 135 16 180ZM0 174V57Q16 101 6 174" />
              <path fill="none" stroke="var(--reed)" strokeWidth="4" d="M8 178Q26 102 22 62" />
              <path stroke="var(--seed)" strokeWidth="11" strokeLinecap="round" d="M22 72l-1-22" />
            </g>
            <g className={styles.grassRight} fill="var(--reed)">
              <path d="M440 183Q404 164 391 124Q414 135 429 159Q399 105 412 78Q419 116 440 133Z" />
              <path fill="none" stroke="var(--reed)" strokeWidth="4" d="M431 177Q409 146 401 95" />
              <path stroke="var(--seed)" strokeWidth="11" strokeLinecap="round" d="M403 102l-6-23" />
            </g>
          </g>
        </defs>
        <use href={`#${shore}`} />
        <use href={`#${shore}`} className={styles.dawn} />
        <use href={`#${shore}`} className={styles.noon} />
        <use href={`#${shore}`} className={styles.dusk} />
        <use href={`#${shore}`} className={styles.night} />
      </svg>
      <div className={styles.bank} aria-hidden>
        <WaterLily className={styles.leftLily} /><WaterLily className={styles.rightLily} />
        <i /><i /><i /><i /><i />
      </div>
    </>
  );
}

function FeaturedSticker({ sticker }: { sticker: Sticker }) {
  return (
    <span className={styles.featuredSticker} aria-hidden>
      <PondSticker key={sticker.id} id={sticker.id} size={128} tilt={8} />
      <svg viewBox="0 0 100 100" fill="#fff5a7" stroke="#e89828" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M16 4Q17 15 25 16Q17 17 16 28Q15 17 7 16Q15 15 16 4Z" />
        <path d="M89 65Q90 74 96 75Q90 76 89 85Q88 76 82 75Q88 74 89 65Z" />
      </svg>
    </span>
  );
}

export function PlanPond({ look, sticker, membership }: { look: FrogStampIndices; sticker?: Sticker; membership?: boolean }) {
  return (
    <div className={`${styles.play} ${styles.planPond}`} data-membership={membership} aria-hidden>
      <Pond />
      <div className={styles.actors}>
        <div className={styles.pet} data-hat={look.hat || undefined}>
          <FrogSnapshot indices={look} width="100%" height="100%" visualOffsetY={0} />
          {!sticker && <span className={styles.companion}><BuddyFly /></span>}
        </div>
        {sticker && <FeaturedSticker sticker={sticker} />}
      </div>
    </div>
  );
}

export function ThanksPond({ look, frog, dawn, trick, playId, onPlay }: {
  look: FrogStampIndices;
  frog: React.RefObject<FrogHandle | null>;
  dawn: boolean;
  trick: number | null;
  playId: number;
  onPlay: () => void;
}) {
  const frozen = !!useReducedMotion();
  return (
    <div className={styles.thanksPond} data-dawn={dawn || undefined}>
      <Pond />
      <div className={styles.actors} data-loop={(trick !== null && tricks[trick].emote === 'dizzy') || undefined}>
        {dawn && !frozen && <div className={styles.rays}><PurchaseBurst rarity="legendary" size={450} /></div>}
        <Pet look={look} frog={frog} frozen={frozen} showFly={false} />
        <GoldenBuddy welcome trick={trick === null ? undefined : tricks[trick]} playId={playId} hat={!!look.hat} onPlay={onPlay} />
        {dawn && !frozen && <Splash hearts />}
      </div>
    </div>
  );
}

function Pet({ look, frog, frozen, showFly }: {
  look: FrogStampIndices;
  frog: React.RefObject<FrogHandle | null>;
  frozen: boolean;
  showFly: boolean;
}) {
  const entered = useContext(SheetEnteredContext);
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
        <Frog ref={frog} indices={look} width="100%" height="100%" visualOffsetY={0} placeholder={frame} />
      )}
      {entered && showFly && <span className={styles.companion}><BuddyFly /></span>}
    </div>
  );
}

export function PlusPlayground({
  demo, onChange, look, name, context, focus, offer, seasonPrize, loadingSeason, recap, ended, endDate, loadingRecap, fromPreview, placement, onStep,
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
  onStep: (step: string) => void;
}) {
  const [night, setNight] = React.useState(focus?.kind === 'room' && focus.night);
  const frog = useRef<FrogHandle>(null);
  const demoPage = useRef<HTMLElement>(null);
  const frozen = !!useReducedMotion();
  const first = context.benefits[0];
  const initialSeason: PreviewPrize | undefined = focus?.kind === 'season' && focus.prizes[0]
    ? { ...focus.prizes[0], season: focus.name, reached: focus.reached, tier: focus.tier, track: focus.track }
    : seasonPrize;
  const season = initialSeason && seasonPrizeAtTier(initialSeason, demo.tier, demo.prizeIndex);
  const intro = placement === 'plus_preview_intro';
  const seasonTab = !fromPreview && (!!season || loadingSeason || placement === 'season_plus_track');
  const coach = first?.id === 'coach' && !focus && !seasonTab && !fromPreview;
  const stickers = focus?.kind === 'stickers' ? focus.stickers : undefined;
  const feature = !!focus || seasonTab || fromPreview || (placement !== 'settings_menu' && first?.id !== 'gifts' && first?.id !== 'lilyPad');
  const source = placement.replace(/^(skip_ads|after_ad)_/, '');
  const scene = demo.scene ?? (feature && (fromPreview || placement !== 'settings_menu') ? 'feature'
    : first?.id === 'lilyPad' ? 'rest' : giftPlacements.includes(source) ? 'gifts'
    : questPlacements.includes(source) ? 'quests' : 'companion');
  const moment: Moment | undefined = scene !== 'feature' || fromPreview || seasonTab || coach || stickers ? undefined
    : focus?.kind === 'room' ? 'room'
    : offer && (first?.id === 'special' || first?.id === 'sale') ? first.id === 'sale' ? 'sale' : 'offer'
    : first?.id ? benefitBoards[first.id] : undefined;
  const boardId = moment && moment in boards ? moment as BoardId : undefined;
  const options = feature ? [
    { id: 'feature' as const, icon: fromPreview ? 'frogPlus' : first?.icon ?? 'frogPlus', label: intro ? 'Plus' : stickers ? 'Stickers' : coach ? 'Coach' : first?.id === 'league' ? 'Leap' : seasonTab ? 'Season' : fromPreview ? 'Recap' : 'For you' },
    ...scenes,
  ] : scenes;
  const benefitLabels: Record<Scene, string> = {
    feature: intro ? 'Your Plus gift' : stickers ? 'Animated stickers' : coach ? 'Weekly AI coach' : seasonTab ? 'Season rewards' : fromPreview ? 'Your recap' : 'For you',
    companion: 'Golden fly buddy',
    gifts: 'Two prizes per gift',
    quests: 'Double quest flies',
    rest: 'Streak protection',
    finale: 'Everything in Plus',
  };
  const showPreview = scene === 'feature' && fromPreview;
  const welcome = showPreview && intro;
  const outfits = recap?.earned.outfits ?? [];
  const count = outfits.length + Number(!!recap?.nextPrize);
  const rewardIndex = Math.min(demo.rewardIndex ?? 0, Math.max(0, count - 1));
  const owned = showPreview ? outfits[rewardIndex] : undefined;
  const next = season ?? (showPreview && !owned ? recap?.nextPrize : undefined);
  const seasonVisible = scene === 'feature' && season;
  const item = owned ?? next?.item;
  const wearable = item && item.slot !== 'container' && item.slot !== 'background' ? item : null;
  const room = scene === 'feature' && focus?.kind === 'room' ? focus : null;
  const prizes = focus?.kind === 'leap' ? focus.prizes.filter(({ reward }) => reward.type !== 'FLIES' || reward.amount !== 0) : [];
  const [running, setRunning] = React.useState(false);
  const [tryingOn, setTryingOn] = React.useState<number>();
  const [giftPhase, setGiftPhase] = React.useState<GiftPhase>('idle');
  const opening = giftPhase !== 'idle';
  const firstLanded = giftPhase === 'first' || giftPhase === 'bonus';
  const showTicket = !!seasonVisible && !demo.wearing;
  const pair = scene === 'gifts' && demo.gift !== null ? giftPairs[demo.gift] : undefined;
  const [sample, setSample] = React.useState(0);
  const outfit = pair ? { ...look, hat: pair.hat, hand_item: pair.hand_item }
    : opening ? { ...look, hat: firstLanded ? giftPairs[sample].hat : 0, hand_item: 0 } : look;
  const accessory = scene === 'feature' && (demo.wearing || showPreview) ? wearable : null;
  const phone = !!accessory && needsPhoneArt(accessory);
  const turn = demo.turn ?? 0;
  const picked = running ? tryingOn : demo.pick;
  const played = scene === 'feature' && !!demo.played;
  const phase: Phase = running ? 'run' : {
    companion: demo.trick !== null, gifts: demo.gift !== null, quests: demo.quest, rest: demo.covered, feature: played, finale: true,
  }[scene] ? 'done' : 'idle';
  const swatch = (moment === 'refresh' || moment === 'trade') && turn > 0 ? refreshes[turn][0] : undefined;
  const dressed: FrogStampIndices = scene === 'finale' ? { ...look, hat: giftPairs[0].hat, hand_item: giftPairs[0].hand_item }
    : accessory ? { ...outfit, [accessory.slot]: phone ? 0 : accessory.riveIndex }
    : boardId && picked !== undefined ? { ...outfit, ...boardLook(boardId, picked) }
    : swatch ? { ...outfit, [swatch.slot]: swatch.riveIndex }
    : moment === 'offer' || moment === 'sale' ? { ...outfit, [offer!.slot]: played ? offer!.riveIndex : 0 }
    : outfit;
  const pet = name?.trim() || 'your frog';
  const [effect, setEffect] = React.useState(0);
  const reveal = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useEffect(() => () => clearTimeout(reveal.current), []);

  const free = season?.track?.free.map(prizeName).join(' + ');
  const tier = season?.reached ? `You reached Tier ${season.tier}!` : `Finish tasks to reach Tier ${season?.tier}.`;
  const trick = demo.trick === null ? undefined : tricks[demo.trick];
  const meetBuddy = ended ? 'Meet the golden buddy' : 'Meet your golden buddy';
  const nextTrick = ((demo.trick ?? -1) + 1) % tricks.length;
  const tried = {
    companion: !!trick, gifts: !!pair, quests: demo.quest, rest: demo.covered, feature: demo.wearing || played, finale: true,
  };
  const featureStory: { title: string; text: string } = played ? {
    looks: { title: `${PLUS_PERKS.looks.plus} looks, one tap away`, text: `Tap any of them to change ${pet}’s outfit.` },
    wishlist: { title: `Room for ${PLUS_PERKS.wishlist.plus} favorites`, text: `Tap one to see it on ${pet}.` },
    tags: { title: `${PLUS_PERKS.tags.plus} tags to play with`, text: 'Give every project, routine and mood its own color.' },
    special: { title: `${PLUS_PERKS.special.plus} Specials every day`, text: `Tap one to try it on ${pet}.` },
    offer: { title: `${pet} loves it!`, text: `${offer?.name ?? 'This look'} opens with Plus. Buy it with flies in the shop.` },
    sale: { title: `${pet} loves the price!`, text: offer?.price && offer.salePrice
      ? `${offer.salePrice} flies instead of ${offer.price}. Plus marks down one pick every day.` : 'Plus marks down one pick every day.' },
    refresh: { title: 'New picks, no ads', text: `Plus refreshes your shop ${PLUS_PERKS.shopRefresh.plus} times a day.` },
    trade: { title: 'Reroll until you love it', text: 'With Plus, trade rerolls are free. No ads.' },
    leap: { title: 'One goal, two gifts', text: 'Your league gift is always yours. Plus puts this one next to it, every week.' },
    room: { title: context.headline, text: context.sub },
  }[moment ?? 'room'] : {
    title: moment === 'offer' ? `${offer?.name ?? 'This look'} for ${pet}` : `${context.headline} ${context.accent}`,
    text: {
      looks: `Free keeps ${PLUS_PERKS.looks.free} outfits ready. See how many ${pet} gets with Plus.`,
      wishlist: `Free holds ${PLUS_PERKS.wishlist.free} favorites. Open the rest and see what fits.`,
      tags: `Free stops at ${PLUS_PERKS.tags.free} tags. Tap to see how far Plus goes.`,
      special: `Free opens ${PLUS_PERKS.special.free} Special picks. Plus unlocks the whole shelf.`,
      refresh: 'Give today’s shelf a spin and find your next look.',
      trade: 'Give this trade reward another spin.',
      offer: 'Special picks like this one open with Plus. Take the lock off and try it on.',
      sale: '', leap: '', room: '',
    }[moment ?? 'room'] || context.sub || [first?.title, first?.body].filter(Boolean).join('. '),
  };
  const story = {
    companion: {
      title: trick?.title ?? `A golden buddy for ${pet}`,
      text: trick ? `Your golden fly keeps ${pet} company at home and in the wardrobe.`
        : `It stays by ${pet}’s side at home and in the wardrobe, only with Plus.`,
    },
    gifts: {
      title: pair ? pair.title : 'One gift, two prizes',
      text: pair ? `Free gets the ${pair.hatName}. Plus adds the ${pair.handName}, from the same gift.`
        : 'On Free, a gift holds one prize. With Plus, a second one jumps out. Try it!',
    },
    quests: {
      title: demo.quest ? 'Two flies for one quest!' : 'Same quest, double the flies',
      text: demo.quest ? 'Every daily quest pays double, so your next outfit comes sooner.'
        : 'Finish this goal and see what your daily quest pays.',
    },
    rest: {
      title: demo.covered ? 'Streak saved!' : 'Missed Friday?',
      text: demo.covered ? 'Days off happen. Plus gives you a free Lily Pad every month to cover one.'
        : 'A missed day ends your streak. Drop a Lily Pad on it and keep going.',
    },
    finale: {
      title: `All this for ${pet}`,
      text: 'You do the same tasks. Plus makes each one give more.',
    },
    feature: season ? {
      title: prizeName(season),
      text: `${tier} ${free ? `Keep your ${free} and get this bonus with Plus.` : `This is a Plus reward in ${season.season}.`}`,
    } : seasonTab ? {
      title: 'Unlock the Plus track',
      text: 'Finish tasks to climb the season tiers. Plus adds bonus prizes to your free rewards.',
    } : stickers && played ? {
      title: 'Delivered with love!',
      text: `Friends can pin it beside their frog for 24 hours. Plus brings you ${stickers.length} more every day.`,
    } : coach && played ? {
      title: 'A plan that fits real life',
      text: 'Every week, a new one built around how your days really go.',
    } : featureStory,
  }[scene];
  const journey = options.map(({ id }) => id).filter(id => id !== 'feature' || !fromPreview);
  const done = demo.done ?? [];
  const here = journey.indexOf(scene);
  const upcoming = [...journey.slice(here + 1), ...journey.slice(0, Math.max(0, here))].find(id => !done.includes(id));
  const nextStop = options.find(({ id }) => id === upcoming);

  const select = (id: Scene, seen = done) => {
    if (id === scene) return;
    demoPage.current?.scrollTo({ top: 0 });
    clearTimeout(reveal.current);
    setGiftPhase('idle');
    setRunning(false);
    setTryingOn(undefined);
    setEffect(0);
    hapticSelect();
    const greet = showPreview && id === 'companion';
    if (greet) {
      playPop(2);
      if (!frozen) frog.current?.fireEmote(tricks[0].emote);
    }
    onChange({ ...EMPTY_DEMO, scene: id, trick: greet ? 0 : null, stickerIndex: demo.stickerIndex, rewardIndex: demo.rewardIndex,
      done: greet ? [...seen, id] : seen });
    onStep(`explore_${id}`);
  };
  const finish = (patch: Partial<DemoState>) => {
    setRunning(false);
    onChange({ ...demo, scene, done: done.includes(scene) ? done : [...done, scene], ...patch });
    setEffect(n => n + 1);
    hapticSuccess();
    if (!frozen && !seasonVisible) frog.current?.fireEmote(
      scene === 'companion' ? tricks[patch.trick ?? 0].emote
        : scene === 'rest' ? 'celebrate' : 'tada',
    );
    onStep(`sample_${scene}`);
  };
  const showTrick = (index: number) => {
    playPop(index + 2);
    finish({ trick: index });
  };
  const launchBonus = () => {
    clearTimeout(reveal.current);
    setGiftPhase('bonus');
    playPop(3);
    reveal.current = setTimeout(() => {
      setGiftPhase('idle');
      playSuccess();
      finish({ gift: sample });
    }, giftTiming.bonus);
  };
  const launchHat = () => {
    setGiftPhase('hat');
    playBoxPop();
    reveal.current = setTimeout(() => {
      setGiftPhase('first');
      playEquip();
      hapticSelect();
      reveal.current = setTimeout(launchBonus, giftTiming.pause);
    }, giftTiming.hat);
  };
  const lidOpened = () => {
    if (giftPhase !== 'opening') return;
    clearTimeout(reveal.current);
    reveal.current = setTimeout(launchHat, 350);
  };
  const openGift = () => {
    if (giftPhase === 'first') return launchBonus();
    if (opening || pair) return;
    if (frozen) {
      playBoxPop();
      return finish({ gift: sample });
    }
    hapticSelect();
    setGiftPhase('move');
    reveal.current = setTimeout(() => {
      setGiftPhase('opening');
      playBoxShake();
      // Continue even if the Rive state-change event is unavailable.
      reveal.current = setTimeout(launchHat, 730);
    }, giftTiming.move);
  };
  const reset = () => {
    if (scene === 'gifts') setSample((sample + 1) % giftPairs.length);
    playTick();
    hapticSelect();
    setEffect(0);
    const initial = { companion: { trick: null }, gifts: { gift: null }, quests: { quest: false },
      rest: { covered: false },
      feature: { wearing: false, played: false, turn: 0, pick: undefined }, finale: { done: [], scene: journey[0] } };
    onChange({ ...demo, ...initial[scene] });
  };
  const browseTier = (tier: number) => {
    playTick();
    hapticSelect();
    onChange({ ...demo, scene, tier, prizeIndex: undefined, wearing: false });
  };
  const tryPrize = (prizeIndex = demo.prizeIndex) => {
    if (demo.wearing) return reset();
    playEquip();
    finish({ wearing: true, tier: season?.tier, prizeIndex });
  };
  const run = (begin: () => void, end: () => void) => {
    if (running) return;
    if (phase === 'done') return reset();
    if (frozen) return end();
    begin();
    hapticSelect();
    setRunning(true);
  };
  const questPaid = () => finish({ quest: true });
  const finishGoal = () => run(playTaskDone, questPaid);
  const questBeat = (beat: number) => {
    if (beat === 0) playQuestReady();
    else if (beat === 1 || beat === 3) {
      playFlyLand(beat === 1 ? 0 : 3, beat === 3);
      hapticImpact();
      if (beat === 1) frog.current?.fireEmote('loveHeartbeat');
    } else if (beat === 2) {
      playEquip();
      hapticHeavy();
    }
  };
  const rescued = () => {
    playCelebrate();
    finish({ covered: true });
  };
  const rescue = () => run(() => playThwip({ duration: .5 }), rescued);
  const chain = (beat: number) => {
    if (beat === 0) {
      playEquip();
      hapticHeavy();
    } else if (beat < 8) {
      playPop(beat - 1);
      hapticTick();
    }
  };
  const unveiled = () => {
    playSuccess();
    finish({ played: true, pick: boardId === 'looks' ? boards.looks.total - 1 : undefined });
  };
  const unveil = () => run(moment === 'leap' ? playBoxShake : playTick, unveiled);
  const fillSlot = (index: number, step: number) => {
    if (boardId === 'looks') {
      setTryingOn(index);
      playEquip();
      hapticTick();
    } else if (boardId !== 'tags' || step % 3 === 0) {
      playPop(boardId === 'tags' ? Math.floor(step / 4) : step);
      hapticTick();
    }
  };
  const tryPiece = (pick: number) => {
    playEquip();
    hapticSelect();
    onChange({ ...demo, scene, pick });
    if (!frozen) frog.current?.fireEmote('hop');
  };
  const offerBeat = (beat: number) => {
    if (beat === 0) {
      if (moment === 'sale') hapticHeavy();
      playBoxPop();
    } else if (beat === 1) playThwip();
    else playEquip();
  };
  const leapBeat = (beat: number) => {
    if (beat === 0) playBoxPop();
    else if (beat <= Math.max(1, Math.min(3, prizes.length))) {
      playPop(beat * 2);
      hapticImpact();
    }
  };
  const spin = () => {
    if (played) return reset();
    const next = turn + 1;
    playThwip();
    playComboChime(next);
    if (next === refreshes.length - 1) return finish({ turn: next, played: true });
    hapticImpact();
    onChange({ ...demo, scene, turn: next });
    if (!frozen) frog.current?.fireEmote('hop');
  };
  const pinned = () => {
    playSuccess();
    finish({ played: true });
  };
  const sendSticker = () => run(playThwip, pinned);
  const stickerBeat = (beat: number) => {
    if (beat !== 1) return;
    playEquip();
    hapticHeavy();
  };
  const retry = { companion: 'Next trick', finale: 'Start again', gifts: 'Another sample', quests: 'Replay quest',
    rest: 'Replay', feature: season ? 'Back to rewards' : 'Replay' }[scene];
  const ready = tried[scene];
  const showCoach = coach && scene === 'feature';
  const coachStep = demo.coachStep ?? 0;
  const showBoard = showCoach || !!boardId || moment === 'refresh' || moment === 'trade' || scene === 'quests';
  const stickerIndex = demo.stickerIndex ?? 0;
  const featured = scene === 'feature' && stickers?.[stickerIndex];
  const medals: Medal[] = [
    { id: 'companion', art: <span className={styles.medalFly}><Fly premium size={74} interactive={false} alwaysPlay paused={frozen} /></span>, value: 'Golden', label: 'fly buddy' },
    { id: 'gifts', art: <Icon name="closetGifts" size="62%" />, value: '2 prizes', label: 'in every gift' },
    { id: 'quests', art: <Icon name="x2" size="62%" />, value: '2× flies', label: 'daily quests' },
    { id: 'rest', art: <Icon name="lilyPad" size="70%" />, value: '1 day off', label: 'every month' },
  ];
  const finaleBeat = (beat: number) => {
    if (beat < medals.length) {
      playPop(beat * 2);
      hapticTick();
      return;
    }
    playCelebrate();
    hapticCelebrate();
    setEffect(n => n + 1);
    frog.current?.fireEmote('celebrate');
  };
  const previewSticker = (index: number) => {
    if (running) return;
    playPop();
    hapticSelect();
    onChange({ ...demo, scene, stickerIndex: index, played: false });
    if (!frozen) frog.current?.fireEmote('loveHeartbeat');
    onStep('preview_sticker');
  };
  return (
    <div className={styles.play} data-scene={scene} data-preview={showPreview || undefined} data-welcome={welcome || undefined} data-pass={showTicket} data-board={showBoard || undefined} data-moment={moment} data-friend={!!featured || undefined}>
      <section ref={demoPage} className={styles.page}>
        {showPreview ? (
          <PreviewStory intro={intro} ended={ended} pet={pet} endDate={endDate} recap={recap} loading={loadingRecap} />
        ) : !showTicket && (
          <div className={styles.story} aria-live="polite">
            <h2>{story.title}</h2>
            <p>{story.text}</p>
          </div>
        )}
        <div className={styles.stage}>
          {showCoach && <CoachExample step={coachStep} />}
          {boardId && <LimitBoard id={boardId} phase={phase} picked={picked} onBeat={fillSlot} onDone={unveiled} onPick={tryPiece} />}
          {scene === 'quests' && <QuestExample phase={phase} onFinish={finishGoal} onBeat={questBeat} onDone={questPaid} />}
          {(moment === 'refresh' || moment === 'trade') && <RefreshBoard turn={turn} trade={moment === 'trade'} />}
          <div className={styles.scene}>
            {room ? (
              <RoomPreview look={played ? room.look : { ...room.look, [room.spot]: DEFAULT_ROOM_LOOK[room.spot] }} spot={room.spot} frogIndices={room.frogIndices}
                night={night} onNightChange={setNight} />
            ) : (
              <>
                <Pond />
                <div className={styles.actors} data-unwrapping={opening || !!pair || undefined}
                  data-loop={scene === 'companion' && trick?.emote === 'dizzy' ? true : undefined}>
                  {!!effect && !frozen && scene !== 'companion' && (
                    <div key={`burst-${effect}`} className={styles.rays}><PurchaseBurst rarity="legendary" size={450} /></div>
                  )}
                  {next && (showPreview || demo.wearing) && !wearable ? (
                    <div className={styles.bonusPreview}>
                      <PrizeArt live prize={next} className={styles.prize} />
                    </div>
                  ) : (
                    (scene !== 'gifts' || opening || !!pair) &&
                      <Pet look={dressed} frog={frog} frozen={frozen}
                      showFly={!welcome && !featured && !showBoard && !showTicket && !moment && scene !== 'companion' && scene !== 'finale' && (scene !== 'gifts' || !!pair)} />
                  )}
                  {featured && stickers && (
                    <>
                      {phase === 'idle' && <FeaturedSticker sticker={featured} />}
                      <StickerFriend sticker={featured} phase={phase} onBeat={stickerBeat} onDone={pinned} />
                      {stickers.slice(1).map((_, slot) => {
                        // Keep focus on the same button when its sticker moves into the spotlight.
                        const index = (stickerIndex + slot + 1) % stickers.length;
                        return (
                          <button type="button" key={slot} className={styles.stickerChoice}
                            aria-label={`Preview ${stickers[index].name}`} onClick={() => previewSticker(index)}>
                            <PondSticker id={stickers[index].id} tilt={slot === 0 ? -10 : 7} />
                          </button>
                        );
                      })}
                    </>
                  )}
                  {(welcome || scene === 'companion' || scene === 'finale') && (
                    <GoldenBuddy welcome={welcome} quiet={scene === 'finale'} onArrive={() => { playComboChime(2); hapticImpact(); }} trick={trick} playId={effect} hat={!!dressed.hat}
                      onPlay={() => welcome || scene === 'finale' ? select('companion') : showTrick(nextTrick)} />
                  )}
                  {scene === 'gifts' && <GiftExample choice={demo.gift ?? sample} phase={giftPhase} complete={!!pair} onOpen={openGift} onLid={lidOpened} />}
                  {scene === 'rest' && <StreakExample phase={phase} rescue={rescue} onBeat={chain} onDone={rescued} />}
                  {(moment === 'offer' || moment === 'sale') && offer && (
                    <OfferTile item={offer} sale={moment === 'sale'} phase={phase} onBeat={offerBeat} onDone={unveiled} />
                  )}
                  {moment === 'leap' && (
                    <LeapGifts prizes={prizes} landed={focus?.kind === 'leap' && focus.landed} phase={phase}
                      onOpen={unveil} onBeat={leapBeat} onDone={unveiled} />
                  )}
                  {scene === 'finale' && <MedalRow medals={medals} onBeat={finaleBeat} onDone={() => onStep('explored_all')} />}
                  {phone && <PhoneArt held />}
                  {!!effect && !frozen && scene !== 'companion' && <Splash key={effect} />}
                </div>
              </>
            )}
          </div>
          {showTicket && seasonVisible && <SeasonExample prize={seasonVisible} onTry={tryPrize} onSelect={browseTier} />}
        </div>
        <div className={styles.controls}>
          {showPreview && !intro && recap && count > 0 ? (
            <PreviewWardrobe recap={recap} index={rewardIndex} change={rewardIndex => {
              playEquip();
              finish({ rewardIndex });
            }} />
          ) : featured && stickers && !played ? (
            <div className={styles.stickerControl} role="group" aria-label="Today's Plus stickers">
              <button type="button" aria-label="Previous sticker" disabled={running}
                onClick={() => previewSticker((stickerIndex + stickers.length - 1) % stickers.length)}>
                <ChevronLeft aria-hidden size={20} strokeWidth={3} />
              </button>
              <button type="button" className={styles.sendSticker} aria-disabled={running} onClick={sendSticker}>
                <Send size={18} aria-hidden /> Send “{featured.name}”
              </button>
              <button type="button" aria-label="Next sticker" disabled={running}
                onClick={() => previewSticker((stickerIndex + 1) % stickers.length)}>
                <ChevronRight aria-hidden size={20} strokeWidth={3} />
              </button>
            </div>
          ) : showCoach && !played ? (
            <CoachControl className={styles.sampleAction} step={coachStep} advance={nextStep => {
              playTick();
              hapticSelect();
              if (nextStep) onChange({ ...demo, scene, coachStep: nextStep, played: nextStep === 2,
                done: nextStep === 2 && !done.includes(scene) ? [...done, scene] : done });
              if (!frozen && nextStep) frog.current?.fireEmote(nextStep === 2 ? 'love' : 'loveHeartbeat');
              onStep(['coach_example', 'coach_plan', 'coach_busy'][nextStep]);
            }} />
          ) : ready && !showPreview ? (
            <>
              <button type="button" className={`${styles.sampleAction} ${styles.replay}`} aria-label={retry}
                onClick={() => {
                  if (scene === 'companion') showTrick(nextTrick);
                  else if (scene === 'finale') select(journey[0]);
                  else if (showCoach) onChange({ ...demo, played: false, coachStep: 0 });
                  else reset();
                }}>
                {scene === 'companion' ? tricks[nextTrick].icon
                  : seasonVisible ? <ChevronLeft size={20} strokeWidth={2.6} aria-hidden /> : <RotateCcw size={19} aria-hidden />}
              </button>
              {scene === 'finale' ? <span className={styles.sum}>And that’s just the start</span> : (
                <button type="button" className={`${styles.sampleAction} ${styles.next}`} onClick={() => select(upcoming ?? 'finale')}>
                  {nextStop ? <>Next: {nextStop.label}</> : 'See it all together'}
                  <ArrowRight size={19} strokeWidth={2.6} aria-hidden />
                </button>
              )}
            </>
          ) : showPreview || scene === 'companion' ? (
            <button type="button" className={styles.sampleAction}
              onClick={() => showPreview ? select('companion') : showTrick(nextTrick)}>
              {tricks[nextTrick].icon}{showPreview ? meetBuddy : 'Show me a trick'}
            </button>
          ) : scene === 'gifts' ? (
            <button className={styles.sampleAction} type="button" onClick={openGift} aria-disabled={opening && giftPhase !== 'first'}>
              <Icon name={firstLanded ? 'frogPlus' : 'closetGifts'} size={25} />
              {firstLanded ? 'Plus bonus' : opening ? 'Opening…' : 'Open sample gift'}
            </button>
          ) : scene === 'quests' ? (
            <button type="button" role="checkbox" aria-checked="false" aria-disabled={running} className={styles.sampleAction} onClick={finishGoal}>
              <span className={styles.checkbox} data-checked={running}>{running && <Check size={15} strokeWidth={4} aria-hidden />}</span> Finish the goal
            </button>
          ) : scene === 'rest' ? (
            <button type="button" className={styles.sampleAction} aria-disabled={running} onClick={rescue}>
              <Icon name="lilyPad" size={38} className="-my-[5px]" />Protect Friday
            </button>
          ) : moment ? (
            <button type="button" className={styles.sampleAction} aria-disabled={running}
              onClick={moment === 'refresh' || moment === 'trade' ? spin : moment === 'room' ? unveiled : unveil}>
              {moment === 'refresh' || moment === 'trade' ? <Icon name="shuffle" size={25} />
                : moment === 'leap' ? <Icon name="closetGifts" size={25} />
                : moment === 'room' ? <Icon name="closetRoom" size={27} />
                : moment === 'sale' ? <Icon name="discount" size={27} /> : <Lock size={18} strokeWidth={2.8} aria-hidden />}
              {{
                looks: 'Open the Plus looks', wishlist: 'Open the Plus slots', tags: 'Unlock more tags', special: 'Unlock the Plus shelf',
                offer: 'Unlock it with Plus', sale: 'Use the Plus price', leap: 'Open the Plus gift', room: 'Place it in my room',
                refresh: turn ? 'Refresh again' : 'Refresh the picks', trade: turn ? 'Reroll again' : 'Reroll the reward',
              }[moment]}
            </button>
          ) : loadingSeason ? (
            <span className={styles.sampleAction} role="status">Loading season rewards…</span>
          ) : next ? (
            <button type="button" className={styles.sampleAction} onClick={() => tryPrize()}>
              {wearable ? <Shirt size={19} aria-hidden /> : <Icon name="frogPlus" size={26} />}
              {wearable ? `Try it on ${pet}` : 'Preview the Plus prize'}
            </button>
          ) : (
            <button type="button" className={styles.sampleAction} onClick={() => select('companion', [...done, scene])}>
              See what else is inside <ArrowRight size={19} strokeWidth={2.6} aria-hidden />
            </button>
          )}
        </div>
      </section>
      <nav aria-label="Explore Plus" className={styles.switcher}>
        {options.map(({ id, icon, label }) => (
          <button key={id} type="button" aria-pressed={id === scene} onClick={() => select(id)}>
            {id === scene && <motion.span layoutId={frozen ? undefined : 'selected-plus-scene'}
              className={styles.selection} transition={{ duration: 0.18, ease: 'easeOut' }} />}
            {id === 'feature' && stickers?.[stickerIndex] ? <PondSticker id={stickers[stickerIndex].id} size={30} />
              : id === 'feature' && seasonTab ? <SeasonIcon /> : id === 'companion' ? (
              <span aria-hidden className={styles.buddyIcon}><Fly premium size={49} interactive={false} paused /></span>
            ) : <Icon name={icon} size={30} />}
            {done.includes(id) && <span className={styles.seen}><Check size={11} strokeWidth={4.5} aria-label="Tried" /></span>}
            <span className={styles.shortLabel}>{label}</span>
            <span className={styles.fullLabel}>{benefitLabels[id]}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
