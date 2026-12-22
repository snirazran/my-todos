'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { Check, Heart, Infinity as Loop, Star } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import Fly from '@/components/ui/fly';
import { byId } from '@/lib/skins/catalog';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { LilyPadArt } from './PondArt';
import { FlyingItem, PrizeName, useBeats, type Phase } from './PlusMoments';
import { FlyArt } from './PrizeArt';
import boardStyles from './PlusMoments.module.css';
import styles from './PlusExamples.module.css';

export function BuddyFly({ size = 66 }: { size?: number }) {
  const frozen = useReducedMotion();
  return <Fly premium interactive={false} size={size} oversample={1.5} alwaysPlay paused={!!frozen} />;
}

function Wings() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="#ffa9c2" stroke="#9f466e" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
      <path d="M12 13C1 -6 -2 12 6 13C0 19 10 23 12 15C14 23 24 19 18 13C26 12 23 -6 12 13Z" />
    </svg>
  );
}

// Each path starts and ends at the fly's perch in the 440 × 255 pond.
export const tricks = [
  {
    title: 'A heart for you!', emote: 'loveHeartbeat', seconds: 1.75,
    icon: <Heart size={19} fill="#fc8293" color="#973f5c" aria-hidden />,
    ink: '#fff9ca', shadow: '#d47725',
    path: 'M374 60 C374 -27 279 -54 220 13 C161 -54 66 -27 66 60 C66 156 136 176 220 211 C304 176 374 156 374 60Z',
  },
  {
    title: 'Loop the loop!', emote: 'dizzy', seconds: 1.95,
    icon: <Loop size={22} color="#087d88" strokeWidth={2.6} aria-hidden />,
    ink: '#d4fffb', shadow: '#19888b',
    path: 'M374 60 C412 -8 337 -73 220 27 C103 127 28 62 66 -6 C90 -49 153 -30 220 27 C287 84 350 103 374 60Z',
  },
  {
    title: 'Butterfly wings!', emote: 'hop', seconds: 2.15,
    icon: <Wings />,
    ink: '#ffe3ed', shadow: '#b64b76',
    path: 'M374 60 C406 -40 298 -55 220 37 C142 -55 34 -40 66 60 Q76 88 100 100 C10 148 99 248 191 189 L220 173 L249 189 C341 248 430 148 340 100 Q364 88 374 60Z',
  },
  {
    title: 'Make a wish!', emote: 'celebrate', seconds: 2.1,
    icon: <Star size={20} color="#975309" fill="#ffcf46" aria-hidden />,
    ink: '#fff7a9', shadow: '#b76412',
    path: 'M374 60 Q390 44 366 41 L278 35 L232 -21 Q220 -37 208 -21 L162 35 L74 41 Q50 44 66 60 L114 118 L96 194 Q91 217 113 208 L220 173 L327 208 Q349 217 344 194 L326 118Z',
  },
] as const;

const perch = { x: 374, y: 60 };

