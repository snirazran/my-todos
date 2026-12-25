import { playBoxShake, playGolden, playNotch, playPackBuild, playPackReveal, playPop, playSuccess, playThwip } from '@/lib/catchSounds';
import { hapticCelebrate, hapticHeavy, hapticImpact, hapticSuccess } from '@/lib/haptics';
import { drawBeams, drawTwinkles } from '@/components/ui/packs/packFx';
import { RARITY_LIGHT } from '@/lib/packs/tiers';
import type { EarnedPrize, PlusUse } from '@/lib/plus/story';
import { clamp, easeOut, lerp, place, shockwave, smooth, spring, stamp, swing, TAU } from '../worlds/motion';
import type { Touch } from '../worlds/World';
import { GRIN, guideTo, HAPPY, leaving, loop, show, type Scene, type Show } from './show';

const CARD = 284;
const FLIGHT = 0.34;
const GOLD = ['#ffd75e', '#ff9d3c', '#ffffff'];
type Spot = { x: number; y: number; turn: number; size: number };
const FANS: Spot[][] = [
  [{ x: 0, y: 0, turn: -3, size: 0.92 }],
  [{ x: -82, y: -72, turn: -8, size: 0.68 }, { x: 74, y: 52, turn: 6, size: 0.76 }],
  [{ x: -100, y: -88, turn: -10, size: 0.56 }, { x: 100, y: -94, turn: 9, size: 0.56 }, { x: 0, y: 72, turn: -3, size: 0.76 }],
  [{ x: -112, y: -92, turn: -11, size: 0.52 }, { x: 0, y: -132, turn: 2, size: 0.52 }, { x: 112, y: -92, turn: 10, size: 0.52 }, { x: 0, y: 84, turn: -3, size: 0.74 }],
  [{ x: -106, y: -98, turn: -10, size: 0.52 }, { x: 106, y: -96, turn: 9, size: 0.52 }, { x: -112, y: 88, turn: 8, size: 0.52 }, { x: 112, y: 92, turn: -8, size: 0.52 }, { x: 0, y: -2, turn: -3, size: 0.78 }],
];

