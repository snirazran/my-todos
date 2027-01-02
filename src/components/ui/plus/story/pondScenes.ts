import { playCelebrate, playEquip, playFlyLand, playGolden, playGulp, playPop, playStoryOpen, playSuccess, playThwip } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticTick } from '@/lib/haptics';
import { lightSpot } from '@/lib/companion/meeting';
import type { Point } from '@/lib/companion/flight';
import { shapes, type ShapeName } from '@/components/ui/companion/tricks';
import { drawStar } from '@/components/ui/packs/packFx';
import { clamp, easeOut, follow, lerp, place, shockwave, smooth, spring, stamp, swing } from '../worlds/motion';
import { FROG, HUG, outline, POINTS } from '../worlds/pondNight';
import type { Touch } from '../worlds/World';
import { burstOfLight, circle, drawLight, GRIN, guideTo, HAPPY, HELLO, leaving, lightPath, loop, show, type Scene, type Show } from './show';

export const BUDDY = 104;
const DARK = 0.86;
const DUSK = 0.3;
const GOLD = ['#ffd75e', '#ff9f2e', '#ffffff'];

const headOf = ({ pond }: Show) => pond.y + (FROG.head - 26) * pond.unit;
const skyOf = (play: Show) => {
  const top = play.stage.top;
  const bottom = headOf(play);
  return { x: play.stage.x, y: (top + bottom) / 2, top, bottom, tall: bottom - top };
};
const bellyOf = ({ pond }: Show) => ({ x: pond.x, y: pond.y + FROG.belly * pond.unit });
const emote = (play: Show, name: Parameters<NonNullable<Show['cast']['frog']['current']>['fireEmote']>[0]) =>
  play.fx(() => { play.cast.frog.current?.fireEmote(name); });

function drawFalling(play: Show, points: Point[], { x, y, size, from, draw }: { x: number; y: number; size: number; from: number; draw: number }) {
  const { t, stage } = play;
  const fall = clamp((t - from) / 0.5);
  const run = clamp((t - from - 0.5) / draw);
  const first = { x: x + points[0].x * size, y: y + points[0].y * size };
  if (fall < 1) return { x: lerp(stage.width + 40, first.x, fall), y: lerp(-60, first.y, fall ** 1.5), run: 0, fall };
  const at = points[Math.round(smooth(run) * POINTS)];
  return { x: x + at.x * size, y: y + at.y * size, run, fall };
}

export function openScene(days: number | null): Scene {
  const points = lightPath(days);
  const seconds = 1.25;
  const lit = 0.25 + 0.5 + seconds;
  return {
    mood: 'pond',
    frame(play) {
      const { t, stage, clock, pond } = play;
      const sky = skyOf(play);
      sky.x -= 20 * pond.unit;
      const size = Math.min(sky.tall * 0.72, 210 * pond.unit);
      const rest = clamp((t - lit) / 0.5);
      const tip = drawFalling(play, points, { x: sky.x, y: sky.y, size, from: 0.25, draw: seconds });
      play.dark = lerp(DARK, DUSK, smooth(rest));
      play.at('fall', 0.2, () => play.fx(playStoryOpen));
      play.at('draw', 0.72, () => play.fx(() => playThwip({ duration: seconds, reach: 0.6 })));
      play.at('lit', lit, () => play.fx(() => {
        playGolden();
        hapticCelebrate();
        for (let i = 0; i < POINTS; i += 8) play.sparks.sparks(sky.x + points[i].x * size, sky.y + points[i].y * size, pond.unit * 1.5);
        play.sparks.confetti(sky.x, sky.y, GOLD, pond.unit);
      }));
      play.at('words', lit - 0.15, play.cue.words);
      play.at('cheer', lit + 0.1, () => emote(play, 'celebrate'));
      play.at('done', lit + 1.1, play.cue.done);
      const beat = 1 + 0.02 * loop(clock, 3) * rest;
      drawLight(stage.front, points, { x: sky.x, y: sky.y, size: size * beat, shown: smooth(tip.run), unit: pond.unit * 0.92, fade: leaving(play) });
      play.holes.push({ x: sky.x, y: sky.y, size: size * 2.2, power: 0.75 * tip.run });
      burstOfLight(play, sky.x, sky.y, play.still ? 0 : t - lit, size * 2.6);
      if (t < lit) {
        play.guide.lit = 0;
        play.buddy = { x: tip.x, y: tip.y };
        guideTo(play, tip.x, tip.y, 0, HAPPY, true);
      } else {
        play.guide.lit = 1;
        const side = Math.min(size * 0.74, stage.width / 2 - 34 * pond.unit);
        guideTo(play, sky.x + side + 5 * loop(clock, 1.7) * pond.unit, sky.y - size * 0.18 + 8 * loop(clock, 2.4) * pond.unit, 94 * pond.unit, t < lit + 1.6 ? HELLO : HAPPY);
      }
    },
  };
}

