'use client';

import React, { useContext, useRef } from 'react';
import dynamic from 'next/dynamic';
import { motion, useReducedMotion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { CatchOverlay } from '@/components/auth/CatchOverlay';
import { useFrogTongue } from '@/hooks/useFrogTongue';
import { PondSticker } from '@/components/ui/friends/PondSticker';
import type { Sticker } from '@/lib/friends/gifts';
import { Icon, type IconName } from '@/components/ui/Icon';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { StarterFrogFrame } from '@/components/ui/StarterFrogFrame';
import { STARTER_SKINS } from '@/lib/skins/starterSkins';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { tricks } from '@/components/ui/companion/tricks';
import {
  BuddyFly, GiftExample, GiftHaul, giftPairs, giftPause, GoldenBuddy, preyFill, QuestCard, QuestFlies, QuestTally, StreakCard, useQuest,
  type GiftPhase, type QuestFlyKey,
} from './PlusExamples';
import { PhoneArt, needsPhoneArt, SeasonBoard, type SeasonHaul } from './SeasonExample';
import {
  boardLook, boards, FlyingItem, leapHaul, SideGift, LeapGifts, LimitBoard, OfferTile, PerkBoard, RefreshBoard, refreshes, StickerPin, touchdown, wearTime,
  type BoardId, type LaunchSpot, type Offer, type Perk, type Phase,
} from './PlusMoments';
import { LilyPadArt } from './PondArt';
import {
  playBoxPop, playBoxShake, playComboChime, playEquip, playFlyLand, playPop, playQuestReady, playSuccess, playTaskDone, playThwip, playTick,
} from '@/lib/catchSounds';
import { SheetEnteredContext } from '@/lib/sheetEntered';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import type { PlusPreviewPayload } from '@/hooks/usePlusPreview';
import { hapticHeavy, hapticImpact, hapticSelect, hapticSuccess, hapticTick } from '@/lib/haptics';
import { PLUS_PERKS, prizeName, type PaywallContext, type PlusBenefit } from '@/lib/plusPaywall';
import { DEFAULT_ROOM_LOOK } from '@/lib/room/catalog';
import { pieceKey, seasonPrizeAtTier, seasonStops, type PlusFocus, type PreviewPrize, type SeasonPiece } from '@/lib/plus/rewards';
import { PreviewStory, PreviewWardrobe } from './PreviewStory';
import { BuddyIcon, PrizeArt } from './PrizeArt';
import { CoachExample } from './CoachExample';
import styles from './PlusPlayground.module.css';

const RoomPreview = dynamic(() => import('@/components/room/RoomPreview').then((mod) => mod.RoomPreview), { ssr: false });

const friendLook: FrogStampIndices = { skin: 2, hat: 35 };
const seasonSpot: LaunchSpot = { x: 50, y: -30, hang: -34, scale: .7 };
let nextPair = Math.floor(Math.random() * giftPairs.length);

type Scene = 'companion' | 'gifts' | 'quests' | 'rest' | 'season' | 'feature' | 'finale';
export const waters = ['blue', 'violet', 'sunset', 'night'] as const;
const sceneWater: Partial<Record<Scene, typeof waters[number]>> = { companion: 'blue', gifts: 'violet', rest: 'sunset', season: 'night' };
const momentWater: Partial<Record<Moment, typeof waters[number]>> = { looks: 'violet', wishlist: 'violet', special: 'sunset', offer: 'sunset', sale: 'sunset' };

type Haul = SeasonHaul & {
  worn: SeasonPiece[];
  flights: Array<{ piece: SeasonPiece; from: LaunchSpot; landed: boolean }>;
};

const wornSlot = ({ prize: { item } }: SeasonPiece) =>
  item && item.slot !== 'container' && item.slot !== 'background' ? item.slot : undefined;

function showpieces(pieces: SeasonPiece[]) {
  const slots = new Set<string>();
  const outfits = pieces.filter((piece) => {
    const slot = wornSlot(piece);
    if (!slot || slots.has(slot) || needsPhoneArt(piece.prize.item)) return false;
    slots.add(slot);
    return true;
  }).slice(0, 3);
  return outfits.length ? outfits : pieces.slice(0, 1);
}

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

const scenes: Array<{ id: Scene; label: string; icon: IconName | 'buddy' }> = [
  { id: 'companion', label: 'Buddy', icon: 'buddy' },
  { id: 'gifts', label: 'Gifts', icon: 'closetGifts' },
  { id: 'quests', label: 'Quests', icon: 'quests' },
  { id: 'rest', label: 'Days off', icon: 'dayOff' },
];

type Moment = BoardId | 'offer' | 'sale' | 'refresh' | 'trade' | 'leap' | 'room';

const benefitBoards: Partial<Record<NonNullable<PlusBenefit['id']>, Moment>> = {
  looks: 'looks', wishlist: 'wishlist', tags: 'tags', special: 'special', sale: 'special',
  shopRefresh: 'refresh', tradeReroll: 'trade', league: 'leap',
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
      <div className={styles.actors} data-loop={(trick !== null && tricks[trick].emote === 'dizzy') || undefined}>
        <PlusPad />
        <Pet look={look} frog={frog} frozen={frozen} showFly={false} />
        <GoldenBuddy mystery={mystery} trick={trick === null ? undefined : tricks[trick]} playId={playId} onPlay={onPlay} />
      </div>
    </div>
  );
}

