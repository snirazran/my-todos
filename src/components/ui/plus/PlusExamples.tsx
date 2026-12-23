'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import Fly from '@/components/ui/fly';
import { Firefly } from '@/components/ui/companion/Firefly';
import { FireflyLight } from '@/components/ui/companion/FireflyLight';
import type { tricks } from '@/components/ui/companion/tricks';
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
  return <Firefly size={size * 0.86} paused={!!frozen} />;
}

const perch = { x: 374, y: 60 };

export function GoldenBuddy({ trick, playId, onPlay, onArrive, entrance, mystery }: {
  mystery?: boolean;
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
      art.style.transform = `rotate(${tilt * facing}deg)`;
      art.style.setProperty('--look', String(-facing));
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
          art.style.setProperty('--look', '0');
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
        aria-label={mystery ? 'Ask the little light for a trick' : 'Ask the firefly for a trick'}>
        <span ref={wings} className={styles.flyArt}>
          <span className={styles.sway}><span className={styles.bob}>{mystery ? <FireflyLight /> : <BuddyFly size={80} />}</span></span>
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
