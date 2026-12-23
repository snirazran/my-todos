'use client';

import { Trophy } from 'lucide-react';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import type { FrogIndices } from '@/lib/friends/indices';
import styles from './ActivityCard.module.css';

export function NutBoat({ indices, flying }: { indices?: Partial<FrogIndices>; flying?: boolean }) {
  return (
    <span className={styles.boat} data-flying={flying}>
      <i className={styles.wing} />
      <i className={styles.wing} />
      <span className={styles.pilot}>
        <FrogSnapshot width="100%" height="100%" visualOffsetY={0} indices={indices} />
      </span>
      <i className={styles.nut} />
    </span>
  );
}

function PondSeat({ indices, flip, empty, className }: {
  indices?: Partial<FrogIndices>;
  flip?: boolean;
  empty?: boolean;
  className: string;
}) {
  return (
    <span className={`${styles.seat} ${className}`}>
      <span className={styles.shade} />
      <span className={styles.afloat}>
        <i className={styles.pad} />
        <span className={styles.frog} data-empty={empty} data-flip={flip}>
          <FrogSnapshot width="100%" height="100%" visualOffsetY={0} indices={indices} />
        </span>
        {empty && <span className={styles.unknown}>?</span>}
      </span>
    </span>
  );
}

export function ThornHopScene({ indices, rival }: {
  indices?: Partial<FrogIndices>;
  rival?: { name: string; score: number };
}) {
  return (
    <>
      <svg className={styles.woods} viewBox="0 0 362 108" preserveAspectRatio="xMidYMax slice">
        <path d="M58 0H76Q74 60 84 108H50Q60 60 58 0ZM126 0H137Q136 60 143 108H121Q127 60 126 0ZM232 0H243Q242 60 249 108H227Q233 60 232 0ZM288 0H306Q304 60 314 108H280Q290 60 288 0ZM0 108V96Q24 84 52 95T112 93T180 96T250 92T314 95T362 92V108Z" />
      </svg>
      <span className={styles.trunk} data-side="left" />
      <span className={styles.trunk} data-side="right" />
      <span className={styles.thorn} data-side="left" />
      <span className={styles.thorn} data-side="right" />
      {rival && (
        <>
          <svg className={styles.trail} viewBox="0 0 34 24" fill="none" strokeWidth="4.5" strokeLinecap="round">
            <path d="M3 20Q12 6 31 4" strokeDasharray="0.1 9" />
          </svg>
          <span className={styles.rival}>
            <Trophy size={13} strokeWidth={2.8} />
            <span>{rival.name}</span>
            <b>{rival.score}</b>
          </span>
        </>
      )}
      <span className={styles.flier}><NutBoat indices={indices} /></span>
    </>
  );
}

export function BuddyScene({ indices, friendIndices }: {
  indices?: Partial<FrogIndices>;
  friendIndices?: Partial<FrogIndices>;
}) {
  return (
    <>
      <span className={styles.pond} />
      <span className={styles.lotus} />
      <PondSeat className={styles.me} indices={indices} />
      <PondSeat className={styles.friend} indices={friendIndices} empty={!friendIndices} flip />
      <span className={styles.heart} />
    </>
  );
}