export function GoldenBuddy({ trick, playId, onPlay, onArrive, entrance }: {
  entrance?: boolean;
  onArrive?: () => void;
  trick?: typeof tricks[number]; playId: number; onPlay: () => void;
}) {
  const frozen = useReducedMotion();
  const trail = useRef<SVGPathElement>(null);
  const fly = useRef<HTMLButtonElement>(null);
  const wings = useRef<HTMLSpanElement>(null);
  const arrive = useRef(onArrive);
  const away = useRef(!!entrance && !trick);
  useEffect(() => { arrive.current = onArrive; });
  useEffect(() => {
    const path = trail.current;
    const target = fly.current;
    const art = wings.current;
    if (!path || !target || !art || !trick || frozen) return;
    let last = perch;
    let facing = 1;
    let tilt = 0;
    const move = (x: number, y: number, settling: boolean) => {
      const dx = x - last.x;
      const dy = y - last.y;
      last = { x, y };
      facing += ((!settling && dx > .4 ? -1 : 1) - facing) * .4;
      tilt += ((settling ? 0 : Math.max(-16, Math.min(16, -dy * 3))) - tilt) * .18;
      target.style.opacity = '1';
      target.style.transform = `translate(${(x - perch.x) / 4.4}cqw, ${(y - perch.y) / 4.4}cqw)`;
      art.style.transform = `scaleX(${Math.sign(facing) * Math.max(.6, Math.abs(facing))}) rotate(${tilt}deg)`;
    };
    const draw = () => {
      const length = path.getTotalLength();
      return animate(0, 1, {
        duration: trick.seconds, ease: [.22, .06, .54, 1],
        onUpdate(progress) {
          const { x, y } = path.getPointAtLength(progress * length);
          path.style.strokeDashoffset = String(1 - progress);
          move(x, y, progress > .93);
        },
        onComplete() {
          art.style.transform = '';
          arrive.current?.();
        },
      });
    };
    let flight = !away.current ? draw() : animate(1, 0, {
      duration: 1, ease: [.2, .3, .35, 1],
      onUpdate: (left) => move(perch.x + 130 * left * left, perch.y - 150 * left, left < .1),
      onComplete() {
        away.current = false;
        flight = draw();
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
        <svg key={playId} className={styles.flight} viewBox="0 -48 440 303" aria-hidden
          style={{ color: trick.shadow, animationDelay: `${trick.seconds + (entrance && playId < 2 ? 1 : 0)}s` }}>
          <path ref={trail} pathLength="1" strokeDasharray="1" strokeDashoffset={frozen ? 0 : 1}
            d={trick.path} fill="none" stroke={trick.ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <button type="button" className={styles.buddy} ref={fly} onClick={onPlay} data-away={(entrance && !trick && !frozen) || undefined}
        aria-label="Ask the golden fly for a trick">
        <span ref={wings} className={styles.flyArt}>
          <span className={styles.sway}><span className={styles.bob}><BuddyFly size={80} /></span></span>
        </span>
      </button>
    </>
  );
}

// Curated Rare+ examples from the wardrobe. This preview never rolls a real gift.
export const giftPairs = [
  { hat: 44, hand_item: 44 },
  { hat: 23, hand_item: 20 },
  { hat: 52, hand_item: 41 },
  { hat: 40, hand_item: 33 },
  { hat: 45, hand_item: 45 },
  { hat: 10, hand_item: 30 },
  { hat: 1, hand_item: 3 },
  { hat: 43, hand_item: 43 },
  { hat: 18, hand_item: 1 },
  { hat: 3, hand_item: 11 },
];

export const giftPause = 220;

export type GiftPhase = 'idle' | 'opening' | 'hat' | 'first' | 'bonus';

const giftSpot = { x: 84, y: 45, hang: 9, scale: .2 };

export function GiftExample({ choice, phase, complete, onLid }: {
  choice: number; phase: GiftPhase; complete: boolean; onLid: () => void;
}) {
  const frozen = !!useReducedMotion();
  const pair = giftPairs[choice];
  return (
    <>
      {!(frozen && complete) && <span className={styles.gift} data-kick={phase === 'hat' || phase === 'bonus' ? phase : undefined} aria-hidden>
        <LilyPadArt />
        <span className={styles.box}>
          <GiftRive key={choice} color={byId.gift_box_legendary.riveIndex} paused={frozen} className="size-full"
            onOpenStart={onLid} triggerOpen={phase !== 'idle'} />
        </span>
      </span>}
      {!frozen && (phase === 'hat' || phase === 'first') && (
        <FlyingItem key="hat" item={{ slot: 'hat', riveIndex: pair.hat }} from={giftSpot} landed={phase === 'first'} />
      )}
      {!frozen && (phase === 'bonus' || complete) && (
        <FlyingItem key="hand" item={{ slot: 'hand_item', riveIndex: pair.hand_item }} from={giftSpot} landed={complete} />
      )}
    </>
  );
}

export function GiftHaul({ choice, count }: { choice: number; count: number }) {
  const { hat, hand_item } = giftPairs[choice];
  const items = [{ slot: 'hat', riveIndex: hat }, { slot: 'hand_item', riveIndex: hand_item }].slice(0, count);
  return (
    <div className={styles.haul} role="img" aria-label={count ? `${count} ${count === 1 ? 'prize' : 'prizes'}` : undefined}>
      {items.map((item) => (
        <motion.span key={item.slot} layout className={styles.token} transition={{ type: 'spring', stiffness: 520, damping: 30 }}>
          <span><ItemArt item={item} /></span>
        </motion.span>
      ))}
      {count > 1 && <Icon name="x2" size={44} className={styles.twice} />}
    </div>
  );
}

const questBeats = [560, 760, 1560, 2700, 2840, 3640, 4900];
export type QuestFlyKey = 'first' | 'second';

export function useQuest(phase: Phase, catchFly: (fly: QuestFlyKey, onEaten: () => void) => void, onBeat: (beat: number) => void, onDone: () => void) {
  const [eaten, setEaten] = useState(0);
  const reward = useRef<HTMLSpanElement>(null);
  const beat = useBeats(phase, questBeats, (index) => {
    if (index === 0) setEaten(0);
    if (index === 2) catchFly('first', () => setEaten(1));
    if (index === 5) catchFly('second', () => setEaten(2));
    onBeat(index);
  }, onDone);
  return { beat, reward, phase, eaten: phase === 'idle' ? 0 : phase === 'done' ? 2 : beat ? eaten : 0 };
}
type Quest = ReturnType<typeof useQuest>;

export function QuestCard({ quest: { beat, reward, phase } }: { quest: Quest }) {
  return (
    <div className={`${boardStyles.board} ${styles.quest}`} data-board="quest">
      <span className={styles.questText}>
        <small>Daily quest</small>
        <b>Complete 1 goal</b>
        <span className={styles.track}><i data-full={phase !== 'idle'} /></span>
      </span>
      <span ref={reward} className={styles.reward} data-double={beat > 3 || undefined} aria-hidden>
        {beat < 2 ? <FlyArt live fill={1.5} /> : beat < 4 ? <Check size={27} strokeWidth={3.6} /> : <Icon name="x2" size={48} />}
      </span>
    </div>
  );
}

export const preyFill = 1.5;

function QuestFly({ side, reward, hold }: { side: QuestFlyKey; reward: Quest['reward']; hold: (el: HTMLElement | null) => void }) {
  const spot = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const from = reward.current?.getBoundingClientRect();
    const target = spot.current;
    if (!from || !target) return;
    const to = target.getBoundingClientRect();
    target.style.setProperty('--from-x', `${from.x + from.width / 2 - to.x - to.width / 2}px`);
    target.style.setProperty('--from-y', `${from.y + from.height / 2 - to.y - to.height / 2}px`);
  }, [reward]);
  return (
    <span ref={spot} className={styles.questFly} data-side={side} aria-hidden>
      <span className={styles.rise}><span ref={hold} className={styles.prey}><FlyArt live fill={preyFill} /></span></span>
    </span>
  );
}

export function QuestFlies({ quest: { beat, eaten, reward, phase }, flyRefs }: {
  quest: Quest; flyRefs: React.RefObject<Record<string, HTMLElement | null>>;
}) {
  if (phase !== 'run') return null;
  return (['first', 'second'] as const).map((side, i) => beat >= [2, 5][i] && eaten <= i && (
    <QuestFly key={side} side={side} reward={reward} hold={(el) => { flyRefs.current[side] = el; }} />
  ));
}

export function QuestTally({ eaten }: { eaten: number }) {
  return (
    <div className={styles.names} aria-live="polite">
      {eaten > 0 && <PrizeName key={eaten} lane={eaten > 1 ? 'plus' : 'free'}>+{eaten} {eaten > 1 ? 'flies' : 'fly'}</PrizeName>}
    </div>
  );
}

export function StreakCard({ phase, onBeat, onDone }: {
  phase: Phase; onBeat: (beat: number) => void; onDone: () => void;
}) {
  const beat = useBeats(phase, [560, 1000], onBeat, onDone);
  return (
    <div className={boardStyles.board} data-board="streak">
      <ol className={styles.week} aria-label="Sample streak">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => (
          <li key={day}>
            <span>{day}</span>
            {i !== 4 ? <span className={styles.step} data-lost={i > 4 && beat < 1}><Check aria-label="Done" strokeWidth={3.4} size={19} /></span> : (
              <span className={styles.missing} data-saved={beat > 0} role="img" aria-label={beat > 0 ? 'Covered by a Lily Pad' : 'Missed'}>
                {phase !== 'idle' && <span className={styles.saved} data-fall={phase === 'run'}><Icon name="dayOff" size="100%" /></span>}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
