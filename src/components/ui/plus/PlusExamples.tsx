'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { Check, Heart, Infinity as Loop, Pointer, Star } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import Fly from '@/components/ui/fly';
import { FlyPad } from '@/components/ui/FlyPad';
import { byId } from '@/lib/skins/catalog';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { FrogSpeechBubble } from '@/components/ui/FrogSpeechBubble';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { Sparkles, WaterLily } from './PondArt';
import { LaneTag, PrizePair, useBeats, type Phase } from './PlusMoments';
import { FlyArt } from './PrizeArt';
import boardStyles from './PlusMoments.module.css';
import styles from './PlusExamples.module.css';

export function SeasonIcon() {
  return <Icon name="seasonPass" size={32} />;
}

export function Talk({ line, hat }: { line: string; hat: boolean }) {
  return (
    <div className={styles.chat} data-hat={hat} aria-live="polite">
      <FrogSpeechBubble rate={0} done={0} total={0} fixedMessage={line} />
    </div>
  );
}

export function BuddyFly() {
  const frozen = useReducedMotion();
  return <Fly premium interactive={false} size={66} oversample={1.5} alwaysPlay paused={!!frozen} />;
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
    title: 'A heart for you!', glyph: '♥', emote: 'loveHeartbeat', seconds: 1.75,
    icon: <Heart size={19} fill="#fc8293" color="#973f5c" aria-hidden />,
    ink: '#fff9ca', shadow: '#d47725', spark: '#ff6d84',
    path: 'M374 60 C374 -27 279 -54 220 13 C161 -54 66 -27 66 60 C66 156 136 176 220 211 C304 176 374 156 374 60Z',
  },
  {
    title: 'Loop the loop!', glyph: '✦', emote: 'dizzy', seconds: 1.95,
    icon: <Loop size={22} color="#087d88" strokeWidth={2.6} aria-hidden />,
    ink: '#d4fffb', shadow: '#19888b', spark: '#31b9bd',
    path: 'M374 60 C412 -8 337 -73 220 27 C103 127 28 62 66 -6 C90 -49 153 -30 220 27 C287 84 350 103 374 60Z',
  },
  {
    title: 'Butterfly wings!', glyph: '✿', emote: 'hop', seconds: 2.15,
    icon: <Wings />,
    ink: '#ffe3ed', shadow: '#b64b76', spark: '#f07ba6',
    path: 'M374 60 C406 -40 298 -55 220 37 C142 -55 34 -40 66 60 Q76 88 100 100 C10 148 99 248 191 189 L220 173 L249 189 C341 248 430 148 340 100 Q364 88 374 60Z',
  },
  {
    title: 'Make a wish!', glyph: '★', emote: 'celebrate', seconds: 2.1,
    icon: <Star size={20} color="#975309" fill="#ffcf46" aria-hidden />,
    ink: '#fff7a9', shadow: '#b76412', spark: '#ffb42a',
    path: 'M374 60 Q390 44 366 41 L278 35 L232 -21 Q220 -37 208 -21 L162 35 L74 41 Q50 44 66 60 L114 118 L96 194 Q91 217 113 208 L220 173 L327 208 Q349 217 344 194 L326 118Z',
  },
] as const;

