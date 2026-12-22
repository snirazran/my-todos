'use client';

import React, { useContext, useRef } from 'react';
import dynamic from 'next/dynamic';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Hand, RotateCcw, Shirt } from 'lucide-react';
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
import { Splash, WaterLily } from './PondArt';
import { playBoxPop, playBoxShake, playCelebrate, playEquip, playPop, playSuccess, playTaskAdd, playTick } from '@/lib/catchSounds';
import { SheetEnteredContext } from '@/lib/sheetEntered';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import type { PlusPreviewPayload } from '@/hooks/usePlusPreview';
import { hapticSelect, hapticSuccess } from '@/lib/haptics';
import { prizeName, type PaywallContext } from '@/lib/plusPaywall';
import { seasonPrizeAtTier, type PlusFocus, type PreviewPrize } from '@/lib/plus/rewards';
import { PreviewStory, PreviewWardrobe } from './PreviewStory';
import { PrizeArt } from './PrizeArt';
import { CoachExample, CoachControl } from './CoachExample';
import styles from './PlusPlayground.module.css';

const RoomPreview = dynamic(() => import('@/components/room/RoomPreview').then((mod) => mod.RoomPreview), { ssr: false });

type Scene = 'companion' | 'gifts' | 'quests' | 'rest' | 'feature';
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
};

export const EMPTY_DEMO: DemoState = { scene: null, trick: null, gift: null, quest: false, covered: false, wearing: false };