export function prizesScene(items: EarnedPrize[], count: number): Scene {
  const total = items.length;
  const fan = FANS[total - 1];
  const throws: number[] = [];
  const from: Touch[] = [];
  let heat = 0;
  let gold = 0;
  let danced = -9;
  let ready = false;
  let play: Show | null = null;
  return {
    get mood() { return gold ? 'gold' as const : 'violet' as const; },
    down(at) { play?.pack.down(at); },
    move(at) { play?.pack.move(at); },
    up(at, tapped) {
      play?.pack.up(at, tapped);
      if (tapped && ready && play && play.clock - danced > 0.5) { danced = play.clock; playPop(3); hapticImpact(); }
    },
    frame(now) {
      play = now;
      const { t, stage, clock, cast, cue, deep } = now;
      const { unit } = stage;
      const kicks = throws.map((at) => t - at).filter((since) => since < 1.2);
      const last = throws.length === total ? t - throws[total - 1] : -1;
      const mouth = now.pack.frame(now, {
        x: stage.x, y: stage.y + 18 * unit, wide: 208 * unit, unit, kicks, fold: last, heat, tint: heat > 0 ? RARITY_LIGHT[items[total - 1].rarity].tint : '#ffffff',
      });
      if (mouth.opened) {
        const open = mouth.opened;
        const gap = total > 3 ? 0.5 : 0.62;
        for (let i = 0; i < total; i += 1) {
          const hero = i === total - 1 && total > 1;
          const at = open + 0.62 + i * gap + (hero ? 0.85 : 0);
          if (hero) {
            heat = throws.length === total ? 0 : clamp((t - at + 0.95) / 0.95);
            now.at('build', at - 0.95, () => now.fx(() => { playPackBuild('amazing'); hapticImpact(); }));
          }
          now.at(`throw${i}`, at, () => {
            throws[i] = now.still ? -99 : t;
            from[i] = { x: mouth.x, y: mouth.y };
            cue.out(i + 1);
            now.fx(() => { hapticHeavy(); playPackReveal(items[i].rarity); });
          });
        }
      }
      if (last >= 0) gold = 1;
      now.rays = { x: stage.x, y: stage.y, power: throws.length ? 0.4 * (1 - heat * 0.5) : 0.18 };
      items.forEach((item, i) => {
        const node = cast.cards.current[i];
        if (!node) return;
        const thrown = throws[i] !== undefined;
        show(node, thrown && now.out < 1);
        if (!thrown) return;
        const spot = fan[i];
        const width = node.offsetWidth || CARD;
        const full = (CARD / width) * unit * spot.size * 0.94;
        const home = { x: stage.x + spot.x * unit, y: stage.y + spot.y * unit };
        const since = t - throws[i];
        const apex = { x: stage.x + spot.x * 0.5 * unit, y: stage.top + 92 * unit };
        node.style.zIndex = since < FLIGHT + 0.12 ? '18' : String(8 + i);
        if (since < FLIGHT) {
          const k = smooth(since / FLIGHT);
          const pull = Math.sin(Math.PI * k);
          const small = full * lerp(0.5, 0.96, k);
          place(node, lerp(from[i].x, apex.x, k), lerp(from[i].y - 30 * unit, apex.y, k), (i % 2 ? 360 : -12) * k, small * (1 - 0.1 * pull), small * (1 + 0.2 * pull));
          return;
        }
        now.at(`land${i}`, throws[i] + FLIGHT, () => {
          cue.words();
          cue.count(i === total - 1 ? count : i + 1);
          now.fx(() => {
            hapticSuccess();
            now.sparks.confetti(apex.x, apex.y, Object.values(RARITY_LIGHT[item.rarity]), unit * (i === total - 1 ? 1.2 : 0.7));
            if (i === total - 1) { hapticCelebrate(); playGolden(); }
          });
        });
        const s = since - FLIGHT;
        const calm = clamp((s - 0.9) / 0.8);
        const hop = swing(clock - danced - i * 0.05, 6, 15);
        const squash = now.still ? 0 : 0.06 * swing(s - 0.1, 7, 20) + 0.05 * hop;
        const scale = full * lerp(0.96, 1, spring(s, 6, 16)) * leaving(now);
        place(node, lerp(apex.x, home.x, spring(s, 6, 9)), lerp(apex.y, home.y, spring(s, 5.5, 13)) + (4 * loop(clock, 1.9, i * 2) * calm - 26 * Math.max(0, hop)) * unit + now.out * 90 * unit,
          lerp(i % 2 ? 0 : -12, spot.turn, spring(s, 4.5, 10)) + 1.2 * loop(clock, 1.4, i) * calm, Math.max(0.01, scale * (1 + squash)), Math.max(0.01, scale * (1 - squash)));
      });
      if (last >= 0) {
        now.at('done', throws[total - 1] + 1.5, () => { ready = true; cue.done(); });
        if (!now.still) shockwave(deep, stage.x, stage.y, 380 * unit, last - FLIGHT, 0.7, '#fff0b0');
        drawTwinkles(stage.front, { box: { x: stage.x - 165 * unit, y: stage.y - 190 * unit, width: 330 * unit, height: 370 * unit }, unit, time: clock, power: clamp((last - 1) / 0.5) * leaving(now) });
        const pop = count > total ? spring(last - 1.2, 6, 15) * leaving(now) : 0;
        show(cast.chips.current[1], pop > 0.01);
        if (pop > 0.01) place(cast.chips.current[1], stage.x + 78 * unit, stage.y + 176 * unit, 5, pop);
      }
      guideTo(now, stage.x + Math.min(158 * unit, stage.width / 2 - 46 * unit) * (last >= 0 ? 1 : -1) , stage.top + (last >= 0 ? 24 : 70) * unit + 8 * loop(clock, 2.3) * unit, 74 * unit, last >= 0 ? GRIN : HAPPY);
    },
    hide() {
      play?.pack.hide();
    },
  };
}

const PILLARS: Record<number, Array<{ x: number; tall: number }>> = {
  2: [{ x: -66, tall: 256 }, { x: 66, tall: 186 }],
  3: [{ x: 0, tall: 262 }, { x: -119, tall: 200 }, { x: 119, tall: 164 }],
};

