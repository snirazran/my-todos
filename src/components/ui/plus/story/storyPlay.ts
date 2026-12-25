import { drawRays, drawStar, flashProof, PackParticles } from '@/components/ui/packs/packFx';
import type { Point } from '@/lib/companion/flight';
import type { Chapter, StoryMoment } from '@/lib/plus/story';
import { clamp, follow, glowOf, lerp, place, RAD, stamp, TAU } from '../worlds/motion';
import { FROG, layPond, POND, pondView } from '../worlds/pondNight';
import type { Play, Stage, Touch } from '../worlds/World';
import { favoriteScene, giftScene, nextScene, perksScene, prizesScene } from './cardScenes';
import { byeScene, fliesScene, goalsScene, guestScene, lookScene, openScene } from './pondScenes';
import { HAPPY, type Cast, type Cues, type Mood, type Scene, type Show } from './show';
import { StoryPack } from './storyPack';

export const FLY = 184;
const VEIL = 0.22;
const SHARP = 1.5;
const LEAVE = 0.3;
const IRIS = 0.62;
const TRAIL = 0.8;
const END = 99;
const COLORS: Record<Exclude<Mood, 'pond'>, { base: [string, string, string]; ray: string }> = {
  night: { base: ['#2b3560', '#121937', '#070b18'], ray: '#8fa2e6' },
  violet: { base: ['#5a34ad', '#2c1868', '#120a34'], ray: '#a98bff' },
  gold: { base: ['#cf7f0e', '#7a3f05', '#2c1203'], ray: '#ffe08a' },
  teal: { base: ['#168277', '#0a4a56', '#052231'], ray: '#8ff5e0' },
  indigo: { base: ['#454b86', '#1f2350', '#0a0b22'], ray: '#a9b2ff' },
};

const irisAt = (age: number, corner: number) => {
  const k = clamp(age / IRIS);
  return corner * (0.06 + 1.04 * k * k * (1.7 - 0.7 * k));
};

type Layer = { mood: Mood; at: number; x: number; y: number; rays: { x: number; y: number; power: number } };
type Leaving = { scene: Scene; t: number; at: number };
export type StoryPlay = Play & { go: (chapter: Chapter, returning?: boolean) => void; part: () => void };

function sceneFor(chapter: Chapter, { days, moment, returning, perks }: { days: number; moment: StoryMoment; returning: boolean; perks: number }): Scene {
  switch (chapter.id) {
    case 'open': return openScene(moment === 'active' ? null : days);
    case 'flies': return fliesScene(chapter.amount);
    case 'goals': return goalsScene(chapter.goals);
    case 'prizes': return prizesScene(chapter.items, chapter.count);
    case 'look': return lookScene(chapter.outfits.length);
    case 'favorite': return favoriteScene(chapter.uses);
    case 'next': return nextScene();
    case 'bye': return byeScene(moment === 'active', returning);
    case 'gift': return giftScene();
    case 'perks': return perksScene(perks);
    case 'guest': return guestScene();
  }
}