const scenes: Array<{ id: Scene; label: string; icon: IconName }> = [
  { id: 'companion', label: 'Buddy', icon: 'frogPlus' },
  { id: 'gifts', label: 'Gifts', icon: 'closetGifts' },
  { id: 'quests', label: 'Quests', icon: 'quests' },
  { id: 'rest', label: 'Days off', icon: 'lilyPad' },
];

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
  demo, onChange, look, name, context, focus, seasonPrize, loadingSeason, recap, ended, endDate, loadingRecap, fromPreview, placement, onStep,
}: {
  demo: DemoState;
  onChange: (value: DemoState) => void;
  look: FrogStampIndices;
  name?: string;
  context: PaywallContext;
  focus?: PlusFocus;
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
  const seasonTab = !fromPreview && (!!season || placement === 'season_plus_track' || placement === 'settings_menu');
  const coach = first?.id === 'coach' && !focus && !seasonTab && !fromPreview;
  const stickers = focus?.kind === 'stickers' ? focus.stickers : undefined;
  const feature = !!focus || seasonTab || fromPreview || (first?.id !== 'gifts' && first?.id !== 'lilyPad');
  const scene = demo.scene ?? (feature && (fromPreview || placement !== 'settings_menu') ? 'feature'
    : first?.id === 'lilyPad' ? 'rest' : placement === 'first_gift' ? 'gifts' : 'companion');
  const options = feature ? [
    { id: 'feature' as const, icon: fromPreview ? 'frogPlus' : first?.icon ?? 'frogPlus', label: intro ? 'Plus' : stickers ? 'Stickers' : coach ? 'Coach' : seasonTab ? 'Season' : fromPreview ? 'Recap' : 'For you' },
    ...scenes,
  ] : scenes;
  const benefitLabels: Record<Scene, string> = {
    feature: intro ? 'Your Plus gift' : stickers ? 'Animated stickers' : coach ? 'Weekly AI coach' : seasonTab ? 'Season rewards' : fromPreview ? 'Your recap' : 'For you',
    companion: 'Golden fly buddy',
    gifts: 'Two prizes per gift',
    quests: 'Double quest flies',
    rest: 'Streak protection',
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
  const prizes = scene === 'feature' && focus?.kind === 'leap' ? focus.prizes : [];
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
  const dressed = accessory ? { ...outfit, [accessory.slot]: phone ? 0 : accessory.riveIndex } : outfit;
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
    companion: !!trick, gifts: !!pair, quests: demo.quest, rest: demo.covered, feature: demo.wearing,
  };
  const story = {
    companion: {
      title: trick?.title ?? `A buddy for ${pet}`,
      text: `Your golden fly keeps ${pet} company at home and in the wardrobe.`,
    },
    gifts: {
      title: pair ? pair.title : 'One gift, two prizes',
      text: pair
        ? `The ${pair.hatName} was inside. Plus added the ${pair.handName}.`
        : 'One prize on Free, two with Plus. Try opening this sample Legendary Gift.',
    },
    quests: {
      title: demo.quest ? 'Two flies for one quest!' : 'Water the lily',
      text: demo.quest ? 'One fly for the quest and one extra with Plus. Daily quests pay double.'
        : 'This sample quest earns one fly. Help the lily bloom to see what Plus adds.',
    },
    rest: {
      title: demo.covered ? 'Seven days strong!' : 'Save the streak',
      text: demo.covered ? 'Friday is covered. With Plus, you get a free Lily Pad every month.'
        : 'Missed Friday? Use your monthly Plus Lily Pad to keep the streak going.',
    },
    feature: season ? {
      title: prizeName(season),
      text: `${tier} ${free ? `Keep your ${free} and get this bonus with Plus.` : `This is a Plus reward in ${season.season}.`}`,
    } : seasonTab ? {
      title: 'Unlock the Plus track',
      text: 'Finish tasks to climb the season tiers. Plus adds bonus prizes to your free rewards.',
    } : {
      title: `${context.headline} ${context.accent}`,
      text: context.sub || [first?.title, first?.body].filter(Boolean).join('. '),
    },
  }[scene];

  const select = (id: Scene) => {
    if (id === scene) return;
    demoPage.current?.scrollTo({ top: 0 });
    clearTimeout(reveal.current);
    setGiftPhase('idle');
    setEffect(0);
    hapticSelect();
    const greet = showPreview && id === 'companion';
    if (greet) {
      playPop(2);
      if (!frozen) frog.current?.fireEmote(tricks[0].emote);
    }
    onChange({ ...EMPTY_DEMO, scene: id, trick: greet ? 0 : null, stickerIndex: demo.stickerIndex, rewardIndex: demo.rewardIndex });
    onStep(`explore_${id}`);
  };
  const finish = (patch: Partial<DemoState>) => {
    onChange({ ...demo, scene, ...patch });
    setEffect(n => n + 1);
    hapticSuccess();
    if (!frozen && scene !== 'quests' && scene !== 'gifts' && !seasonVisible) frog.current?.fireEmote(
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
      rest: { covered: false }, feature: { wearing: false } };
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
  const water = () => {
    if (demo.quest) return reset();
    playTaskAdd();
    playSuccess();
    finish({ quest: true });
  };
  const rescue = () => {
    playCelebrate();
    finish({ covered: true });
  };
  const retry = { companion: '', gifts: 'Another sample', quests: 'Replay quest',
    rest: 'Replay', feature: season ? 'Back to rewards' : 'Replay' }[scene];
  const ready = tried[scene] && scene !== 'companion';
  const showCoach = coach && scene === 'feature';
  const coachStep = demo.coachStep ?? 0;
  const stickerIndex = demo.stickerIndex ?? 0;
  const featured = scene === 'feature' && stickers?.[stickerIndex];
  const previewSticker = (index: number) => {
    playPop();
    hapticSelect();
    onChange({ ...demo, scene, stickerIndex: index });
    if (!frozen) frog.current?.fireEmote('loveHeartbeat');
    onStep('preview_sticker');
  };
  return (
    <div className={styles.play} data-scene={scene} data-preview={showPreview || undefined} data-welcome={welcome || undefined} data-pass={showTicket} data-coach={showCoach || undefined}>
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
          <div className={styles.scene}>
            {room ? (
              <RoomPreview look={room.look} spot={room.spot} frogIndices={room.frogIndices}
                night={night} onNightChange={setNight} />
            ) : (
              <>
                <Pond />
                <div className={styles.actors} data-unwrapping={opening || !!pair || undefined}
                  data-loop={scene === 'companion' && trick?.emote === 'dizzy' ? true : undefined}>
                  {!!effect && !frozen && scene !== 'companion' && scene !== 'quests' && (
                    <div key={`burst-${effect}`} className={styles.rays}><PurchaseBurst rarity="legendary" size={450} /></div>
                  )}
                  {next && (showPreview || demo.wearing) && !wearable ? (
                    <div className={styles.bonusPreview}>
                      <PrizeArt prize={next} className={styles.prize} />
                    </div>
                  ) : prizes.length ? (
                    <ul className={styles.prizes}>
                      {prizes.map((prize, i) => (
                        <li key={i}>
                          <PrizeArt prize={prize} className={styles.prize} />
                          <span>{prizeName(prize)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    (scene !== 'gifts' || opening || !!pair) &&
                      <Pet look={dressed} frog={frog} frozen={frozen}
                      showFly={!welcome && !featured && !showCoach && !showTicket && scene !== 'companion' && (scene !== 'gifts' || !!pair)} />
                  )}
                  {featured && stickers && (
                    <>
                      <FeaturedSticker sticker={featured} />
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
                  {(welcome || scene === 'companion') && (
                    <GoldenBuddy welcome={welcome} trick={trick} playId={effect} hat={!!dressed.hat}
                      onPlay={() => welcome ? select('companion') : showTrick(nextTrick)} />
                  )}
                  {scene === 'gifts' && <GiftExample choice={demo.gift ?? sample} phase={giftPhase} complete={!!pair} onOpen={openGift} onLid={lidOpened} />}
                  {scene === 'quests' && <QuestExample done={demo.quest} water={water} onBloom={() => frog.current?.fireEmote('loveHeartbeat')} />}
                  {scene === 'rest' && <StreakExample covered={demo.covered} rescue={rescue} />}
                  {phone && <PhoneArt held />}
                  {!!effect && !frozen && scene !== 'companion' && scene !== 'quests' && <Splash key={effect} />}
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
          ) : featured && stickers ? (
            <div className={styles.stickerControl} role="group" aria-label="Today's Plus stickers">
              <button type="button" aria-label="Previous sticker"
                onClick={() => previewSticker((stickerIndex + stickers.length - 1) % stickers.length)}>
                <ChevronLeft aria-hidden size={20} strokeWidth={3} />
              </button>
              <span aria-live="polite" aria-atomic="true">{featured.name}</span>
              <button type="button" aria-label="Next sticker"
                onClick={() => previewSticker((stickerIndex + 1) % stickers.length)}>
                <ChevronRight aria-hidden size={20} strokeWidth={3} />
              </button>
            </div>
          ) : showCoach ? (
            <CoachControl className={styles.sampleAction} step={coachStep} advance={nextStep => {
              playTick();
              hapticSelect();
              onChange({ ...demo, scene, coachStep: nextStep });
              if (!frozen && nextStep) frog.current?.fireEmote('loveHeartbeat');
              onStep(['coach_example', 'coach_plan', 'coach_busy'][nextStep]);
            }} />
          ) : ready ? (
            <button type="button" className={styles.sampleAction} onClick={reset}>
              {seasonVisible ? <ChevronLeft size={18} aria-hidden /> : <RotateCcw size={17} aria-hidden />}{retry}
            </button>
          ) : showPreview || scene === 'companion' ? (
            <>
              <button type="button" className={styles.sampleAction}
                onClick={() => showPreview ? select('companion') : showTrick(nextTrick)}>
                {tricks[nextTrick].icon}{showPreview ? meetBuddy : trick ? 'Next trick' : 'Show me a trick'}
              </button>
              {trick && (
                <button type="button" className={`${styles.sampleAction} ${styles.replay}`}
                  aria-label="Replay this trick" onClick={() => showTrick(demo.trick ?? 0)}>
                  <RotateCcw size={19} aria-hidden />
                </button>
              )}
            </>
          ) : scene === 'gifts' ? (
            <button className={styles.sampleAction} type="button" onClick={openGift} aria-disabled={opening && giftPhase !== 'first'}>
              <Icon name={firstLanded ? 'frogPlus' : 'closetGifts'} size={25} />
              {firstLanded ? 'Plus bonus' : opening ? 'Opening…' : 'Open sample gift'}
            </button>
          ) : scene === 'quests' ? (
            <button type="button" role="checkbox" aria-checked="false" className={styles.sampleAction} onClick={water}>
              <span className={styles.checkbox} /> Water the lily
            </button>
          ) : scene === 'rest' ? (
            <button type="button" className={styles.sampleAction} onClick={rescue}>
              <Icon name="lilyPad" size={38} className="-my-[5px]" />Protect Friday
            </button>
          ) : loadingSeason ? (
            <span className={styles.sampleAction} role="status">Loading season rewards…</span>
          ) : next ? (
            <button type="button" className={styles.sampleAction} onClick={() => tryPrize()}>
              {wearable ? <Shirt size={19} aria-hidden /> : <Icon name="frogPlus" size={26} />}
              {wearable ? `Try it on ${pet}` : 'Preview the Plus prize'}
            </button>
          ) : (
            <button type="button" className={styles.sampleAction} onClick={() => select('companion')}>
              <Hand size={19} aria-hidden /> Meet the golden fly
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
            <span className={styles.shortLabel}>{label}</span>
            <span className={styles.fullLabel}>{benefitLabels[id]}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
