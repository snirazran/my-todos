'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Dices, ChevronLeft } from 'lucide-react';
import styles from './AdoptFrogStep.module.css';
import { cn } from '@/lib/utils';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { STARTER_SKINS, findStarterSkin, type StarterSkinKey } from '@/lib/skins/starterSkins';
import {
  hapticCelebrate,
  hapticHeavy,
  hapticImpact,
  hapticSelect,
  hapticSuccess,
  hapticTick,
} from '@/lib/haptics';
import { playBoxPop, playBoxShake, playCelebrate, playSuccess } from '@/lib/catchSounds';
import { pickEmote, type FrogEmote } from '@/lib/frogEmotes';
import type { OnboardingStepProps } from './types';
import {
  OnboardingHeading,
  OnboardingSpeechBubble,
  OnboardingProgressDock,
  type FrogPose,
} from './OnboardingFrogHeader';
import { OnboardingButton, useOnboardingKeyboardInset } from './OnboardingFooter';

const NAME_OPTIONS = [
  'Cookie',
  'Lily',
  'Pickle',
  'Mochi',
  'Sunny',
  'Jelly',
  'Bubbles',
  'Clover',
  'Pebble',
  'Sprout',
  'Waffles',
  'Pip',
  'Noodle',
  'Kiwi',
  'Miso',
  'Bean',
  'Pudding',
  'Poppy',
  'Basil',
  'Tofu',
  'Ziggy',
  'Minty',
  'Dumpling',
  'Freckles',
  'Gummy',
  'Olive',
  'Button',
  'Pickles',
  'Marshmallow',
  'Tadpole',
];

const getRandomName = (currentName?: string) => {
  const availableNames = currentName
    ? NAME_OPTIONS.filter((name) => name.toLowerCase() !== currentName.trim().toLowerCase())
    : NAME_OPTIONS;
  const names = availableNames.length > 0 ? availableNames : NAME_OPTIONS;
  return names[Math.floor(Math.random() * names.length)];
};

const SKIN_LINES: Record<StarterSkinKey, string[]> = {
  green: ['Classic green. Never out of style.', 'Back to my roots. Ribbit!', 'Green suits me. Obviously.'],
  blue: ['I match the sky!', 'Cool, calm, and very blue.', 'Ocean vibes, pond address.'],
  pink: ['The water lilies and I match!', 'Do you think flies come in pink?', 'Pink makes me hop faster.'],
};

const GIFT_ARTBOARD_W = 282;
const GIFT_ARTBOARD_H = 381;
const GIFT_CENTER_X = 141;
const GIFT_JUMP_TOP = 110;
const GIFT_RIM = 286;
const GIFT_SEAT = 292;
const GIFT_FLOOR = 360;
const GIFT_RIM_LEFT = { x: 67.5, y: 272.5 };
const GIFT_RIM_CORNER = { x: 161.25, y: 288.75 };
const GIFT_RIM_RIGHT = { x: 215, y: 267.5 };
const GIFT_WIDTH_PER_FROG = 1.45;
const FROG_SEAT = 1.085;
const FROG_CENTER = 0.86;
const FROG_RISE = 0.46;
const FROG_APEX = 0.24;

const ENTER_DELAY_MS = 150;
const GIFT_LOAD_LIMIT_MS = 5000;
const DROP_MS = 900;
const DROP_IMPACT_MS = 450;
const OPEN_FALLBACK_MS = 2600;
const RATTLE_MS = [110, 250, 340, 400];
const POP_MS = 460;
const HOP_AT_MS = 520;
const UNCLIP_AT_MS = 690;
const BOX_FALL_AT_MS = 700;
const BOX_FALL_MS = 640;
const LAND_MS = 1160;
const SETTLE_MS = 1300;
const HANDOFF_MS = 300;
const SKIN_LINE_MS = 2600;
export const KEYBOARD_EASE = 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1)';

const NAME_IN: Keyframe[] = [
  { transform: 'translate3d(0, 60%, 0)', opacity: 0 },
  { transform: 'translate3d(0, 0, 0)', opacity: 1 },
];