export function favoriteScene(uses: PlusUse[]): Scene {
  const spots = PILLARS[uses.length];
  const start = (rank: number) => 0.35 + (uses.length - 1 - rank) * 0.5 + (rank ? 0 : 0.25);
  const rise = 0.55;
  const win = start(0) + rise;
  let poked = -9;
  let who = 0;
  let play: Show | null = null;
  return {
    mood: 'teal',
    up(at, tapped) {
      if (!tapped || !play || play.t < win) return;
      const { stage } = play;
      who = spots.reduce((best, spot, i) => (Math.abs(stage.x + spot.x * stage.unit - at.x) < Math.abs(stage.x + spots[best].x * stage.unit - at.x) ? i : best), 0);
      poked = play.clock;
      playPop(2 - who);
      hapticImpact();
    },
    frame(now) {
      play = now;
      const { t, stage, clock, cast, deep } = now;
      const { unit } = stage;
      const floor = stage.bottom - 10;
      const lit = clamp((t - win) / 0.4);
      now.rays = { x: stage.x + spots[0].x * unit, y: floor - spots[0].tall * unit, power: 0.12 + 0.3 * lit };
      stamp(deep, now.warm, stage.x + spots[0].x * unit, floor - (spots[0].tall + 20) * unit, 380 * unit, undefined, 0.7 * lit * leaving(now));
      uses.forEach((use, rank) => {
        const node = cast.pillars.current[rank];
        if (!node) return;
        const since = t - start(rank);
        const k = clamp(since / rise);
        now.at(`rise${rank}`, start(rank), () => now.fx(() => playThwip({ duration: rise, reach: 0.4 })));
        now.at(`top${rank}`, start(rank) + rise, () => now.fx(() => {
          if (rank) { playNotch(); hapticImpact(); return; }
          playGolden();
          hapticCelebrate();
          now.sparks.confetti(stage.x + spots[0].x * unit, floor - spots[0].tall * unit, GOLD, unit * 1.1);
        }));
        show(node, since > 0 && now.out < 1);
        const number = node.querySelector<HTMLElement>('[data-times]');
        const value = `${Math.max(1, Math.round(use.times * easeOut(k)))}×`;
        if (number && number.textContent !== value) number.textContent = value;
        const up = now.still ? 1 : spring(since, 7, 11);
        const jolt = rank === who ? swing(clock - poked, 6, 17) : 0;
        const high = spots[rank].tall * unit * up * leaving(now) - now.out * 60 * unit;
        place(node, stage.x + spots[rank].x * unit, floor - high + (node.offsetHeight * unit) / 2 + 12 * jolt * unit, 0, unit * (1 + 0.05 * jolt), unit);
      });
      if (!now.still) shockwave(stage.front, stage.x + spots[0].x * unit, floor - spots[0].tall * unit, 260 * unit, t - win, 0.65, '#fff0b0');
      now.at('words', win - 0.1, now.cue.words);
      now.at('done', win + 1.1, now.cue.done);
      const seat = { x: stage.x + spots[0].x * unit, y: floor - (spots[0].tall + 44) * unit + (rankBump(clock - poked) * Number(who === 0) + 3 * loop(clock, 2.4)) * unit };
      if (t < win) guideTo(now, stage.x + 120 * unit * loop(clock, 1.5), stage.top + 46 * unit, 86 * unit);
      else guideTo(now, seat.x, seat.y, 104 * unit, GRIN);
    },
  };
}
const rankBump = (since: number) => 12 * swing(since, 6, 17);

const CHAINS = [{ a: { x: -150, y: -96 }, b: { x: 150, y: 66 } }, { a: { x: 150, y: -90 }, b: { x: -150, y: 74 } }];
const LINKS = 11;
const LOCKED = 0.85;

