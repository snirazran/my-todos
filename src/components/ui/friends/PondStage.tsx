import React from 'react';
import { LakeBackdrop, Lotuses, PadSeat, WATER } from './Lake';
import { POND_PADS } from './pondPads';
import styles from './PondStage.module.css';

export const POND_OVERLAY_BOTTOM = styles.dock;
export const POND_BANNER = 'flex min-h-[76px] w-full items-center gap-3 rounded-[18px] bg-[#eef6e9] px-3 py-2 dark:bg-white/[0.08]';
export const POND_SEAT = styles.seat;
export const SPREAD_UNITS = 2.4;

const WIDE_LOTUSES = [
  { x: 5, y: 23, w: 88 },
  { x: 95, y: 27, w: 88 },
  { x: 11, y: 78, w: 140 },
  { x: 90, y: 86, w: 120 },
];

export function PondStage({ boxRef, scene, sky, paused, children }: {
  boxRef?: React.Ref<HTMLDivElement>;
  scene?: React.ReactNode;
  sky?: React.ReactNode;
  paused?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={`pond-scene ${styles.stage}`}
      style={{ background: WATER }}
    >
      <div className={styles.water}>
        <LakeBackdrop paused={paused} className={styles.lake} />
        <div aria-hidden className={styles.shoreside}>
          {WIDE_LOTUSES.map((lotus, i) => (
            <span key={i} className={styles.flower} style={{ left: lotus.x + '%', top: lotus.y + '%', width: `calc(var(--unit) * ${lotus.w / 850})` }}>
              <Lotuses at={[{ x: 50, y: 100, w: 100 }]} paused={paused} />
            </span>
          ))}
        </div>
        <div ref={boxRef} className={styles.scene}>
          <div aria-hidden className={styles.flowers}><Lotuses paused={paused} /></div>
          {scene || POND_PADS.map((pad) => <PadSeat key={pad.leaf.x} pad={pad} paused className={styles.seat} />)}
        </div>
        {sky && <div className={styles.sky}>{sky}</div>}
      </div>
      {children}
    </div>
  );
}