type Bug = { angle: number; wide: number; tall: number; size: number; go: number; x: number; y: number; vx: number; vy: number; from: Point | null; eaten: boolean; side: number };
const SWARM = 54;
const GULP = 1.5;
const TRIP = 0.4;

export function fliesScene(amount: number): Scene {
  const total = Math.min(SWARM, Math.max(1, amount));
  const gulps = total <= 6 ? 1 : total <= 20 ? 2 : 3;
  const first = 1.15;
  const bugs: Bug[] = Array.from({ length: total }, (_, i) => {
    const gulp = Math.floor((i / total) * gulps);
    const start = Math.ceil((gulp / gulps) * total);
    const many = Math.ceil(((gulp + 1) / gulps) * total) - start;
    return {
      angle: i * 2.399, wide: 0.3 + 0.7 * Math.sqrt((i * 0.618) % 1), tall: 0.25 + 0.75 * ((i * 0.381) % 1), size: 40 + 24 * ((i * 0.77) % 1),
      go: first + gulp * GULP + 0.02 + (many > 1 ? ((i - start) / (many - 1)) * 0.62 : 0.2),
      x: 0, y: 0, vx: 0, vy: 0, from: null, eaten: false, side: i % 2 ? 1 : -1,
    };
  });
  const over = first + (gulps - 1) * GULP + 1.35;
  let eaten = 0;
  let bump = -9;
  let grow = -9;
  let finger: Touch | null = null;
  let mouth: Point | null = null;
  let looked = -9;
  return {
    mood: 'pond',
    down(at) { finger = at; },
    move(at) { finger = at; },
    up(at, tapped) { finger = null; if (tapped) { playPop(2); hapticTick(); } },
    frame(play) {
      const { t, dt, stage, pond, clock, cast } = play;
      const { unit } = pond;
      const { front } = stage;
      const sky = skyOf(play);
      play.dark = lerp(DUSK, 0.12, clamp((t - over) / 0.6));
      play.at('words', 0.25, play.cue.words);
      play.at('zero', 0, () => play.cue.count(play.still ? amount : 0));
      if (clock - looked > 0.25) {
        looked = clock;
        const box = cast.seat.current?.parentElement?.getBoundingClientRect();
        const at = cast.frog.current?.getMouthPoint();
        if (box && at) mouth = { x: at.x - box.left, y: at.y - box.top };
      }
      const goal = mouth && Math.abs(mouth.x - pond.x) < 90 * unit ? mouth : { x: pond.x, y: pond.y + 56 * unit };
      for (let gulp = 0; gulp < gulps; gulp += 1) {
        play.at(`open${gulp}`, first + gulp * GULP, () => play.fx(() => cast.frog.current?.openMouth?.()));
        play.at(`gulp${gulp}`, first + gulp * GULP + 1.2, () => play.fx(() => { playGulp(); hapticHeavy(); grow = clock; }));
      }
      const art = cast.source.current?.querySelector('canvas');
      let landed = 0;
      if (!play.still) bugs.forEach((bug, index) => {
        if (bug.eaten) return;
        const turn = bug.angle + t * (1.5 + 0.5 * bug.tall) * bug.side;
        const wide = Math.min(stage.width / 2 - 26 * unit, 176 * unit);
        const orbit = { x: sky.x + Math.cos(turn) * wide * bug.wide, y: sky.y + 6 * unit + Math.sin(turn * 1.3) * sky.tall * 0.46 * bug.tall };
        const enter = easeOut((t - index * 0.008) / 0.95);
        let x = lerp(sky.x + bug.side * (stage.width / 2 + 60), orbit.x, enter);
        let y = lerp(sky.y - 60 * unit, orbit.y, enter);
        if (finger) {
          const dx = x + bug.x - finger.x;
          const dy = y + bug.y - finger.y;
          const near = Math.hypot(dx, dy) || 1;
          const reach = 110 * unit;
          if (near < reach) { bug.vx += (dx / near) * (reach - near) * 46 * dt; bug.vy += (dy / near) * (reach - near) * 46 * dt; }
        }
        bug.vx += (-bug.x * 60 - bug.vx * 9) * dt;
        bug.vy += (-bug.y * 60 - bug.vy * 9) * dt;
        bug.x += bug.vx * dt;
        bug.y += bug.vy * dt;
        x += bug.x;
        y += bug.y;
        let size = bug.size * lerp(0.6, 1, enter);
        const k = (t - bug.go) / TRIP;
        if (k >= 0) {
          bug.from ??= { x, y };
          if (k >= 1) {
            bug.eaten = true;
            landed += 1;
            return;
          }
          const run = k * k * (1.6 - 0.6 * k);
          const bend = Math.sin(k * Math.PI) * 34 * unit * bug.side;
          x = lerp(bug.from.x, goal.x, smooth(Math.min(1, k * 1.1))) + bend;
          y = lerp(bug.from.y, goal.y, run);
          size *= lerp(1, 0.42, run);
        }
        const alpha = leaving(play);
        front.globalCompositeOperation = 'lighter';
        stamp(front, play.warm, x, y, size * 1.5 * unit, undefined, 0.17 * alpha);
        front.globalCompositeOperation = 'source-over';
        if (art?.width) {
          front.globalAlpha = alpha;
          front.drawImage(art, x - size * unit / 2, y - size * unit * 0.59, size * unit, size * unit);
          front.globalAlpha = 1;
        }
      });
      if (landed) {
        eaten += landed;
        if (clock - bump > 0.085) {
          bump = clock;
          playFlyLand(Math.min(9, Math.floor((eaten / total) * 10)));
          hapticTick();
        }
        play.sparks.sparks(goal.x, goal.y, unit);
        play.cue.count(Math.round((amount * eaten) / total));
      }
      play.at('full', over, () => {
        play.cue.count(amount);
        play.fx(() => {
          playCelebrate();
          hapticCelebrate();
          play.sparks.confetti(sky.x, sky.y, GOLD, unit * 1.15);
          cast.frog.current?.fireEmote('celebrate');
          grow = clock;
        });
      });
      play.at('chip', over + 0.45, () => play.fx(() => { playPop(4); hapticImpact(); }));
      play.at('done', over + 0.9, play.cue.done);
      if (!play.still) shockwave(front, sky.x, sky.y, 210 * unit, t - over, 0.6, '#ffe9a0');
      const belly = play.still ? 0 : 0.09 * swing(clock - grow, 5, 15);
      place(cast.seat.current, pond.x, pond.y + FROG.y * unit, 0, unit * (1 + belly), unit * (1 - belly * 0.7));
      const pop = spring(t - over - 0.45, 6, 15) * leaving(play);
      show(cast.chips.current[0], pop > 0.01);
      place(cast.chips.current[0], sky.x, sky.y + 26 * unit, -3 + 1.5 * loop(clock, 2), Math.max(0.01, pop));
      const lap = circle(0, 1, clock * 1.6);
      const happy = t > over;
      guideTo(play,
        happy ? sky.x + Math.min(118 * unit, stage.width / 2 - 56 * unit) : sky.x + Math.cos(lap) * Math.min(150 * unit, stage.width / 2 - 50 * unit),
        happy ? sky.y - sky.tall * 0.24 + 8 * unit * loop(clock, 2.6) : sky.y + Math.sin(lap) * sky.tall * 0.3, 92 * unit, happy ? GRIN : HAPPY);
    },
    hide() {},
  };
}