export function nextScene(): Scene {
  let hit = -9;
  let auto = 2.6;
  let play: Show | null = null;
  const knockOn = (strong: boolean) => {
    if (!play || play.t < LOCKED + 0.2 || play.t - hit < 0.2) return;
    hit = play.t;
    auto = play.t + 3.4;
    if (!strong) return;
    playBoxShake();
    hapticHeavy();
    play.sparks.confetti(play.stage.x, play.stage.y + 40 * play.stage.unit, GOLD, play.stage.unit * 0.55);
  };
  return {
    mood: 'indigo',
    down() { knockOn(true); },
    frame(now) {
      play = now;
      const { t, stage, clock, cast, deep } = now;
      const { unit, front } = stage;
      const y = stage.y + 6 * unit;
      const gone = leaving(now);
      now.at('words', 0.3, now.cue.words);
      now.at('chain', 0.4, () => now.fx(() => playThwip({ duration: 0.35, reach: 0.5 })));
      now.at('lock', LOCKED, () => now.fx(() => { playNotch(); hapticHeavy(); }));
      now.at('done', 1.7, now.cue.done);
      if (!now.still && t > auto) knockOn(false);
      const arrive = now.still ? 1 : spring(t - 0.05, 6, 12);
      const knock = swing(t - hit, 8, 32);
      const leak = 0.45 + 0.2 * loop(clock, 2.4) + 0.7 * Math.max(0, 1 - (t - hit) / 0.6);
      now.rays = { x: stage.x, y, power: 0.34 * clamp(t / 0.5) * leak };
      stamp(deep, now.warm, stage.x, y, 470 * unit, undefined, clamp(leak) * gone * clamp(t / 0.5));
      show(cast.prize.current, t > 0 && now.out < 1);
      const size = unit * (0.4 + 0.6 * arrive) * gone;
      place(cast.prize.current, stage.x + knock * 9 * unit, y + (1 - arrive) * 90 * unit, knock * 5, Math.max(0.01, size * (1 + 0.05 * Math.abs(knock))));
      CHAINS.forEach(({ a, b }, chain) => {
        const drawn = clamp((t - 0.4 - chain * 0.14) / 0.24);
        for (let i = 0; i < LINKS; i += 1) {
          const along = i / (LINKS - 1);
          if (along > drawn || !drawn) break;
          front.save();
          front.globalAlpha = 1;
          front.translate(stage.x + (lerp(a.x, b.x, along) + knock * 8) * unit * gone, y + (62 + lerp(a.y, b.y, along) * 0.8 + 14 * Math.sin(along * Math.PI)) * unit * gone);
          front.rotate(Math.atan2(b.y - a.y, b.x - a.x));
          front.scale(unit * gone, unit * gone * (i % 2 ? 0.42 : 1));
          for (const [width, color] of [[17, '#2b3350'], [10, '#b9c4dc'], [4, '#f3f6fc']] as const) {
            front.lineWidth = width;
            front.strokeStyle = color;
            front.beginPath();
            front.ellipse(0, 0, 17, 11, 0, 0, TAU);
            front.stroke();
          }
          front.restore();
        }
      });
      const locked = t > LOCKED - 0.14 && now.out < 1;
      show(cast.lock.current, locked);
      if (locked) place(cast.lock.current, stage.x + knock * 14 * unit, y + 104 * unit * gone, knock * 16, Math.max(0.01, unit * gone * (1 + 1.1 * (1 - easeOut((t - LOCKED + 0.14) / 0.14)) + 0.1 * Math.abs(knock))));
      const lap = clock * 0.8;
      const wide = Math.min(158 * unit, stage.width / 2 - 36);
      guideTo(now, stage.x + Math.cos(lap) * wide, y - 60 * unit + Math.sin(lap) * 90 * unit, 82 * unit, t > LOCKED ? GRIN : HAPPY);
    },
  };
}

const PEEK_AT = 0.2;
const PEEK = 0.45;
const BUILD_AT = PEEK_AT + PEEK;
const LAUNCH_AT = BUILD_AT + 0.8;
const LAUNCH = 0.32;
const LAND_AT = LAUNCH_AT + LAUNCH;

