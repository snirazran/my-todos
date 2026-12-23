'use client';

import { useEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { POP } from '@/components/ui/friends/MailFx';
import moment from '@/components/ui/friends/Moment.module.css';
import { SIGN_SRC } from '@/components/ui/friends/pondPads';
import { FRIEND_PAD, FROG_FEET, FROG_W, FRONT_PAD_Y, Motes, MY_PAD, PAD_Y, SCENE_RATIO } from '@/components/ui/invite/InviteScene';
import styles from '@/components/ui/invite/Invite.module.css';
import type { FrogIndices } from '@/lib/friends/indices';
import { cn } from '@/lib/utils';
import { GoalArt } from './GoalArt';

const FROG_RATIO = 144 / 128;
const HAT_ROOM = 0.52;

export const CAMERA = 'transition-transform duration-[720ms] ease-[cubic-bezier(0.6,0,0.2,1)] motion-reduce:transition-none';
export const STAGE_BACKDROP = 'absolute inset-0 select-none overflow-hidden bg-[linear-gradient(#33a2f7_12%,#2f7a6a_55%,#376932_80%)]';
export const STAGE_CONTROL = 'absolute top-[calc(env(safe-area-inset-top)+0.625rem)] z-40 grid size-11 touch-manipulation place-items-center rounded-full bg-black/30 text-white transition-transform hover:bg-black/40 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
export const GOAL_CARD = 'mx-auto mt-4 flex w-fit max-w-full items-center gap-3 rounded-2xl bg-white py-2.5 pl-2.5 pr-5 text-left shadow-[0_4px_0_rgba(3,28,26,.25)] short:mt-2.5 short:py-1.5';

export type DuoPartner = { key: string; indices?: Partial<FrogIndices> };

export function pondCamera({ stage, head, foot, frontPad }: {
  stage: { width: number; height: number };
  head: number;
  foot: number;
  frontPad: boolean;
}) {
  const width = Math.max(stage.width * 1.06, stage.height * 0.52);
  const height = width * SCENE_RATIO;
  const feet = height * PAD_Y / 100;
  const hatRoom = width * FROG_W * FROG_RATIO * HAT_ROOM;
  const highestFeet = head + 12 + hatRoom;
  const lowest = frontPad ? height * (FRONT_PAD_Y + 4.4) / 100 : feet + 30;
  const shift = Math.max(highestFeet - feet, Math.min(44, stage.height - foot - lowest));
  return { width, highestFeet, shift, padY: shift + height * FRONT_PAD_Y / 100, hatsY: shift + feet - hatRoom, faceY: shift + feet - hatRoom * 0.55 };
}

export function PondDuo({ width, shift, me, friend, indices, partner, sign = false, friendDelay, met, cheering, paused, reduce, onMeet }: {
  width: number;
  shift: number;
  me: RefObject<FrogHandle | null>;
  friend: RefObject<FrogHandle | null>;
  indices?: Partial<FrogIndices>;
  partner?: DuoPartner;
  sign?: boolean;
  friendDelay: number;
  met: boolean;
  cheering: boolean;
  paused: boolean;
  reduce: boolean;
  onMeet: (key: string) => void;
}) {
  return (
    <div aria-hidden className={styles.scene} style={{ width, marginLeft: -width / 2, transform: `translateY(${shift}px)` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/pond/pond-scene.webp" alt="" draggable={false} className="absolute inset-0 size-full max-w-none object-cover" />
      <Motes />
      <PondFrog frogRef={me} x={MY_PAD} indices={indices} delay={160} paused={paused} reduce={reduce} />
      <AnimatePresence initial={false}>
        {sign && !partner && (
          <motion.img key="sign" src={SIGN_SRC} alt="" draggable={false}
            className="absolute z-[2] w-[21%] origin-bottom"
            style={{ left: `${FRIEND_PAD}%`, top: `${PAD_Y + 0.6}%`, x: '-50%', y: '-96%' }}
            initial={reduce ? { opacity: 0 } : { scale: 0 }} animate={{ scale: 1, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { scale: 0, transition: { duration: 0.18, ease: 'easeIn' } }} transition={POP} />
        )}
      </AnimatePresence>
      {partner && (
        <PondFrog key={partner.key} frogRef={friend} x={FRIEND_PAD} indices={partner.indices} delay={friendDelay}
          paused={paused} reduce={reduce} mirrored onArrived={() => onMeet(partner.key)} />
      )}
      {met && (
        <span className="absolute left-1/2 z-[3] w-[11%] -translate-x-1/2" style={{ top: `${PAD_Y - 13}%` }}>
          <motion.span className="block" initial={reduce ? false : { scale: 0 }} animate={{ scale: cheering ? 1.5 : 1 }} transition={POP}>
            <Heart className={cn(moment.float, 'size-full fill-[#ff7d86] text-white drop-shadow-[0_4px_6px_rgba(3,28,26,.35)]')} strokeWidth={2} />
          </motion.span>
        </span>
      )}
    </div>
  );
}

function PondFrog({ x, indices, delay, paused, reduce, mirrored = false, onArrived, frogRef }: {
  x: number;
  indices?: Partial<FrogIndices>;
  delay: number;
  paused: boolean;
  reduce: boolean;
  mirrored?: boolean;
  onArrived?: () => void;
  frogRef: RefObject<FrogHandle | null>;
}) {
  const [landed, setLanded] = useState(reduce);
  const arrived = useRef(onArrived);
  arrived.current = onArrived;
  useEffect(() => { if (reduce) arrived.current?.(); }, [reduce]);
  return (
    <div className={cn('buddy-flow-frog pointer-events-none absolute z-[2]', mirrored && '-scale-x-100')}
      style={{ left: `${x - FROG_W * 50}%`, top: `${PAD_Y - FROG_W * FROG_RATIO * FROG_FEET * 100 / SCENE_RATIO}%`, width: `${FROG_W * 100}%`, aspectRatio: '128 / 144' }}>
      {landed && <span className={cn(moment.enter, 'absolute inset-x-[16%] top-[76%] h-[8%] rounded-[50%] bg-[#173a12]/35 blur-[3px]')} />}
      {!indices ? null : reduce ? <FrogSnapshot width="100%" height="100%" indices={indices} visualOffsetY={0} /> : (
        <Frog ref={frogRef} width="100%" height="100%" indices={indices} visualOffsetY={0} paused={paused} arrive="drop" arriveDelay={delay} fidget
          onArrived={() => { setLanded(true); arrived.current?.(); }} />
      )}
    </div>
  );
}

export function StageHeader({ ref, height, step, title, subtitle, heading, children }: {
  ref: Ref<HTMLDivElement>;
  height: number;
  step: string;
  title: string;
  subtitle?: ReactNode;
  heading: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}) {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[5] bg-[linear-gradient(rgba(8,52,74,.74),rgba(8,52,74,.5)_66%,transparent)]" style={{ height: height + 56 }} />
      <div ref={ref} className="pointer-events-none absolute inset-x-0 top-0 z-10 px-6 pt-[calc(env(safe-area-inset-top)+3.75rem)] text-center text-white narrow:px-4 short:pt-[calc(env(safe-area-inset-top)+1rem)]">
        <div key={step} className={styles.rise} aria-live="polite">
          <h2 ref={heading} tabIndex={-1} className="mx-auto line-clamp-2 max-w-[20rem] text-balance break-words text-[27px] font-black leading-[1.1] tracking-tight outline-none [text-shadow:0_2px_10px_rgba(3,28,46,.5)] short:max-w-[15rem] short:text-[22px]">{title}</h2>
          {subtitle && <p className="mx-auto mt-2 max-w-[20rem] text-balance text-[15px] font-bold leading-snug [text-shadow:0_1px_6px_rgba(3,28,46,.55)] short:mt-1 short:max-w-[13.5rem] short:text-[13.5px]">{subtitle}</p>}
        </div>
        {children}
      </div>
    </>
  );
}

export function GoalFace({ text, schedule }: { text: string; schedule?: string }) {
  return (
    <>
      <GoalArt text={text} />
      <div className="min-w-0">
        <p dir="auto" className="line-clamp-2 break-words text-[17px] font-black leading-tight text-[#234626]">{text}</p>
        {schedule && <p className="mt-0.5 text-[13px] font-bold text-[#4f7047]">{schedule}</p>}
      </div>
    </>
  );
}