export function goalsScene(goals: number): Scene {
  const seconds = 1.6;
  const start = 0.4;
  const points = outline('star');
  return {
    mood: 'pond',
    dusk: 0.6,
    frame(play) {
      const { t, stage, pond } = play;
      const { unit } = pond;
      const run = clamp((t - start) / seconds);
      const spot = (point: Point) => ({ x: pond.x + point.x * unit, y: pond.y + point.y * unit });
      const at = spot(points[Math.round(smooth(run) * POINTS)]);
      play.dark = lerp(0.6, 0.2, run);
      play.at('words', 0.2, play.cue.words);
      play.cue.count(Math.round(goals * smooth(run)));
      play.at('draw', start, () => play.fx(() => playThwip({ duration: seconds, reach: 0.7 })));
      play.at('full', start + seconds, () => play.fx(() => {
        playSuccess();
        hapticCelebrate();
        play.sparks.confetti(pond.x, skyOf(play).y, GOLD, unit);
        play.cast.frog.current?.fireEmote('celebrate');
      }));
      play.at('done', start + seconds + 0.7, play.cue.done);
      drawLight(stage.front, points.map(({ x, y }) => ({ x: x * unit, y: y * unit })), {
        x: pond.x, y: pond.y, size: 1, tall: 280 * unit, shown: smooth(run), unit: unit * 0.7, fade: leaving(play), tint: shapes.star.tint,
      });
      const sky = skyOf(play);
      if (run < 1) guideTo(play, at.x, at.y - 12 * unit, BUDDY * unit, GRIN, true);
      else guideTo(play, pond.x + 96 * unit, sky.y + 8 * unit * loop(play.clock, 2.4), BUDDY * unit, GRIN);
    },
  };
}