export function giftScene(): Scene {
  let landed = false;
  let heat = 0;
  let fold = 0;
  let poked = -9;
  let from = { x: 0, y: 0, size: 0.5, turn: 0 };
  let play: Show | null = null;
  return {
    get mood() { return landed ? 'gold' as const : 'night' as const; },
    down(at) { play?.pack.down(at); },
    move(at) { play?.pack.move(at); },
    up(at, tapped) {
      play?.pack.up(at, tapped);
      if (!tapped || !landed || !play || play.clock - poked < 0.5) return;
      poked = play.clock;
      playPop(4);
      hapticImpact();
      play.sparks.confetti(at.x, at.y, GOLD, play.stage.unit * 0.6);
    },
    frame(now) {
      play = now;
      const { t, stage, clock, cast, cue, still, deep } = now;
      const { unit, front } = stage;
      const wide = Math.min(235 * unit, (stage.room - 40 * unit) / 1.48);
      const middle = stage.y - 0.055 * stage.height;
      if (!landed) stamp(deep, now.white, stage.x, middle, 620 * unit, undefined, 0.16 * clamp(t / 0.4) * leaving(now));
      const mouth = now.pack.frame(now, { x: stage.x, y: middle, wide, unit, kicks: [], heat, tint: heat > 0 ? RARITY_LIGHT.legendary.tint : '#ffffff', fold });
      const since = mouth.opened ? t - mouth.opened : -1;
      guideTo(now, stage.x, stage.y, 0);
      now.guide.lit = 0;
      now.rays = { x: stage.x, y: stage.y, power: landed ? 0.6 : 0 };
      const node = cast.pass.current;
      const shown = since > PEEK_AT && now.out < 1;
      show(node, shown);
      if (!node || !shown) return;

      const { opened } = mouth;
      const card = { width: node.offsetWidth || CARD, height: node.offsetHeight || 334 };
      const full = Math.min(1.08, (stage.room - 26) / card.height, (stage.width - 74) / card.width);
      const small = (wide * 0.64) / card.width;
      const build = clamp((since - BUILD_AT) / (LAUNCH_AT - BUILD_AT));
      heat = since < LAUNCH_AT ? build : 1 - clamp((since - LAUNCH_AT) / 0.25);
      fold = since - LAUNCH_AT;
      now.at('rise', opened + PEEK_AT, () => now.fx(() => hapticImpact()));
      now.at('build', opened + BUILD_AT, () => now.fx(() => playPackBuild('amazing')));
      now.at('launch', opened + LAUNCH_AT, () => now.fx(() => { hapticHeavy(); playPackReveal('legendary'); }));

      if (since < LAUNCH_AT) {
        const k = clamp((since - PEEK_AT) / PEEK);
        const jitter = build * build * 2.6 * unit;
        const rise = wide * 0.56 * easeOut(k) + 4 * unit * Math.sin(clock * 9) * k;
        from = {
          x: mouth.x + Math.sin(clock * 71) * jitter,
          y: mouth.y - rise + (card.height * small) / 2 + Math.cos(clock * 83) * jitter * 0.7,
          size: small, turn: Math.sin(clock * 57) * 1.6 * build * build,
        };
        node.style.zIndex = '5';
        place(node, from.x, from.y, from.turn, small * leaving(now));
        return;
      }
      const apex = stage.top + 0.16 * stage.room;
      if (since < LAND_AT) {
        const k = clamp((since - LAUNCH_AT) / LAUNCH);
        const go = smooth(k * 0.94 + 0.06);
        const pull = Math.sin(Math.PI * k);
        const size = lerp(from.size, full * 0.7, go) * leaving(now);
        node.style.zIndex = '5';
        place(node, lerp(from.x, stage.x, go), lerp(from.y, apex, go), lerp(from.turn, 8, go), size * (1 - 0.08 * pull), size * (1 + 0.22 * pull));
        now.buddy = { x: stage.x, y: apex };
      }
      const flash = since - LAND_AT;
      if (!still && flash > -0.05 && flash < 0.14) {
        front.globalAlpha = 0.7 * (flash < 0 ? 1 + flash / 0.05 : 1 - flash / 0.14);
        front.fillStyle = '#fff';
        front.fillRect(0, 0, stage.width, stage.height);
        front.globalAlpha = 1;
      }
      if (flash < 0) return;
      now.at('land', opened + LAND_AT, () => {
        landed = true;
        cue.out(1);
        cue.words();
        now.fx(() => {
          hapticCelebrate();
          now.sparks.confetti(stage.x, stage.y, Object.values(RARITY_LIGHT.legendary).concat(GOLD), unit * 1.3);
        });
      });
      now.at('done', opened + LAND_AT + 1.6, cue.done);
      const drop = still ? 1 : spring(flash, 5.5, 13);
      const hop = still ? 0 : swing(clock - poked, 6, 15);
      const calm = still ? 0 : clamp((flash - 0.9) / 0.8);
      const squash = still ? 0 : 0.07 * swing(flash - 0.1, 7, 20) + 0.05 * hop;
      const size = full * lerp(0.7, 1, still ? 1 : spring(flash, 6, 16)) * leaving(now);
      node.style.zIndex = '8';
      place(node, stage.x, lerp(apex, stage.y, drop) + (3 * Math.sin((flash - 0.9) * 2) * calm - 24 * Math.max(0, hop)) * unit,
        still ? 0 : 8 * (1 - spring(flash, 4.5, 10)) + 1.2 * Math.sin((flash - 0.9) * 1.45) * calm, Math.max(0.001, size * (1 + squash)), Math.max(0.001, size * (1 - squash)));
      drawTwinkles(front, {
        box: { x: stage.x - (card.width * full) / 2, y: stage.y - (card.height * full) / 2, width: card.width * full, height: card.height * full },
        unit, time: clock, power: clamp((flash - 0.6) / 0.4) * leaving(now),
      });
    },
    hide() { play?.pack.hide(); },
  };
}