type Phase = 'loading' | 'arriving' | 'idle' | 'opening' | 'revealing' | 'naming' | 'leaving';

type Spark = {
  angle: number;
  dist: number;
  size: number;
  star: boolean;
  color: string;
  delay: number;
  dur: number;
  fall: number;
  rot: number;
};

const SPARKS: Spark[] = [
  { angle: -90, dist: 0.62, size: 18, star: true, color: 'gold', delay: 0, dur: 900, fall: 0.1, rot: 90 },
  { angle: -62, dist: 0.7, size: 11, star: false, color: 'green', delay: 20, dur: 820, fall: 0.16, rot: 0 },
  { angle: -118, dist: 0.68, size: 15, star: true, color: 'cream', delay: 10, dur: 880, fall: 0.12, rot: -80 },
  { angle: -38, dist: 0.58, size: 10, star: false, color: 'pink', delay: 40, dur: 760, fall: 0.2, rot: 0 },
  { angle: -142, dist: 0.6, size: 11, star: false, color: 'gold', delay: 30, dur: 780, fall: 0.18, rot: 0 },
  { angle: -74, dist: 0.88, size: 11, star: true, color: 'gold', delay: 50, dur: 960, fall: 0.08, rot: 120 },
  { angle: -104, dist: 0.9, size: 9, star: false, color: 'cream', delay: 60, dur: 940, fall: 0.1, rot: 0 },
  { angle: -20, dist: 0.5, size: 13, star: true, color: 'green', delay: 15, dur: 800, fall: 0.22, rot: 70 },
  { angle: -160, dist: 0.52, size: 13, star: true, color: 'pink', delay: 25, dur: 820, fall: 0.22, rot: -70 },
  { angle: -50, dist: 0.8, size: 8, star: false, color: 'gold', delay: 70, dur: 900, fall: 0.14, rot: 0 },
  { angle: -130, dist: 0.82, size: 8, star: false, color: 'green', delay: 80, dur: 900, fall: 0.14, rot: 0 },
  { angle: -84, dist: 0.45, size: 9, star: false, color: 'pink', delay: 35, dur: 700, fall: 0.2, rot: 0 },
];

const SPARKLE_PATH =
  'M12 0C12.9 7.2 16.8 11.1 24 12C16.8 12.9 12.9 16.8 12 24C11.1 16.8 7.2 12.9 0 12C7.2 11.1 11.1 7.2 12 0Z';

function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d={SPARKLE_PATH} fill="currentColor" />
    </svg>
  );
}

function GiftClearing({ opening, landed }: { opening: boolean; landed: boolean }) {
  return (
    <div className={styles.clearing} data-opening={opening} aria-hidden>
      <svg viewBox="-190 -270 380 320" className={styles.grass} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path fill="#c7eba0" d="M-151-14Q-142-39-68-36Q-2-53 77-36Q132-37 148-20Q196-14 171 6Q176 25 109 25Q68 44-8 35Q-92 44-113 26Q-182 24-168 6Q-198-9-151-14Z" />
        <path stroke="#8fc867" strokeWidth="5" d="M-159 2h13m17 14h27m11 0h3m183 4h17m31-19h12M-12 29h28" />
        <path fill="#87cc57" stroke="#224735" strokeWidth="3.5" d="M-140-8Q-142-29-171-39Q-168-13-140-8Q-125-41-110-36Q-116-14-140-8ZM127-10Q103-26 110-45Q126-42 127-10Q128-43 159-46Q154-20 127-10Z" />
        <path stroke="#224735" strokeWidth="4" d="M-139-8q-1-23-10-42M153-5q7-10 9-17" />
        {[-1, 1].map(side => (
          <g key={side} transform={side < 0 ? 'translate(-149 -50)' : 'translate(162 -24) scale(.78)'}>
            <path fill={side < 0 ? '#ffb4cb' : '#fffef2'} stroke="#48353d" strokeWidth="3"
              d="M-6-8a7 7 0 0 1 13 0 7 7 0 0 1 5 13 7 7 0 0 1-12 8 7 7 0 0 1-11-8 7 7 0 0 1 5-13Z" />
            <circle cy="2" r="6" fill="#ffcc49" stroke="#7f542a" strokeWidth="2" />
          </g>
        ))}
        {landed && <ellipse className={styles.shadow} rx="112" ry="16" fill="#528c38" opacity=".39" />}
        <g fill="#ffdc52" stroke="#a8631e" strokeWidth="2.5" className={styles.stars}>
          <path d="M-120-185q3 15 14 17-11 2-14 17-3-15-14-17 11-2 14-17Z" />
          <path d="M125-134q2 12 11 14-9 2-11 14-2-12-11-14 9-2 11-14Z" />
          <path d="M95-229q2 10 9 11-7 2-9 11-2-9-9-11 7-1 9-11Z" />
          <circle cx="-146" cy="-140" r="3" />
          <circle cx="143" cy="-152" r="3" />
        </g>
      </svg>
    </div>
  );
}