export function createStoryPlay(still: boolean, { cast, cue, first, returning, info }: {
  cast: Cast; cue: Cues; first: () => Chapter; returning: boolean; info: () => { days: number; moment: StoryMoment; perks: number; pack: boolean };
}): StoryPlay {
  const pack = new StoryPack(() => cast.pack.current);
  if (info().pack && !still) pack.load();
  const deepInk = flashProof(cast.deep.current!.getContext('2d')!);
  const veilInk = flashProof(cast.veil.current!.getContext('2d')!);
  const trail: Array<Point & { age: number }> = [];
  const motes = Array.from({ length: 16 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.381) % 1, pace: 0.5 + ((i * 0.77) % 1), size: 3 + 3 * ((i * 0.29) % 1) }));
  const buddySpeed = { x: 0, y: 0 };
  let layers: Layer[] = [{ mood: 'pond', at: -9, x: 0, y: 0, rays: { x: 0, y: 0, power: 0 } }];
  let scene: Scene | null = null;
  let going: Leaving | null = null;
  let began = 0;
  let fired = new Set<string>();
  let last: Stage | null = null;
  let size = 0;
  let lit = 0;
  let facing = 0;
  let glow = 0;
  let clock = 0;
  let face = '';
  let dark = 0.86;
  let hidden = false;
  let parted = 0;

  const quiet: Cues = { words() {}, count() {}, hint() {}, done() {}, face() {}, wear() {}, out() {} };
  const play: Show = {
    still, t: 0, dt: 0, clock: 0, out: 0, away: 0, cast, cue, pack,
    stage: null as unknown as Stage, pond: null as unknown as Stage, deep: deepInk,
    sparks: new PackParticles(), warm: glowOf('#ffe27a'), white: glowOf('#ffffff'),
    buddy: { x: -80, y: -80 }, guide: { x: 0, y: 0, size: 0, tight: false, lit: 1, face: HAPPY }, dark: 0.86, holes: [], rays: { x: 0, y: 0, power: 0 },
    at(key, time, run) {
      if (play.out || fired.has(key) || play.t < time) return;
      fired.add(key);
      run();
    },
    fx(run) { if (!still) run(); },
  };

  const run = (which: Scene, t: number, dt: number, out: number) => {
    play.t = still ? END : t;
    play.dt = dt;
    play.out = out;
    play.cue = out ? quiet : cue;
    which.frame(play);
  };
  const drop = () => {
    going?.scene.hide?.();
    going = null;
    clearCast();
  };
  const clearCast = () => {
    for (const group of [cast.cards, cast.drops, cast.photos, cast.pillars, cast.perks, cast.chips]) {
      for (const node of group.current) if (node) node.style.visibility = 'hidden';
    }
    for (const node of [cast.prize.current, cast.lock.current, cast.pass.current]) if (node) node.style.visibility = 'hidden';
  };
  const go = (chapter: Chapter, back = false) => {
    if (going) drop();
    if (scene) going = { scene, t: clock - began, at: clock };
    if (chapter.id === 'prizes' || chapter.id === 'gift') {
      if (going) going.scene.hide?.();
      pack.reset();
      cue.out(0);
    }
    if (chapter.id === 'open' || chapter.id === 'look') cue.wear(0);
    fired = new Set();
    began = clock + (going && !still ? LEAVE * 0.75 : 0);
    const opening = !scene;
    scene = sceneFor(chapter, { ...info(), returning: back });
    if (opening) layers = [{ ...layers[0], mood: scene.mood }];
    if (last) { fitPlay(last); scene.resize?.(play); }
  };
  const fitPlay = (stage: Stage) => {
    play.stage = stage;
    play.pond = pondView(stage);
  };
  const touch = (name: 'down' | 'move') => (at: Touch) => { if (!going) scene?.[name]?.(at); };

  return {
    go,
    part() { parted = clock; },
    resize(stage) {
      last = stage;
      fitPlay(stage);
      const scale = Math.min(SHARP, window.devicePixelRatio || 1);
      deepInk.canvas.width = Math.round(stage.width * scale);
      deepInk.canvas.height = Math.round(stage.height * scale);
      deepInk.setTransform(scale, 0, 0, scale, 0, 0);
      veilInk.canvas.width = Math.round(stage.width * VEIL);
      veilInk.canvas.height = Math.round(stage.height * VEIL);
      layPond(cast.pond.current, play.pond);
      scene?.resize?.(play);
    },
    stop() {
      pack.stop();
      scene?.stop?.();
      deepInk.canvas.width = deepInk.canvas.height = 0;
      veilInk.canvas.width = veilInk.canvas.height = 0;
    },
    down: touch('down'),
    move: touch('move'),
    up(at, tapped) { if (!going) scene?.up?.(at, tapped); },
    frame(dt, now, stage) {
      clock = now;
      last = stage;
      if (!scene) go(first(), returning);
      fitPlay(stage);
      play.clock = still ? 3 : now;
      play.holes = [];
      play.away = parted ? now - parted : 0;
      play.guide.lit = 1;
      const { front, back } = stage;
      const { pond } = play;
      const deep = deepInk;

      const top = layers[layers.length - 1];
      if (scene!.mood !== top.mood) layers.push({ mood: scene!.mood, at: still ? now - 9 : now, x: play.buddy.x, y: play.buddy.y, rays: { x: stage.x, y: stage.y, power: top.mood === 'violet' ? top.rays.power : 0 } });
      const newest = layers[layers.length - 1].rays;
      if (!going || now - going.at > LEAVE * 0.75) {
        const near = still ? 1 : follow(8, dt);
        newest.x += (play.rays.x - newest.x) * near;
        newest.y += (play.rays.y - newest.y) * near;
        newest.power += (play.rays.power - newest.power) * near;
      }
      deep.globalCompositeOperation = 'source-over';
      deep.globalAlpha = 1;
      deep.clearRect(0, 0, stage.width, stage.height);
      const corner = Math.hypot(stage.width, stage.height);
      layers.forEach((layer, index) => {
        const age = now - layer.at;
        const k = index ? clamp(age / IRIS) : 1;
        const from = { x: clamp(layer.x, 0, stage.width), y: clamp(layer.y, 0, stage.height) };
        const reach = irisAt(age, corner);
        deep.save();
        deep.beginPath();
        if (k >= 1) deep.rect(0, 0, stage.width, stage.height);
        else deep.arc(from.x, from.y, reach, 0, TAU);
        if (layer.mood === 'pond') {
          deep.globalCompositeOperation = 'destination-out';
          deep.fillStyle = '#000';
          deep.fill();
        } else {
          const { base: [inner, middle, outer], ray } = COLORS[layer.mood];
          const paint = deep.createRadialGradient(stage.x, stage.y, 0, stage.x, stage.y, stage.height * 0.72);
          paint.addColorStop(0, inner);
          paint.addColorStop(0.5, middle);
          paint.addColorStop(1, outer);
          deep.fillStyle = paint;
          deep.fill();
          if (k < 1) deep.clip();
          drawRays(deep, { ...layer.rays, reach: corner * 1.2, turn: play.clock * 9 * RAD, color: ray });
        }
        deep.restore();
        if (index && k < 1) {
          deep.globalAlpha = 1 - k * 0.6;
          deep.strokeStyle = '#ffe9a0';
          deep.lineWidth = lerp(26, 7, k);
          deep.beginPath();
          deep.arc(from.x, from.y, reach, 0, TAU);
          deep.stroke();
          deep.globalAlpha = 1;
        }
      });
      while (layers.length > 1 && now - layers[1].at >= IRIS) layers = layers.slice(1);
      const onPond = layers.some(({ mood }) => mood === 'pond');
      if (hidden === onPond) {
        hidden = !onPond;
        for (const node of [cast.seat.current, cast.pond.current, cast.veil.current]) if (node) node.style.visibility = onPond ? 'visible' : 'hidden';
      }
      place(cast.seat.current, pond.x, pond.y + FROG.y * pond.unit, 0, pond.unit);

      if (going) {
        const out = clamp((now - going.at) / LEAVE);
        run(going.scene, going.t, 0, Math.max(0.001, out));
        if (out >= 1) {
          going.scene.hide?.();
          going = null;
          clearCast();
        }
      }
      const t = now - began;
      const growing = layers.length > 1 ? layers[layers.length - 1] : null;
      deep.save();
      if (growing) {
        deep.beginPath();
        deep.arc(clamp(growing.x, 0, stage.width), clamp(growing.y, 0, stage.height), irisAt(now - growing.at, corner), 0, TAU);
        deep.clip();
      }
      if (t >= 0 || still) run(scene!, Math.max(0, t), dt, 0);
      deep.restore();

      if (onPond) {
        for (let i = 0; i < 18; i += 1) {
          back.globalAlpha = 0.75 * Math.max(0, Math.sin(play.clock * (0.9 + (i % 5) * 0.24) + i * 1.9)) ** 3;
          back.fillStyle = '#f2f4ff';
          drawStar(back, (((i * 97 + 13) % 100) / 100) * stage.width, pond.y + (14 - POND.frog + ((i * 61 + 7) % 100) * 2.1) * pond.unit, (2.6 + (i % 3) * 1.4) * pond.unit);
        }
        back.globalAlpha = 1;
      }
      const wild = layers[layers.length - 1].mood === 'pond' && onPond;
      glow += (Number(wild && !play.away) - glow) * follow(4, dt);
      front.globalCompositeOperation = 'lighter';
      for (const [i, mote] of motes.entries()) {
        const blink = glow * (0.35 + 0.65 * Math.max(0, Math.sin(play.clock * (1.1 + mote.pace) + i * 2.1)));
        if (blink < 0.02) continue;
        const x = mote.x * stage.width + 26 * Math.sin(play.clock * 0.5 * mote.pace + i);
        const y = lerp(stage.top, stage.height, 0.1 + mote.y * 0.8) + 18 * Math.sin(play.clock * 0.7 * mote.pace + i * 2);
        stamp(front, play.warm, x, y, mote.size * 6 * pond.unit, undefined, blink * 0.55);
        front.globalAlpha = blink;
        front.fillStyle = '#fffbe0';
        front.beginPath();
        front.arc(x, y, mote.size * 0.4 * pond.unit, 0, TAU);
        front.fill();
      }
      front.globalAlpha = 1;
      front.globalCompositeOperation = 'source-over';

      const { guide, buddy } = play;
      const before = { ...buddy };
      if (still) Object.assign(buddy, { x: guide.x, y: guide.y });
      else if (guide.tight) {
        const rate = follow(26, dt);
        buddy.x += (guide.x - buddy.x) * rate;
        buddy.y += (guide.y - buddy.y) * rate;
        buddySpeed.x = (buddy.x - before.x) / Math.max(dt, 0.001);
        buddySpeed.y = (buddy.y - before.y) / Math.max(dt, 0.001);
      } else {
        const speed = Math.hypot(buddySpeed.x, buddySpeed.y);
        if (speed > 900) { buddySpeed.x *= 900 / speed; buddySpeed.y *= 900 / speed; }
        buddySpeed.x += ((guide.x - buddy.x) * 34 - buddySpeed.x * 9.4) * dt;
        buddySpeed.y += ((guide.y - buddy.y) * 34 - buddySpeed.y * 9.4) * dt;
        buddy.x += buddySpeed.x * dt;
        buddy.y += buddySpeed.y * dt;
      }
      size += (guide.size - size) * (still ? 1 : follow(guide.tight ? 22 : 7, dt));
      lit += (guide.lit - lit) * (still ? 1 : follow(14, dt));
      const moved = Math.hypot(buddy.x - before.x, buddy.y - before.y) / Math.max(dt, 0.001);
      const hushed = guide.lit === 0 && size < 1 && !guide.tight;
      if (moved > 6000) trail.length = 0;
      if (!hushed) trail.push({ ...buddy, age: 0 });
      while (trail.length && trail[0].age > TRAIL) trail.shift();
      front.globalCompositeOperation = 'lighter';
      const { unit } = stage;
      for (const [width, alpha, color] of [[30, 0.1, '#ffb52e'], [15, 0.24, '#ffd35c'], [5, 0.9, '#fffbe6']] as const) {
        front.strokeStyle = color;
        for (let i = 1; i < trail.length; i += 1) {
          const k = 1 - trail[i].age / TRAIL;
          if (k <= 0) continue;
          front.globalAlpha = alpha * k * clamp(moved / 160);
          front.lineWidth = Math.max(0.5, width * unit * k);
          front.beginPath();
          front.moveTo(trail[i - 1].x, trail[i - 1].y);
          front.lineTo(trail[i].x, trail[i].y);
          front.stroke();
        }
      }
      for (const dot of trail) dot.age += dt;
      if (!hushed) stamp(front, play.warm, buddy.x, buddy.y, (guide.tight && size < 20 ? 100 * unit : size * 1.5) + 6 * Math.sin(play.clock * 9), undefined, 0.5 + 0.4 * Number(size < 20 && guide.tight));
      if (size < 8 && guide.tight && guide.lit === 0) {
        front.globalAlpha = 1;
        front.fillStyle = '#fffbe6';
        drawStar(front, buddy.x, buddy.y, 18 * unit);
      }
      front.globalAlpha = 1;
      front.globalCompositeOperation = 'source-over';
      play.sparks.step(front, dt);

      const drift = clamp((buddy.x - before.x) / Math.max(dt, 0.001) / 300, -1, 1);
      facing += (drift - facing) * follow(8, dt);
      if (cast.buddy.current && cast.turn.current) {
        const scale = (size / FLY) * lit;
        cast.buddy.current.style.visibility = scale > 0.02 ? 'visible' : 'hidden';
        place(cast.buddy.current, buddy.x, buddy.y - size * 0.1, 0, Math.max(0.001, scale));
        cast.turn.current.style.transform = `rotate(${(facing * 14).toFixed(2)}deg)`;
        cast.turn.current.style.setProperty('--look', facing.toFixed(2));
      }
      const key = `${guide.face.mood}${guide.face.waving}`;
      if (key !== face) { face = key; cue.face(guide.face); }

      if (going && going.scene.mood !== 'pond') dark = scene!.dusk ?? dark;
      else dark += (play.dark - dark) * (still ? 1 : follow(6, dt));
      if (onPond && veilInk.canvas.width) {
        veilInk.setTransform(VEIL, 0, 0, VEIL, 0, 0);
        veilInk.globalCompositeOperation = 'source-over';
        veilInk.clearRect(0, 0, stage.width, stage.height);
        veilInk.globalAlpha = dark;
        veilInk.fillStyle = '#04091f';
        veilInk.fillRect(0, 0, stage.width, stage.height);
        veilInk.globalCompositeOperation = 'destination-out';
        if (!hushed) stamp(veilInk, play.white, buddy.x, buddy.y, Math.max(150 * unit, size * 3.1));
        stamp(veilInk, play.white, pond.x, pond.y + (FROG.belly + 20) * pond.unit, 400 * pond.unit, 320 * pond.unit, 0.55 * (1 - clamp(play.away / 0.5)));
        for (const hole of play.holes) stamp(veilInk, play.white, hole.x, hole.y, hole.size, undefined, hole.power);
      }
    },
  };
}
