'use client';

import { useMemo, useRef, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { drawRays, drawTwinkles, PackParticles } from '@/components/ui/packs/packFx';
import { playGolden, playNotch, playPackReveal, playPop } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticTick } from '@/lib/haptics';
import { prizeName } from '@/lib/plusPaywall';
import { pieceKey, type PreviewPrize, type SeasonPiece, type seasonStops } from '@/lib/plus/rewards';
import { PrizeArt } from '../PrizeArt';
import { needsPhoneArt, PhoneArt } from '../PhoneArt';
import { World, type Stage, type Touch, type WorldProps } from './World';
import { clamp, easeOut, follow, glowOf, lerp, place, RAD, shockwave, smooth, spring, stamp, swing } from './motion';
import styles from './SeasonWorld.module.css';

const MOST = 22;
const ROUND = 7;
const STEP = 30;
const RADIUS = 346;
const CARD_Y = -28;
const TIER_Y = 150;
const LOOT = { most: 6, after: 0.9, each: 0.13, tier: 182 };
const LOOTS: Record<number, { size: number; spots: Array<{ x: number; y: number }> }> = {
  2: { size: 0.88, spots: [{ x: -91, y: -34 }, { x: 91, y: -34 }] },
  3: { size: 0.65, spots: [{ x: -73, y: -104 }, { x: 73, y: -104 }, { x: 0, y: 74 }] },
  4: { size: 0.65, spots: [{ x: -73, y: -104 }, { x: 73, y: -104 }, { x: -73, y: 74 }, { x: 73, y: 74 }] },
  5: { size: 0.61, spots: [{ x: -124, y: -98 }, { x: 0, y: -98 }, { x: 124, y: -98 }, { x: -62, y: 70 }, { x: 62, y: 70 }] },
  6: { size: 0.61, spots: [{ x: -124, y: -98 }, { x: 0, y: -98 }, { x: 124, y: -98 }, { x: -124, y: 70 }, { x: 0, y: 70 }, { x: 124, y: 70 }] },
};
const REACH = 3.5;
const DEAL = 0.75;
const AUTO_AFTER = 2.5;

const isItem = ({ prize }: SeasonPiece) => prize.reward.type === 'ITEM' && !!prize.item && prize.item.slot !== 'container';

function pick(pass: ReturnType<typeof seasonStops>, season: PreviewPrize) {
  const all = pass.stops.flatMap(({ pieces }) => pieces);
  const hero = pass.ready.findLast(isItem) ?? pass.ready.at(-1) ?? all.find((piece) => piece.tier === season.tier && isItem(piece))
    ?? all.find(({ tier }) => tier === season.tier) ?? all[0];
  const at = Math.max(0, all.indexOf(hero));
  const start = clamp(at - 10, 0, Math.max(0, all.length - MOST));
  return { pieces: all.slice(start, start + MOST), hero: at - start };
}

