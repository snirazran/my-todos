'use client';

import Fly from '@/components/ui/fly';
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

export function FlyCatchScene({ indices, live }: { indices?: Partial<FrogIndices>; live: boolean }) {
  return (
    <>
      <span className={styles.rays} />
      <span className={styles.shore} />
      <PondSeat className={styles.player} indices={indices} />
      <span className={styles.rival}><img src="/quest-bonus-fly.svg" alt="" width={58} height={58} /></span>
      <span className={styles.flyA}><Fly size={34} paused={!live} interactive={false} /></span>
      <span className={styles.flyB}><Fly size={26} paused={!live} interactive={false} /></span>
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