const STEP = 1.85;
const DROP = 0.42;
const SNAP = 0.62;

export function lookScene(count: number): Scene {
  const from = 0.55;
  return {
    mood: 'pond',
    dusk: 0.2,
    frame(play) {
      const { t, stage, pond, cast, clock } = play;
      const { unit } = pond;
      const sky = skyOf(play);
      const belly = bellyOf(play);
      const last = from + (count - 1) * STEP;
      play.dark = 0.2;
      play.at('words', from + DROP, play.cue.words);
      let bounce = 0;
      let turn = 0;
      const gap = count === 2 ? 138 : 112;
      const small = Math.min(1.25 * unit, (stage.width - 40) / (132 + (count - 1) * gap), (sky.tall * 0.82) / 146);
      for (let i = 0; i < count; i += 1) {
        const start = from + i * STEP;
        const since = t - start;
        play.at(`fall${i}`, start, () => play.fx(() => playThwip({ duration: DROP, reach: 0.6 })));
        play.at(`wear${i}`, start + DROP, () => {
          play.cue.wear(i + 1);
          play.fx(() => {
            playEquip();
            hapticHeavy();
            play.sparks.confetti(belly.x, belly.y, GOLD, unit * 0.9);
          });
        });
        play.at(`snap${i}`, start + SNAP + 0.2, () => play.fx(() => { playPop(i + 2); hapticImpact(); }));
        const drop = cast.drops.current[i];
        const k = clamp(since / DROP);
        const falling = since > 0 && since < DROP && !play.still;
        show(drop, falling);
        if (falling) place(drop!, belly.x, lerp(stage.top - 60 * unit, belly.y, k * k), 300 * (1 - k) * (i % 2 ? 1 : -1), unit * lerp(0.7, 0.95, k));
        if (!play.still && since > DROP) {
          bounce += 0.13 * swing(since - DROP, 6.5, 17);
          turn += 5 * swing(since - DROP, 5, 12);
        }
        const photo = cast.photos.current[i];
        const flight = play.still ? 9 : since - SNAP - 0.2;
        show(photo, flight > 0 && play.out < 1);
        if (flight <= 0) continue;
        const run = smooth(clamp((flight - 0.26) / 0.5));
        const home = {
          x: sky.x + (count === 1 ? 0 : (i - (count - 1) / 2) * gap * small),
          y: sky.y - (count === 3 && i === 1 ? 26 : 10) * unit,
        };
        const lean = (count === 1 ? -4 : (i - (count - 1) / 2) * 7) + 1.6 * loop(clock, 1.5, i);
        const hop = play.still ? 0 : 0.12 * swing(flight - 0.76, 6, 16);
        const scale = lerp(1.55 * unit, small, run) * lerp(0.25, 1, easeOut(flight / 0.16)) * (1 + hop) * leaving(play);
        if (photo) photo.style.zIndex = run < 1 ? '19' : String(8 + i);
        place(photo, lerp(belly.x, home.x, run), lerp(belly.y - 20 * unit, home.y, run) - 60 * unit * Math.sin(run * Math.PI), lerp(0, lean, run), Math.max(0.01, scale));
        if (!play.still) {
          const flash = Math.min(clamp((since - SNAP - 0.06) / 0.08), clamp(1 - (since - SNAP - 0.14) / 0.3));
          if (flash > 0) stamp(stage.front, play.white, belly.x, belly.y, 560 * unit, undefined, 0.5 * flash);
        }
      }
      place(cast.seat.current, pond.x, pond.y + FROG.y * unit, turn, unit * (1 + bounce), unit * (1 - bounce * 0.8));
      play.at('love', last + SNAP + 1.1, () => { emote(play, 'love'); play.fx(() => { playSuccess(); hapticCelebrate(); }); });
      play.at('done', last + SNAP + 1.6, play.cue.done);
      play.holes.push({ x: belly.x, y: belly.y, size: 460 * unit, power: 0.8 });
      const side = Math.min(134 * unit, stage.width / 2 - 38 * unit);
      const flip = Math.floor(Math.max(0, t - from) / STEP) % 2 ? -1 : 1;
      guideTo(play, pond.x + side * (t > last + STEP ? 1 : flip), belly.y - 34 * unit + 8 * unit * loop(clock, 2.4), 80 * unit, t > from + DROP ? GRIN : HAPPY);
    },
  };
}

