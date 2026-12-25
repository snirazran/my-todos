'use client';

import { useEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { Firefly } from '@/components/ui/companion/Firefly';
import { FireflyLight } from '@/components/ui/companion/FireflyLight';
import { LightTrail } from '@/components/ui/companion/LightTrail';
import type { tricks } from '@/components/ui/companion/tricks';
import styles from './GoldenBuddy.module.css';

export function BuddyFly({ size = 66 }: { size?: number }) {
  const frozen = useReducedMotion();
  return <Firefly size={size * 0.86} paused={!!frozen} />;
}

const perch = { x: 374, y: 60 };
const SKY = { x: 0, y: -48, w: 440, h: 303 };

export function GoldenBuddy({ trick, playId, onPlay, mystery }: {
  mystery?: boolean;
  trick?: typeof tricks[number]; playId: number; onPlay: () => void;
}) {
  const frozen = useReducedMotion();
  const traced = useRef(-1);
  const fly = useRef<HTMLButtonElement>(null);
  const wings = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const target = fly.current;
    const art = wings.current;
    if (!target || !art || !trick || frozen) return;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', trick.path);
    traced.current = -1;
    let last = perch;
    let facing = 1;
    let tilt = 0;
    const move = (x: number, y: number, settling: boolean) => {
      const dx = x - last.x;
      const dy = y - last.y;
      last = { x, y };
      facing += ((!settling && dx > .4 ? -1 : 1) - facing) * .4;
      tilt += ((settling ? 0 : Math.max(-16, Math.min(16, -dy * 3))) - tilt) * .18;
      target.style.transform = `translate(${(x - perch.x) / 4.4}cqw, ${(y - perch.y) / 4.4}cqw)`;
      art.style.transform = `rotate(${tilt * facing}deg)`;
      art.style.setProperty('--look', String(-facing));
    };
    const length = path.getTotalLength();
    const flight = animate(0, 1, {
      duration: trick.seconds, ease: [.22, .06, .54, 1],
      onUpdate(progress) {
        const { x, y } = path.getPointAtLength(progress * length);
        traced.current = progress;
        move(x, y, progress > .93);
      },
      onComplete() {
        art.style.transform = '';
        art.style.setProperty('--look', '0');
      },
    });
    return () => {
      flight.stop();
      target.style.transform = '';
      art.style.transform = '';
    };
  }, [trick, playId, frozen]);
  return (
    <>
      {trick && (
        <LightTrail key={playId} className={styles.flight} d={trick.path} tint={trick.tint} view={SKY} rest={!!frozen}
          progress={() => (frozen ? 1 : traced.current)} />
      )}
      <button type="button" className={styles.buddy} ref={fly} onClick={onPlay}
        aria-label={mystery ? 'Ask the little light for a trick' : 'Ask the firefly for a trick'}>
        <span ref={wings} className={styles.flyArt}>
          <span className={styles.sway}><span className={styles.bob}>{mystery ? <FireflyLight /> : <BuddyFly size={80} />}</span></span>
        </span>
      </button>
    </>
  );
}
