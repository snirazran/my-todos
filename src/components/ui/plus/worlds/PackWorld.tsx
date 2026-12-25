'use client';

import { useRef, useState } from 'react';
import { itemArtLarge, itemArtSmall } from '@/components/ui/skins/ItemArt';
import { Icon } from '@/components/ui/Icon';
import { PackArt } from '@/components/ui/packs/PackArt';
import { PrizeCard } from '@/components/ui/win/PrizeCard';
import { PrizeSticker } from '@/components/ui/win/PrizeSticker';
import winStyles from '@/components/ui/win/Win.module.css';
import { drawBeams, drawGuide, drawRays, drawTear, drawTwinkles, GUIDE_SECONDS, guideReach, PackParticles } from '@/components/ui/packs/packFx';
import { playPackBuild, playPackLand, playPackReveal, playPackRise, playPackSnap, playPackTear, playPop } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import {
  createPackPainter, loadPackImages, placePackPoint, stripRest, tearPoint, type PackPainter, type PackPose, type StripPose, type TearSide,
} from '@/lib/packs/packRenderer';
import { PACK_RATIO, PACK_TEAR, PACK_TIERS, RARITY_LIGHT, type PackTier } from '@/lib/packs/tiers';
import type { Rarity } from '@/lib/skins/catalog';
import { giftPairs } from './samples';
import { World, type Stage, type WorldProps } from './World';
import { clamp, easeOut, follow, lerp, place, RAD, shockwave, smooth, spring, swing, wobble } from './motion';
import worldStyles from './World.module.css';
import styles from './PackWorld.module.css';

type Act = 'loading' | 'drop' | 'idle' | 'tear' | 'back' | 'open' | 'first' | 'calm' | 'charge' | 'second' | 'rest';

const TIERS: PackTier[] = ['amazing', 'fancy', 'simple'];
const AGAIN = { x: -122, y: 128, width: 84 };
const SPOTS = [
  { x: -76, y: -78, turn: -8, rarity: 'epic' as Rarity },
  { x: 76, y: 52, turn: 7, rarity: 'legendary' as Rarity },
];
const CARD = 212;
const AUTO_AFTER = 3.4;
const FLIGHT = 0.34;
const SETTLE = 1.1;
const STICKER_AFTER = 0.42;

let nextPair = Math.floor(Math.random() * giftPairs.length);
let nextTier = 0;

function Prize({ item }: { item: { slot: string; riveIndex: number } }) {
  return (
    <span className={winStyles.itemSeat}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={itemArtLarge(item) ?? itemArtSmall(item)} alt="" draggable={false} className={winStyles.item} />
    </span>
  );
}