type FrogBox = { left: number; top: number; width: number; layoutWidth: number; availableHeight: number };

const layoutOffset = (el: HTMLElement, root: HTMLElement) => {
  let left = 0;
  let top = 0;
  let node: HTMLElement | null = el;
  while (node && node !== root) {
    left += node.offsetLeft;
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { left, top };
};

type Props = OnboardingStepProps & {
  canGoBack: boolean;
  giftOpened: boolean;
  onGiftOpened: () => void;
  onFrogPose: (pose: FrogPose | null) => void;
  progressTotal: number;
};

export default function AdoptFrogStep({
  selections,
  onSelect,
  onNext,
  onBack,
  canGoBack,
  giftOpened,
  onGiftOpened,
  onFrogPose,
  progressTotal,
}: Props) {
  const reduceMotion = useReducedMotion();
  const [returning] = useState(giftOpened);
  const [phase, setPhase] = useState<Phase>(returning ? 'naming' : 'loading');
  const [frogMotion, setFrogMotion] = useState<FrogPose['motion']>(returning ? 'seated' : 'hidden');
  const [frogBox, setFrogBox] = useState<FrogBox | null>(null);
  const [giftReady, setGiftReady] = useState(false);
  const [burst, setBurst] = useState(false);
  const [boxGone, setBoxGone] = useState(false);
  const [boxCleared, setBoxCleared] = useState(returning);
  const [clipped, setClipped] = useState(!returning);
  const [pressed, setPressed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [lift, setLift] = useState(0);
  const [bump, setBump] = useState(0);
  const [cue, setCue] = useState<FrogPose['cue']>(null);
  const cueFrog = useCallback(
    (emote: FrogEmote) => setCue({ emote, id: Date.now() }),
    [],
  );
  const [skinLine, setSkinLine] = useState<string | null>(null);
  const [ghost, setGhost] = useState<{ id: number; text: string } | null>(null);
  const [spins, setSpins] = useState(0);
  const inset = useOnboardingKeyboardInset();

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const appliedY = useRef(0);
  const revealStartedRef = useRef(false);
  const skinLineTimer = useRef(0);
  const skinLineTurn = useRef<Record<StarterSkinKey, number>>({ green: 0, blue: 0, pink: 0 });
  const timers = useRef<number[]>([]);
  const latest = useRef({ selections, onSelect, onNext, onGiftOpened });
  useLayoutEffect(() => {
    latest.current = { selections, onSelect, onNext, onGiftOpened };
  }, [selections, onSelect, onNext, onGiftOpened]);

  const frogName = selections.frogName?.[0] ?? '';
  const trimmedName = frogName.trim();
  const pickedSkin = findStarterSkin(selections.frogSkin?.[0]);
  const opened = !['loading', 'arriving', 'idle'].includes(phase);
  const named = phase === 'naming' || phase === 'leaving';
  const leaving = phase === 'leaving';
  const rise = named && !leaving && !returning;
  const showGiftCopy = phase === 'loading' || phase === 'arriving' || phase === 'idle';
  const canTapGift = phase === 'arriving' || phase === 'idle';
  const liftStyle: CSSProperties = {
    transform: lift ? `translate3d(0, ${-lift}px, 0)` : undefined,
    transition: KEYBOARD_EASE,
  };

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      window.clearTimeout(skinLineTimer.current);
    },
    [],
  );

  useEffect(() => () => onFrogPose(null), [onFrogPose]);

  useLayoutEffect(() => {
    const anchor = document.querySelector<HTMLElement>('[data-onboarding-frog]');
    if (!anchor) return;
    const measure = () => {
      const rect = anchor.getBoundingClientRect();
      if (!rect.width) return;
      const next = {
        left: rect.left,
        top: rect.top - appliedY.current,
        width: rect.width,
        layoutWidth: anchor.offsetWidth,
        availableHeight: window.innerHeight,
      };
      setFrogBox((prev) =>
        prev &&
        Math.abs(prev.left - next.left) < 0.5 &&
        Math.abs(prev.top - next.top) < 0.5 &&
        prev.width === next.width &&
        prev.availableHeight === next.availableHeight
          ? prev
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(anchor);
    const stage = anchor.parentElement;
    stage?.addEventListener('transitionend', measure);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      stage?.removeEventListener('transitionend', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const geometry = useMemo(() => {
    if (!frogBox) return null;
    const fw = frogBox.width;
    const g = Math.min(
      (fw * GIFT_WIDTH_PER_FROG) / GIFT_ARTBOARD_W,
      (frogBox.availableHeight * .48) / (GIFT_FLOOR - GIFT_JUMP_TOP),
    );
    const stageWidth = Math.round(GIFT_ARTBOARD_W * g);
    const stageHeight = Math.round((GIFT_FLOOR - GIFT_JUMP_TOP) * g);
    const stageY = (artboardY: number) => stageHeight - (GIFT_FLOOR - artboardY) * g;
    return {
      fw,
      g,
      stageY,
      stageWidth,
      stageHeight,
      canvasHeight: Math.round(GIFT_ARTBOARD_H * g),
      canvasTop: Math.round(stageHeight - GIFT_FLOOR * g),
      boxOrigin: `50% ${Math.round(GIFT_FLOOR * g)}px`,
      mouthY: stageY(GIFT_RIM) - 0.02 * fw,
      frogTop: stageY(GIFT_SEAT) - FROG_SEAT * fw,
    };
  }, [frogBox]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!frogBox || !root) return;
    const y = frogMotion === 'seated' ? -lift : 0;
    let fromX = 0;
    let fromY = 0;
    let clip: string | null = null;
    const stage = stageRef.current;
    if (geometry && stage && frogMotion !== 'seated') {
      const scale = frogBox.width / frogBox.layoutWidth;
      const offset = layoutOffset(stage, root);
      const seatX = offset.left + stage.offsetWidth / 2 - (frogBox.left + frogBox.width / 2);
      fromX = seatX / scale;
      fromY = (offset.top + geometry.frogTop - frogBox.top) / scale;
      if (clipped) {
        const point = (dx: number, py: number) =>
          `calc(50% + ${dx.toFixed(1)}px) ${py.toFixed(1)}px`;
        const rimY = (artboardY: number) => offset.top + geometry.stageY(artboardY) - frogBox.top;
        const rim = (corner: { x: number; y: number }) =>
          point(seatX + (corner.x - GIFT_CENTER_X) * geometry.g, rimY(corner.y));
        const far = 2000;
        clip = `polygon(${[
          point(-far, -far),
          point(far, -far),
          point(far, rimY(GIFT_RIM_RIGHT.y)),
          rim(GIFT_RIM_RIGHT),
          rim(GIFT_RIM_CORNER),
          rim(GIFT_RIM_LEFT),
          point(-far, rimY(GIFT_RIM_LEFT.y)),
        ].join(', ')})`;
      }
    }
    appliedY.current = y;
    onFrogPose({
      y,
      lift,
      motion: frogMotion,
      clip,
      fromX,
      fromY,
      rise: Math.round(frogBox.layoutWidth * FROG_RISE),
      peak: Math.round(Math.min(fromY, 0) - frogBox.layoutWidth * FROG_APEX),
      cue,
      bump,
    });
  }, [frogBox, geometry, lift, frogMotion, clipped, cue, bump, onFrogPose]);

  useEffect(() => {
    if (phase !== 'loading' || !geometry || !giftReady) return;
    const t = window.setTimeout(() => setPhase('arriving'), ENTER_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [phase, geometry, giftReady]);

  // Keep the flow usable even if the animation file never arrives.
  useEffect(() => {
    if (phase !== 'loading' || giftReady) return;
    const t = window.setTimeout(() => setPhase('idle'), GIFT_LOAD_LIMIT_MS);
    return () => window.clearTimeout(t);
  }, [phase, giftReady]);

  useEffect(() => {
    if (phase !== 'arriving') return;
    const impact = window.setTimeout(hapticImpact, DROP_IMPACT_MS);
    const settle = window.setTimeout(() => setPhase('idle'), reduceMotion ? 360 : DROP_MS);
    return () => {
      window.clearTimeout(impact);
      window.clearTimeout(settle);
    };
  }, [phase, reduceMotion]);

  const beginReveal = useCallback(() => {
    if (returning || revealStartedRef.current) return;
    revealStartedRef.current = true;
    RATTLE_MS.forEach((ms) => later(ms, hapticTick));
    later(RATTLE_MS[0], playBoxShake);
    later(POP_MS, () => {
      hapticHeavy();
      playBoxPop();
      setBurst(true);
    });
    later(HOP_AT_MS, () => {
      setPhase('revealing');
      setFrogMotion('hop');
    });
    later(UNCLIP_AT_MS, () => setClipped(false));
    later(BOX_FALL_AT_MS, () => setBoxGone(true));
    later(BOX_FALL_AT_MS + BOX_FALL_MS, () => setBoxCleared(true));
    later(LAND_MS, () => {
      hapticCelebrate();
      playCelebrate();
      cueFrog('loveBurst');
      setPhase('naming');
      const { selections: current, onSelect: select, onGiftOpened: markOpened } = latest.current;
      markOpened();
      if (!current.frogName?.[0]) select('frogName', getRandomName());
    });
    later(SETTLE_MS, () => setFrogMotion('seated'));
  }, [later, returning, cueFrog]);

  const open = () => {
    if (!canTapGift) return;
    setPressed(false);
    setPhase('opening');
    hapticImpact();
    if (giftReady) later(OPEN_FALLBACK_MS, beginReveal);
    else beginReveal();
  };

  const pickSkin = (key: StarterSkinKey) => {
    if (key === pickedSkin.key || leaving) return;
    hapticSelect();
    onSelect('frogSkin', key);
    setBump((n) => n + 1);
    cueFrog(pickEmote('tryOn'));
    const lines = SKIN_LINES[key];
    const turn = skinLineTurn.current[key];
    skinLineTurn.current[key] = turn + 1;
    setSkinLine(lines[turn % lines.length]);
    window.clearTimeout(skinLineTimer.current);
    skinLineTimer.current = window.setTimeout(() => setSkinLine(null), SKIN_LINE_MS);
  };

  const setName = (value: string) => {
    onSelect('frogName', value.slice(0, 24));
  };

  const shuffleName = () => {
    hapticSelect();
    setSpins((n) => n + 1);
    cueFrog('question');
    if (frogName && !reduceMotion) {
      setGhost({ id: Date.now(), text: frogName });
      inputRef.current?.animate(NAME_IN, {
        duration: 420,
        easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)',
      });
    }
    setName(getRandomName(frogName));
  };

  const confirm = () => {
    if (phase !== 'naming' || !trimmedName) return;
    setPhase('leaving');
    setSkinLine(null);
    hapticSuccess();
    playSuccess();
    cueFrog('loveHeartbeat');
    later(HANDOFF_MS, () => latest.current.onNext());
  };

  useLayoutEffect(() => {
    if (leaving) return;
    if (!named || (!editing && window.innerHeight > 560)) {
      setLift(0);
      return;
    }
    const measure = () => {
      const root = rootRef.current;
      const body = bodyRef.current;
      const cta = ctaRef.current;
      if (!root || !body || !cta) return;
      const ctaTop = root.clientHeight - inset - cta.offsetHeight;
      const bodyBottom = body.offsetTop + body.offsetHeight;
      setLift(Math.max(0, Math.round(bodyBottom - (ctaTop - 8))));
    };
    measure();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', measure);
    window.addEventListener('resize', measure);
    return () => {
      vv?.removeEventListener('resize', measure);
      window.removeEventListener('resize', measure);
    };
  }, [editing, named, leaving, inset]);

  const spotLeft = frogBox ? frogBox.left + frogBox.width / 2 : 0;
  const spotTop = frogBox ? frogBox.top + FROG_CENTER * frogBox.width : 0;

  return (
    <div
      ref={rootRef}
      style={{ '--gift-half': `${(geometry?.stageHeight ?? 0) / 2}px` } as CSSProperties}
      className={cn(
        styles.stage, 'adopt-scene fixed inset-0 z-[29] overflow-hidden',
        !returning && 'lg:[--adopt-split-delay:250ms]',
      )}
    >
      {canTapGift && (
        <div
          aria-hidden
          className="absolute inset-0 z-30 cursor-pointer [-webkit-tap-highlight-color:transparent]"
          onPointerDown={() => setPressed(true)}
          onPointerUp={() => setPressed(false)}
          onPointerLeave={() => setPressed(false)}
          onPointerCancel={() => setPressed(false)}
          onClick={open}
        />
      )}

      {canGoBack && (phase === 'loading' || phase === 'idle' || phase === 'naming') && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className={cn(
            'absolute left-3 top-[calc(0.5rem+env(safe-area-inset-top))] z-40 grid size-11 place-items-center rounded-full lg:top-6',
            'bg-card/90 text-foreground shadow-sm hover:bg-card',
            named && 'lg:left-[calc(50%_+_max(3rem,calc((50%_-_30rem)/2)))] lg:bg-transparent lg:shadow-none lg:hover:bg-primary/10',
          )}
        >
          <ChevronLeft className="size-6" strokeWidth={2.5} />
        </button>
      )}

      {!returning && !boxCleared && (
        <GiftClearing opening={burst} landed={phase !== 'loading' && giftReady} />
      )}

      {!boxCleared && geometry && (
        <div className={cn(styles.delivery, 'z-10')}>
          <div
            ref={stageRef}
            aria-hidden
            className="relative shrink-0"
            style={{ width: geometry.stageWidth, height: geometry.stageHeight }}
          >
            {burst && (
              <div
                className="pointer-events-none absolute left-1/2 z-0 h-0 w-0"
                style={{ top: geometry.mouthY }}
              >
                <div
                  className="adopt-fx adopt-bloom"
                  style={{ '--adopt-size': `${Math.round(geometry.fw * 1.5)}px` } as CSSProperties}
                />
                <div
                  className="adopt-fx adopt-ring"
                  style={{ '--adopt-size': `${Math.round(geometry.fw * 1.15)}px` } as CSSProperties}
                />
              </div>
            )}

            <div
              className={cn(
                'pointer-events-none absolute left-0 z-10',
                phase === 'loading' && 'opacity-0',
                phase !== 'loading' && !boxGone && 'adopt-gift-drop',
                boxGone && 'adopt-gift-fall',
              )}
              style={{
                top: geometry.canvasTop,
                width: geometry.stageWidth,
                height: geometry.canvasHeight,
              }}
            >
              <div
                className="relative h-full w-full"
                style={{
                  transform: pressed ? 'scale(0.94)' : 'scale(1)',
                  transformOrigin: geometry.boxOrigin,
                  transition: pressed
                    ? 'transform 140ms cubic-bezier(0.3, 0, 0.5, 1)'
                    : 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              >
                <GiftRive
                  className="relative"
                  width={geometry.stageWidth}
                  height={geometry.canvasHeight}
                  triggerOpen={opened}
                  ambient="jump"
                  eager
                  onReady={() => setGiftReady(true)}
                  onOpenStart={beginReveal}
                />
              </div>
            </div>

            {burst && (
              <div
                className="pointer-events-none absolute left-1/2 z-30 h-0 w-0"
                style={{ top: geometry.mouthY }}
              >
                {SPARKS.map((spark, i) => {
                  const rad = (spark.angle * Math.PI) / 180;
                  return (
                    <span
                      key={i}
                      className="adopt-spark"
                      style={
                        {
                          '--adopt-spark-size': `${spark.size}px`,
                          '--adopt-spark-dur': `${spark.dur}ms`,
                          '--adopt-spark-delay': `${spark.delay}ms`,
                          '--adopt-dx': `${Math.round(Math.cos(rad) * spark.dist * geometry.fw)}px`,
                          '--adopt-dy': `${Math.round(Math.sin(rad) * spark.dist * geometry.fw)}px`,
                          '--adopt-fall': `${Math.round(spark.fall * geometry.fw)}px`,
                          '--adopt-rot': `${spark.rot}deg`,
                          color: `var(--adopt-spark-${spark.color})`,
                        } as CSSProperties
                      }
                    >
                      {spark.star ? (
                        <Sparkle className="h-full w-full" />
                      ) : (
                        <span className="block h-full w-full rounded-full bg-current" />
                      )}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      )}

      {!named && (
        <>
          <div
            className={cn(styles.deliveryText, 'z-20', showGiftCopy ? (phase === 'loading' ? 'opacity-0' : 'adopt-rise') : 'adopt-fade-out')}
            style={{ '--adopt-delay': '180ms' } as CSSProperties}
          >
            <h1 className="text-balance text-[30px] font-bold leading-tight tracking-tight short:text-2xl md:text-4xl">
              {giftReady ? 'Did that box just hop?' : 'Your frog is waiting!'}
            </h1>
            {giftReady && <p className="mt-2 text-[16px] font-medium text-muted-foreground short:text-sm">There’s a tiny ribbit coming from inside.</p>}
          </div>
          <button
            type="button"
            onClick={open}
            disabled={!canTapGift}
            className={cn(styles.touch, 'z-[35]', phase === 'loading' ? 'opacity-0' : canTapGift ? 'adopt-rise' : 'adopt-fade-out')}
            style={{ '--adopt-delay': '380ms' } as CSSProperties}
          >
            {giftReady ? 'Open my gift' : 'Meet my frog'}
          </button>
        </>
      )}

      {frogBox && bump > 0 && (
        <div
          aria-hidden
          className="pointer-events-none absolute z-[15] h-0 w-0"
          style={{ left: spotLeft, top: spotTop, ...liftStyle }}
        >
          <div
            key={bump}
            className="adopt-fx adopt-color-ring"
            style={
              {
                '--adopt-size': `${Math.round(frogBox.width * 1.05)}px`,
                color: pickedSkin.color,
              } as CSSProperties
            }
          />
        </div>
      )}

      {named && (
        <>
          <OnboardingProgressDock
            done={0}
            total={progressTotal}
            label="Your frog"
            className={cn(!returning && 'adopt-card-in')}
          />
          <div className="pointer-events-none absolute inset-0 z-20" style={liftStyle}>
            <OnboardingSpeechBubble
              message={skinLine ?? (returning ? 'Want to try another color?' : 'Oh, hi! I was hoping it’d be you.')}
            />
          </div>

          <div ref={bodyRef} className={cn(styles.customize, 'z-20')} style={liftStyle}>
            <div className={cn('flex flex-col items-center', rise && 'adopt-rise', leaving && 'adopt-fade-out')}>
              <OnboardingHeading title="Meet your frog" subtitle="Choose a color and give them a name." />
              <div role="radiogroup" aria-label="Frog color" className="my-6 flex justify-center gap-5 short:my-4">
                {STARTER_SKINS.map((skin, index) => {
                  const selected = skin.key === pickedSkin.key;
                  return (
                    <button
                      key={skin.key}
                      type="button"
                      role="radio"
                      aria-label={skin.label}
                      aria-checked={selected}
                      tabIndex={selected ? 0 : -1}
                      onKeyDown={(event) => {
                        const delta = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1
                          : ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : 0;
                        if (!delta) return;
                        event.preventDefault();
                        const next = (index + delta + STARTER_SKINS.length) % STARTER_SKINS.length;
                        pickSkin(STARTER_SKINS[next].key);
                        (event.currentTarget.parentElement?.children[next] as HTMLElement)?.focus();
                      }}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pickSkin(skin.key)}
                      className={cn(
                        styles.swatch,
                        'relative grid size-[54px] place-items-center rounded-full ring-offset-[4px] ring-offset-background transition-[transform,box-shadow] active:scale-95 short:size-11',
                        selected ? 'ring-[3px] ring-primary' : 'hover:scale-105',
                      )}
                      style={{ '--skin-color': skin.color } as CSSProperties}
                    >
                      {selected && <Check aria-hidden className="size-6 text-[#123526]" strokeWidth={3.25} />}
                    </button>
                  );
                })}
              </div>
              <form
                key="name"
                className={cn(
                  'relative h-16 short:h-14 w-full overflow-hidden rounded-[18px] border-2 border-border bg-card transition-[border-color,box-shadow] focus-within:border-primary/60 focus-within:ring-4 focus-within:ring-primary/10',
                  rise && 'adopt-rise',
                )}
                style={{ '--adopt-delay': '80ms' } as CSSProperties}
                onSubmit={(event) => {
                  event.preventDefault();
                  confirm();
                }}
              >
                {ghost && (
                  <span
                    key={ghost.id}
                    aria-hidden
                    onAnimationEnd={() => setGhost(null)}
                    className="adopt-name-out pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden whitespace-nowrap px-14 text-2xl font-black tracking-tight text-foreground"
                  >
                    {ghost.text}
                  </span>
                )}
                <input
                  ref={inputRef}
                  value={frogName}
                  onChange={(event) => setName(event.target.value)}
                  onFocus={(event) => {
                    event.currentTarget.select();
                    setEditing(true);
                  }}
                  onBlur={() => setEditing(false)}
                  tabIndex={named ? 0 : -1}
                  className="absolute inset-0 h-full w-full bg-transparent px-14 text-center text-2xl font-black tracking-tight text-foreground outline-none placeholder:text-muted-foreground"
                  aria-label="Frog name"
                  placeholder="Frog name"
                  name="frog-nickname"
                  maxLength={24}
                  enterKeyHint="done"
                  autoComplete="off"
                  autoCapitalize="words"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore
                  data-lpignore="true"
                />
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={shuffleName}
                  tabIndex={named ? 0 : -1}
                  aria-label="Suggest a name"
                  className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-2xl text-muted-foreground transition [-webkit-tap-highlight-color:transparent] active:scale-90 [@media(hover:hover)]:hover:bg-muted [@media(hover:hover)]:hover:text-foreground"
                >
                  <motion.span
                    animate={{ rotate: spins * 360 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                    className="inline-flex"
                  >
                    <Dices className="size-6" />
                  </motion.span>
                </button>
              </form>
            </div>
          </div>

          <div
            ref={ctaRef}
            className={cn(styles.confirm, 'z-[35]')}
            style={{
              transform: inset > 0 ? `translate3d(0, ${-inset}px, 0)` : undefined,
              transition: KEYBOARD_EASE,
            }}
          >
            <div
              className={cn('mx-auto flex max-w-[390px] justify-center', rise && 'adopt-rise', leaving && 'adopt-fade-out')}
              style={{ '--adopt-delay': '100ms' } as CSSProperties}
            >
              <OnboardingButton onClick={confirm} disabled={!trimmedName || leaving}>
                <span className="min-w-0 truncate px-3">
                  {trimmedName ? `Adopt ${trimmedName}` : 'Name your frog'}
                </span>
              </OnboardingButton>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
