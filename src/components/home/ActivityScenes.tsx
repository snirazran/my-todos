'use client';

import { Trophy } from 'lucide-react';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { PondLotus } from '@/components/ui/PondLotus';
import type { FrogIndices } from '@/lib/friends/indices';
import styles from './ActivityCard.module.css';

function PondSeat({ indices, flip, empty, className }: {
  indices?: Partial<FrogIndices>;
  flip?: boolean;
  empty?: boolean;
  className?: string;
}) {
  return (
    <span className={`${styles.seat} ${className ?? ''}`}>
      <span className={styles.shade} />
      <span className={styles.afloat}>
        <svg className={styles.pad} viewBox="0 0 200 70" strokeLinecap="round" strokeLinejoin="round">
          <g stroke="#203b26" strokeWidth="4">
            <path fill="#65ae47" d="M14 30H186V38C186 54 146 64 116 64L104 48L92 64C50 64 14 54 14 38Z" />
            <path fill="#b1e764" d="M92 55C48 55 14 46 14 30S52 5 100 5S186 14 186 30S148 55 118 55L104 38Z" />
          </g>
          <path fill="none" stroke="#efffa8" strokeWidth="5" d="M27 28Q33 19 50 15" />
          <ellipse cx="100" cy="30" rx="50" ry="11" fill="#528a30" opacity=".34" />
        </svg>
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
      <span className={styles.flier}>
        <span className={styles.boat}>
          <i className={styles.wing} />
          <i className={styles.wing} />
          <span className={styles.pilot}>
            <FrogSnapshot width="100%" height="100%" visualOffsetY={0} indices={indices} />
          </span>
          <i className={styles.nut} />
        </span>
      </span>
    </>
  );
}

export function BuddyScene({ indices, friendIndices, live }: {
  indices?: Partial<FrogIndices>;
  friendIndices?: Partial<FrogIndices>;
  live: boolean;
}) {
  return (
    <>
      <span className={styles.lotus}>
        <span className={styles.shade} />
        <svg viewBox="-52 -61 104 66" strokeLinecap="round" strokeLinejoin="round"><PondLotus open={live} /></svg>
      </span>
      <PondSeat className={styles.me} indices={indices} />
      <PondSeat className={styles.friend} indices={friendIndices} empty={!friendIndices} flip />
      <svg className={styles.heart} viewBox="0 0 48 44">
        <path fill="#ff83aa" stroke="#63334a" strokeWidth="4" strokeLinejoin="round" d="M24 40C10 30 3 23 3 14C3 2 18-1 24 10C30-1 45 2 45 14C45 23 38 30 24 40Z" />
        <path fill="none" stroke="#ffd1d9" strokeWidth="4" strokeLinecap="round" d="M11 15Q11 10 15 9" />
      </svg>
    </>
  );
}
