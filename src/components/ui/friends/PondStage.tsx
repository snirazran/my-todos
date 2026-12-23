import React from 'react';
import styles from './PondStage.module.css';

export const SCENE_SRC = '/pond/pond-scene.webp';
export const GRASS = '#386830';
const WIDE_SRC = '/pond/pond-wide.webp';

export const POND_OVERLAY_BOTTOM = styles.dock;
export const POND_BANNER = 'flex min-h-[76px] w-full items-center gap-3 rounded-[18px] bg-[#eef6e9] px-3 py-2 dark:bg-white/[0.08]';

export function PondStage({ boxRef, scene, sky, children }: {
  boxRef?: React.Ref<HTMLDivElement>;
  scene?: React.ReactNode;
  sky?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={`pond-scene ${styles.stage}`}
      style={{ background: GRASS }}
    >
      <div className={styles.water}>
        <div ref={boxRef} className={styles.scene}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            aria-hidden
            alt=""
            src={WIDE_SRC}
            draggable={false}
            className={styles.wide}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={SCENE_SRC}
            alt=""
            aria-hidden
            draggable={false}
            fetchPriority="high"
            className={styles.art}
          />
          {scene}
        </div>
        {sky && <div className={styles.sky}>{sky}</div>}
      </div>
      {children}
    </div>
  );
}
