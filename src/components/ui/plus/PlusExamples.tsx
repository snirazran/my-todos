'use client';

import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { Check, Heart, Infinity as Loop, Plus, Pointer, Star } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import Fly from '@/components/ui/fly';
import { RewardFly } from '@/components/ui/FlyAmount';
import { FlyCounter } from '@/components/ui/FlyCounter';
import { playFlyLand } from '@/lib/catchSounds';
import { byId } from '@/lib/skins/catalog';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { FrogSpeechBubble } from '@/components/ui/FrogSpeechBubble';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { Sparkles, WateringCan, WaterLily } from './PondArt';
import styles from './PlusExamples.module.css';

export function SeasonIcon() {
  return (
    <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden>
      <g stroke="#354d3a" strokeWidth="1.55" strokeLinejoin="round">
        <rect x="5" y="5" width="23" height="26" rx="4" transform="rotate(-15 16 18)" fill="#82c660" />
        <g transform="rotate(10 19 18)">
          <path d="M11 4h17a3 3 0 0 1 3 3v11a3.2 3.2 0 0 0 0 6v5a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3v-5a3.2 3.2 0 0 0 0-6V7a3 3 0 0 1 3-3Z" fill="#ffd04b" />
          <path d="M11 15V9q0-2 2-2h11" fill="none" stroke="#fff7bd" strokeLinecap="round" strokeWidth="2.2"/>
          <path d="m19.5 9 2 4.2 4.8.7-3.4 3.4.8 4.8-4.2-2.3-4.3 2.3.8-4.8-3.3-3.4 4.6-.7Z" fill="#fff9da" stroke="#a6641e" />
          <path d="M12 26h15" stroke="#9d6923" strokeDasharray="2 2" />
        </g>
      </g>
    </svg>
  );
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
    title: 'A heart for you!', emote: 'loveHeartbeat', seconds: 1.75,
    icon: <Heart size={19} fill="#fc8293" color="#973f5c" aria-hidden />,
    ink: '#fff9ca', shadow: '#d47725',
    path: 'M374 60 C374 -27 279 -54 220 13 C161 -54 66 -27 66 60 C66 139 169 177 220 216 C271 177 374 139 374 60Z',
  },
  {
    title: 'Loop the loop!', emote: 'dizzy', seconds: 1.95,
    icon: <Loop size={22} color="#087d88" strokeWidth={2.6} aria-hidden />,
    ink: '#d4fffb', shadow: '#19888b',
    path: 'M374 60 C335 -14 260 46 220 91 C158 162 109 198 66 138 C11 61 98 -48 220 91 C342 230 429 137 374 60Z',
  },
  {
    title: 'Butterfly wings!', emote: 'hop', seconds: 2.15,
    icon: <Wings />,
    ink: '#ffe3ed', shadow: '#b64b76',
    path: 'M374 60 C406 -64 293 -28 220 91 C141 -37 21 -53 66 60 Q76 88 111 107 C39 147 115 236 189 158 L220 118 L251 158 C325 236 401 147 329 107 Q364 88 374 60Z',
  },
  {
    title: 'Make a wish!', emote: 'celebrate', seconds: 2.1,
    icon: <Star size={20} color="#975309" fill="#ffcf46" aria-hidden />,
    ink: '#fff7a9', shadow: '#b76412',
    path: 'M374 60 Q390 44 366 41 L279 33 L232 -40 Q220 -58 208 -40 L161 33 L74 41 Q50 44 66 60 L128 121 L109 201 Q104 224 126 214 L220 175 L314 214 Q336 224 331 201 L312 121Z',
  },
] as const;

