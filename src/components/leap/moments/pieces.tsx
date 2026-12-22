'use client';

import type { CSSProperties, ReactNode, Ref } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { Icon } from '@/components/ui/Icon';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { prizeFor } from '@/lib/plus/rewards';
import { prizeName } from '@/lib/plusPaywall';
import type { BonusReward, BonusRewards, LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { giftRiveIndexFor } from '../leapGifts';
import styles from './Moments.module.css';

export function MomentFrog({ ref, className }: { ref?: Ref<FrogHandle>; className?: string }) {
  const { indices } = useWardrobeIndices(true);
  return (
    <span aria-hidden className={cn(styles.frog, className)}>
      <Frog ref={ref} width="100%" height="100%" visualOffsetY={0} indices={indices} placeholder />
    </span>
  );
}

export function Pad({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div className={cn(styles.pad, className)}>
      <svg aria-hidden viewBox="0 0 330 104">
        <path className={styles.wakeOuter} d="M12 74Q38 98 104 103M226 103q58-5 88-27" />
        <path className={styles.wakeInner} d="M13 58Q18 82 74 93M252 94q56-9 65-34" />
        <path fill="#5e9a39" d="M25 60a140 35 0 1 1 280 0 140 35 0 0 1-126 35l-18-16-29 15Q25 88 25 60" />
        <path fill="#aee05b" d="M25 50a140 35 0 1 1 280 0 140 35 0 0 1-126 35l-18-16-29 15Q25 78 25 50" />
        <ellipse cx="165" cy="50" rx="92" ry="17" fill="#2e633a" opacity=".2" />
        <path d="M45 47q22-17 72-20m100 47q43-6 64-18" stroke="#fffcd0" strokeWidth="4" strokeLinecap="round" opacity=".5" fill="none" />
      </svg>
      {children}
    </div>
  );
}

const DROPS = [200, 222, 246, 294, 318, 340];

export function Splash({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  if (!on || reduce) return null;
  return (
    <span aria-hidden className={styles.splash}>
      <i /><i />
      {DROPS.map((angle) => (
        <b key={angle} style={{
          '--dx': `${Math.cos((angle * Math.PI) / 180) * 128}px`,
          '--dy': `${Math.sin((angle * Math.PI) / 180) * 74}px`,
        } as CSSProperties} />
      ))}
    </span>
  );
}

const rewardItem = (view: LeapView, reward: BonusReward) =>
  prizeFor(reward, view.rewardCatalog as Parameters<typeof prizeFor>[1]);

export function rewardLabel(view: LeapView, reward: BonusReward) {
  return prizeName(rewardItem(view, reward));
}

export function giftSrc(view: LeapView, rewards: BonusRewards) {
  const boxes = rewards.filter((reward) => reward.type === 'BOX' && reward.itemId);
  if (!boxes.length) return null;
  const best = Math.max(...boxes.map((reward) =>
    giftRiveIndexFor(view.rewardCatalog, 'itemId' in reward ? reward.itemId : undefined)));
  return `/leap/gift-${Math.min(2, Math.max(0, best))}.webp`;
}

export function GiftImage({ view, rewards, className }: {
  view: LeapView;
  rewards: BonusRewards;
  className?: string;
}) {
  const src = giftSrc(view, rewards) ?? '/leap/gift-0.webp';
  /* eslint-disable-next-line @next/next/no-img-element */
  return <img src={src} alt="" draggable={false} className={className} />;
}

export function PlusBubble({ view, rewards, className, onClick, popped = false }: {
  view: LeapView;
  rewards: BonusRewards;
  className?: string;
  onClick?: () => void;
  popped?: boolean;
}) {
  return (
    <motion.button type="button" onClick={(event) => { event.stopPropagation(); onClick?.(); }}
      className={cn(styles.bubble, className)} data-popped={popped || undefined}
      aria-label="Your extra gift with Plus" whileTap={{ scale: 0.9 }}>
      <span className={styles.bubbleGift}><GiftImage view={view} rewards={rewards} /></span>
      <span className={styles.bubbleSkin} />
      <Icon name="frogPlus" className={styles.plusTag} />
    </motion.button>
  );
}

export function WeekStamps({ earned, required, fresh }: { earned: number; required: number; fresh: boolean }) {
  return (
    <span aria-hidden className={styles.stamps}>
      {Array.from({ length: required }, (_, i) => (
        <i key={i} data-on={i < earned - 1 || (i === earned - 1 && fresh) || undefined} />
      ))}
    </span>
  );
}

const LILIES = 5;

export function Perch({ league = 0, dip = false, crouch = false, className, children }: {
  league?: number;
  dip?: boolean;
  crouch?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span className={cn(styles.perch, className)} data-crouch={crouch || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/leap/lily/lily-${Math.min(LILIES, Math.max(0, league) + 1)}.webp`} alt="" draggable={false}
        className={cn(styles.leaf, dip && styles.padDip)} />
      {children}
    </span>
  );
}

export function PlusButton({ children, onClick, className }: { children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={(event) => { event.stopPropagation(); onClick(); }}
      className={cn('plus-upgrade-button plus-club', styles.plusButton, className)}>
      <Icon name="frogPlus" className="plus-cta-frog" />
      {children}
    </button>
  );
}