export function GoldenBuddy({ trick, playId, onPlay, onArrive, hat, welcome, quiet }: {
  welcome?: boolean;
  quiet?: boolean;
  onArrive?: () => void;
  trick?: typeof tricks[number]; playId: number; onPlay: () => void; hat: boolean;
}) {
  const frozen = useReducedMotion();
  const trail = useRef<SVGPathElement>(null);
  const fly = useRef<HTMLButtonElement>(null);
  const arrive = useRef(onArrive);
  useEffect(() => { arrive.current = onArrive; });
  const [sparks, setSparks] = useState<{ x: number; y: number }[]>([]);
  useEffect(() => {
    const path = trail.current;
    const target = fly.current;
    if (!path || !target || !trick || frozen) return;
    const length = path.getTotalLength();
    target.dataset.flying = 'true';
    const flight = animate(0, length, {
      duration: trick.seconds,
      ease: [.22, .06, .54, 1],
      onUpdate(distance) {
        const { x, y } = path.getPointAtLength(distance);
        path.style.strokeDashoffset = String(1 - distance / length);
        target.style.transform = `translate(${(x - 374) / 4.4}cqw, ${(y - 60) / 4.4}cqw)`;
      },
      onComplete() {
        delete target.dataset.flying;
        setSparks(Array.from({ length: 16 }, (_, i) => {
          const { x, y } = path.getPointAtLength(length * i / 16);
          return { x, y };
        }));
        arrive.current?.();
      },
    });
    return () => {
      setSparks([]);
      flight.stop();
      delete target.dataset.flying;
      target.style.transform = '';
    };
  }, [trick, playId, frozen]);
  return (
    <>
      {!welcome && !quiet && !trick && <Talk line="Want to see a trick?" hat={hat} />}
      {trick && (
        <svg key={playId} className={styles.flight} viewBox="0 -48 440 303" aria-hidden
          style={{ color: trick.shadow, animationDelay: `${trick.seconds}s` }}>
          <path ref={trail} pathLength="1" strokeDasharray="1" strokeDashoffset={frozen ? 0 : 1}
            d={trick.path} fill="none" stroke={trick.ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {trick && sparks.map(({ x, y }, i) => (
        <i key={`${playId}-${i}`} aria-hidden className={styles.spark} style={{
          left: `${x / 4.4}%`, top: `${y / 2.55}%`, color: i % 2 ? trick.ink : trick.spark,
          '--away-x': `${(x - 220) / 26}cqw`, '--away-y': `${(y - 80) / 22 - 2}cqw`,
          animationDelay: `${i * 26}ms`,
        } as CSSProperties}>{trick.glyph}</i>
      ))}
      <button type="button" className={styles.buddy} ref={fly} onClick={onPlay} aria-label={welcome ? "Say hello to your golden buddy" : "Ask the golden fly for a trick"}>
        <span className={styles.flyArt}><BuddyFly /></span>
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

export const giftTiming = { move: 360, hat: 640, pause: 520, bonus: 720 };

export type GiftPhase = 'idle' | 'move' | 'opening' | 'hat' | 'first' | 'bonus';

export function GiftExample({ choice, phase, complete, onOpen, onLid }: {
  choice: number; phase: GiftPhase; complete: boolean; onOpen: () => void; onLid: () => void;
}) {
  const frozen = !!useReducedMotion();
  const pair = giftPairs[choice];
  const hat = { slot: 'hat', riveIndex: pair.hat };
  const hand = { slot: 'hand_item', riveIndex: pair.hand_item };
  return (
    <>
      {!complete && (
        <button type="button" className={styles.present} onClick={onOpen}
          style={{ animationDuration: phase === 'move' ? `${giftTiming.move}ms` : undefined }}
          aria-label={phase === 'first' ? 'Open the bonus prize' : 'Unwrap the Legendary Gift'}
          aria-disabled={phase !== 'idle' && phase !== 'first'} data-phase={phase}>
          <span className={styles.box}>
            <GiftRive color={byId.gift_box_legendary.riveIndex} paused={frozen} className="size-full"
              ambient="jump" onOpenStart={onLid} triggerOpen={phase !== 'idle' && phase !== 'move'} />
          </span>
          <Sparkles />
        </button>
      )}
      {(phase === 'hat' || phase === 'bonus') && (
        <span key={phase} aria-hidden className={styles.flyingPrize} data-prize={phase}
          data-art={phase === 'hat' ? pair.hat : pair.hand_item}
          style={{ animationDuration: `${giftTiming[phase]}ms` }}>
          <ItemArt item={phase === 'hat' ? hat : hand} />
        </span>
      )}
      <PrizePair free={complete || phase === 'first' || phase === 'bonus' ? { name: pair.hatName, art: <ItemArt item={hat} /> } : undefined}
        plus={complete ? { name: pair.handName, art: <ItemArt item={hand} /> } : undefined} />
    </>
  );
}

export function QuestExample({ phase, onFinish, onBeat, onDone }: {
  phase: Phase; onFinish: () => void; onBeat: (beat: number) => void; onDone: () => void;
}) {
  const beat = useBeats(phase, [620, 1340, 1620, 2340, 2560], onBeat, onDone);
  const [animated] = useState(phase !== 'done');
  const source = useRef<HTMLSpanElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const finished = phase !== 'idle';
  useLayoutEffect(() => {
    const from = source.current?.getBoundingClientRect();
    if (!from || phase !== 'run') return;
    stage.current?.querySelectorAll<HTMLElement>('[data-landing]').forEach(target => {
      const to = target.getBoundingClientRect();
      target.style.setProperty('--from-x', `${from.x + from.width / 2 - to.x - to.width / 2}px`);
      target.style.setProperty('--from-y', `${from.y + from.height / 2 - to.y - to.height / 2}px`);
    });
  }, [phase]);
  const payment = (lane: 'free' | 'plus', launch: number) => (
    <div className={styles.payment} data-lane={lane} data-landed={beat > launch} data-still={!animated || undefined}>
      <span className={styles.paper} />
      <LaneTag lane={lane} />
      <span className={styles.landing} data-landing data-flying={beat >= launch}>{beat >= launch && <FlyArt live fill={1.5} />}</span>
      <b>{lane === 'plus' ? '1 more fly' : '1 fly'}</b>
    </div>
  );
  return (
    <>
      <div className={`${boardStyles.board} ${styles.questBoard}`} data-board="quest">
        <button type="button" className={styles.goal} disabled={finished} onClick={onFinish} aria-label="Finish the goal: Take a short walk">
          <span data-done={finished}>Take a short walk</span>
          <FlyPad fly={null} done={finished} size={46} />
          {!finished && <Pointer className={styles.point} fill="#fff" aria-hidden />}
        </button>
        <div className={styles.quest} data-full={beat > 0}>
          <span ref={source} className={styles.reward} aria-hidden>
            {beat < 1 ? <FlyArt live fill={1.5} /> : <Check size={25} strokeWidth={3.6} />}
          </span>
          <span className={styles.questText}>
            <small>Daily quest</small>
            <b>Complete 1 goal</b>
            <span className={styles.track}><i data-full={finished} /></span>
          </span>
          <span className={styles.double} data-on={beat > 2} aria-hidden><Icon name="x2" size={44} /></span>
        </div>
      </div>
      <div ref={stage} className={styles.payments} aria-live="polite">
        {payment('free', 1)}
        {payment('plus', 3)}
      </div>
    </>
  );
}

export function StreakExample({ phase, rescue, onBeat, onDone }: {
  phase: Phase; rescue: () => void; onBeat: (beat: number) => void; onDone: () => void;
}) {
  const beat = useBeats(phase, [640, ...[0, 1, 2, 3, 4, 5, 6].map(i => 860 + i * 105), 1760], onBeat, onDone);
  return (
    <ol className={styles.week} aria-label="Sample streak" data-saved={beat > 0} data-lit={beat > 7}>
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => (
        <li key={day} data-broken={i > 4 && beat < 1} data-lit={beat > i + 1}>
          <span>{day}</span>
          {i !== 4 ? <span className={styles.step}><Check aria-label="Done" strokeWidth={3} size={20} /></span>
            : (
              <span className={styles.gap}>
                {beat < 1 && <button type="button" aria-label="Cover Friday with a Lily Pad" className={styles.missing}
                  disabled={phase !== 'idle'} onClick={rescue}>+</button>}
                {phase !== 'idle' && <span className={styles.saved} data-fall={phase === 'run'} role="img" aria-label="Protected"><WaterLily /></span>}
              </span>
            )}
        </li>
      ))}
    </ol>
  );
}
