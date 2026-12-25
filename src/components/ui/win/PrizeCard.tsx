'use client';

import { useRef, type CSSProperties, type ReactNode, type Ref } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';
import { useCardPlay } from './useCardPlay';
import { winVars } from './winLooks';
import styles from './Win.module.css';

const FOILED: ReadonlySet<Rarity> = new Set<Rarity>(['rare', 'epic', 'legendary']);

export function PrizeCard({
  slotRef,
  cardRef,
  artRef,
  rarity,
  name,
  detail,
  sticker,
  buddy,
  ribbon,
  behind,
  live,
  playing = live,
  worn,
  grow,
  gone,
  fill,
  children,
}: {
  slotRef: Ref<HTMLDivElement>;
  cardRef: Ref<HTMLDivElement>;
  artRef: Ref<HTMLDivElement>;
  rarity: Rarity;
  name: string;
  detail?: ReactNode;
  sticker?: ReactNode;
  buddy?: ReactNode;
  ribbon?: ReactNode;
  behind?: Rarity;
  live: boolean;
  playing?: boolean;
  worn?: boolean;
  grow?: number;
  gone?: boolean;
  fill?: boolean;
  children: ReactNode;
}) {
  const still = !!useReducedMotion();
  const tiltRef = useRef<HTMLDivElement | null>(null);
  useCardPlay(tiltRef, playing && !still && !worn);
  return (
    <div ref={slotRef}>
      <div ref={cardRef} className="relative will-change-transform">
        {behind && <span aria-hidden className={styles.behind} data-on={live || undefined} style={winVars(behind)} />}
        <div ref={tiltRef} className={styles.card} data-live={live || undefined} data-worn={worn || undefined} style={{ ...winVars(rarity), ...(grow === undefined ? null : { '--grow': grow }) } as CSSProperties}>
          <div className={styles.face}>
            <div className={styles.window} data-fill={fill || undefined}>
              <span aria-hidden className={styles.backing}>
                <span className={styles.burst} />
                {FOILED.has(rarity) && <span data-foil="22" className={styles.foil} data-rarity={rarity} />}
                <span data-foil="34" className={styles.gloss} />
              </span>
              <div ref={artRef} className={cn(styles.art, gone && 'opacity-0')} data-fill={fill || undefined}>
                <div data-actor className={styles.actor}>{children}</div>
                <span aria-hidden className={styles.poof} />
              </div>
            </div>
            <div className={styles.footer} data-ribbon={ribbon ? '' : undefined}>
              <h3 className={styles.name}>{name}</h3>
              {detail && <p className={styles.detail}>{detail}</p>}
            </div>
          </div>
          {buddy}
          {ribbon && <span className={styles.ribbon}>{ribbon}</span>}
          {sticker && (
            <span className={styles.sticker} data-on={live || undefined}>
              {sticker}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
