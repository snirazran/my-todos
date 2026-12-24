'use client';

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Heart, Sparkle } from 'lucide-react';
import Fly from '@/components/ui/fly';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { PackArt } from '@/components/ui/packs/PackArt';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import type { FrogIndices } from '@/lib/friends/indices';
import type { FrogEmote } from '@/lib/frogEmotes';
import { packTierForColor } from '@/lib/packs/tiers';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import styles from './Invite.module.css';
import { isBox, PLAIN_FROG, rewardFlies, rewardName, wear, type GiftOption, type InviteItem, type InvitePhase, type RewardTier } from './inviteTypes';

export const SCENE_RATIO = 2089 / 1170;
export const MY_PAD = 22.8;
export const FRIEND_PAD = 78.2;
export const PAD_Y = 51.6;
export const FRONT_PAD_Y = 66.4;
export const FROG_W = 0.37;
export const FROG_FEET = 117.75 / 144;
export const BOX_W = 0.39;
export const BOX_RATIO = 381 / 282;
const LIFT_W = 0.32;

export const BOX_COLOR: Record<Rarity, number> = { common: 0, uncommon: 0, rare: 1, epic: 1, legendary: 2 };
const WORN_AT: Record<string, number> = { hat: 0.5, body: 0.73, hand_item: 0.66, skin: 0.62, container: 0.72 };

const COLORS = ['#f16988', '#ffa637', '#a4dc5c', '#ffd24a', '#b49cf0', '#7fd0f5'];
const SPARKS = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2 + (i % 2 ? 0.16 : -0.1);
  const reach = 104 + ((i * 37) % 62);
  return { x: Math.cos(angle) * reach * 1.2, y: Math.sin(angle) * reach * 0.86 - 24, size: 13 + ((i * 5) % 12), color: COLORS[i % COLORS.length] };
});
const CONFETTI = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 29 + 7) % 100, delay: ((i * 7) % 11) * 70, x: ((i * 13) % 60) - 30, r: 260 + ((i * 47) % 500), color: COLORS[i % COLORS.length], tall: i % 3 === 0,
}));
const MOTES = Array.from({ length: 9 }, (_, i) => ({ left: 8 + ((i * 37) % 86), top: 40 + ((i * 11) % 34), delay: i * 0.7, x: (i % 2 ? 1 : -1) * (12 + i * 2) }));

export type InviteSceneHandle = {
  giftSpot: (slot?: string) => DOMRect | null;
  cheer: (emote: FrogEmote) => void;
  friendCheer: (emote: FrogEmote) => void;
};

function Actor({ side, indices, delay, label, value, live, children, frogRef }: {
  side: 'me' | 'friend';
  indices?: FrogIndices;
  delay: number;
  label: string;
  value: string;
  live: boolean;
  children?: ReactNode;
  frogRef: React.RefObject<FrogHandle | null>;
}) {
  const reduce = useReducedMotion();
  const x = side === 'me' ? MY_PAD : FRIEND_PAD;
  return (
    <>
      <div className="pointer-events-none absolute z-[2]" style={{
        left: `${x}%`, top: `${PAD_Y}%`, width: `${FROG_W * 100}%`, aspectRatio: '128 / 144',
        transform: `translate(-50%, ${-FROG_FEET * 100}%)`,
      }}>
        <span aria-hidden className="absolute inset-x-[16%] top-[76%] h-[8%] rounded-[50%] bg-[#173a12]/35 blur-[3px]" />
        {reduce || !live
          ? reduce && <FrogSnapshot width="100%" height="100%" indices={indices} visualOffsetY={0} />
          : <Frog ref={frogRef} width="100%" height="100%" indices={indices} visualOffsetY={0} arrive="drop" arriveDelay={delay} fidget />}
        {children}
      </div>
      {value && (
        <div className="pointer-events-none absolute z-[3] flex justify-center" style={{ left: `${x}%`, top: `${PAD_Y + 2.6}%`, width: '41%', transform: 'translateX(-50%)' }}>
          <span key={value} className={cn(styles.pop, 'max-w-full rounded-[14px] bg-white px-3 py-1.5 text-center leading-tight text-[#1d3a17] shadow-[0_3px_0_rgba(12,50,30,.22)]')}>
            <span className={cn('block text-[12px] font-black', side === 'me' ? 'text-[#a8630a]' : 'text-[#447d3f]')}>{label}</span>
            <span className="line-clamp-2 block break-words text-[14.5px] font-black">{value}</span>
          </span>
        </div>
      )}
    </>
  );
}