function Pet({ look, frog, body, frozen, showFly, mouthOpen }: {
  mouthOpen?: boolean;
  body?: React.RefObject<HTMLDivElement | null>;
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
    <div ref={body} className={styles.pet} data-hat={look.hat || undefined} aria-hidden>
      {frozen ? frame : (
        <Frog ref={frog} indices={look} width="100%" height="100%" visualOffsetY={0} placeholder={frame} mouthOffset="auto" mouthOpen={mouthOpen} />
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
  const body = useRef<HTMLDivElement>(null);
  const demoPage = useRef<HTMLElement>(null);
  const frozen = !!useReducedMotion();
  const first = context.benefits[0];
  const initialSeason: PreviewPrize | undefined = focus?.kind === 'season' && focus.prizes[0]
    ? { ...focus.prizes[0], season: focus.name, reached: focus.reached, tier: focus.tier, track: focus.track }
    : seasonPrize;
  const season = initialSeason && seasonPrizeAtTier(initialSeason, demo.tier, demo.prizeIndex);
  const pass = initialSeason && seasonStops(initialSeason);
  const ready = pass?.ready.length ?? 0;
  const collects = ready > 0 && !(focus?.kind === 'season' && !focus.reached);
  const goal = pass && !collects ? pass.stops.find(({ tier }) => tier === initialSeason!.tier)?.pieces
    .find(({ prize: { reward, item } }) => reward === initialSeason!.reward || (!!item && item.name === initialSeason!.item?.name)) : undefined;
  const takes = !pass ? [] : collects ? pass.ready : goal ? [goal] : [];
  const flown = collects ? showpieces(takes) : takes;
  const [haul, setHaul] = React.useState<Haul | null>(null);
  const tapped = pass?.stops.find(({ tier }) => tier === demo.tier)?.pieces[demo.prizeIndex ?? 0];
  const kept: Haul = haul ?? (demo.wearing && pass ? {
    taken: [...takes, ...(tapped ? [tapped] : [])].map(pieceKey), level: Math.max(pass.current, goal?.tier ?? 0),
    worn: [...flown, ...(tapped ? [tapped] : [])], flights: [],
  } : { taken: [], level: pass?.current ?? 0, worn: [], flights: [] });
  const collecting = !!haul && !demo.wearing;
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
  const moment: Moment | undefined = scene !== 'feature' || fromPreview || coach || stickers ? undefined
    : focus?.kind === 'room' ? 'room'
    : offer && (first?.id === 'special' || first?.id === 'sale') ? first.id === 'sale' ? 'sale' : 'offer'
    : first?.id ? benefitBoards[first.id] : undefined;
  const boardId = moment && moment in boards ? moment as BoardId : undefined;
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
    gifts: 'Two prizes per gift',
    quests: 'Double quest flies',
    rest: 'Streak protection',
    season: 'Season rewards',
    finale: 'Everything in Plus',
  };
  const showPreview = scene === 'feature' && fromPreview;
  const seasonVisible = scene === 'season' && season;
  const welcome = showPreview && intro;
  const outfits = recap?.earned.outfits ?? [];
  const count = outfits.length + Number(!!recap?.nextPrize);
  const rewardIndex = Math.min(demo.rewardIndex ?? 0, Math.max(0, count - 1));
  const owned = showPreview ? outfits[rewardIndex] : undefined;
  const next = showPreview && !owned ? recap?.nextPrize : undefined;
  const item = owned ?? next?.item;
  const wearable = item && item.slot !== 'container' && item.slot !== 'background' ? item : null;
  const room = scene === 'feature' && focus?.kind === 'room' ? focus : null;
  const leapPrizes = focus?.kind === 'leap' ? focus.prizes.filter(({ reward }) => reward.type !== 'FLIES' || reward.amount !== 0) : [];
  const [running, setRunning] = React.useState(false);
  const [tryingOn, setTryingOn] = React.useState<number>();
  const [giftPhase, setGiftPhase] = React.useState<GiftPhase>('idle');
  const opening = giftPhase !== 'idle';
  const firstLanded = giftPhase === 'first' || giftPhase === 'bonus';
  const pair = scene === 'gifts' && demo.gift !== null ? giftPairs[demo.gift] : undefined;
  const [sample, setSample] = React.useState(() => nextPair++ % giftPairs.length);
  const outfit = pair ? { ...look, hat: pair.hat, hand_item: pair.hand_item }
    : scene === 'gifts' ? { ...look, hat: firstLanded ? giftPairs[sample].hat : 0, hand_item: 0 } : look;
  const pond = useRef<HTMLDivElement>(null);
  const accessory = showPreview ? wearable : null;
  const wornItems = seasonVisible ? kept.worn.flatMap(({ prize: { item } }) => item && item.slot !== 'container' && item.slot !== 'background' ? [{ ...item, slot: item.slot }] : []) : [];
  const sidePrize = seasonVisible ? [...kept.worn].reverse().find((piece) => !wornSlot(piece)) : undefined;
  const flownSide = seasonVisible ? [...kept.flights].reverse().find(({ piece }) => !wornSlot(piece)) : undefined;
  const phone = needsPhoneArt(accessory ?? wornItems.filter(({ slot }) => slot === 'hand_item').pop());
  const turn = demo.turn ?? 0;
  const picked = running ? tryingOn : demo.pick;
  const played = scene === 'feature' && !!demo.played;
  const phase: Phase = running ? 'run' : {
    companion: demo.trick !== null, gifts: demo.gift !== null, quests: demo.quest, rest: demo.covered, season: demo.wearing, feature: played, finale: true,
  }[scene] ? 'done' : 'idle';
  const spins = moment === 'refresh' || moment === 'trade';
  const swatch = spins && turn > 0 ? refreshes[turn][0] : undefined;
  const stickerIndex = demo.stickerIndex ?? 0;
  const featured = scene === 'feature' && !fromPreview ? stickers?.[stickerIndex] : undefined;
  const dressed: FrogStampIndices = featured ? friendLook : scene === 'finale' ? { ...look, ...giftPairs[sample] }
    : wornItems.length ? { ...outfit, ...Object.fromEntries(wornItems.map((worn) => [worn.slot, needsPhoneArt(worn) ? 0 : worn.riveIndex])) }
    : accessory ? { ...outfit, [accessory.slot]: phone ? 0 : accessory.riveIndex }
    : boardId && picked !== undefined ? { ...outfit, ...boardLook(boardId, picked) }
    : swatch ? { ...outfit, [swatch.slot]: swatch.riveIndex }
    : moment === 'offer' || moment === 'sale' ? { ...outfit, [offer!.slot]: played ? offer!.riveIndex : 0 }
    : outfit;
  const pet = name?.trim() || 'your frog';
  const [effect, setEffect] = React.useState(0);
  const reveal = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touch = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flightTimers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const clearTimers = () => {
    flightTimers.current.forEach(clearTimeout);
    flightTimers.current = [];
    clearTimeout(reveal.current);
    clearTimeout(touch.current);
    clearTimeout(show.current);
  };
  React.useEffect(() => clearTimers, []);

  const trick = demo.trick === null ? undefined : tricks[demo.trick];
  const meetBuddy = ended ? 'Meet the firefly' : 'Meet your firefly';
  const nextTrick = ((demo.trick ?? -1) + 1) % tricks.length;
  const featureStory: { title: string; text: string } = {
    looks: { title: `Save ${PLUS_PERKS.looks.plus} looks`, text: `Free keeps ${PLUS_PERKS.looks.free}. Tap one to change outfits.` },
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
  }[moment ?? 'room'];
  const story = {
    companion: { title: `A golden firefly for ${pet}`, text: 'Only with Plus, at home and in the closet.' },
    gifts: { title: 'Two prizes in every gift', text: 'Free gives one. Plus adds another.' },
    quests: { title: 'Quests pay double', text: 'One daily quest, twice the flies.' },
    rest: { title: 'Keep your streak', text: 'A free Lily Pad covers one day off a month.' },
    finale: { title: 'Everything in Plus', text: `Same tasks. More for ${pet}.` },
    season: {
      title: !collects ? 'Extra season prizes' : ready === 1 ? 'A prize is waiting' : `${ready} prizes are waiting`,
      text: !season ? 'Finish tasks and collect more with Plus.'
        : tapped ? `${prizeName(season)} ${season.reached ? 'is ready' : 'waits'} at Tier ${season.tier}.`
        : collects ? `You already reached Tier\u00a0${pass!.current}. Plus collects ${ready === 1 ? 'it' : 'them all'}.`
        : ready ? `Reach Tier ${season.tier} for this one. ${ready} more ${ready === 1 ? 'is' : 'are'} ready now.`
        : `Finish tasks to reach Tier ${season.tier}.`,
    },
    feature: featured ? {
      title: 'Animated stickers', text: `Send ${stickers!.length} new ones to friends every day.`,
    } : coach ? { title: 'Your weekly AI coach', text: 'A plan that fits how your days really go.' } : featureStory,
  }[scene];
  const journey = options.map(({ id }) => id).filter(id => id !== 'feature' || !fromPreview);
  const done = demo.done ?? [];
  const here = journey.indexOf(scene);
  const upcoming = [...journey.slice(here + 1), ...journey.slice(0, Math.max(0, here))].find(id => !done.includes(id));
  const nextStop = options.find(({ id }) => id === upcoming);

  const select = (id: Scene, seen = done) => {
    if (id === scene) return;
    demoPage.current?.scrollTo({ top: 0 });
    clearTimers();
    setGiftPhase('idle');
    setRunning(false);
    setTryingOn(undefined);
    setHaul(null);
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
  const bump = (strength = 1) => {
    if (frozen) return;
    body.current?.animate([
      { transform: 'none' },
      { transform: `scale(${1 + .07 * strength}, ${1 - .1 * strength})`, offset: .28 },
      { transform: `scale(${1 - .025 * strength}, ${1 + .045 * strength})`, offset: .62 },
      { transform: 'none' },
    ], { duration: 420, easing: 'ease-out' });
  };
  const receive = (landed: () => void, strength = 1) => {
    clearTimers();
    body.current?.animate([
      { transform: 'none', offset: 0 },
      { transform: 'none', offset: .5 },
      { transform: 'scale(.985, 1.035)', offset: .63 },
      { transform: 'none', offset: touchdown },
      { transform: `scale(${1 + .08 * strength}, ${1 - .1 * strength})`, offset: .74 },
      { transform: `scale(${1 - .02 * strength}, ${1 + .035 * strength})`, offset: .83 },
      { transform: `scale(${1 + .02 * strength}, ${1 - .02 * strength})`, offset: .91 },
      { transform: 'none', offset: 1 },
    ], { duration: wearTime, easing: 'linear' });
    touch.current = setTimeout(() => {
      playEquip();
      hapticImpact();
    }, wearTime * touchdown);
    reveal.current = setTimeout(landed, wearTime);
  };
  const finish = (patch: Partial<DemoState>) => {
    setRunning(false);
    onChange({ ...demo, scene, done: done.includes(scene) ? done : [...done, scene], ...patch });
    setEffect(n => n + 1);
    hapticSuccess();
    if (!frozen && scene !== 'companion') frog.current?.fireEmote('loveHeartbeat');
    onStep(`sample_${scene}`);
  };
  const showTrick = (index: number) => {
    clearTimers();
    playPop(2);
    finish({ trick: index });
  };
  const buddyArrived = () => {
    playComboChime(2);
    hapticImpact();
    if (trick) frog.current?.fireEmote(trick.emote);
    if (demo.trick === null || demo.trick >= tricks.length - 1 || welcome) return;
    show.current = setTimeout(() => {
      setEffect(n => n + 1);
      onChange({ ...demo, scene, trick: nextTrick });
    }, 1700);
  };
  const launchBonus = () => {
    setGiftPhase('bonus');
    playPop(3);
    receive(() => {
      setGiftPhase('idle');
      playSuccess();
      finish({ gift: sample });
    }, .5);
  };
  const launchHat = () => {
    setGiftPhase('hat');
    playBoxPop();
    receive(() => {
      setGiftPhase('first');
      hapticSelect();
      reveal.current = setTimeout(launchBonus, giftPause);
    });
  };
  const lidOpened = () => {
    if (giftPhase !== 'opening') return;
    clearTimeout(reveal.current);
    reveal.current = setTimeout(launchHat, 420);
  };
  const openGift = () => {
    if (opening || pair) return;
    if (frozen) {
      playBoxPop();
      return finish({ gift: sample });
    }
    hapticSelect();
    setGiftPhase('opening');
    playBoxShake();
    reveal.current = setTimeout(launchHat, 1200);
  };
  const reset = () => {
    clearTimers();
    if (scene === 'gifts') setSample(nextPair++ % giftPairs.length);
    setHaul(null);
    playTick();
    hapticSelect();
    setEffect(0);
    const initial = { companion: { trick: null }, gifts: { gift: null }, quests: { quest: false },
      rest: { covered: false },
      season: { wearing: false, tier: undefined, prizeIndex: undefined },
      feature: { played: false, turn: 0, pick: undefined }, finale: { done: [], scene: journey[0] } };
    onChange({ ...demo, ...initial[scene] });
  };
  const launch = (piece: SeasonPiece) => {
    const { slot } = piece.prize.item ?? {};
    const key = pieceKey(piece);
    if (slot === 'skin' || needsPhoneArt(piece.prize.item)) {
      playEquip();
      hapticImpact();
      bump();
      setHaul((now) => now && { ...now, taken: [...now.taken, key], worn: [...now.worn, piece] });
      return;
    }
    const tile = demoPage.current?.querySelector(`[data-piece="${key}"]`)?.getBoundingClientRect();
    const box = pond.current?.getBoundingClientRect();
    const from: LaunchSpot = !tile || !box?.width ? seasonSpot : {
      x: (tile.x + tile.width / 2 - box.x) / box.width * 100, y: (tile.y + tile.height / 2 - box.y) / box.width * 100,
      hang: (tile.y - box.y) / box.width * 100 - 2, scale: .7,
    };
    playThwip();
    hapticTick();
    setHaul((now) => now && { ...now, taken: [...now.taken, key], flights: [...now.flights, { piece, from, landed: false }] });
    flightTimers.current.push(setTimeout(() => {
      playEquip();
      hapticImpact();
      bump(.8);
    }, wearTime * touchdown), setTimeout(() => setHaul((now) => now && {
      ...now, worn: [...now.worn, piece],
      flights: now.flights.map((flight) => flight.piece === piece ? { ...flight, landed: true } : flight),
    }), wearTime));
  };
  const later = (at: number, action: () => void) => flightTimers.current.push(setTimeout(action, at));
  const collectSeason = () => {
    if (haul || !pass) return;
    const landed = () => {
      playSuccess();
      finish({ wearing: true, tier: undefined, prizeIndex: undefined });
    };
    if (frozen) return landed();
    clearTimers();
    setHaul({ taken: [], level: pass.current, worn: [], flights: [] });
    const climbed = goal ? pass.stops.filter(({ tier }) => tier > pass.current && tier <= goal.tier) : [];
    const stride = Math.max(150, Math.min(380, 1300 / Math.max(1, climbed.length)));
    climbed.forEach(({ tier }, i) => later(i * stride, () => {
      playTick();
      hapticTick();
      setHaul((now) => now && { ...now, level: tier });
    }));
    let at = climbed.length ? climbed.length * stride + 260 : 0;
    let end = at;
    const quick = Math.max(90, Math.min(240, 1600 / Math.max(1, takes.length)));
    takes.forEach((piece, i) => {
      const flies = flown.includes(piece);
      later(at, () => {
        if (flies) return launch(piece);
        playFlyLand(Math.min(i, 7));
        hapticTick();
        setHaul((now) => now && { ...now, taken: [...now.taken, pieceKey(piece)] });
      });
      end = Math.max(end, at + (flies ? wearTime : 320));
      at += flies ? 560 : quick;
    });
    later(end + 40, landed);
  };
  const tryPrize = (piece: SeasonPiece) => {
    if (collecting || !pass) return;
    const { tier, index: prizeIndex } = piece;
    const base = takes.map(pieceKey);
    clearTimers();
    setHaul({ ...kept, taken: base, worn: kept.worn.filter((worn) => !tapped || pieceKey(worn) !== pieceKey(tapped)), flights: [] });
    onChange({ ...demo, scene, wearing: true, tier, prizeIndex });
    if (frozen) return setHaul(null);
    launch(piece);
    later(wearTime + 40, () => finish({ wearing: true, tier, prizeIndex }));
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
  const payQuest = () => run(playTaskDone, questPaid);
  const flyRefs = useRef<Record<string, HTMLElement | null>>({});
  const tongue = useFrogTongue({
    frogRef: frog, frogBoxRef: body, flyRefs, durationMs: 1000, originYOffset: 0,
    trackMovingTarget: true, reactAfterSwallow: true, allowCameraFollow: false,
  });
  const [preySize, setPreySize] = React.useState(40);
  const catchFly = (key: QuestFlyKey, onPersist: () => void) => {
    setPreySize(Math.round((flyRefs.current[key]?.clientWidth ?? 27) * preyFill));
    void tongue.triggerTongue({ key, completed: false, onPersist });
  };
  const questBeat = (beat: number) => {
    if (beat === 0) playQuestReady();
    else if (beat === 3) {
      playPop(3);
      hapticImpact();
    }
  };
  const quest = useQuest(scene === 'quests' ? phase : 'idle', catchFly, questBeat, questPaid);
  const rescued = () => finish({ covered: true });
  const rescue = () => run(() => playThwip({ duration: .5 }), rescued);
  const landPad = (beat: number) => {
    if (beat === 0) {
      playEquip();
      hapticHeavy();
    } else playSuccess();
  };
  const unveiled = () => {
    playSuccess();
    finish({ played: true, pick: boardId === 'looks' ? boards.looks.total - 1 : undefined });
  };
  const unveil = () => run(playTick, unveiled);
  const fillSlot = (_: number, step: number) => {
    if (step % (boardId === 'tags' ? 12 : 2)) return;
    playPop(Math.floor(step / (boardId === 'tags' ? 12 : 2)));
    hapticTick();
  };
  const tryPiece = (pick: number) => {
    playEquip();
    bump(.6);
    hapticSelect();
    onChange({ ...demo, scene, pick });
    if (!frozen) frog.current?.fireEmote('hop');
  };
  const offerBeat = (beat: number) => {
    if (beat === 0) {
      if (moment === 'sale') hapticHeavy();
      playBoxPop();
    } else if (beat === 1) {
      playThwip();
      receive(() => undefined);
    }
  };
  const leapBeat = (beat: number) => {
    if (beat >= leapHaul(leapPrizes).length) return;
    playFlyLand(beat * 2);
    hapticImpact();
  };
  const spin = () => {
    if (played) return reset();
    const next = turn + 1;
    playThwip();
    bump(.6);
    if (next === refreshes.length - 1) return finish({ turn: next, played: true });
    hapticImpact();
    onChange({ ...demo, scene, turn: next });
  };
  const pinned = () => {
    playSuccess();
    finish({ played: true });
  };
  const sendSticker = () => run(playThwip, pinned);
  const stickerBeat = (beat: number) => {
    if (beat !== 1) return;
    playEquip();
    hapticImpact();
  };
  const retry = { companion: 'Next trick', finale: 'Start again', gifts: 'Another sample', quests: 'Replay',
    rest: 'Replay', season: 'Replay', feature: 'Replay' }[scene];
  const showCoach = coach && scene === 'feature';
  const coachStep = demo.coachStep ?? 0;
  const showBoard = showCoach || !!boardId || spins || scene === 'quests' || scene === 'rest' || scene === 'finale' || (scene === 'season' && !!season);
  const showRow = scene === 'quests' || scene === 'gifts' || moment === 'leap' || !!featured;
  const perks: Perk[] = [
    { id: 'companion', art: <BuddyIcon size={44} />, value: 'Firefly', label: 'buddy' },
    { id: 'gifts', art: <Icon name="closetGifts" size={40} />, value: '2 prizes', label: 'in every gift' },
    { id: 'quests', art: <Icon name="x2" size={40} />, value: 'Double flies', label: 'on daily quests' },
    { id: 'rest', art: <Icon name="dayOff" size={42} />, value: '1 day off', label: 'every month' },
  ];
  const perksReady = () => {
    playSuccess();
    hapticSuccess();
    frog.current?.fireEmote('loveHeartbeat');
    onStep('explored_all');
  };
  const pickSticker = (index: number) => {
    if (running) return;
    playPop();
    hapticSelect();
    onChange({ ...demo, scene, stickerIndex: index, played: false });
    onStep('preview_sticker');
  };
  const nextCoachStep = () => {
    const step = coachStep + 1;
    playTick();
    onChange({ ...demo, scene, coachStep: step, played: step === 2, done: step === 2 && !done.includes(scene) ? [...done, scene] : done });
  };
  const play = scene === 'companion' ? () => showTrick(nextTrick)
    : scene === 'gifts' ? openGift
    : scene === 'quests' ? payQuest
    : scene === 'rest' ? rescue
    : scene === 'season' ? takes.length ? collectSeason : undefined
    : scene === 'finale' || showPreview ? undefined
    : featured ? sendSticker
    : showCoach ? nextCoachStep
    : spins ? spin
    : moment === 'room' ? unveiled
    : moment ? unveil : undefined;
  const entered = useContext(SheetEnteredContext);
  const autoplay = useRef(play);
  React.useEffect(() => { autoplay.current = play; });
  const waiting = entered && !!play && phase === 'idle' && !opening && !collecting;
  const pause = showCoach ? 2600 : scene === 'season' ? 1500 : scene === 'companion' ? 450 : spins && turn > 0 ? 950 : 850;
  React.useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => autoplay.current?.(), pause);
    return () => clearTimeout(timer);
  }, [waiting, pause, scene, stickerIndex, turn, coachStep]);
  return (
    <div className={styles.play} data-scene={scene} data-water={scene === 'feature' ? (moment ? momentWater[moment] : stickers ? 'violet' : coach ? 'night' : undefined) : sceneWater[scene]} data-preview={showPreview || undefined} data-welcome={welcome || undefined} data-board={showBoard || undefined} data-row={showRow || undefined} data-moment={moment}>
      <section ref={demoPage} className={styles.page}>
        {showPreview ? (
          <PreviewStory intro={intro} ended={ended} pet={pet} endDate={endDate} recap={recap} loading={loadingRecap} />
        ) : (
          <div className={styles.story} aria-live="polite">
            <h2>{story.title}</h2>
            <p>{story.text}</p>
          </div>
        )}
        <div className={styles.stage}>
          {showCoach && <CoachExample step={coachStep} />}
          {boardId && <LimitBoard id={boardId} phase={phase} picked={picked} onBeat={fillSlot} onDone={unveiled} onPick={tryPiece} />}
          {scene === 'quests' && <QuestCard quest={quest} />}
          {seasonVisible && <SeasonBoard name={seasonVisible.season} stops={pass!.stops} haul={kept} total={collects ? ready : 0} start={collects ? pass!.ready[0].tier : undefined} busy={!demo.wearing} onTry={tryPrize} />}
          {scene === 'rest' && <StreakCard phase={phase} onBeat={landPad} onDone={rescued} />}
          {scene === 'finale' && <PerkBoard perks={perks} onReady={perksReady} />}
          {spins && <RefreshBoard turn={turn} trade={moment === 'trade'} />}
          <div className={styles.scene}>
            {room ? (
              <RoomPreview look={played ? room.look : { ...room.look, [room.spot]: DEFAULT_ROOM_LOOK[room.spot] }} spot={room.spot} frogIndices={room.frogIndices}
                night={night} onNightChange={setNight} />
            ) : (
              <>
                <div className={styles.actors} ref={pond} data-loop={(scene === 'companion' && trick?.emote === 'dizzy') || undefined}>
                  <PlusPad />
                  {next && showPreview && !wearable ? (
                    <div className={styles.bonusPreview}>
                      <PrizeArt live prize={next} className={styles.prize} />
                    </div>
                  ) : (
                    <Pet look={dressed} frog={frog} body={body} frozen={frozen}
                      showFly={showPreview && !welcome} mouthOpen={!!tongue.grab} />
                  )}
                  {featured && <StickerPin sticker={featured} from={stickerIndex - 1} phase={phase} onBeat={stickerBeat} onDone={pinned} />}
                  {(welcome || scene === 'companion') && (
                    <GoldenBuddy entrance={!welcome} onArrive={buddyArrived} trick={trick} playId={effect}
                      onPlay={() => welcome ? select('companion') : showTrick(nextTrick)} />
                  )}
                  {scene === 'gifts' && <GiftExample choice={demo.gift ?? sample} phase={giftPhase} complete={!!pair} onLid={lidOpened} />}
                  {(moment === 'offer' || moment === 'sale') && offer && (
                    <OfferTile item={offer} sale={moment === 'sale'} phase={phase} onBeat={offerBeat} onDone={unveiled} />
                  )}
                  {scene === 'quests' && <QuestFlies quest={quest} flyRefs={flyRefs} />}
                  {seasonVisible && kept.flights.map(({ piece, from, landed }) => wornSlot(piece) && (
                    <FlyingItem key={pieceKey(piece)} item={piece.prize.item!} from={from} landed={landed} />
                  ))}
                  {flownSide ? (
                    <SideGift key={pieceKey(flownSide.piece)} from={flownSide.from}><PrizeArt live prize={flownSide.piece.prize} className="size-full" /></SideGift>
                  ) : sidePrize && (
                    <SideGift still from={seasonSpot}><PrizeArt live prize={sidePrize.prize} className="size-full" /></SideGift>
                  )}
                  {phone && <PhoneArt held />}
                </div>
              </>
            )}
          </div>
          {scene === 'gifts' && <GiftHaul choice={demo.gift ?? sample} count={pair ? 2 : firstLanded ? 1 : 0} />}
          {scene === 'quests' && <QuestTally eaten={quest.eaten} />}
          {moment === 'leap' && <LeapGifts prizes={leapPrizes} phase={phase} onBeat={leapBeat} onDone={unveiled} />}
          {featured && stickers && (
            <div className={styles.stickerRow} role="group" aria-label="Today's Plus stickers">
              {stickers.map(({ id, name: label }, index) => (
                <button type="button" key={id} aria-pressed={index === stickerIndex} aria-label={`Send ${label}`} onClick={() => pickSticker(index)}>
                  <PondSticker id={id} size={64} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className={styles.controls}>
          {showPreview && !intro && recap && count > 0 ? (
            <PreviewWardrobe recap={recap} index={rewardIndex} change={rewardIndex => {
              playEquip();
              finish({ rewardIndex });
            }} />
          ) : loadingSeason && scene === 'season' ? (
            <span className={styles.sampleAction} role="status">Loading season rewards…</span>
          ) : showPreview ? (
            <button type="button" className={styles.sampleAction} onClick={() => select('companion')}>
              {meetBuddy}<ArrowRight size={19} strokeWidth={2.6} aria-hidden />
            </button>
          ) : (
            <>
              {play && (
                <button type="button" className={styles.replay} aria-label={retry} disabled={phase !== 'done'}
                  onClick={() => showCoach ? onChange({ ...demo, played: false, coachStep: 0 })
                    : scene === 'companion' ? showTrick(nextTrick) : reset()}>
                  <RotateCcw size={20} strokeWidth={2.6} aria-hidden />
                </button>
              )}
              <button type="button" className={styles.next} onClick={() => scene === 'finale' ? select(journey[0], []) : select(upcoming ?? 'finale', done.includes(scene) ? done : [...done, scene])}>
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
          <button key={id} type="button" aria-pressed={id === scene} onClick={() => select(id)}>
            {id === scene && <motion.span layoutId={frozen ? undefined : 'selected-plus-scene'}
              className={styles.selection} transition={{ duration: 0.18, ease: 'easeOut' }} />}
            {icon === 'buddy' ? <BuddyIcon size={34} /> : <Icon name={icon} size={32} />}
            <span className={styles.shortLabel}>{label}</span>
            <span className={styles.fullLabel}>{benefitLabels[id]}</span>
          </button>
        ))}
      </nav>
      {tongue.grab && createPortal(<div className="relative z-[10010]"><CatchOverlay catchState={tongue} flySize={preySize} /></div>, document.body)}
    </div>
  );
}
