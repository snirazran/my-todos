'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { useReducedMotion } from 'framer-motion';
import {
  playPackBuild,
  playPackLand,
  playPackReveal,
  playPackRise,
  playPackSnap,
  playPackTear,
} from '@/lib/catchSounds';
import { hapticHeavy, hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import { usePackTilt } from '@/hooks/usePackTilt';
import {
  createPackPainter,
  loadPackImages,
  placePackPoint,
  stripRest,
  tearPoint,
  type PackPainter,
  type PackPose,
  type StripPose,
  type TearSide,
} from '@/lib/packs/packRenderer';
import { PACK_RATIO, PACK_TEAR, PACK_TIERS, RARITY_LIGHT, type PackTier } from '@/lib/packs/tiers';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { drawBeams, drawGuide, drawRays, drawTear, drawTwinkles, flashProof, GUIDE_SECONDS, guideReach, PackParticles } from './packFx';
import styles from './PackOpening.module.css';

export type PackCard = {
  slotRef: RefObject<HTMLDivElement | null>;
  cardRef: RefObject<HTMLDivElement | null>;
  landed: boolean;
  ready: boolean;
};

export type PackArrival = { rect: DOMRect; onShown: () => void };

type Act = 'loading' | 'glide' | 'drop' | 'idle' | 'tear' | 'back' | 'wait' | 'peek' | 'build' | 'launch' | 'reveal';

const FADE = 0.12;
const GLIDE = 0.5;
const DROP_AT = 0.12;
const PHONE_REACH = 0.62;
const FALL = 0.45;
const HINT_AT = 0.7;
const COMMIT = 0.12;
const SNAP = 0.95;
const PEEK_AFTER = 0.2;
const PEEK = 0.45;
const LAUNCH = 0.32;
const BUTTONS_AFTER = 0.75;
const TEASE_EVERY = 3.4;
const GUIDE_AFTER = 4.5;
const GUIDE_AFTER_TRY = 1.3;
const GUIDE_REST = 2.6;
const GUIDE_TEAR = 0.2;
const EASY_AFTER = 2;
const TAP_SLOP = 8;
const RAD = Math.PI / 180;

const spring = (t: number, z: number, w: number) => (t <= 0 ? 0 : 1 - Math.exp(-z * t) * Math.cos(w * t));
const wobble = (t: number, z: number, w: number) => (t <= 0 ? 0 : Math.exp(-z * t) * Math.cos(w * t));
const swing = (t: number, z: number, w: number) => (t <= 0 ? 0 : Math.exp(-z * t) * Math.sin(w * t));
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const easeOut = (k: number) => 1 - (1 - clamp(k)) ** 3;
const smooth = (k: number) => clamp(k) ** 2 * (3 - 2 * clamp(k));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function dropCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

function sizeCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function PackOpening({
  tier,
  rarity,
  failures = 0,
  onRip,
  onRevealed,
  renderCard,
  header,
  mascot,
  hold = 0,
  arrive,
  packLabel = 'pack',
  className,
}: {
  tier: PackTier;
  rarity: Rarity | null;
  failures?: number;
  onRip: () => void;
  onRevealed?: () => void;
  renderCard: (card: PackCard) => ReactNode;
  header?: ReactNode;
  mascot?: (torn: boolean) => ReactNode;
  hold?: number;
  arrive?: PackArrival;
  packLabel?: string;
  className?: string;
}) {
  const still = !!useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const backCanvas = useRef<HTMLCanvasElement>(null);
  const packCanvas = useRef<HTMLCanvasElement>(null);
  const fxCanvas = useRef<HTMLCanvasElement>(null);
  const cardLayer = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const grip = useRef<HTMLDivElement>(null);

  const [hint, setHint] = useState(false);
  const [torn, setTorn] = useState(false);
  const [landed, setLanded] = useState(false);
  const [ready, setReady] = useState(false);

  const tilt = usePackTilt(root, !torn && !still);
  const latest = useRef({ rarity, failures, onRip, onRevealed, arrive });
  latest.current = { rarity, failures, onRip, onRevealed, arrive };
  const input = useRef({ down: false, id: -1, startX: 0, x: 0, moved: 0, aim: 0, auto: false, side: 1 as TearSide, taps: 0, poke: false, lastX: 0, lastAt: 0, speed: 0 });
  const box = useRef({ left: 0, right: 0 });

  useEffect(() => {
    const canvases = [backCanvas.current, packCanvas.current, fxCanvas.current];
    if (canvases.some((canvas) => !canvas)) return;
    const [backEl, packEl, fxEl] = canvases as HTMLCanvasElement[];
    const back = backEl.getContext('2d');
    const fx = fxEl.getContext('2d');
    if (back) flashProof(back);
    if (fx) flashProof(fx);
    const config = PACK_TIERS[tier];
    const particles = new PackParticles();
    let painter: PackPainter | null = null;
    let alive = true;
    let frame = 0;
    let act: Act = 'loading';
    let clock = 0;
    let actAt = 0;
    let previous = 0;
    let width = 0;
    let height = 0;
    let unit = 1;
    let lean = 0;
    let nod = 0;
    let tear = 0;
    let side: TearSide = 1;
    let tries = 0;
    let guideAt = 0;
    let guideSide: TearSide = -1;
    let guided = false;
    let guideStart = 0;
    let guideTear = 0;
    let crinkle = 0;
    let backFrom = 0;
    let teaseAt = 0;
    let grainAt = 0;
    let snapAt = 0;
    let launchAt = 0;
    let revealAt = 0;
    let requested = false;
    let prepared = false;
    let failuresSeen = 0;
    let hinted = false;
    let landedOnce = false;
    let arrived = false;
    let readyOnce = false;
    let front = false;
    let shake = 0;
    let stripStart = { x: 0, y: 0 };
    let launchFrom = { x: 0, y: 0, scale: 0.5, rotate: 0 };
    let home = { x: 0, y: 0, width: 1, height: 1 };

    let t = 0;
    const enter = (next: Act) => {
      act = next;
      actAt = clock;
      t = 0;
    };

    const measure = () => {
      const el = root.current;
      if (!el) return;
      width = el.clientWidth;
      height = el.clientHeight;
      unit = clamp(Math.min(width / 393, height / 800), 0.6, 1.2);
      sizeCanvas(backEl, width, height);
      sizeCanvas(fxEl, width, height);
      painter?.resize(width, height);
      measureCard();
      const packWidth = 235 * unit;
      const top = height * 0.47 - (packWidth * PACK_RATIO) / 2;
      box.current = { left: width / 2 - packWidth / 2, right: width / 2 + packWidth / 2 };
      if (grip.current) {
        grip.current.style.left = `${box.current.left - 48 * unit}px`;
        grip.current.style.top = `${top - 60 * unit}px`;
        grip.current.style.width = `${packWidth + 96 * unit}px`;
        grip.current.style.height = `${packWidth * PACK_RATIO + 80 * unit}px`;
      }
      root.current?.style.setProperty('--pack-foot', `${height * 0.47 + (packWidth * PACK_RATIO) / 2}px`);
      root.current?.style.setProperty('--pack-head', `${top}px`);
      root.current?.style.setProperty('--pack-half', `${packWidth / 2}px`);
    };

    const measureCard = () => {
      const slot = slotRef.current;
      const base = root.current;
      if (!slot || !base) return;
      const a = slot.getBoundingClientRect();
      const b = base.getBoundingClientRect();
      if (!a.width) return;
      home = { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, width: a.width, height: a.height };
    };

    const placeCard = (x: number, y: number, rotate: number, scaleX: number, scaleY: number) => {
      const el = cardRef.current;
      if (!el) return;
      el.style.transform = `translate3d(${(x - home.x).toFixed(2)}px, ${(y - home.y).toFixed(2)}px, 0) rotate(${rotate.toFixed(3)}deg) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;
    };

    const showCard = (toFront: boolean) => {
      const layer = cardLayer.current;
      if (!layer) return;
      layer.style.visibility = 'visible';
      if (toFront === front && layer.dataset.shown) return;
      layer.dataset.shown = 'true';
      front = toFront;
      layer.style.zIndex = toFront ? '6' : '2';
    };

    const request = () => {
      if (requested) return;
      requested = true;
      failuresSeen = latest.current.failures;
      setTorn(true);
      latest.current.onRip();
    };

    const finishStill = () => {
      showCard(true);
      placeCard(home.x, home.y, 0, 1, 1);
      setLanded(true);
      setReady(true);
      hapticSuccess();
      playPackReveal(latest.current.rarity ?? 'common');
      latest.current.onRevealed?.();
    };

    const snap = (pose: PackPose) => {
      snapAt = clock;
      tear = 1;
      stripStart = stripRest(pose, 1, side);
      hapticImpact();
      playPackSnap();
      const corner = placePackPoint(pose, tearPoint(1, side), PACK_TEAR);
      particles.flakes(corner.x, corner.y, 16, tier, unit, side);
      request();
      setHint(false);
      input.current.down = false;
      enter('wait');
    };

    const paint = (now: number) => {
      if (!alive) return;
      frame = requestAnimationFrame(paint);
      const dt = Math.min(0.05, previous ? Math.max(0, (now - previous) / 1000) : 0);
      previous = now;
      clock += dt;
      t = clock - actAt;
      const press = input.current;
      const middle = { x: width / 2, y: height * 0.47 };
      const packWidth = 235 * unit;
      const packHeight = packWidth * PACK_RATIO;
      const pose: PackPose = {
        x: middle.x, y: middle.y, width: packWidth, tilt: 0, rotate: 0, scaleX: 1, scaleY: 1, squeeze: 0, crumple: 0, alpha: 1,
      };
      const follow = (share: number, quick = false) => {
        const held = tilt.current(clock);
        const reach = held.phone ? share * PHONE_REACH : share;
        const ease = 1 - Math.exp(-dt * (quick ? 22 : held.phone ? 14 : 8));
        lean += (held.x * reach - lean) * ease;
        nod += ((held.phone ? held.y * reach : 0) - nod) * ease;
        pose.tilt = lean;
      };
      let strip: StripPose | null = { tear: 0, flying: null };
      let guiding = 0;
      let packVisible = act !== 'loading';
      let glowLine = 0;
      let beam = 0;
      let heat = 0;

      if (act === 'loading') {
        if (prepared && clock >= hold) enter(latest.current.arrive ? 'glide' : 'drop');
        return;
      }

      if (act === 'glide') {
        const from = latest.current.arrive?.rect;
        const k = still ? 1 : smooth((t - FADE) / GLIDE);
        if (from) {
          pose.x = lerp(from.left + from.width / 2, middle.x, k);
          pose.y = lerp(from.top + from.height / 2, middle.y, k);
          pose.width = lerp(from.width, packWidth, k);
        }
        const swell = still ? 0 : Math.sin(Math.PI * k) * 0.05;
        pose.scaleX = 1 + swell;
        pose.scaleY = 1 + swell;
        pose.alpha = clamp(t / FADE);
        if (t > FADE && !arrived) {
          arrived = true;
          latest.current.arrive?.onShown();
        }
        if (t > FADE + GLIDE) enter('idle');
      }

      if (act === 'drop') {
        if (still) {
          pose.alpha = clamp(t / 0.25);
          if (t > 0.25) enter('idle');
        } else {
          const k = clamp((t - DROP_AT) / FALL);
          const since = t - DROP_AT - FALL;
          const from = -packHeight * 0.75;
          if (since <= 0) {
            pose.y = lerp(from, middle.y, k * k);
            pose.scaleX = lerp(1, 0.9, Math.min(1, k * 3));
            pose.scaleY = lerp(1, 1.12, Math.min(1, k * 3));
            pose.rotate = -4 * RAD * k;
          } else {
            if (!landedOnce) {
              landedOnce = true;
              hapticImpact();
              playPackLand();
            }
            const v = wobble(since, 6, 15) * 0.16;
            pose.scaleX = 1 + v;
            pose.scaleY = 1 - v;
            pose.y = middle.y + (packHeight * v) / 2 - 17 * unit * Math.abs(swing(since, 5, 11));
            pose.rotate = -4 * RAD * wobble(since, 3.5, 9);
          }
          const settle = clamp(since / 0.7);
          follow(settle);
          if (t > HINT_AT && !hinted) {
            hinted = true;
            setHint(true);
          }
          if (since > 0.12 && (press.down || press.auto)) enter('tear');
          else if (since > 1.1) enter('idle');
        }
      }

      if (act === 'idle' || act === 'tear' || act === 'back') {
        if (!hinted && t > 0.2) {
          hinted = true;
          setHint(true);
        }
        const touching = press.id !== -1 || press.auto;
        if (act !== 'idle' || touching) {
          guideStart = 0;
          guideAt = clock + (tries || press.taps ? GUIDE_AFTER_TRY : GUIDE_AFTER);
        } else if (!guideAt) {
          guideAt = clock + GUIDE_AFTER;
        }
        const active = act === 'tear';
        follow(active || still || press.id !== -1 ? 0 : 1, active);
        if (!still && !active) pose.y += 4 * unit * Math.sin(clock * Math.PI) * clamp(t / 0.6);

        if (act === 'idle') {
          if (!guideStart && clock >= guideAt && !press.poke && tear < 0.01) {
            guideStart = clock;
            guided = true;
            guideSide = guideSide > 0 ? -1 : 1;
            side = guideSide;
          }
          if (guideStart) {
            guiding = clock - guideStart;
            if (guiding >= GUIDE_SECONDS) {
              guideStart = 0;
              guiding = 0;
              guideAt = clock + GUIDE_REST;
            }
          }
          if (press.down || press.auto) {
            if (press.auto) press.side = side;
            hapticTick();
            setHint(false);
            enter('tear');
          } else if (press.poke) {
            press.poke = false;
            teaseAt = clock;
            hapticTick();
            guideAt = Math.min(guideAt, clock + GUIDE_AFTER_TRY);
          } else if (!still && !guided && clock - teaseAt > TEASE_EVERY && t > 1.4) {
            teaseAt = clock;
          }
          const tease = clock - teaseAt;
          const depth = press.taps > 0 ? 0.3 : 0.13;
          const pull = guiding && !still ? GUIDE_TEAR * guideReach(guiding * 1.5) * (1 - guideReach(guiding * 1.5 - 1.05)) : 0;
          guideTear += (pull - guideTear) * (1 - Math.exp(-dt * 14));
          tear = teaseAt && tease < 0.9 ? depth * Math.max(0, Math.sin(Math.min(1, tease / 0.34) * Math.PI * 0.5) * (tease < 0.34 ? 1 : wobble(tease - 0.34, 8, 18))) : 0;
          tear = Math.max(tear, guideTear);
        }

        if (active) {
          guideTear = 0;
          if (press.auto) press.aim = Math.min(1, press.aim + dt / 0.5);
          const turning = press.side !== side;
          const before = tear;
          tear += ((turning ? 0 : press.aim) - tear) * (1 - Math.exp(-dt * (turning ? 45 : 30)));
          if (turning && tear < 0.02) {
            side = press.side;
            tear = 0;
            grainAt = 0;
          }
          const gain = Math.max(0, tear - before);
          crinkle += (clamp(gain / Math.max(dt, 0.001) / 2.2) - crinkle) * (1 - Math.exp(-dt * 14));
          pose.rotate = side * 3 * RAD * Math.sin(tear * Math.PI);
          pose.crumple = still ? 0 : 0.07 * crinkle + 0.03 * Math.sin(tear * Math.PI);
          glowLine = clamp(tear * 6);
          const tip = placePackPoint(pose, tearPoint(tear, side), PACK_TEAR);
          if (gain > 0.0005 && !still && Math.random() < gain * 60) particles.flakes(tip.x, tip.y, 1, tier, unit, side);
          if (tear - grainAt > 0.055) {
            grainAt = tear;
            hapticTick();
            playPackTear(tear);
          } else if (tear < grainAt) grainAt = tear;
          if (tear > COMMIT) request();
          if (!turning && (tear >= SNAP || (press.aim >= 0.995 && tear > 0.9))) {
            snap(pose);
          } else if (!press.down && !press.auto) {
            const flung = tear > 0.55 && press.speed * side > 0.5 * packWidth;
            if (!turning && (flung || (tries >= EASY_AFTER && tear > 0.35))) press.auto = true;
            else {
              tries += 1;
              backFrom = tear;
              crinkle = 0;
              grainAt = 0;
              enter('back');
            }
          }
        }

        if (act === 'back') {
          tear = Math.max(0, backFrom * (1 - spring(clock - actAt, 8, 18)));
          if (press.down || press.auto) {
            setHint(false);
            enter('tear');
          } else if (clock - actAt > 0.6) {
            tear = 0;
            teaseAt = clock;
            setHint(true);
            enter('idle');
          }
        }
        strip = { tear, side, flying: null };
      }

      if (still && act === 'reveal') packVisible = false;

      if (act === 'wait' || act === 'peek' || act === 'build' || act === 'launch' || act === 'reveal') {
        const since = clock - snapAt;
        const recoil = wobble(since, 6, 17) * 0.09;
        pose.scaleY = 1 + recoil;
        pose.scaleX = 1 / (1 + recoil);
        pose.rotate = side * -3 * RAD * swing(since + 0.02, 5, 14);
        beam = clamp((since - 0.05) / 0.4) * (0.82 + 0.18 * Math.sin(clock * 7));
        glowLine = 1 - clamp(since / 0.35);
        strip = since < 1 && !still
          ? {
              tear: 1,
              side,
              flying: {
                x: stripStart.x + side * 260 * unit * since,
                y: stripStart.y - 350 * unit * since + 375 * unit * since * since,
                rotate: side * 200 * RAD * since,
                flip: Math.cos(9 * since),
                alpha: 1 - clamp((since - 0.7) / 0.3),
              },
            }
          : null;
      }

      const mouth = () => placePackPoint(pose, 0.5, PACK_TEAR);
      const peekScale = () => (150 * unit) / home.width;
      const cardAt = (rise: number, scale: number) => mouth().y - rise + (home.height * scale) / 2;

      if (act === 'wait') {
        const since = clock - snapAt;
        if (latest.current.failures > failuresSeen) {
          requested = false;
          snapAt = 0;
          tear = 0;
          guideAt = 0;
          press.auto = false;
          press.aim = 0;
          grainAt = 0;
          setTorn(false);
          setHint(true);
          enter('idle');
        } else if (since > PEEK_AFTER && latest.current.rarity && slotRef.current) {
          measureCard();
          if (still) {
            enter('reveal');
            revealAt = clock;
            finishStill();
          } else {
            enter('peek');
            playPackRise();
          }
        } else if (since > 0.7) {
          pose.rotate += 0.7 * RAD * Math.sin(clock * 34) * clamp((since - 0.7) / 0.5);
        }
      }

      if (act === 'peek' || act === 'build') {
        const k = act === 'peek' ? (clock - actAt) / PEEK : 1;
        const a = act === 'build' ? clamp((clock - actAt) / config.buildUp) : 0;
        const rise = 130 * unit * easeOut(k) + 4 * unit * Math.sin((clock - snapAt) * 9) * clamp(k);
        if (a > 0) {
          heat = a;
          pose.squeeze = a * a;
          pose.scaleX *= 1 - 0.06 * a * a;
          pose.scaleY *= 1 + 0.03 * a * a;
          pose.rotate += Math.sin(clock * 60) * config.maxShake * RAD * a * a;
          beam *= 1 + a * (0.9 + 0.35 * Math.sin(clock * 26));
          if (config.sparks && Math.random() < dt * 34 * (0.4 + a)) {
            const side = Math.random();
            const edge = placePackPoint(pose, side < 0.5 ? -0.05 - Math.random() * 0.1 : 1.05 + Math.random() * 0.1, 0.1 + Math.random() * 0.8);
            particles.sparks(edge.x, edge.y, unit);
          }
        }
        const jitter = a * a * 2.6 * unit;
        const x = mouth().x + Math.sin(clock * 71) * jitter;
        const small = peekScale();
        const y = cardAt(rise, small) + Math.cos(clock * 83) * jitter * 0.7;
        const turn = Math.sin(clock * 57) * 1.6 * a * a;
        showCard(false);
        placeCard(x, y, turn, small, small);
        launchFrom = { x, y, scale: small, rotate: turn };
        if (act === 'peek' && k >= 1) {
          enter('build');
          playPackBuild(tier);
        } else if (act === 'build' && a >= 1) {
          enter('launch');
          launchAt = clock;
          hapticHeavy();
          playPackReveal(latest.current.rarity ?? 'common');
        }
      }

      const apex = (137 / 852) * height;
      if (act === 'launch' || (act === 'reveal' && !still)) {
        const since = clock - launchAt;
        heat = 1 - clamp(since / 0.25);
        beam *= 1.9 * (1 - clamp(since / 0.28));
        const fold = clamp((since - 0.2) / 0.38);
        const shrink = lerp(1, 0.58, smooth(fold)) * lerp(1, 0.9, clamp((since - 0.58) / 0.7));
        const fall = Math.max(0, since - 0.16);
        pose.squeeze = 1 - clamp(since / 0.1);
        pose.scaleX = (1 + 0.05 * swing(since, 8, 18)) * shrink;
        pose.scaleY = (1 - 0.07 * swing(since, 8, 18)) * shrink;
        pose.crumple = smooth(fold) * 0.95;
        pose.y += 22 * unit * easeOut(since / 0.3) + 0.5 * 720 * unit * fall * fall;
        pose.rotate = 160 * RAD * clamp((since - 0.38) / 1.3) ** 1.9;
        packVisible = pose.y - packHeight < height;
      }

      if (act === 'launch') {
        const k = (clock - actAt) / LAUNCH;
        const go = smooth(k * 0.94 + 0.06);
        const stretch = Math.sin(Math.PI * clamp(k));
        const scale = lerp(launchFrom.scale, 0.7, go);
        placeCard(
          lerp(launchFrom.x, width / 2, go),
          lerp(launchFrom.y, apex, go),
          lerp(launchFrom.rotate, 8, go),
          scale * (1 - 0.08 * stretch),
          scale * (1 + 0.22 * stretch),
        );
        if (k >= 1) {
          enter('reveal');
          revealAt = clock;
          shake = 5 * unit;
          showCard(true);
          setLanded(true);
          hapticSuccess();
          particles.confetti(home.x, home.y, Object.values(RARITY_LIGHT[latest.current.rarity ?? 'common']), unit);
          latest.current.onRevealed?.();
        }
      }

      const since = clock - revealAt;
      if (act === 'reveal' && !still) {
        const drop = spring(since, 5.5, 13);
        const grow = lerp(0.7, 1, spring(since, 6, 16));
        const squash = 0.07 * wobble(since - 0.2, 7, 20);
        const calm = clamp((since - 0.9) / 0.8);
        placeCard(
          lerp(width / 2, home.x, clamp(since / 0.3)),
          lerp(apex, home.y, drop) + 3 * unit * Math.sin((since - 0.9) * 2) * calm,
          8 * (1 - spring(since, 4.5, 10)) + 1.2 * Math.sin((since - 0.9) * 1.45) * calm,
          grow * (1 + squash),
          grow * (1 - squash),
        );
        if (since >= BUTTONS_AFTER && !readyOnce) {
          readyOnce = true;
          setReady(true);
        }
      }

      if (flash.current) {
        const at = clock - launchAt - LAUNCH;
        const peak = launchAt && !still ? (at < 0 ? clamp((at + 0.05) / 0.05) : 1 - clamp(at / 0.12)) : 0;
        flash.current.style.opacity = (peak * 0.82).toFixed(3);
      }
      if (glow.current) {
        glow.current.style.opacity = (act === 'reveal' ? 1 - clamp(since / 0.3) : act === 'drop' || act === 'glide' ? clamp(t / 0.4) : 1).toFixed(3);
      }
      if (world.current) {
        const power = act === 'reveal' ? shake * (1 - clamp(since / 0.3)) : 0;
        world.current.style.transform = power > 0.05 ? `translate(${(Math.sin(clock * 97) * power).toFixed(2)}px, ${(Math.cos(clock * 113) * power).toFixed(2)}px)` : '';
      }

      if (back) {
        back.clearRect(0, 0, width, height);
        if (act === 'reveal') {
          drawRays(back, {
            x: home.x,
            y: home.y,
            reach: Math.hypot(width, height),
            turn: still ? 0 : since * 12 * RAD + 0.12 * wobble(since, 4, 10),
            color: RARITY_LIGHT[latest.current.rarity ?? 'common'].ray,
            power: 0.66 * clamp(since / 0.45 + 0.25),
          });
        }
        if (beam > 0 && !still) {
          const at = mouth();
          const tint = heat > 0 ? RARITY_LIGHT[latest.current.rarity ?? 'common'].tint : '#FFFFFF';
          drawBeams(back, { x: at.x, y: at.y, width: packWidth, reach: 165 * unit * (1 + heat * 0.25), power: beam, tint, time: clock });
        }
      }
      if (painter) {
        painter.paint({ pack: packVisible ? pose : null, strip, holo: { shine: pose.tilt + nod * 0.5, strength: config.holo } });
        if (!packVisible && act === 'reveal') {
          painter.dispose();
          painter = null;
          dropCanvas(packEl);
          packEl.style.display = 'none';
        }
      }
      if (fx) {
        fx.clearRect(0, 0, width, height);
        if (glowLine > 0 && tear > 0.01) {
          const points = Array.from({ length: 14 }, (_, i) => placePackPoint(pose, tearPoint((tear * i) / 13, side), PACK_TEAR));
          drawTear(fx, points, glowLine * (act === 'tear' ? 1 : 0.8), unit);
        }
        if (guiding) {
          drawGuide(fx, { at: (along, above) => placePackPoint(pose, tearPoint(lerp(-0.04, 1.04, along), side), PACK_TEAR, above), tier, time: guiding, unit, still });
        }
        particles.step(fx, dt);
        if (act === 'reveal' && !still && since > 0.6) {
          drawTwinkles(fx, {
            box: { x: home.x - home.width / 2, y: home.y - home.height / 2, width: home.width, height: home.height },
            unit, time: clock, power: clamp((since - 0.6) / 0.4),
          });
        }
      }
    };

    const build = async () => {
      try {
        const art = await loadPackImages(tier);
        if (!alive) return;
        painter = createPackPainter(packEl, art);
      } catch {
        if (!alive) return;
      }
      measure();
      prepared = true;
    };
    const lost = (event: Event) => event.preventDefault();
    const restored = () => void build();
    packEl.addEventListener('webglcontextlost', lost);
    packEl.addEventListener('webglcontextrestored', restored);
    const observer = new ResizeObserver(() => measure());
    if (root.current) observer.observe(root.current);
    measure();
    void build();
    frame = requestAnimationFrame(paint);

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      packEl.removeEventListener('webglcontextlost', lost);
      packEl.removeEventListener('webglcontextrestored', restored);
      painter?.dispose();
      [backEl, packEl, fxEl].forEach(dropCanvas);
    };
  }, [tier, still, tilt, hold]);

  const down = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button > 0 || input.current.auto) return;
    const press = input.current;
    event.currentTarget.setPointerCapture(event.pointerId);
    const x = event.clientX - (root.current?.getBoundingClientRect().left ?? 0);
    Object.assign(press, { id: event.pointerId, startX: x, x, moved: 0, aim: 0, lastX: x, lastAt: event.timeStamp, speed: 0 });
  }, []);

  const move = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const press = input.current;
    if (press.id !== event.pointerId || press.auto) return;
    const x = event.clientX - (root.current?.getBoundingClientRect().left ?? 0);
    const travel = x - press.startX;
    press.moved = Math.max(press.moved, Math.abs(x - press.lastX), Math.abs(travel));
    const { left, right } = box.current;
    if (Math.abs(travel) > TAP_SLOP) press.side = travel > 0 ? 1 : -1;
    const start = press.side > 0 ? Math.max(left, press.startX) : Math.min(right, press.startX);
    const span = Math.max((right - left) * 0.6, press.side > 0 ? right - start : start - left);
    const elapsed = Math.max(1, event.timeStamp - press.lastAt) / 1000;
    press.speed = press.speed * 0.6 + ((x - press.lastX) / elapsed) * 0.4;
    press.lastX = x;
    press.lastAt = event.timeStamp;
    press.x = x;
    if (press.moved > TAP_SLOP) press.down = true;
    press.aim = clamp(((x - start) * press.side) / span);
  }, []);

  const up = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const press = input.current;
    if (press.id !== event.pointerId) return;
    press.id = -1;
    press.down = false;
    if (press.moved <= TAP_SLOP && event.type === 'pointerup') {
      press.taps += 1;
      if (press.taps >= 3) press.auto = true;
      else press.poke = true;
    }
  }, []);

  const rip = useCallback(() => {
    input.current.auto = true;
  }, []);

  return (
    <div ref={root} className={cn('absolute inset-0 overflow-hidden', className)} data-pack-stage>
      <div ref={world} className="absolute inset-0">
        <div ref={glow} aria-hidden className={styles.glow} />
        <div aria-hidden className={styles.vignette} data-on={landed || undefined} />
        <canvas ref={backCanvas} aria-hidden className="pointer-events-none absolute inset-0 z-[1] size-full" />
        <canvas ref={packCanvas} aria-hidden className="pointer-events-none absolute inset-0 z-[3] size-full" />
        <canvas ref={fxCanvas} aria-hidden className="pointer-events-none absolute inset-0 z-[4] size-full" />
        <div ref={cardLayer} className={cn('absolute inset-0', !ready && 'pointer-events-none')} style={{ visibility: 'hidden', zIndex: 2 }} inert={!ready}>
          {rarity ? renderCard({ slotRef, cardRef, landed, ready }) : null}
        </div>
      </div>

      {!torn && header && <div className={styles.header}>{header}</div>}
      {mascot?.(torn)}

      {!landed && (
        <div ref={grip} className={styles.grip} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      )}
      <div className={styles.hint} data-on={(hint && !torn) || undefined}>
        <button type="button" onClick={rip} disabled={torn || !hint} aria-label={`Open the ${packLabel}`}>
          Swipe to rip!
        </button>
      </div>
      <div ref={flash} aria-hidden className="pointer-events-none absolute inset-0 z-[8] bg-white opacity-0" />
    </div>
  );
}