const LEAVE = 2.1;
const GONE = 1.1;
const WAIT = 6.2;
const BACK = 0.62;
const TRACE = 1.5;

export function byeScene(stays: boolean, returning: boolean): Scene {
  let calledAt = 0;
  let calling = false;
  let level = 0.35;
  let heart: Point[] = [];
  let shape: ShapeName = 'heart';
  const names: ShapeName[] = ['heart', 'star', 'crown', 'flower'];
  let drawn = 0;
  const trace = (play: Show) => {
    const { stage, pond } = play;
    const roof = (stage.top - pond.y) / pond.unit;
    const side = stage.width / 2 / pond.unit;
    const grow = shape === 'heart' ? Math.min(HUG.grow, (side - 12) / HUG.half, (HUG.tip - roof - 12) / HUG.tall) : 0;
    heart = outline(shape, grow);
  };
  return {
    mood: 'pond',
    dusk: 0.35,
    resize: trace,
    up(_, tapped) {
      if (tapped) calling = true;
    },
    frame(play) {
      const { t, dt, stage, pond, clock } = play;
      const { unit } = pond;
      const { front } = stage;
      const sky = skyOf(play);
      if (!heart.length) trace(play);
      play.at('words', 0.15, play.cue.words);
      const spot = { x: pond.x, y: Math.max(sky.top + 62 * unit, sky.y) };
      const star = { x: stage.x + Math.min(92 * unit, stage.width / 2 - 66), y: sky.top + Math.min(46 * unit, sky.tall * 0.2) };
      if (play.still || returning) {
        returning = false;
        if (!calledAt) calledAt = play.still ? -20 : 0.35;
        play.cue.done();
      }
      if (!calledAt && stays && t > 1.5) { calledAt = t; }
      if (!calledAt && !stays && t > LEAVE + GONE && (calling || t > LEAVE + WAIT)) {
        calledAt = t;
        play.cue.hint(null);
        play.fx(() => { playThwip({ duration: BACK, reach: 1 }); hapticImpact(); });
      }
      if (calledAt && calling && drawn && t - drawn > 0.6) {
        calledAt = t - BACK;
        drawn = 0;
        shape = names[(names.indexOf(shape) + 1) % names.length];
        trace(play);
        playPop(3);
        hapticTick();
      }
      calling = false;
      const home = calledAt ? t - calledAt : -1;
      const tail = home - BACK;
      const run = clamp(tail / TRACE);
      const goal = calledAt ? lerp(0.55, 0.05, run) : t > LEAVE ? 0.8 : 0.35;
      level += (goal - level) * (play.still ? 1 : follow(calledAt ? 4 : 2.2, dt));
      play.dark = level;

      if (!calledAt) {
        play.at('go', LEAVE, () => { if (!stays) play.fx(() => playThwip({ duration: GONE, reach: 0.8 })); });
        const gone = stays ? 0 : clamp((t - LEAVE) / GONE);
        if (!gone) guideTo(play, spot.x + 6 * unit * loop(clock, 1.8), spot.y + 8 * unit * loop(clock, 2.5), 150 * unit, HELLO);
        else {
          const k = smooth(gone);
          guideTo(play, lerp(spot.x, star.x, k), lerp(spot.y, star.y, k) + 40 * unit * Math.sin(k * Math.PI), 150 * unit * (1 - k) ** 1.4, HAPPY, true);
          play.guide.lit = 1 - k;
        }
        if (gone >= 1) {
          play.at('star', LEAVE + GONE, () => {
            play.fx(() => { playGolden(); hapticTick(); play.sparks.confetti(star.x, star.y, GOLD, unit * 0.45); });
            play.cast.frog.current?.fireEmote('question');
            play.cue.hint('Tap the star');
            play.cue.done();
          });
          const since = t - LEAVE - GONE;
          const beat = 1 + 0.16 * loop(clock, 3.4) + 0.5 * swing(since, 5, 14);
          front.globalCompositeOperation = 'lighter';
          stamp(front, play.warm, star.x, star.y, 150 * unit * beat, undefined, 0.85 * leaving(play));
          front.globalCompositeOperation = 'source-over';
          front.fillStyle = '#fffbe6';
          front.globalAlpha = leaving(play);
          drawStar(front, star.x, star.y, 27 * unit * beat, 0.12 * loop(clock, 1.3));
          front.globalAlpha = 1;
          shockwave(front, star.x, star.y, 62 * unit, (since % 1.6), 1.2, '#ffe9a0');
          play.holes.push({ x: star.x, y: star.y, size: 260 * unit, power: 0.9 });
        }
        return;
      }
      play.guide.lit = 1;
      if (tail < 0) {
        const k = clamp(home / BACK);
        const to = { x: pond.x + heart[0].x * unit, y: pond.y + heart[0].y * unit - 14 * unit };
        const start = stays ? spot : star;
        guideTo(play, lerp(start.x, to.x, smooth(k)), lerp(start.y, to.y, k * k), lerp(stays ? 150 : 40, BUDDY, k) * unit, GRIN, true);
        return;
      }
      const at = heart[Math.round(smooth(run) * POINTS)];
      if (!drawn) play.at(`trace${calledAt}`, 0, () => play.fx(() => playThwip({ duration: TRACE, reach: 0.7 })));
      if (run >= 1 && !drawn) {
        drawn = t;
        play.cue.done();
        play.fx(() => {
          playGolden();
          hapticCelebrate();
          for (let i = 0; i < POINTS; i += 8) play.sparks.sparks(pond.x + heart[i].x * unit, pond.y + heart[i].y * unit, unit * 1.4);
          play.sparks.confetti(pond.x, headOf(play), ['#ff8fc0', '#ffd75e', '#ffffff'], unit);
          play.cast.frog.current?.fireEmote(shape === 'heart' ? 'loveBurst' : 'tada');
        });
      }
      const beat = run >= 1 ? 1 + 0.025 * Math.max(0, loop(clock, 5.2)) : 1;
      drawLight(front, heart.map(({ x, y }) => ({ x: x * unit * beat, y: (FROG.belly + (y - FROG.belly) * beat) * unit })), {
        x: pond.x, y: pond.y, size: 1, tall: 280 * unit, shown: smooth(run), unit: unit * 0.72, fade: leaving(play), tint: shapes[shape].tint,
      });
      const roost = { x: pond.x, y: pond.y + (FROG.head - 58) * unit };
      if (run < 1) guideTo(play, pond.x + at.x * unit, pond.y + (at.y - 14) * unit, BUDDY * unit, GRIN, true);
      else guideTo(play, roost.x + 10 * unit * loop(clock, 1.7), roost.y + 7 * unit * loop(clock, 2.5), 118 * unit, GRIN);
    },
  };
}