export function SeasonWorld({ slot, onDone, pass, season }: WorldProps & { pass: ReturnType<typeof seasonStops>; season: PreviewPrize }) {
  const { pieces, hero } = useMemo(() => pick(pass, season), [pass, season]);
  const [shown, setShown] = useState<number | null>(null);
  const [fanned, setFanned] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const cards = useRef<Array<HTMLDivElement | null>>([]);
  const tier = useRef<HTMLDivElement>(null);

  const make = (still: boolean) => {
    const count = pieces.length;
    const looped = count >= ROUND;
    const mine = pieces.map((piece, index) => (piece.tier <= pass.current ? index : -1)).filter((index) => index >= 0);
    const fan = [...mine].sort((a, b) => Number(isItem(pieces[b])) - Number(isItem(pieces[a])) || b - a).slice(0, LOOT.most).sort((a, b) => a - b);
    const loot = LOOTS[fan.length];
    const nudged: number[] = pieces.map(() => -9);
    let touch: { x: number; y: number } | null = null;
    let fanAt = still && fan.length > 1 ? -9 : 0;
    let folded = -9;
    const sparks = new PackParticles();
    const gold = glowOf('#ffd75e');
    const opened: number[] = pieces.map(() => (still ? -9 : 0));
    const start = still ? hero : looped ? hero - 0.5 : -0.5;
    let at = start;
    let speed = 0;
    let goal: { from: number; to: number; begun: number; seconds: number } | null = null;
    let grip: { x: number; at: number } | null = null;
    let trail: Array<{ t: number; x: number }> = [];
    let settled = still ? -9 : 0;
    let landing = -9;
    let won = still;
    let begun = 0;
    let heat = still ? 1 : 0;
    let centre = -1;
    let ticks = 0;
    let ready = false;
    let last: Stage | null = null;
    let time = 0;

    if (still) {
      setShown(hero);
      setFanned(fan.length > 1);
      onDone();
    }
    const wrap = (value: number) => ((value % count) + count) % count;
    const offset = (index: number) => {
      if (!looped) return index - at;
      const d = wrap(index - at);
      return d > count / 2 ? d - count : d;
    };
    const spin = (way: number) => {
      const turns = looped ? count + (count < 12 ? count : 0) : 0;
      let to = hero;
      if (looped) {
        to = Math.round(at) + way * turns;
        while (wrap(to) !== hero) to += way;
      }
      begun = time;
      goal = { from: at, to, begun: time, seconds: looped ? clamp(1.9 + Math.abs(to - at) * 0.085, 2.4, 4.4) : 0.8 + count * 0.34 };
      setHint(null);
    };
    const glideTo = (to: number, seconds = 0.45) => {
      goal = { from: at, to: looped ? to : clamp(to, 0, count - 1), begun: time, seconds };
    };
    return {
      down(point: Touch) {
        if (!ready || (goal && !won)) return;
        touch = point;
        if (fanAt) return;
        goal = null;
        speed = 0;
        grip = { x: point.x, at };
        trail = [{ t: time, x: point.x }];
      },
      move(point: Touch) {
        if (!last) return;
        if (fanAt && touch && Math.abs(point.x - touch.x) > 16) {
          fanAt = 0;
          folded = time;
          setFanned(false);
          speed = 0;
          goal = null;
          grip = { x: point.x, at };
          trail = [{ t: time, x: point.x }];
        }
        if (!grip) return;
        const travel = (point.x - grip.x) / (164 * last.unit);
        let next = grip.at - travel;
        if (!looped) next = next < 0 ? next * 0.3 : next > count - 1 ? count - 1 + (next - count + 1) * 0.3 : next;
        at = next;
        trail.push({ t: time, x: point.x });
        while (trail.length > 2 && time - trail[0].t > 0.12) trail.shift();
      },
      up(point: Touch, tapped: boolean) {
        touch = null;
        if (fanAt && last && tapped) {
          const at = { x: (point.x - last.x) / last.unit, y: (point.y - last.y) / last.unit };
          const hand = loot.spots.reduce((best, spot, index) => (Math.hypot(spot.x - at.x, spot.y - at.y) < Math.hypot(loot.spots[best].x - at.x, loot.spots[best].y - at.y) ? index : best), 0);
          nudged[fan[hand]] = time;
          playPop(hand + 2);
          hapticTick();
          sparks.confetti(point.x, point.y, ['#ffd75e', '#8fd3ff', '#ffffff'], last.unit * 0.6);
        }
        if (!grip || !last) return;
        grip = null;
        const first = trail[0];
        const pace = -(point.x - first.x) / Math.max(0.016, time - first.t) / (164 * last.unit);
        if (!won) {
          spin(tapped ? 1 : pace < 0 ? -1 : 1);
          return;
        }
        if (tapped) {
          const side = (point.x - last.x) / last.unit;
          const step = Math.abs(side) < 80 ? 0 : side > 0 ? 1 : -1;
          if (!step) {
            landing = time;
            playPop(4);
            hapticTick();
            sparks.confetti(point.x, point.y, ['#ffd75e', '#8fd3ff', '#ffffff'], last.unit * 0.6);
          }
          glideTo(Math.round(at) + step);
          return;
        }
        const far = clamp(pace * 0.42, -count, count);
        glideTo(Math.round(at + far), clamp(0.4 + Math.abs(far) * 0.13, 0.4, 2.2));
      },
      frame(dt: number, clock: number, stage: Stage) {
        last = stage;
        time = clock;
        const { unit, back, front } = stage;
        const sx = (x: number) => stage.x + x * unit;
        const sy = (y: number) => stage.y + y * unit;
        if (!ready && clock > DEAL + 0.25) {
          ready = true;
          if (!still) setHint('Swipe to spin!');
        }
        if (!won && !goal && !grip && ready && clock > AUTO_AFTER) spin(1);

        const before = at;
        if (goal) {
          const k = clamp((clock - goal.begun) / goal.seconds);
          const run = goal.seconds > 1.2 && looped ? 1 - (1 - k) ** 3.2 : looped ? easeOut(k) : smooth(k);
          at = lerp(goal.from, goal.to, run);
          if (k >= 1) {
            at = goal.to;
            goal = null;
            settled = clock;
            if (!won) {
              won = true;
              landing = clock;
              hapticCelebrate();
              playPackReveal('legendary');
              sparks.confetti(sx(0), sy(CARD_Y), ['#ffd75e', '#ff9d3c', '#ffffff', '#8fd3ff'], unit * 1.2);
              setHint(null);
              onDone();
            }
          }
        }
        speed = Math.abs(at - before) / Math.max(dt, 0.001);
        const now = looped ? wrap(Math.round(at)) : clamp(Math.round(at), 0, count - 1);
        if (now !== centre && (begun || grip || still)) {
          if (centre !== -1) {
            ticks = clock;
            playNotch();
            hapticTick();
          }
          centre = now;
          setShown(now);
        }
        heat += (Number(won) - heat) * follow(5, dt);
        stage.light(Math.max(smooth(heat), clamp(speed / 16) * 0.35));

        const reach = Math.hypot(stage.width, stage.height);
        drawRays(back, {
          x: sx(0), y: sy(CARD_Y), reach, turn: clock * 9 * RAD + at * 0.22, color: won ? '#ffe08a' : '#8ec5ff',
          power: won ? 0.6 * clamp((clock - landing) / 0.3) : 0.22 + 0.2 * clamp(speed / 10),
        });
        stamp(back, gold, sx(0), sy(CARD_Y), (430 + 30 * Math.sin(clock * 3)) * unit, undefined, 0.35 + 0.35 * heat);
        if (speed > 3) {
          const power = clamp((speed - 3) / 14);
          back.strokeStyle = '#fff';
          for (let i = 0; i < 26; i += 1) {
            const y = ((i * 0.618) % 1) * stage.height;
            const length = (70 + (i % 5) * 46) * unit * (0.5 + power);
            const x = ((i * 0.37 + clock * (1.6 + (i % 4) * 0.5) * -Math.sign(at - before || 1)) % 1 + 1) % 1 * (stage.width + length * 2) - length;
            back.globalAlpha = 0.26 * power;
            back.lineWidth = (1.5 + (i % 3)) * unit;
            back.beginPath();
            back.moveTo(x - length / 2, y);
            back.lineTo(x + length / 2, y);
            back.stroke();
          }
          back.globalAlpha = 1;
        }

        const win = clock - landing;
        if (won && !fanAt && folded < 0 && fan.length > 1 && win > LOOT.after) {
          fanAt = clock;
          landing = clock;
          setFanned(true);
          hapticHeavy();
          playGolden();
          sparks.confetti(sx(0), sy(CARD_Y), ['#ffd75e', '#ffffff', '#8fd3ff'], unit);
        }
        const opening = fanAt ? clock - fanAt : 0;
        const closing = clamp((clock - folded) / 0.3);
        pieces.forEach((_, index) => {
          const node = cards.current[index];
          if (!node) return;
          const d = offset(index);
          const far = Math.abs(d);
          const hand = fan.indexOf(index);
          const held = fanAt ? (hand < 0 ? 0 : still ? 1 : spring(opening - hand * LOOT.each, 6.5, 11)) : hand >= 0 && folded > 0 ? 1 - smooth(closing) : 0;
          const hush = fanAt ? 1 - clamp(opening / 0.25) : folded > 0 ? closing : 1;
          const due = hand * LOOT.each + 0.24;
          if (fanAt && hand >= 0 && opening > due && opening - dt <= due) {
            nudged[index] = clock;
            playPop(hand + 1);
            hapticImpact();
            sparks.confetti(sx(loot.spots[hand].x), sy(loot.spots[hand].y), ['#ffd75e', '#ffffff'], unit * 0.55);
          }
          if (far > REACH && held <= 0) { node.style.visibility = 'hidden'; return; }
          if (!opened[index] && far < 0.62 && begun) {
            opened[index] = clock;
            if (speed < 9) sparks.confetti(sx(Math.sin(d * STEP * RAD) * RADIUS), sy(CARD_Y - 20), ['#ffd75e', '#ffffff'], unit * 0.34);
          }
          const flip = opened[index] ? easeOut((clock - opened[index]) / 0.34) : 0;
          const angle = clamp(d * STEP, -105, 105);
          const closeness = Math.max(0, Math.cos(angle * RAD));
          const dealt = still ? 1 : spring(clock - 0.05 - far * 0.09, 6, 9);
          const star = index === hero && won ? 1 : 0;
          const breathe = star ? 0.22 * swing(win, 5, 15) + 0.02 * Math.sin(clock * 2.4) : 0;
          const lift = star ? -10 * Math.max(0, 1 - far) * easeOut(win / 0.3) : 0;
          const size = lerp(0.4, 1, closeness ** 1.25) * (1 + 0.13 * Math.max(0, 1 - far) * (won ? 1 : 0.4) + breathe * Math.max(0, 1 - far)) * unit;
          const turned = angle * 0.92 + (1 - flip) * 180;
          const facing = Math.cos(turned * RAD) > 0;
          const spot = hand >= 0 && loot ? loot.spots[hand] : { x: 0, y: 0 };
          const jump = swing(clock - nudged[index], 6, 16);
          const swayed = (hand % 2 ? 2.2 : -2.2) + 1.1 * Math.sin(clock * 1.7 - hand * 0.9) + 6 * jump;
          const beat = still ? 0 : Math.max(0, Math.sin(clock * 2.2 - hand * 0.7)) ** 10;
          const x = lerp(sx(Math.sin(angle * RAD) * RADIUS * Math.min(1, dealt)), sx(spot.x), held);
          const y = lerp(sy(CARD_Y + (1 - dealt) * 460 + 22 * far + lift + 4 * Math.sin(clock * 1.8 + index)), sy(spot.y - 7 * beat - 12 * Math.max(0, jump)), held);
          node.style.visibility = 'visible';
          node.style.zIndex = held > 0.3 ? String(hand + 1) : facing && far < 0.5 ? '5' : String(4 - Math.min(3, Math.round(far)));
          node.style.opacity = (hand >= 0 && (fanAt || closing < 1) ? 1 : clamp((REACH - far) * 1.6) * hush).toFixed(2);
          node.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) perspective(900px) rotateY(${((facing ? turned : turned - 180) * (1 - Math.min(1, held))).toFixed(2)}deg) rotate(${lerp(d * 2.5, swayed, held).toFixed(2)}deg) scale(${lerp(size, (loot?.size ?? 1) * unit * (1 + 0.14 * jump + 0.02 * beat), held).toFixed(4)})`;
          const [backing, face, check] = node.children as unknown as HTMLElement[];
          const stamped = fanAt && hand >= 0 ? (still ? 1 : clamp((opening - due - 0.22) / 0.16)) : 0;
          check.style.visibility = stamped > 0 ? 'inherit' : 'hidden';
          check.style.transform = `scale(${(lerp(2.6, 1, easeOut(stamped)) * (1 + 0.2 * swing(opening - due - 0.38, 8, 20))).toFixed(3)})`;
          backing.style.visibility = facing || held > 0.5 ? 'hidden' : 'inherit';
          face.style.visibility = facing || held > 0.5 ? 'inherit' : 'hidden';
        });

        if (won) {
          shockwave(front, sx(0), sy(CARD_Y), 260 * unit, win, 0.6, '#fff0b0');
          const area = fanAt ? { x: 176, y: 178, height: 336 } : { x: 104, y: 140, height: 270 };
          drawTwinkles(front, { box: { x: sx(-area.x), y: sy(CARD_Y - area.y), width: area.x * 2 * unit, height: area.height * unit }, unit, time: clock, power: clamp((win - 0.3) / 0.5) });
        }
        sparks.step(front, dt);
        if (tier.current) {
          const on = shown || centre !== -1;
          tier.current.style.visibility = on ? 'visible' : 'hidden';
          const settle = clamp((clock - settled) / 0.3);
          place(tier.current, sx(0), sy(lerp(TIER_Y, LOOT.tier, fanAt ? (still ? 1 : easeOut(opening / 0.4)) : folded > 0 ? 1 - closing : 0)), 5 * swing(clock - ticks, 9, 26), unit * (1 + 0.12 * swing(clock - ticks, 9, 22) + 0.04 * settle));
        }
      },
    };
  };

  const current = shown === null ? null : pieces[shown];
  const reached = !!current && current.tier <= pass.current;
  return (
    <World slot={slot} mood="season" hint={hint} make={make} label="A spinning wheel of the season prizes that come with Plus">
      {pieces.map((piece, index) => (
        <div key={pieceKey(piece)} ref={(node) => { cards.current[index] = node; }} className={styles.card} data-loot={fanned || undefined} style={{ visibility: 'hidden' }}>
          <div className={`${styles.side} ${styles.back}`}><Icon name="frogPlus" size={96} /></div>
          <div className={`${styles.side} ${styles.front}`} data-far={piece.tier > pass.current || undefined}>
            <span className={styles.window}>{needsPhoneArt(piece.prize.item) ? <PhoneArt /> : <PrizeArt prize={piece.prize} className={styles.art} />}</span>
            <span className={styles.name}><span>{prizeName(piece.prize)}</span></span>
          </div>
          <span className={styles.mine}><Check size={26} strokeWidth={4.5} aria-hidden />Tier {piece.tier}</span>
        </div>
      ))}
      <div ref={tier} className={styles.tier} data-far={(!fanned && !reached) || undefined}>
        {fanned ? <Icon name="frogPlus" size={28} /> : reached ? <Check size={22} strokeWidth={4} aria-hidden /> : <Lock size={20} strokeWidth={3} aria-hidden />}
        {fanned ? `${pass.ready.length === 2 ? 'Both' : `All ${pass.ready.length}`} open with Plus` : current && (reached ? `Tier ${current.tier} is ready` : `At Tier ${current.tier}`)}
      </div>
    </World>
  );
}