export function GoldenBuddy({ trick, playId, onPlay, hat }: {
  trick?: typeof tricks[number]; playId: number; onPlay: () => void; hat: boolean;
}) {
  const frozen = useReducedMotion();
  const trail = useRef<SVGPathElement>(null);
  const fly = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const path = trail.current;
    const target = fly.current;
    if (!path || !target || !trick || frozen) return;
    const length = path.getTotalLength();
    const flight = animate(0, length, {
      duration: trick.seconds,
      ease: [.22, .06, .54, 1],
      onUpdate(distance) {
        const { x, y } = path.getPointAtLength(distance);
        path.style.strokeDashoffset = String(1 - distance / length);
        target.style.transform = `translate(${(x - 374) / 4.4}cqw, ${(y - 60) / 4.4}cqw)`;
      },
    });
    return () => {
      flight.stop();
      target.style.transform = '';
    };
  }, [trick, playId, frozen]);
  return (
    <>
      {!trick && <Talk line="Want to see a trick?" hat={hat} />}
      {trick && (
        <svg key={playId} className={styles.flight} viewBox="0 0 440 255" aria-hidden
          style={{ color: trick.shadow, animationDelay: `${trick.seconds}s` }}>
          <path ref={trail} pathLength="1" strokeDasharray="1" strokeDashoffset={frozen ? 0 : 1}
            d={trick.path} fill="none" stroke={trick.ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <button type="button" className={styles.buddy} ref={fly} onClick={onPlay} aria-label="Ask the golden fly for a trick">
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

function GiftPrize({ name, item }: { name: string; item: { slot: string; riveIndex: number } }) {
  const bonus = item.slot === 'hand_item';
  const split = name.lastIndexOf(' ') + 1;
  return (
    <span className={bonus ? styles.extra : undefined}>
      <span className={styles.mini} data-art={item.riveIndex}><ItemArt item={item} /></span>
      <span className={styles.prizeLabel}>
        <span className={styles.prizeKind}>
          {bonus ? <><Icon name="frogPlus" size={19} />Plus bonus</> : 'First prize'}
        </span>
        <span className={styles.prizeName}>
          <span className={styles.collection}>{name.slice(0, split)}</span>{name.slice(split)}
        </span>
      </span>
    </span>
  );
}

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
      {(complete || phase === 'first' || phase === 'bonus') && (
        <div className={styles.loot} aria-live="polite">
          <GiftPrize name={pair.hatName} item={hat} />
          <Plus size={17} strokeWidth={4} aria-hidden />
          {complete ? (
            <GiftPrize name={pair.handName} item={hand} />
          ) : (
            <button type="button" className={styles.mystery} onClick={onOpen} aria-disabled={phase === 'bonus'}>
              <Icon name="frogPlus" size={29} />Bonus
            </button>
          )}
        </div>
      )}
    </>
  );
}

function QuestPayout({ onBloom }: { onBloom: () => void }) {
  const frozen = useReducedMotion();
  const [amount, setAmount] = useState(frozen ? 2 : 0);
  const bloom = useRef(onBloom);
  useEffect(() => {
    if (frozen) return;
    const flower = setTimeout(bloom.current, 580);
    const first = setTimeout(() => { setAmount(1); playFlyLand(0); }, 1470);
    const second = setTimeout(() => { setAmount(2); playFlyLand(1, true); }, 2070);
    return () => { clearTimeout(flower); clearTimeout(first); clearTimeout(second); };
  }, [frozen]);
  const total = frozen ? 2 : amount;
  return (
    <>
      {!frozen && total < 2 && (
        <div aria-hidden className={styles.flyPath}>
          <span><RewardFly /></span>
          <span><RewardFly /><Icon name="frogPlus" size={26} /></span>
        </div>
      )}
      <div className={styles.payout} aria-live="polite">
        <FlyCounter balance={total} alwaysCelebrate={!frozen} />
        <span className={styles.source} key={total}>
          {total === 2 && <Icon name="frogPlus" size={27} />}
          {total === 2 ? '2× with Plus' : total === 1 ? '+1 quest fly' : 'Quest flies'}
        </span>
      </div>
    </>
  );
}

export function QuestExample({ done, water, onBloom }: { done: boolean; water: () => void; onBloom: () => void }) {
  return (
    <>
      <div className={styles.fountain} data-bloom={done}>
        <button type="button" className={styles.pour} aria-label="Pour water" disabled={done} onClick={water}><WateringCan /></button>
        {done && <div className={styles.rain} aria-hidden><i/><i/><i/><i/><i/></div>}
        <button type="button" className={styles.flowerTarget} onClick={water} aria-label={done ? 'Replay the lily quest' : 'Water the lily'}>
          <WaterLily open={done} className={styles.lotus} />
          {!done && <Pointer className={styles.point} fill="#fff" aria-hidden />}
        </button>
      </div>
      {done && <QuestPayout onBloom={onBloom} />}
    </>
  );
}

export function StreakExample({ covered, rescue }: { covered: boolean; rescue: () => void }) {
  return (
    <ol className={styles.week} aria-label="Sample streak">
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => (
        <li key={day}>
          <span>{day}</span>
          {i !== 4 ? <span className={styles.step}><Check aria-label="Done" strokeWidth={3} size={20} /></span>
            : covered ? <span className={styles.saved} role="img" aria-label="Protected"><WaterLily /></span>
            : <button type="button" aria-label="Cover Friday with a Lily Pad" className={styles.missing} onClick={rescue}>+</button>}
        </li>
      ))}
    </ol>
  );
}