const PART = 0.8;
const LIGHT = 108;

export function guestScene(): Scene {
  return {
    mood: 'pond',
    dusk: 0.84,
    frame(play) {
      const { t, stage, pond, clock } = play;
      const { unit } = pond;
      const sky = skyOf(play);
      play.dark = lerp(0.84, 1, clamp(play.away / 0.5));
      play.at('words', 0.7, play.cue.words);
      play.at('hush', 0.2, () => play.fx(playStoryOpen));
      play.at('see', 1.5, () => { emote(play, 'surprised'); play.fx(hapticTick); });
      play.at('ask', 4.2, () => emote(play, 'question'));
      play.at('done', 1.9, play.cue.done);
      const arrive = easeOut((t - 0.3) / 1.3);
      const near = smooth(clamp((t - 1.4) / 1.2));
      const lap = clock * 0.9;
      const wide = Math.min(128 * unit, stage.width / 2 - 54);
      const orbit = { x: pond.x + Math.cos(lap) * wide, y: sky.y + 10 * unit + Math.sin(lap * 2) * sky.tall * 0.2 };
      play.at('place', 0, () => { play.buddy = { x: stage.width + 80, y: sky.top - 40 }; });
      guideTo(play, lerp(stage.width + 80, orbit.x, arrive), lerp(sky.top - 40, orbit.y, arrive), lerp(60, 96, near) * unit, HAPPY, true);
      if (play.away) {
        const k = smooth(play.away / PART);
        const to = lightSpot(stage.width, stage.height);
        const { x, y, size } = play.guide;
        guideTo(play, lerp(x, to.x, k), lerp(y, to.y + LIGHT * 0.1, k) - 60 * unit * Math.sin(k * Math.PI), lerp(size, LIGHT, k), HAPPY, true);
      }
      play.holes.push({ x: play.buddy.x, y: play.buddy.y, size: 330 * unit, power: 1 });
    },
  };
}
