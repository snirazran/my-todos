'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { Check, Heart, Infinity as Loop, Star } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import Fly from '@/components/ui/fly';
import { byId } from '@/lib/skins/catalog';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { LilyPadArt } from './PondArt';
import { PadRow, PrizeName, useBeats, type Phase } from './PlusMoments';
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

function circle(progress: number, arriving: boolean) {
  const lead = arriving ? .3 : 0;
  if (progress < lead) {
    const left = 1 - progress / lead;
    return { x: perch.x + 130 * left * left, y: perch.y - 150 * left, depth: 0 };
  }
  const angle = 2 * Math.PI * (progress - lead) / (1 - lead);
  return { x: 220 + 154 * Math.cos(angle), y: perch.y + (angle < Math.PI ? 56 : 32) * Math.sin(angle), depth: Math.sin(angle) };
}

export function GoldenBuddy({ trick, playId, onPlay, onArrive, trail: drawn, entrance }: {
  trail?: boolean;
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
    if (!target || !art || !trick || frozen || (drawn && !path)) return;
    const arriving = away.current;
    const length = path?.getTotalLength() ?? 0;
    const at = (progress: number) => {
      if (!path) return circle(progress, arriving);
      const { x, y } = path.getPointAtLength(progress * length);
      return { x, y, depth: 0 };
    };
    let last = at(0);
    let facing = 1;
    let tilt = 0;
    const flight = animate(0, 1, {
      duration: drawn ? trick.seconds : arriving ? 2.7 : 2.1,
      ease: drawn ? [.22, .06, .54, 1] : arriving ? [.2, .3, .35, 1] : [.45, .05, .35, 1],
      onUpdate(progress) {
        const point = at(progress);
        const dx = point.x - last.x;
        const dy = point.y - last.y;
        last = point;
        const settling = progress > .93;
        facing += ((!settling && dx > .4 ? -1 : 1) - facing) * .4;
        tilt += ((settling ? 0 : Math.max(-16, Math.min(16, -dy * 3))) - tilt) * .18;
        if (path) path.style.strokeDashoffset = String(1 - progress);
        target.style.opacity = '1';
        target.style.zIndex = point.depth < -.12 ? '0' : '4';
        target.style.transform = `translate(${(point.x - perch.x) / 4.4}cqw, ${(point.y - perch.y) / 4.4}cqw)`;
        art.style.transform = `scale(${1 + point.depth * .2}) scaleX(${facing}) rotate(${tilt}deg)`;
      },
      onComplete() {
        away.current = false;
        art.style.transform = '';
        arrive.current?.();
      },
    });
    return () => {
      flight.stop();
      target.style.transform = '';
      target.style.zIndex = '';
      art.style.transform = '';
    };
  }, [trick, playId, frozen, drawn]);
  return (
    <>
      {drawn && trick && (
        <svg key={playId} className={styles.flight} viewBox="0 -48 440 303" aria-hidden
          style={{ color: trick.shadow, animationDelay: `${trick.seconds}s` }}>
          <path ref={trail} pathLength="1" strokeDasharray="1" strokeDashoffset={frozen ? 0 : 1}
            d={trick.path} fill="none" stroke={trick.ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <button type="button" className={styles.buddy} ref={fly} onClick={onPlay} data-away={(entrance && !trick && !frozen) || undefined}
        aria-label={drawn ? "Say hello to your golden buddy" : "Ask the golden fly for a trick"}>
        <span ref={wings} className={styles.flyArt}>
          <span className={styles.sway}><span className={styles.bob}><BuddyFly size={80} /></span></span>
        </span>
      </button>
    </>
  );
}

// Curated Rare+ examples from the wardrobe. This preview never rolls a real gift.
export const giftPairs = [
  { hat: 44, hatName: 'Aurora Crown', hand_item: 44, handName: 'Aurora Staff', title: 'Aurora magic!' },
  { hat: 1, hatName: 'Crown', hand_item: 3, handName: 'Lollipop', title: 'A royal treat!' },
  { hat: 45, hatName: 'Cosmic Helmet', hand_item: 45, handName: 'Cosmic Scepter', title: 'Ready for orbit!' },
  { hat: 2, hatName: 'Wizard Hat', hand_item: 27, handName: 'Galaxy', title: 'A little stardust!' },
];

export const giftTiming = { hat: 980, pause: 560, bonus: 980 };

export type GiftPhase = 'idle' | 'opening' | 'hat' | 'first' | 'bonus';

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
      {(phase === 'hat' || phase === 'bonus') && (
        <span key={phase} aria-hidden className={styles.flyingPrize} data-prize={phase}
          data-art={phase === 'hat' ? pair.hat : pair.hand_item}
          style={{ animationDuration: `${giftTiming[phase]}ms` }}>
          <ItemArt item={phase === 'hat' ? { slot: 'hat', riveIndex: pair.hat } : { slot: 'hand_item', riveIndex: pair.hand_item }} />
        </span>
      )}
    </>
  );
}

export function GiftNames({ choice, count }: { choice: number; count: number }) {
  const { hatName, handName } = giftPairs[choice];
  return (
    <div className={styles.names} aria-live="polite">
      {count > 0 && <PrizeName lane="free" tag>{hatName}</PrizeName>}
      {count > 1 && <PrizeName lane="plus" tag>{handName}</PrizeName>}
    </div>
  );
}

const questBeats = [560, 760, 1720, 2300, 3260, 3440];

export function useQuest(phase: Phase, onBeat: (beat: number) => void, onDone: () => void) {
  const beat = useBeats(phase, questBeats, onBeat, onDone);
  const reward = useRef<HTMLSpanElement>(null);
  const pads = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const from = reward.current?.getBoundingClientRect();
    if (!from || phase !== 'run') return;
    pads.current?.querySelectorAll<HTMLElement>('[data-landing]').forEach(target => {
      const to = target.getBoundingClientRect();
      target.style.setProperty('--from-x', `${from.x + from.width / 2 - to.x - to.width / 2}px`);
      target.style.setProperty('--from-y', `${from.y + from.height / 2 - to.y - to.height / 2}px`);
    });
  }, [phase]);
  return { beat, reward, pads, phase };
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
      <span ref={reward} className={styles.reward} data-double={beat > 2 || undefined} aria-hidden>
        {beat < 2 ? <FlyArt live fill={1.5} /> : beat < 3 ? <Check size={27} strokeWidth={3.6} /> : <Icon name="x2" size={48} />}
      </span>
    </div>
  );
}

export function QuestPads({ quest: { beat, pads, phase } }: { quest: Quest }) {
  const [fresh] = useState(phase !== 'done');
  const fly = (launch: number) => (
    <span className={styles.landing} data-landing data-flying={beat >= launch}>{beat >= launch && <FlyArt live fill={1.4} />}</span>
  );
  return (
    <div ref={pads}>
      <PadRow still={!fresh} prizes={[
        { lane: 'free', tag: true, name: '1 fly', shown: beat > 2, pad: beat > 1, art: fly(2) },
        { lane: 'plus', tag: true, name: '1 fly', shown: beat > 4, pad: beat > 3, art: fly(4) },
      ]} />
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
