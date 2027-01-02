'use client';

import dynamic from 'next/dynamic';
import { useMemo, useRef, useState } from 'react';
import { PackParticles } from '@/components/ui/packs/packFx';
import { playGolden, playPop, playSuccess } from '@/lib/catchSounds';
import { hapticCelebrate, hapticSelect, hapticTick } from '@/lib/haptics';
import type { PlusFocus } from '@/lib/plus/rewards';
import { DEFAULT_ROOM_LOOK } from '@/lib/room/catalog';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, follow, glowOf, stamp, TAU } from './motion';
import styles from './RoomWorld.module.css';

const RoomPreview = dynamic(() => import('@/components/room/RoomPreview').then((module) => module.RoomPreview), { ssr: false });

const AUTO_AFTER = 1.7;
const PEEK = 78;

export function RoomWorld({ slot, onDone, room }: WorldProps & { room: Extract<PlusFocus, { kind: 'room' }> }) {
  const [hint, setHint] = useState<string | null>(null);
  const [night, setNight] = useState(room.night);
  const plain = useMemo(() => ({ ...room.look, [room.spot]: DEFAULT_ROOM_LOOK[room.spot] }), [room.look, room.spot]);
  const fresh = useRef<HTMLDivElement>(null);

  const make = (still: boolean) => {
    const sparks = new PackParticles();
    const gold = glowOf('#ffd75e');
    let at: Touch | null = null;
    let goal: Touch | null = null;
    let radius = 0;
    let held = false;
    let opened = 0;
    let done = still;
    let asked = false;
    let traveled = 0;
    let time = 0;
    if (still) onDone();
    const open = () => {
      if (opened) return;
      opened = time;
      setHint(null);
      playGolden();
    };
    return {
      down(point: Touch) {
        if (done) return;
        held = true;
        goal = point;
        at ??= point;
        setHint(null);
        playPop(1);
        hapticTick();
      },
      move(point: Touch) {
        if (!held || done) return;
        if (goal) traveled += Math.hypot(point.x - goal.x, point.y - goal.y);
        goal = point;
      },
      up(_: Touch, tapped: boolean) {
        if (done) {
          if (!tapped) return;
          hapticSelect();
          setNight((dark) => !dark);
          return;
        }
        held = false;
        open();
      },
      frame(dt: number, clock: number, stage: Stage) {
        time = clock;
        const { unit, front } = stage;
        const full = Math.hypot(stage.width, stage.height);
        at ??= { x: stage.x, y: stage.y };
        if (!asked && !still && clock > 0.7) {
          asked = true;
          setHint('Drag to change the room!');
        }
        if (!held && !opened && clock > AUTO_AFTER) open();
        if (traveled > full * 0.9) open();
        if (goal && !opened) {
          at.x += (goal.x - at.x) * follow(16, dt);
          at.y += (goal.y - at.y) * follow(16, dt);
        }
        const size = opened ? radius + (full * 1.1 - radius) * follow(1.6 + (clock - opened) * 5, dt)
          : radius + ((held ? PEEK * 1.5 : clock > 0.5 ? PEEK * 0.55 : 0) * unit - radius) * follow(9, dt);
        radius = still ? full : size;
        const covered = radius > full * 0.96;
        if (fresh.current) fresh.current.style.clipPath = done || covered ? 'none' : `circle(${radius.toFixed(1)}px at ${at.x.toFixed(1)}px ${at.y.toFixed(1)}px)`;
        if (covered && !done) {
          done = true;
          playSuccess();
          hapticCelebrate();
          sparks.confetti(stage.x, stage.y, ['#ffd75e', '#ff9d3c', '#ffffff'], unit * 1.2);
          setHint('Tap for day and night');
          onDone();
        }
        if (!done && radius > 6) {
          front.lineWidth = 7 * unit;
          front.strokeStyle = '#ffd75e';
          front.beginPath();
          front.arc(at.x, at.y, radius, 0, TAU);
          front.stroke();
          front.lineWidth = 2.5 * unit;
          front.strokeStyle = '#fffbe0';
          front.stroke();
          const count = 20;
          for (let i = 0; i < count; i += 1) {
            const angle = (i / count) * TAU + clock * 1.7;
            const spread = radius + 9 * unit * Math.sin(clock * 9 + i * 2.1);
            stamp(front, gold, at.x + Math.cos(angle) * spread, at.y + Math.sin(angle) * spread, (22 + 14 * Math.sin(clock * 12 + i)) * unit, undefined, clamp(0.9));
          }
        }
        sparks.step(front, dt);
      },
    };
  };

  return (
    <World slot={slot} mood="room" hint={hint} make={make} label={`The room changes to ${room.name}`}>
      <div className={styles.room}><RoomPreview look={plain} spot={room.spot} frogIndices={room.frogIndices} night={room.night} /></div>
      <div ref={fresh} className={styles.room} style={{ clipPath: 'circle(0px at 50% 50%)' }}>
        <RoomPreview look={room.look} spot={room.spot} frogIndices={room.frogIndices} night={night} />
      </div>
      <div className={styles.shade} />
    </World>
  );
}