const bounce = (k: number) => Math.sin(Math.PI * clamp(k));

export function perksScene(total: number): Scene {
  const start = (index: number) => 0.4 + index * 0.62;
  let poked = -9;
  let who = 0;
  let play: Show | null = null;
  return {
    mood: 'violet',
    up(at, tapped) {
      if (!tapped || !play) return;
      who = clamp(Math.round((at.y - play.stage.y) / (118 * play.stage.unit) + (total - 1) / 2), 0, total - 1);
      poked = play.clock;
      playPop(who);
      hapticImpact();
    },
    frame(now) {
      play = now;
      const { t, stage, clock, cast, deep } = now;
      const { unit } = stage;
      now.at('words', 0.2, now.cue.words);
      now.rays = { x: stage.x, y: stage.y, power: 0.16 + 0.24 * clamp(t / 2) };
      drawBeams(deep, { x: stage.x, y: stage.bottom, width: 260 * unit, reach: 380 * unit, power: 0.4 * leaving(now), tint: '#ffe9a0', time: clock });
      for (let i = 0; i < total; i += 1) {
        const node = cast.perks.current[i];
        const since = t - start(i);
        show(node, since > 0 && now.out < 1);
        if (since <= 0) continue;
        now.at(`perk${i}`, start(i) + 0.16, () => {
          node?.setAttribute('data-on', '');
          now.fx(() => {
            playPop(i * 2 + 1);
            hapticHeavy();
            now.sparks.confetti(stage.x - 96 * unit, stage.y + (i - (total - 1) / 2) * 118 * unit, GOLD, unit * 0.55);
          });
        });
        const slam = now.still ? 1 : easeOut(since / 0.18);
        const jolt = 0.07 * bounce(now.still ? 1 : (since - 0.18) / 0.24) + (i === who ? 0.07 * bounce((clock - poked) / 0.26) : 0);
        const size = unit * lerp(1.7, 1, slam) * leaving(now);
        place(node, stage.x, stage.y + (i - (total - 1) / 2) * 118 * unit, i % 2 ? 1.6 : -1.6, Math.max(0.01, size * (1 - jolt)));
      }
      const end = start(total - 1) + 0.6;
      now.at('full', end, () => now.fx(() => { playSuccess(); hapticCelebrate(); }));
      now.at('done', end + 0.5, now.cue.done);
      now.guide.lit = 0;
      guideTo(now, stage.x, stage.y, 0);
    },
    hide() { for (const node of play?.cast.perks.current ?? []) node?.removeAttribute('data-on'); },
  };
}