export function BoxArt({ item, paused = false }: { item: Pick<InviteItem, 'riveIndex'>; paused?: boolean }) {
  return (
    <span className="flex size-full items-center justify-center">
      <PackArt tier={packTierForColor(item.riveIndex)} lively={!paused} className="h-full" />
    </span>
  );
}

function SmallBox({ item, className }: { item: InviteItem; className: string }) {
  return (
    <span className={cn('absolute top-[56%] w-[36%]', className)} style={{ aspectRatio: '1' }}>
      <BoxArt item={item} />
    </span>
  );
}

export const InviteScene = forwardRef<InviteSceneHandle, {
  width: number;
  shift: number;
  phase: InvitePhase;
  live: boolean;
  gift: GiftOption | null;
  worn: InviteItem | null;
  reward: RewardTier | null;
  rewardLabel: string;
  myIndices?: FrogIndices;
  boxLanded: boolean;
  boxFalling: boolean;
}>(function InviteScene({ width, shift, phase, live, gift, worn, reward, rewardLabel, myIndices, boxLanded, boxFalling }, ref) {
  const reduce = useReducedMotion();
  const me = useRef<FrogHandle | null>(null);
  const friend = useRef<FrogHandle | null>(null);
  const friendSpot = useRef<HTMLSpanElement | null>(null);
  const flies = reward && !reward.item ? rewardFlies(reward) : 0;
  const myLook = useMemo(() => wear(myIndices, reward?.item), [myIndices, reward?.item]);
  const friendLook = useMemo(() => wear(PLAIN_FROG, phase === 'pick' ? worn : null), [phase, worn]);
  const item = gift?.item ?? null;
  const height = width * SCENE_RATIO;
  const liftWidth = width * LIFT_W;
  const frogHeight = width * FROG_W * 1.125;
  const liftFrom = {
    '--from-x': `${((FRIEND_PAD - 50) / 100) * width}px`,
    '--from-y': `${((PAD_Y - FRONT_PAD_Y) / 100) * height - frogHeight * (FROG_FEET - (WORN_AT[item?.slot ?? 'hat'] ?? 0.6)) + liftWidth * 0.42}px`,
  } as CSSProperties;

  useImperativeHandle(ref, () => ({
    giftSpot: (slot = 'hat') => {
      const rect = friendSpot.current?.getBoundingClientRect();
      if (!rect) return null;
      const size = rect.width * 0.62;
      return new DOMRect(rect.left + (rect.width - size) / 2, rect.top + rect.height * (WORN_AT[slot] ?? 0.6) - size / 2, size, size);
    },
    cheer: (emote) => void me.current?.fireEmote(emote),
    friendCheer: (emote) => void friend.current?.fireEmote(emote),
  }), []);

  const [shaking, setShaking] = useState(false);
  useEffect(() => {
    if (!boxLanded) return;
    setShaking(true);
    const timer = window.setTimeout(() => setShaking(false), 360);
    return () => window.clearTimeout(timer);
  }, [boxLanded]);

  const boxShown = boxFalling || boxLanded;
  return (
    <div aria-hidden className={cn(styles.scene, shaking && styles.shake)}
      style={{ width, marginLeft: -width / 2, transform: `translateY(${shift}px)` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/pond/pond-scene.webp" alt="" draggable={false} className="absolute inset-0 size-full max-w-none select-none object-cover" />
      <Motes />

      <Actor side="me" frogRef={me} indices={myLook} delay={120} live={live}
        label={rewardLabel} value={phase === 'pick' || phase === 'sent' ? rewardName(reward) : ''}>
        {reward?.item && isBox(reward.item) && <SmallBox item={reward.item} className="-right-[6%]" />}
        {flies > 0 && <span className="absolute left-[4%] top-[6%]"><Fly size={Math.round(width * 0.17)} /></span>}
      </Actor>
      <Actor side="friend" frogRef={friend} indices={friendLook} delay={320} live={live}
        label="Your friend gets" value={phase === 'pick' && gift ? gift.name || gift.item?.name || '' : ''}>
        <span ref={friendSpot} className="absolute inset-0" />
        {phase === 'pick' && worn && isBox(worn) && <SmallBox item={worn} className="-left-[6%]" />}
      </Actor>

      {phase === 'wrapping' && !boxLanded && item && !reduce && (
        <span className={cn(styles.lift, 'z-[5]')} style={{
          ...liftFrom, left: '50%', width: liftWidth, height: liftWidth, marginLeft: -liftWidth / 2,
          top: `${FRONT_PAD_Y}%`, marginTop: -liftWidth * 0.92,
        }}>
          <span>
            {isBox(item) ? <BoxArt item={item} /> : <span className="relative block size-full"><ItemArt item={item} /></span>}
          </span>
        </span>
      )}

      {boxShown && (
        <>
          <span className={cn(phase === 'sent' ? styles.shadowOut : styles.shadow, 'absolute z-[4] h-[3.4%] w-[35%] rounded-[50%] bg-[#173a12]/45 blur-[4px]')}
            style={{ left: '32.5%', top: `${FRONT_PAD_Y - 1.9}%` }} />
          {boxLanded && !reduce && (
            <span className={cn(styles.ring, 'absolute z-[4] h-[13%] w-[74%] rounded-[50%] border-[5px] border-white/80')} style={{ left: '13%', top: `${FRONT_PAD_Y - 7}%` }} />
          )}
          <span className={cn(phase === 'sent' ? styles.takeoff : styles.box, 'absolute z-[6]')} style={{
            left: '50%', width: `${BOX_W * 100}%`, aspectRatio: `1 / ${BOX_RATIO}`, marginLeft: `${-BOX_W * 50}%`,
            top: `${FRONT_PAD_Y - (BOX_W * BOX_RATIO * 0.88 * 100) / SCENE_RATIO}%`,
          }}>
            <GiftRive className="size-full" color={BOX_COLOR[item?.rarity ?? 'common']} ambient="jump" />
          </span>
        </>
      )}
      {boxLanded && !reduce && <Sparks key={phase === 'sent' ? 'sent' : 'land'} />}
    </div>
  );
});

function Sparks() {
  return (
    <span className="pointer-events-none absolute z-[7] grid place-items-center" style={{ left: '50%', top: `${FRONT_PAD_Y - 8}%` }}>
      {SPARKS.map(({ x, y, size, color }, i) => {
        const Shape = i % 3 === 0 ? Heart : Sparkle;
        return (
          <span key={i} className={cn(styles.spark, 'absolute')}
            style={{ '--x': `${x}px`, '--y': `${y}px`, '--r': `${x * 1.2}deg`, animationDelay: `${(i % 4) * 18}ms` } as CSSProperties}>
            {i % 4 === 3 ? <span className="block size-3 rounded-full" style={{ background: color }} /> : <Shape size={size} color={color} fill={color} />}
          </span>
        );
      })}
    </span>
  );
}

export function Motes() {
  return (
    <>
      {MOTES.map((mote, i) => (
        <span key={i} className={cn(styles.mote, 'absolute z-[1] size-1.5 rounded-full bg-[#fff6b0] opacity-0 shadow-[0_0_10px_4px_rgba(255,244,160,.65)]')}
          style={{ left: `${mote.left}%`, top: `${mote.top}%`, animationDelay: `${mote.delay}s`, '--x': `${mote.x}px` } as CSSProperties} />
      ))}
    </>
  );
}

export function Confetti() {
  if (useReducedMotion()) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-[8] overflow-hidden">
      {CONFETTI.map(({ left, delay, x, r, color, tall }, i) => (
        <span key={i} className={cn(styles.confetti, 'absolute top-0 rounded-[3px]', tall ? 'h-4 w-2' : 'size-2.5')}
          style={{ left: `${left}%`, background: color, animationDelay: `${delay + 250}ms`, '--x': `${x}px`, '--r': `${r}deg` } as CSSProperties} />
      ))}
    </span>
  );
}