export function PackWorld({ slot, onDone, onAgain }: WorldProps & { onAgain?: () => void }) {
  const [pair] = useState(() => giftPairs[nextPair++ % giftPairs.length]);
  const [turn] = useState(() => nextTier);
  const tier = TIERS[turn % TIERS.length];
  const after = TIERS[(turn + 1) % TIERS.length];
  const again = useRef<HTMLButtonElement>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [out, setOut] = useState(0);
  const packRef = useRef<HTMLCanvasElement>(null);
  const cards = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const badge = useRef<HTMLSpanElement>(null);
  const flash = useRef<HTMLSpanElement>(null);
  const nothing = useRef(null);
  const items = [{ slot: 'hat', riveIndex: pair.hat }, { slot: 'hand_item', riveIndex: pair.hand_item }];

  const make = (still: boolean) => {
    const particles = new PackParticles();
    const canvas = packRef.current!;
    let painter: PackPainter | null = null;
    let alive = true;
    let act: Act = 'loading';
    let clock = 0;
    let at = 0;
    let tear = 0;
    let backFrom = 0;
    let side: TearSide = 1;
    let grain = 0;
    let crinkle = 0;
    let snapped = 0;
    let gold = 0;
    let slammed = false;
    let landed = false;
    let wave = -9;
    let strip = { x: 0, y: 0 };
    let press = { on: false, x: 0, aim: 0, auto: false, from: 0 };
    const launched = [0, 0];
    const arrived = [false, false];
    const from = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
    let size = { w: 0, h: 0 };
    let last: Stage | null = null;

    let t = 0;
    const enter = (next: Act) => { act = next; at = clock; t = 0; };
    const fit = (stage: Stage) => {
      last = stage;
      if (painter && (size.w !== stage.width || size.h !== stage.height)) {
        size = { w: stage.width, h: stage.height };
        painter.resize(stage.width, stage.height);
      }
    };
    void loadPackImages(tier).then((art) => {
      if (!alive) return;
      painter = createPackPainter(canvas, art);
      if (last) fit(last);
      if (still) {
        launched[0] = launched[1] = -9;
        arrived[0] = arrived[1] = true;
        gold = 1;
        setOut(2);
        enter('rest');
        onDone();
      } else enter('drop');
    }).catch(() => {});

    const cardScale = (stage: Stage, index: number) => (CARD * stage.unit) / (cards[index].current?.offsetWidth || 284);

    const throwCard = (index: number, mouth: { x: number; y: number }) => {
      launched[index] = clock;
      from[index] = mouth;
      hapticHeavy();
      playPackReveal(SPOTS[index].rarity);
      wave = clock;
    };

    const paintCard = (stage: Stage, index: number, peek: number, mouth: { x: number; y: number }, shake: number) => {
      const node = cards[index].current;
      if (!node) return;
      const full = cardScale(stage, index);
      const spot = SPOTS[index];
      const home = { x: stage.x + spot.x * stage.unit, y: stage.y + spot.y * stage.unit };
      const tall = node.offsetHeight;
      if (!launched[index]) {
        node.style.visibility = peek > 0 ? 'visible' : 'hidden';
        node.style.zIndex = '2';
        const small = full * 0.68;
        place(node, mouth.x + Math.sin(clock * 71) * shake, mouth.y - 104 * stage.unit * easeOut(peek) + (tall * small) / 2, Math.sin(clock * 57) * shake * 0.6, small);
        return;
      }
      const t = clock - launched[index];
      node.style.visibility = 'visible';
      node.style.zIndex = index ? '5' : '4';
      const apex = stage.top + 74 * stage.unit;
      if (t < FLIGHT) {
        const k = smooth(t / FLIGHT);
        const pull = Math.sin(Math.PI * k);
        const x = lerp(from[index].x, stage.x + spot.x * 0.5 * stage.unit, k);
        const y = lerp(from[index].y - 40 * stage.unit, apex, k);
        place(node, x, y, index ? 360 * k : -14 * k, full * lerp(0.68, 0.94, k) * (1 - 0.1 * pull), full * lerp(0.68, 0.94, k) * (1 + 0.22 * pull));
        return;
      }
      if (!arrived[index]) {
        arrived[index] = true;
        setOut(index + 1);
        hapticSuccess();
        particles.confetti(stage.x + spot.x * 0.5 * stage.unit, apex, Object.values(RARITY_LIGHT[spot.rarity]), stage.unit);
        if (index) hapticCelebrate();
      }
      const s = t - FLIGHT;
      const drop = spring(s, 5.5, 13);
      const squash = 0.07 * wobble(s - 0.18, 7, 20);
      const calm = clamp((s - 0.9) / 0.8);
      const scale = full * lerp(0.94, 1, spring(s, 6, 16));
      place(node,
        lerp(stage.x + spot.x * 0.5 * stage.unit, home.x, spring(s, 6, 9)),
        lerp(apex, home.y, drop) + 4 * stage.unit * Math.sin(clock * 1.9 + index * 2) * calm,
        lerp(index ? 0 : -14, spot.turn, spring(s, 4.5, 10)) + 9 * swing(s, 5, 11) + 1.4 * Math.sin(clock * 1.4 + index) * calm,
        scale * (1 + squash), scale * (1 - squash));
    };

    return {
      resize: fit,
      stop() {
        alive = false;
        painter?.dispose();
        canvas.width = 0;
        canvas.height = 0;
      },
      down(point: { x: number; y: number }) {
        if (act !== 'idle' && act !== 'back' && act !== 'drop') return;
        press = { on: true, x: point.x, from: point.x, aim: 0, auto: false };
        setHint(null);
      },
      move(point: { x: number; y: number }) {
        if (!press.on || press.auto) return;
        press.x = point.x;
        const travel = point.x - press.from;
        if (Math.abs(travel) < 8) return;
        side = tear < 0.03 ? (travel > 0 ? 1 : -1) : side;
        press.aim = clamp((travel * side) / (150 * (last?.unit ?? 1)));
        if (act === 'idle' || act === 'back') enter('tear');
      },
      up(_: unknown, tapped: boolean) {
        if (!press.on) return;
        press.on = false;
        if (tapped || press.aim > 0.4) {
          press.auto = true;
          if (act === 'idle' || act === 'back') enter('tear');
        }
      },
      frame(dt: number, now: number, stage: Stage) {
        clock = now;
        if (act === 'loading' || !painter) return;
        const { unit, front, back } = stage;
        t = clock - at;
        const wide = 216 * unit;
        const tall = wide * PACK_RATIO;
        const pose: PackPose = {
          x: stage.x, y: stage.y - 8 * unit, width: wide, tilt: 0.6 * Math.sin(clock * 1.7), rotate: 0, scaleX: 1, scaleY: 1, squeeze: 0, crumple: 0, alpha: 1,
        };
        let line = 0;
        let beam = 0;
        let heat = 0;
        let guide = 0;
        let ribbon: StripPose | null = { tear: 0, side, flying: null };
        let shown = act !== 'rest' || !still;

        if (act === 'drop') {
          const fall = clamp(t / 0.42);
          const since = t - 0.42;
          if (since < 0) {
            pose.y = lerp(-tall, pose.y, fall * fall);
            pose.scaleX = lerp(1, 0.9, Math.min(1, fall * 3));
            pose.scaleY = lerp(1, 1.13, Math.min(1, fall * 3));
          } else {
            if (!landed) {
              landed = true;
              hapticImpact();
              playPackLand();
              wave = clock;
            }
            const v = wobble(since, 6, 15) * 0.17;
            pose.scaleX = 1 + v;
            pose.scaleY = 1 - v;
            pose.y += (tall * v) / 2 - 16 * unit * Math.abs(swing(since, 5, 11));
            pose.rotate = -5 * RAD * wobble(since, 3.5, 9);
            if (since > 0.75) {
              enter('idle');
              setHint('Swipe to rip!');
            }
          }
        }
        if (act === 'idle' || act === 'tear' || act === 'back') pose.y += 5 * unit * Math.sin(clock * 2.6) * (act === 'idle' ? 1 : 0);
        if (act === 'idle') {
          const loop = (t % (GUIDE_SECONDS + 0.5));
          if (loop < GUIDE_SECONDS) {
            guide = Math.max(0.001, loop);
            tear = 0.16 * guideReach(loop * 1.5) * (1 - guideReach(loop * 1.5 - 1.05));
          } else tear = 0;
          side = 1;
          if (t > AUTO_AFTER && !press.on) {
            press.auto = true;
            press.aim = 0;
            setHint(null);
            enter('tear');
          }
        }
        if (act === 'tear') {
          if (press.auto) press.aim = Math.min(1, press.aim + dt / 0.42);
          const before = tear;
          tear += (press.aim - tear) * follow(28, dt);
          const gain = Math.max(0, tear - before);
          crinkle += (clamp(gain / Math.max(dt, 0.001) / 2.2) - crinkle) * follow(14, dt);
          pose.tilt = 0;
          pose.rotate = side * 4 * RAD * Math.sin(tear * Math.PI);
          pose.crumple = 0.08 * crinkle + 0.03 * Math.sin(tear * Math.PI);
          line = clamp(tear * 6);
          const tip = placePackPoint(pose, tearPoint(tear, side), PACK_TEAR);
          if (gain > 0.0005 && Math.random() < gain * 70) particles.flakes(tip.x, tip.y, 1, tier, unit, side);
          if (tear - grain > 0.055) {
            grain = tear;
            hapticTick();
            playPackTear(tear);
          }
          if (tear > 0.94) {
            tear = 1;
            snapped = clock;
            strip = stripRest(pose, 1, side);
            particles.flakes(tip.x, tip.y, 18, tier, unit, side);
            hapticImpact();
            playPackSnap();
            setHint(null);
            press.on = false;
            enter('open');
          } else if (!press.on && !press.auto) {
            backFrom = tear;
            grain = 0;
            enter('back');
          }
        }
        if (act === 'back') {
          tear = Math.max(0, backFrom * (1 - spring(t, 8, 18)));
          if (t > 0.5) {
            tear = 0;
            enter('idle');
            setHint('Swipe to rip!');
          }
        }
        ribbon = { tear, side, flying: null };

        let peek = 0;
        let shake = 0;
        if (snapped) {
          const since = clock - snapped;
          const recoil = wobble(since, 6, 17) * 0.1;
          pose.scaleY = 1 + recoil;
          pose.scaleX = 1 / (1 + recoil);
          pose.tilt *= clamp((since - 0.5) / 0.6);
          beam = clamp((since - 0.05) / 0.35) * (0.85 + 0.15 * Math.sin(clock * 7));
          line = 1 - clamp(since / 0.35);
          ribbon = since < 1 ? {
            tear: 1, side,
            flying: {
              x: strip.x + side * 260 * unit * since, y: strip.y - 350 * unit * since + 375 * unit * since * since,
              rotate: side * 200 * RAD * since, flip: Math.cos(9 * since), alpha: 1 - clamp((since - 0.7) / 0.3),
            },
          } : null;
        }
        if (act === 'open') {
          peek = clamp((t - 0.16) / 0.42);
          if (t > 0.16 && t - dt <= 0.16) playPackRise();
          heat = clamp((t - 0.55) / 0.3);
          shake = heat * 2.4 * unit;
        }
        if (act === 'calm') {
          beam *= 1 - 0.75 * clamp(t / 0.3) * (1 - clamp((t - 0.55) / 0.2));
        }
        if (act === 'charge') {
          heat = clamp(t / 0.95);
          gold = Math.max(gold, clamp(t / 0.5));
          peek = clamp((t - 0.1) / 0.45);
          shake = heat * heat * 3.4 * unit;
          pose.squeeze = heat * heat;
          pose.scaleX *= 1 - 0.07 * heat * heat;
          pose.scaleY *= 1 + 0.04 * heat * heat;
          pose.rotate += Math.sin(clock * 60) * 5 * RAD * heat * heat;
          if (Math.random() < dt * 60 * (0.4 + heat)) {
            const edge = placePackPoint(pose, Math.random() < 0.5 ? -0.05 - Math.random() * 0.12 : 1.05 + Math.random() * 0.12, 0.1 + Math.random() * 0.8);
            particles.sparks(edge.x, edge.y, unit);
          }
        }
        const kick = (index: number) => (launched[index] ? clock - launched[index] : -1);
        for (const index of [0, 1]) {
          const since = kick(index);
          if (since >= 0 && since < 1.2) {
            pose.scaleX *= 1 + 0.12 * swing(since, 7, 18);
            pose.scaleY *= 1 - 0.16 * swing(since, 7, 18);
            pose.y += 26 * unit * swing(since, 6, 14);
          }
        }
        if (launched[1]) {
          const since = kick(1);
          const fold = clamp((since - 0.12) / 0.38);
          const fall = Math.max(0, since - 0.16);
          pose.crumple = smooth(fold) * 0.95;
          pose.scaleX *= lerp(1, 0.6, smooth(fold));
          pose.scaleY *= lerp(1, 0.6, smooth(fold));
          pose.y += 410 * unit * fall * fall;
          pose.rotate += 150 * RAD * clamp((since - 0.3) / 1.2) ** 1.8;
          beam *= 1 - clamp(since / 0.28);
          shown = pose.y - tall < stage.height;
        }

        const mouth = placePackPoint(pose, 0.5, PACK_TEAR);
        if (act === 'open' && t > 0.9) {
          throwCard(0, mouth);
          enter('first');
        } else if (act === 'first' && t > FLIGHT + 0.62) enter('calm');
        else if (act === 'calm' && t > 0.5) {
          enter('charge');
          playPackBuild(tier);
          hapticImpact();
        } else if (act === 'charge' && t > 1.02) {
          throwCard(1, mouth);
          enter('second');
        } else if (act === 'second' && t > SETTLE + STICKER_AFTER) {
          enter('rest');
          onDone();
        }
        paintCard(stage, 0, act === 'open' ? peek : 0, mouth, shake);
        paintCard(stage, 1, act === 'charge' ? peek : 0, mouth, shake);

        stage.light(smooth(gold));

        const lit = launched[1] ? 1 : launched[0] ? 0 : -1;
        if (lit >= 0) {
          const since = kick(lit);
          drawRays(back, {
            x: stage.x, y: stage.y, reach: Math.hypot(stage.width, stage.height), turn: clock * 9 * RAD + 0.14 * wobble(since, 4, 10),
            color: RARITY_LIGHT[SPOTS[lit].rarity].ray, power: (lit ? 0.62 : 0.5) * clamp(since / 0.4) * (act === 'charge' ? 1 - heat * 0.6 : 1),
          });
        }
        if (beam > 0) {
          drawBeams(back, {
            x: mouth.x, y: mouth.y, width: wide, reach: 190 * unit * (1 + heat * 0.4), power: beam * (1 + heat * 1.1),
            tint: gold > 0.3 ? RARITY_LIGHT.legendary.tint : heat > 0 ? RARITY_LIGHT.epic.tint : '#ffffff', time: clock,
          });
        }
        shockwave(back, stage.x, stage.y + (landed && !snapped ? tall * 0.42 : 0), 330 * unit, clock - wave, 0.6, gold > 0.5 ? '#fff0b0' : '#e8dcff');
        painter.paint({ pack: shown ? pose : null, strip: shown ? ribbon : null, holo: { shine: pose.tilt, strength: PACK_TIERS[tier].holo } });

        if (line > 0 && tear > 0.01) {
          drawTear(front, Array.from({ length: 14 }, (_, i) => placePackPoint(pose, tearPoint((tear * i) / 13, side), PACK_TEAR)), line, unit);
        }
        if (guide) drawGuide(front, { at: (along, above) => placePackPoint(pose, tearPoint(lerp(-0.04, 1.04, along), 1), PACK_TEAR, above), tier, time: guide, unit });
        particles.step(front, dt);
        if (act === 'rest' || act === 'second') {
          drawTwinkles(front, {
            box: { x: stage.x - 165 * unit, y: stage.y - 190 * unit, width: 330 * unit, height: 370 * unit }, unit, time: clock, power: clamp((kick(1) - 1) / 0.5),
          });
        }

        if (badge.current) {
          const since = kick(1) - FLIGHT - STICKER_AFTER;
          if (since > 0 || still) {
            if (!slammed) {
              slammed = true;
              wave = clock;
              hapticHeavy();
              playPop(5);
            }
            const hit = still ? 1 : easeOut(since / 0.16);
            badge.current.style.visibility = 'visible';
            place(badge.current, stage.x + 92 * unit, stage.y - 112 * unit, 12 + 16 * wobble(since - 0.12, 6, 18),
              unit * (lerp(3, 1, hit) + 0.2 * swing(since - 0.14, 7, 20)));
          } else badge.current.style.visibility = 'hidden';
        }
        if (again.current) {
          const since = still ? 9 : act === 'rest' ? t - 0.55 : -1;
          again.current.style.visibility = since > 0 ? 'visible' : 'hidden';
          if (since > 0) {
            const rise = spring(since, 5.5, 11);
            const hop = still ? 0 : Math.max(0, Math.sin(clock * 5.2)) * (Math.sin(clock * 1.3) > 0.2 ? 1 : 0);
            place(again.current, stage.x + AGAIN.x * unit, stage.y + (AGAIN.y + (1 - rise) * 260 - 11 * hop) * unit, -7 + 5 * Math.sin(clock * 2.1), unit * (1 - 0.03 * hop), unit * (1 + 0.05 * hop));
          }
        }
        if (flash.current) {
          const peak = Math.max(...[0, 1].map((index) => (launched[index] > 0 ? 1 - clamp((kick(index) - 0.02) / 0.16) : 0)));
          flash.current.style.opacity = (still ? 0 : peak * 0.72).toFixed(3);
        }
      },
    };
  };

  return (
    <World slot={slot} mood="packs" hint={hint} make={make} label="One pack opens and two prizes come out">
      <canvas ref={packRef} className={styles.pack} />
      {items.map((item, index) => (
        <div key={item.slot} ref={cards[index]} className={styles.card} data-out={out > index || undefined} data-free={out > index || undefined}>
          <PrizeCard slotRef={nothing} cardRef={nothing} artRef={nothing} rarity={SPOTS[index].rarity} live={out > index} name={index ? 'Prize two' : 'Prize one'}
            detail={index ? 'And another one!' : 'Yours to keep'}
            ribbon={index ? <span className={worldStyles.ribbon}><Icon name="frogPlus" size={36} />With Plus</span> : undefined}>
            <Prize item={item} />
          </PrizeCard>
        </div>
      ))}
      {onAgain && (
        <button ref={again} type="button" data-free className={styles.again} onClick={() => { nextTier = turn + 1; playPop(3); hapticTick(); onAgain(); }}>
          <PackArt tier={after} style={{ width: AGAIN.width, height: AGAIN.width * PACK_RATIO }} />
          <span className={worldStyles.ribbon}>One more!</span>
        </button>
      )}
      <span ref={badge} className={worldStyles.badge}><PrizeSticker copies={2} /></span>
      <span ref={flash} className={styles.flash} />
    </World>
  );
}
