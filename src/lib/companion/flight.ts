import type { FrogEmote } from '@/lib/frogEmotes';
import type { OpeningName } from './openings';

export type Point = { x: number; y: number };
export type Stage = {
  x: number;
  head: number;
  floor: number;
  unit: number;
  left: number;
  right: number;
  top: number;
};
export type CompanionMood = 'happy' | 'grin' | 'gasp' | 'sleep' | 'wink' | 'kiss' | 'dizzy';
export type CompanionProp = 'puff' | 'plane';
export type CompanionSpark = 'heart' | 'sparks' | 'boom' | 'zzz' | CompanionProp;
export type StuntName = 'kiss' | 'peekaboo' | 'lights' | 'firework' | 'spin' | 'visit';
type MomentName = StuntName | Exclude<OpeningName, 'hi'>;
export type TrickPath = { seconds: number; at: (progress: number) => Point };

export type Perch = 'left' | 'top' | 'right';
type Aim = Point | (() => Point);
type Script = Generator<void, void, void>;

export interface CompanionWorld {
  size: number;
  stage: () => Stage;
  surface: (x: number) => number | null;
  calm: () => boolean;
  talking: () => boolean;
  ready: () => boolean;
  free?: () => boolean;
  gaze?: () => Point | null;
  emote?: (name: FrogEmote) => void;
  spark?: (kind: CompanionSpark, at: Point) => void;
  lights?: (on: boolean) => void;
  dim?: (on: boolean) => void;
  expected?: () => boolean;
}

const FEET = 0.35;
const SEAT = 0.235;
const GLASS = 2.3;
const CRUISE = 46;
const DASH = 210;
const BUMP = 0.1;
const SURFACE_CHECK_S = 0.12;
const MAX_STEP_S = 1 / 40;
const CURTAIN_S = 8;

const between = (low: number, high: number) => low + Math.random() * (high - low);
const chance = (odds: number) => Math.random() < odds;
const oneOf = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const glide = (t: number) => t * t * (3 - 2 * t);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const read = (aim: Aim) => (typeof aim === 'function' ? aim() : aim);

export class CompanionFlight {
  pos: Point;
  flapping = true;
  front = true;
  turn = 1;
  tilt = 0;
  squash = 0;
  lean = 0;
  lookUp = 0;
  roll = 0;
  depth = 1;
  waving = false;
  trailing = -1;
  mood: CompanionMood = 'happy';
  perch: Perch = 'right';
  prop: CompanionProp | null = null;
  flipped = false;
  veil = 1;
  bright = 0;

  private vel: Point = { x: 0, y: 0 };
  private goal: Point;
  private script: Script;
  private world: CompanionWorld;
  private pull = CRUISE;
  private onRail = false;
  private wobble = 1;
  private shiver = 0;
  private facing: 1 | -1 = 1;
  private lookAt: number | null = null;
  private clock = Math.random() * 100;
  private dt = 0;
  private frogBusy = false;
  private offstage = true;
  private near = 1;
  private slope = 0;
  private momentAt = this.clock + between(24, 40);

  constructor(world: CompanionWorld) {
    this.world = world;
    const { right, head, unit } = world.stage();
    this.pos = { x: right + unit * 0.6, y: head - unit * 0.7 };
    this.goal = { ...this.pos };
    this.script = this.arrive();
  }

  step(seconds: number) {
    let left = Math.min(seconds, 0.12);
    while (left > 0) {
      this.advance(Math.min(left, MAX_STEP_S));
      left -= MAX_STEP_S;
    }
  }

  play(script: Script) {
    this.pull = CRUISE;
    this.onRail = false;
    this.wobble = 1;
    this.shiver = 0;
    this.lookAt = null;
    this.trailing = -1;
    this.near = 1;
    this.roll = 0;
    this.waving = false;
    this.prop = null;
    this.veil = 1;
    this.bright = 0;
    this.world.lights?.(false);
    this.mood = 'happy';
    this.script = script;
  }

  settle() {
    this.offstage = false;
    const { x, head } = this.world.stage();
    const at = this.world.surface(x) ?? head;
    this.pos = { x, y: at - this.world.size * SEAT };
    this.goal = { ...this.pos };
    this.vel = { x: 0, y: 0 };
    this.flapping = false;
    this.front = true;
    this.facing = 1;
    this.turn = 1;
    this.tilt = 0;
  }

  rest(perch: Perch) {
    this.settle();
    const x = this.seat(perch);
    const ground = this.world.surface(x) ?? this.world.stage().head;
    this.perch = perch;
    this.pos = { x, y: ground - this.world.size * SEAT };
    this.goal = { ...this.pos };
    this.slope = this.slopeAt(x);
    this.lean = this.slope;
    const calm = this.world.calm();
    this.script = this.sit(calm ? between(40, 80) : between(5, 9), calm);
  }

  startle(busy: boolean) {
    this.frogBusy = busy;
    if (busy) this.play(this.hide());
  }

  private advance(dt: number) {
    this.dt = dt;
    this.clock += dt;
    if (this.script.next().done) this.play(this.live());

    const { size } = this.world;
    if (this.flapping) {
      const t = this.clock;
      const drift = this.onRail ? 0 : this.wobble * size;
      const aim = {
        x: this.goal.x + drift * (0.07 * Math.sin(t * 2.1) + 0.035 * Math.sin(t * 5.3 + 1)) + this.shiver * Math.sin(t * 70),
        y: this.goal.y + drift * (0.09 * Math.sin(t * 2.9 + 2) + 0.04 * Math.sin(t * 6.7)),
      };
      const before = this.pos;
      if (this.onRail) {
        this.pos = aim;
        this.vel = { x: (aim.x - before.x) / dt, y: (aim.y - before.y) / dt };
      } else {
        const drag = 2 * Math.sqrt(this.pull) * 0.82;
        this.vel.x += ((aim.x - this.pos.x) * this.pull - this.vel.x * drag) * dt;
        this.vel.y += ((aim.y - this.pos.y) * this.pull - this.vel.y * drag) * dt;
        this.pos = { x: this.pos.x + this.vel.x * dt, y: this.pos.y + this.vel.y * dt };
      }
    } else {
      this.pos = { ...this.goal };
      this.vel = { x: 0, y: 0 };
    }

    const speed = this.vel.x / size;
    const gaze = this.lookAt === null && Math.abs(speed) < 0.5 && !this.onRail ? this.world.gaze?.() : null;
    if (this.lookAt !== null) this.facing = this.lookAt > this.pos.x ? -1 : 1;
    else if (Math.abs(speed) > 0.7) this.facing = speed > 0 ? -1 : 1;
    const { unit } = this.world.stage();
    const heading = gaze ? clamp((this.pos.x - gaze.x) / (unit * 0.7), -1, 1) : this.facing;
    const height = gaze ? clamp((gaze.y - this.pos.y) / unit, -1, 1) : 0;
    this.turn += (heading - this.turn) * Math.min(1, dt * 14);
    this.lookUp += (height - this.lookUp) * Math.min(1, dt * 10);
    this.depth += (this.near - this.depth) * Math.min(1, dt * 9);
    this.lean += ((this.flapping ? 0 : this.slope) - this.lean) * Math.min(1, dt * 14);
    const lean = this.flapping ? clamp(this.vel.y / size, -3, 3) * -5 - Math.min(Math.abs(speed), 4) * 2.5 : 0;
    this.tilt += (clamp(lean, -20, 18) - this.tilt) * Math.min(1, dt * 9);
    this.squash *= Math.exp(-dt * 9);
  }

  private *wait(seconds: number): Script {
    for (let left = seconds; left > 0; left -= this.dt) yield;
  }

  private *fly(to: Aim, { speed = 1.7, arc = 0.2 } = {}): Script {
    const from = { ...this.pos };
    const target = read(to);
    const distance = Math.hypot(target.x - from.x, target.y - from.y);
    const { unit } = this.world.stage();
    if (distance < 3) return;
    const seconds = Math.max(0.24, distance / (speed * unit));
    const bend = arc * distance * (chance(0.8) ? -1 : 0.6);
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + this.dt / seconds);
      const end = read(to);
      const k = glide(t);
      const mid = { x: (from.x + end.x) / 2, y: (from.y + end.y) / 2 + bend };
      this.goal = {
        x: (1 - k) ** 2 * from.x + 2 * (1 - k) * k * mid.x + k * k * end.x,
        y: (1 - k) ** 2 * from.y + 2 * (1 - k) * k * mid.y + k * k * end.y,
      };
      yield;
    }
  }

  private spot(x: number, y: number): Aim {
    return () => {
      const stage = this.world.stage();
      return {
        x: clamp(stage.x + x * stage.unit, stage.left, stage.right),
        y: Math.max(stage.top, stage.head + y * stage.unit),
      };
    };
  }

  private *hover(seconds: number): Script {
    const { x, unit } = this.world.stage();
    const base = { ...this.goal };
    this.lookAt = x;
    for (let left = seconds; left > 0; ) {
      const beat = between(0.5, 1.3);
      yield* this.wait(beat);
      left -= beat;
      this.goal = { x: base.x + between(-0.13, 0.13) * unit, y: base.y + between(-0.1, 0.1) * unit };
    }
    this.lookAt = null;
  }

  private seat(perch: Perch) {
    const { x, unit } = this.world.stage();
    if (perch === 'top') return x;
    const side = perch === 'left' ? -1 : 1;
    const tops = Array.from({ length: 8 }, (_, i) => x + side * unit * (0.15 + i * 0.025))
      .map((at) => ({ at, y: this.world.surface(at) }))
      .filter((top): top is { at: number; y: number } => top.y !== null);
    if (!tops.length) return x;
    const peak = Math.min(...tops.map((top) => top.y));
    const flat = tops.filter((top) => top.y - peak < 1.5);
    return flat[Math.floor(flat.length / 2)].at;
  }

  private slopeAt(x: number) {
    const { unit } = this.world.stage();
    const before = this.world.surface(x - unit * 0.07);
    const after = this.world.surface(x + unit * 0.07);
    const slope = before === null || after === null ? 0 : Math.atan2(after - before, unit * 0.14) * (180 / Math.PI);
    return clamp(slope * 0.4, -9, 9);
  }

  private *land(perch: Perch): Script {
    const { size } = this.world;
    const { head, unit } = this.world.stage();
    const x = this.seat(perch);
    let ground = this.world.surface(x) ?? head;
    yield* this.fly(() => ({ x, y: ground - size * FEET - unit * 0.24 }), { speed: 1.5 });
    yield* this.wait(0.15);
    ground = this.world.surface(x) ?? ground;
    this.front = true;
    this.wobble = 0;
    yield* this.fly(() => ({ x, y: ground - size * (SEAT + 0.04) }), { speed: 0.9, arc: 0 });
    yield* this.wait(0.12);
    this.touchDown(this.slopeAt(x));
    this.perch = perch;
    this.goal = { x, y: ground - size * SEAT };
  }

  private touchDown(slope = 0) {
    this.slope = slope;
    this.flapping = false;
    this.wobble = 1;
    this.squash = 1;
  }

  private *sit(seconds: number, still = false): Script {
    const { size } = this.world;
    const { unit } = this.world.stage();
    let ground = this.goal.y + size * SEAT;
    let check = SURFACE_CHECK_S;
    let look = between(1.6, 3.5);
    if (still && this.world.calm()) this.mood = 'sleep';
    for (let left = seconds; left > 0; left -= this.dt) {
      check -= this.dt;
      look -= this.dt;
      if (check <= 0) {
        check = SURFACE_CHECK_S;
        const now = this.world.surface(this.goal.x);
        if (now === null || Math.abs(now - ground) > unit * BUMP) break;
        ground = now;
      }
      if (!still && look <= 0) {
        look = between(2, 5);
        this.facing = this.facing === 1 ? -1 : 1;
      }
      this.goal.y += (ground - size * SEAT - this.goal.y) * Math.min(1, this.dt * 12);
      yield;
    }
    yield* this.takeOff();
  }

  private *takeOff(): Script {
    if (this.mood === 'sleep') this.mood = 'happy';
    const { unit } = this.world.stage();
    this.flapping = true;
    this.squash = -0.6;
    yield* this.fly({ x: this.pos.x + between(-0.15, 0.15) * unit, y: this.pos.y - unit * 0.32 }, { speed: 1.6, arc: 0 });
  }

  private *lap(turns: number, speed: number): Script {
    const stage = this.world.stage();
    const wide = Math.min(0.98 * stage.unit, stage.right - stage.x, stage.x - stage.left);
    const deep = 0.24 * stage.unit;
    const middle = stage.head + 0.16 * stage.unit;
    const side = this.pos.x < stage.x ? Math.PI : 0;
    yield* this.fly({ x: stage.x + Math.cos(side) * wide, y: middle }, { speed: speed * 0.8 });
    const direction = side ? -1 : 1;
    this.pull = 190;
    for (let turned = 0; turned < turns * 2 * Math.PI; ) {
      turned += this.dt * speed * 1.5;
      const angle = side - direction * turned;
      const near = Math.sin(angle);
      this.front = near > 0;
      this.near = 1 + near * 0.1;
      this.goal = { x: stage.x + Math.cos(angle) * wide, y: middle + near * deep };
      yield;
    }
    this.front = true;
    this.near = 1;
    this.pull = CRUISE;
  }

  private *passBehind(): Script {
    const { x } = this.world.stage();
    const side = this.pos.x < x ? -1 : 1;
    yield* this.fly(this.spot(side * 0.95, 0.12));
    this.front = false;
    this.near = 0.9;
    yield* this.fly(this.spot(-side * 0.95, 0.05), { speed: 1.5, arc: 0.06 });
    yield* this.wait(0.15);
    this.front = true;
    this.near = 1;
  }

  private *live(): Script {
    if (!this.flapping) yield* this.takeOff();
    if (!this.front) {
      const { x } = this.world.stage();
      yield* this.fly(this.spot(this.pos.x < x ? -0.95 : 0.95, -0.1), { speed: 2.6 });
      this.front = true;
    }
    for (let tour = 0; ; tour += 1) {
      if (this.world.calm()) {
        yield* this.land(oneOf(['left', 'right'] as const));
        yield* this.sit(between(40, 80), true);
        continue;
      }
      const { x } = this.world.stage();
      const side = this.pos.x < x ? -1 : 1;
      yield* this.fly(this.spot(side * between(0.7, 1.05), between(-0.75, 0)), { speed: between(1.1, 1.9) });
      yield* this.hover(between(1.2, 3));
      if (this.clock > this.momentAt && this.world.free?.()) {
        yield* this.stunt(oneOf(['kiss', 'peekaboo', 'loop', 'hop', 'blink'] as const));
        this.momentAt = this.clock + between(50, 100);
        continue;
      }
      const mood = Math.random();
      if ((tour === 0 || mood < 0.5) && !this.world.talking()) {
        yield* this.land(oneOf(['left', 'top', 'right'] as const));
        yield* this.sit(between(6, 13));
      } else if (mood < 0.66) {
        yield* this.passBehind();
      } else if (mood < 0.76) {
        yield* this.lap(1, 2.4);
      } else {
        yield* this.fly(this.spot(-side * between(0.7, 1.05), between(-0.85, -0.5)), { speed: 1.5, arc: 0.12 });
      }
    }
  }

  *arrive(): Script {
    while (!this.world.ready()) yield;
    for (let left = CURTAIN_S; left > 0 && this.world.expected?.(); left -= this.dt) yield;
    this.offstage = false;
    yield* this.lap(1, 2.6);
  }

  private *hide(): Script {
    this.mood = 'gasp';
    const { x, unit, head } = this.world.stage();
    if (!this.flapping) {
      this.flapping = true;
      this.squash = -1;
    }
    this.pull = DASH;
    if (Math.abs(this.pos.y - head) > unit * 1.4) {
      yield* this.fly({ x: this.pos.x - unit * 0.7, y: this.pos.y - unit * 0.5 }, { speed: 6 });
      while (this.frogBusy) yield;
      this.pull = CRUISE;
    } else {
      const side = this.pos.x < x ? -1 : 1;
      if (this.front) yield* this.fly(this.spot(side * 0.8, 0.1), { speed: 7, arc: 0.05 });
      this.front = false;
      yield* this.fly(this.spot(side * 0.16, 0.3), { speed: 5, arc: 0 });
      this.wobble = 0.3;
      this.lookAt = x + side * unit;
      yield* this.wait(0.35);
      yield* this.fly(this.spot(side * 0.52, 0.02), { speed: 1.4, arc: 0 });
      this.lookAt = x;
      while (this.frogBusy) yield;
      this.lookAt = null;
      this.wobble = 1;
    }
    yield* this.wait(0.25);
    this.mood = 'grin';
    yield* this.lap(1, 3.4);
    this.mood = 'happy';
  }

  *cheer(): Script {
    if (!this.flapping) yield* this.takeOff();
    this.mood = 'grin';
    yield* this.lap(1, 3.6);
    this.mood = 'happy';
  }

  *trick(path: TrickPath, done: () => void): Script {
    if (!this.flapping) {
      this.flapping = true;
      this.squash = -1;
    }
    this.front = true;
    this.mood = 'grin';
    this.pull = DASH;
    yield* this.fly(path.at(0), { speed: 4.5, arc: 0.1 });
    yield* this.wait(0.12);
    this.goal = { ...this.pos };
    const slip = { x: this.pos.x - path.at(0).x, y: this.pos.y - path.at(0).y };
    this.onRail = true;
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + this.dt / path.seconds);
      const k = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      const eased = 0.45 * t + 0.55 * k;
      const point = path.at(eased);
      const fade = Math.max(0, 1 - t * 8);
      this.goal = { x: point.x + slip.x * fade, y: point.y + slip.y * fade };
      this.trailing = eased;
      yield;
    }
    this.onRail = false;
    done();
    yield* this.hover(1.4);
    this.mood = 'happy';
  }

  *stunt(name: MomentName): Script {
    if (name === 'wave') yield* this.wave();
    else if (name === 'hop') yield* this.hop();
    else if (name === 'nap') yield* this.nap();
    else {
      if (!this.flapping) yield* this.takeOff();
      yield* this.airborne(name);
    }
    this.mood = 'happy';
  }

  private *airborne(name: Exclude<MomentName, 'wave' | 'hop' | 'nap'>): Script {
    if (name === 'kiss') yield* this.kiss();
    else if (name === 'peekaboo') yield* this.peekaboo();
    else if (name === 'lights') yield* this.lightShow();
    else if (name === 'firework') yield* this.firework();
    else if (name === 'spin') yield* this.spin();
    else if (name === 'blink') yield* this.blink();
    else if (name === 'loop') yield* this.loop();
    else if (name === 'puff') yield* this.puff();
    else if (name === 'plane') yield* this.plane();
    else if (name === 'bonk') yield* this.bonk();
    else if (name === 'drop') yield* this.dropIn();
    else yield* this.visit();
  }

  *perform(name: StuntName, done: () => void): Script {
    yield* this.stunt(name);
    done();
  }

  private *kiss(): Script {
    const { x, unit } = this.world.stage();
    const side = this.pos.x < x ? -1 : 1;
    this.front = true;
    yield* this.fly(this.spot(side * 0.78, 0.02), { speed: 2.4 });
    this.lookAt = x;
    yield* this.wait(0.45);
    this.wobble = 0.2;
    this.mood = 'kiss';
    yield* this.fly(this.spot(side * 0.5, 0.17), { speed: 1.5, arc: 0 });
    this.squash = -0.5;
    this.world.spark?.('heart', { x: x + side * unit * 0.3, y: this.world.stage().head + unit * 0.12 });
    this.world.emote?.('loveShy');
    yield* this.wait(0.32);
    this.wobble = 1;
    this.mood = 'grin';
    yield* this.fly(this.spot(side * 0.86, -0.12), { speed: 1.8 });
    yield* this.hover(1.3);
  }

  private *peekaboo(): Script {
    const side = this.pos.x < this.world.stage().x ? -1 : 1;
    this.mood = 'grin';
    yield* this.fly(this.spot(side * 0.95, 0.1), { speed: 3 });
    this.front = false;
    this.wobble = 0.15;
    const hideout = this.spot(0, 0.32);
    yield* this.fly(hideout, { speed: 2.6, arc: 0 });
    yield* this.wait(0.45);
    for (const peek of [-side, side]) {
      yield* this.fly(this.spot(peek * 0.55, 0.02), { speed: 2.6, arc: 0 });
      this.lookAt = this.pos.x + peek * 40;
      yield* this.wait(0.5);
      this.lookAt = null;
      yield* this.fly(hideout, { speed: 3, arc: 0 });
      yield* this.wait(0.3);
    }
    this.pull = DASH;
    this.squash = -1;
    this.world.emote?.('surprised');
    yield* this.fly(this.spot(0, -0.5), { speed: 5, arc: 0 });
    this.front = true;
    this.waving = true;
    this.world.spark?.('sparks', { ...this.pos });
    yield* this.wait(1.3);
    this.waving = false;
    this.pull = CRUISE;
    this.wobble = 1;
  }

  private *lightShow(): Script {
    this.front = true;
    yield* this.fly(this.spot(0, -0.62), { speed: 2.4 });
    this.mood = 'grin';
    this.world.lights?.(true);
    yield* this.wait(0.5);
    this.world.emote?.('celebrate');
    this.pull = 120;
    const { x } = this.world.stage();
    for (let t = 0; t < 4.6; t += this.dt) {
      const { unit, head, left, right } = this.world.stage();
      const wide = Math.min(0.8 * unit, right - x, x - left);
      this.goal = { x: x + Math.sin(t * 2.73) * wide, y: head - unit * (0.62 - 0.16 * Math.cos(t * 5.46)) };
      yield;
    }
    this.pull = CRUISE;
    this.world.lights?.(false);
    yield* this.hover(0.8);
  }

  private *firework(): Script {
    const side = this.pos.x < this.world.stage().x ? -1 : 1;
    this.front = true;
    yield* this.fly(this.spot(side * 0.85, 0.22), { speed: 2.6 });
    this.mood = 'gasp';
    this.wobble = 0;
    this.goal = { ...this.pos };
    this.shiver = this.world.size * 0.02;
    this.squash = 1;
    yield* this.wait(0.65);
    this.shiver = 0;
    this.squash = -1;
    this.pull = 420;
    yield* this.fly(this.spot(side * 0.3, -0.95), { speed: 5.5, arc: 0.12 });
    yield* this.wait(0.1);
    this.world.spark?.('boom', { ...this.pos });
    this.world.emote?.('tada');
    this.mood = 'grin';
    this.pull = CRUISE;
    this.wobble = 1;
    yield* this.wait(1.1);
    yield* this.fly(this.spot(side * 0.8, -0.2), { speed: 0.8, arc: 0.1 });
  }

  private *spin(): Script {
    const side = this.pos.x < this.world.stage().x ? -1 : 1;
    this.front = true;
    yield* this.fly(this.spot(side * 0.72, -0.42), { speed: 2.4 });
    this.mood = 'grin';
    this.wobble = 0.2;
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + this.dt / 1.7);
      this.roll = 360 * 5 * glide(t) * side;
      yield;
    }
    this.roll = 0;
    this.mood = 'dizzy';
    this.world.emote?.('dizzy');
    const from = { ...this.goal };
    const { unit } = this.world.stage();
    for (let t = 0; t < 2.6; t += this.dt) {
      const fade = 1 - t / 2.6;
      this.roll = Math.sin(t * 5) * 20 * fade;
      this.goal = { x: from.x + Math.sin(t * 2.6) * unit * 0.14, y: from.y + Math.min(1, t / 1.6) * unit * 0.3 };
      yield;
    }
    this.roll = 0;
    this.wobble = 1;
  }

  private *visit(): Script {
    const side = this.pos.x < this.world.stage().x ? -1 : 1;
    this.front = true;
    this.mood = 'happy';
    this.near = GLASS;
    yield* this.fly(this.spot(side * 0.34, -0.5), { speed: 1.5, arc: 0.25 });
    this.wobble = 0.35;
    this.facing = 1;
    for (let knock = 0; knock < 2; knock += 1) {
      this.near = GLASS * 1.12;
      yield* this.wait(0.13);
      this.near = GLASS;
      this.squash = 0.5;
      yield* this.wait(0.17);
    }
    this.mood = 'grin';
    this.waving = true;
    yield* this.wait(1.7);
    this.waving = false;
    this.mood = 'wink';
    yield* this.wait(0.6);
    this.mood = 'happy';
    this.near = 1;
    this.wobble = 1;
    yield* this.fly(this.spot(side * 0.9, -0.4), { speed: 1.7 });
  }

  *open(act: Script | Exclude<OpeningName, 'hi'>, done?: () => void): Script {
    if (typeof act === 'string') yield* this.stunt(act);
    else yield* act;
    this.offstage = false;
    done?.();
  }

  private place(at: Point, depth = 1) {
    this.pos = { ...at };
    this.goal = { ...at };
    this.vel = { x: 0, y: 0 };
    this.depth = depth;
    this.near = depth;
  }

  private crest() {
    const { x, head, unit } = this.world.stage();
    const tops = [-0.3, -0.15, 0, 0.15, 0.3].map((at) => this.world.surface(x + at * unit) ?? head);
    return Math.min(...tops);
  }

  private *slip(): Script {
    if (this.offstage) return;
    const { unit } = this.world.stage();
    const from = { ...this.pos };
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + this.dt / 0.4);
      this.goal = { x: from.x, y: from.y - unit * 1.1 * t * t };
      this.veil = 1 - t;
      yield;
    }
  }

  private *ride(seconds: number, at: (t: number) => Point): Script {
    this.onRail = true;
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + this.dt / seconds);
      this.goal = at(t);
      yield;
    }
    this.onRail = false;
  }

  private *alight(perch: Perch, seconds: number, height = 0.5): Script {
    const { size } = this.world;
    const { head, unit } = this.world.stage();
    const x = this.seat(perch);
    const from = { ...this.pos };
    const spin = from.x < x ? 1 : -1;
    const depth = this.depth;
    yield* this.ride(seconds, (t) => {
      const end = (this.world.surface(x) ?? head) - size * SEAT;
      this.roll = 360 * spin * glide(t);
      this.depth = this.near = depth + (1 - depth) * t;
      return { x: from.x + (x - from.x) * t, y: from.y + (end - from.y) * t - unit * height * 4 * t * (1 - t) };
    });
    this.roll = 0;
    this.front = true;
    this.touchDown(this.slopeAt(x));
    this.perch = perch;
  }

  private *stay(seconds: number): Script {
    const { size } = this.world;
    let ground = this.goal.y + size * SEAT;
    let check = 0;
    for (let left = seconds; left > 0; left -= this.dt) {
      check -= this.dt;
      if (check <= 0) {
        check = SURFACE_CHECK_S / 2;
        ground = this.world.surface(this.goal.x) ?? ground;
      }
      this.goal.y += (ground - size * SEAT - this.goal.y) * Math.min(1, this.dt * 22);
      yield;
    }
  }

  private *greet(seconds = 1.5): Script {
    this.facing = 1;
    this.lookAt = null;
    this.mood = 'grin';
    this.waving = true;
    yield* this.stay(seconds);
    this.waving = false;
    this.mood = 'wink';
    yield* this.stay(0.6);
    this.mood = 'happy';
  }

  private *wave(): Script {
    if (this.flapping) yield* this.land(oneOf(['left', 'right'] as const));
    yield* this.stay(0.25);
    this.squash = 0.5;
    yield* this.greet();
    yield* this.sit(between(4, 7));
  }

  private *hop(): Script {
    if (this.flapping) yield* this.land('top');
    const { unit } = this.world.stage();
    this.mood = 'grin';
    this.squash = 1;
    yield* this.stay(0.2);
    for (const [height, seconds] of [[0.17, 0.3], [0.17, 0.3], [0.5, 0.56]]) {
      const { x } = this.goal;
      let ground = this.goal.y;
      const flip = height > 0.3;
      if (flip) this.world.emote?.('hop');
      for (let t = 0; t < 1; ) {
        t = Math.min(1, t + this.dt / seconds);
        const now = this.world.surface(x);
        if (now !== null) ground += (now - this.world.size * SEAT - ground) * Math.min(1, this.dt * 20);
        this.goal = { x, y: ground - unit * height * 4 * t * (1 - t) };
        if (flip) this.roll = 360 * glide(t);
        yield;
      }
      this.roll = 0;
      this.squash = flip ? 1.3 : 1;
      yield* this.stay(0.09);
    }
    this.mood = 'wink';
    yield* this.stay(0.8);
    this.mood = 'happy';
    yield* this.sit(between(4, 7));
  }

  private *nap(): Script {
    if (this.offstage) {
      this.veil = 0;
      this.place({ x: this.world.stage().x, y: this.world.stage().head });
      const x = this.seat('right');
      const ground = this.world.surface(x) ?? this.world.stage().head;
      this.place({ x, y: ground - this.world.size * SEAT });
      this.touchDown(this.slopeAt(x));
      this.squash = 0;
      this.perch = 'right';
    } else if (this.flapping) yield* this.land(oneOf(['left', 'right'] as const));
    this.mood = 'sleep';
    for (let i = 0; i < 2; i += 1) {
      for (let left = 0.35; left > 0; left -= this.dt) {
        this.veil = Math.min(1, this.veil + this.dt / 0.3);
        yield;
      }
      this.world.spark?.('zzz', { x: this.pos.x + this.world.size * 0.3, y: this.pos.y - this.world.size * 0.45 });
      yield* this.stay(0.85);
    }
    const { unit } = this.world.stage();
    const from = { ...this.goal };
    this.mood = 'gasp';
    this.squash = -1.4;
    this.world.emote?.('surprised');
    this.flapping = true;
    yield* this.ride(0.5, (t) => ({ x: from.x + Math.sin(t * 40) * unit * 0.02, y: from.y - unit * 0.42 * Math.sin((t * Math.PI) / 2) }));
    this.goal = { ...this.pos };
    this.wobble = 0.3;
    for (const glance of [1, -1]) {
      this.lookAt = this.pos.x + glance * unit;
      yield* this.wait(0.24);
    }
    this.lookAt = null;
    this.facing = 1;
    this.mood = 'grin';
    this.waving = true;
    yield* this.wait(1.4);
    this.waving = false;
    this.wobble = 1;
  }

  private *blink(): Script {
    const { x } = this.world.stage();
    const side = this.pos.x < x ? -1 : 1;
    this.front = true;
    yield* this.fly(this.spot(side * 0.72, -0.4), { speed: 2.4 });
    this.wobble = 0.3;
    this.world.dim?.(true);
    this.mood = 'grin';
    yield* this.wait(0.3);
    for (const seconds of [0.28, 0.28, 0.8]) {
      this.squash = -0.5;
      for (let t = 0; t < 1; ) {
        t = Math.min(1, t + this.dt / seconds);
        this.bright = Math.sin(Math.PI * t) ** 0.6;
        yield;
      }
      this.bright = 0;
      yield* this.wait(0.12);
    }
    this.world.dim?.(false);
    this.world.emote?.('love');
    this.mood = 'wink';
    yield* this.wait(0.8);
    this.wobble = 1;
  }

  private *loop(): Script {
    const { x, unit } = this.world.stage();
    const side = this.pos.x < x ? -1 : 1;
    this.front = true;
    this.mood = 'grin';
    yield* this.fly(this.spot(side * 0.5, -0.12), { speed: 2.8 });
    const from = { ...this.pos };
    const radius = unit * 0.3;
    yield* this.ride(1.35, (t) => {
      const angle = 2 * 2 * Math.PI * glide(t);
      this.roll = -side * ((angle * 180) / Math.PI);
      return { x: from.x - side * radius * Math.sin(angle), y: from.y - radius * (1 - Math.cos(angle)) };
    });
    this.roll = 0;
    this.goal = { ...this.pos };
    this.world.spark?.('sparks', { ...this.pos });
    this.waving = true;
    yield* this.wait(0.9);
    this.waving = false;
  }

  private *puff(): Script {
    yield* this.slip();
    const { x, unit, head, top } = this.world.stage();
    const side = oneOf([-1, 1] as const);
    const start = top - unit * 0.1;
    const end = Math.min(head - unit * 0.62, this.crest() - unit * 0.42);
    this.place({ x: x + side * unit * 0.5, y: start }, 1.3);
    this.front = true;
    this.prop = 'puff';
    this.flipped = false;
    this.flapping = false;
    this.slope = 0;
    this.lean = 0;
    yield* this.ride(3.6, (t) => {
      const sway = t * Math.PI * 3;
      this.veil = Math.min(1, t * 9);
      this.roll = Math.sin(sway) * 13 * side;
      this.depth = this.near = 1.3 - 0.2 * t;
      this.mood = t > 0.55 ? 'grin' : 'happy';
      return { x: x + side * unit * (0.5 * Math.cos(sway) * (1 - t * 0.55)), y: start + (end - start) * (1 - (1 - t) ** 1.7) };
    });
    this.world.spark?.('puff', { ...this.pos });
    this.prop = null;
    this.world.emote?.('love');
    yield* this.alight(side > 0 ? 'left' : 'right', 0.6, 0.2);
    yield* this.stay(0.3);
    yield* this.greet(1.1);
    yield* this.sit(between(4, 7));
  }

  private *plane(): Script {
    yield* this.slip();
    const { x, unit, head, left, right } = this.world.stage();
    const reach = Math.min(Math.max(right - x, x - left) + unit * 0.75, unit * 3.4);
    const pass = (way: 1 | -1, height: number, depth: number, seconds: number, far = 1) => {
      this.flipped = way < 0;
      this.depth = this.near = depth;
      const span = reach + unit * depth * 0.4;
      return this.ride(seconds, (t) => {
        this.veil = Math.min(1, t * 10, far === 1 ? (1 - t) * 10 : 1);
        this.roll = Math.cos(t * Math.PI * 2.4) * 7 * way;
        return { x: x + way * span * (-1 + (1 + far) * t), y: head + unit * (height + Math.sin(t * Math.PI * 2.4) * 0.13) };
      });
    };
    this.flapping = false;
    this.slope = 0;
    this.lean = 0;
    this.prop = 'plane';
    this.front = false;
    this.veil = 0;
    this.place({ x: x - reach - unit, y: head - unit * 0.6 }, 0.6);
    yield* pass(1, -0.6, 0.6, 1.7);
    this.front = true;
    this.mood = 'grin';
    this.waving = true;
    yield* pass(-1, -0.35, 1.9, 1.6);
    this.waving = false;
    yield* pass(1, -0.65, 1, 1.1, -0.35);
    this.veil = 1;
    this.world.spark?.('plane', { ...this.pos });
    this.prop = null;
    this.world.emote?.('surprised');
    yield* this.alight('left', 0.7);
    yield* this.stay(0.2);
    yield* this.greet(1);
    yield* this.sit(between(4, 7));
  }

  private *bonk(): Script {
    yield* this.slip();
    const { x, unit, head } = this.world.stage();
    const side = oneOf([-1, 1] as const);
    const from = { x: x + side * unit * 0.95, y: head - unit * 0.95 };
    const glass = { x, y: head - unit * 0.42 };
    this.front = true;
    this.mood = 'grin';
    this.place(from, 0.12);
    yield* this.ride(1.25, (t) => {
      const rush = t ** 3;
      this.veil = Math.min(1, t * 6);
      this.depth = this.near = 0.12 + 2.5 * rush;
      if (t > 0.8) this.mood = 'gasp';
      return {
        x: from.x + (glass.x - from.x) * rush + Math.sin(t * 15) * unit * 0.1 * (1 - rush),
        y: from.y + (glass.y - from.y) * rush,
      };
    });
    this.world.spark?.('sparks', { ...glass });
    this.world.emote?.('surprised');
    this.mood = 'dizzy';
    this.flapping = false;
    this.slope = 0;
    for (let left = 0.4; left > 0; left -= this.dt) {
      this.squash = 1.9;
      yield;
    }
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + this.dt / 1.1);
      this.squash = 1.9 - 1.2 * t;
      this.roll = Math.sin(t * 9) * 5;
      this.goal = { x: glass.x, y: glass.y + unit * 0.55 * t * t };
      yield;
    }
    this.flapping = true;
    this.near = 1;
    const low = { ...this.pos };
    for (let t = 0; t < 1; ) {
      t = Math.min(1, t + this.dt / 1.1);
      this.roll = Math.sin(t * 16) * 16 * (1 - t);
      this.goal = { x: low.x + side * unit * 0.8 * glide(t), y: low.y + (head - unit * 0.3 - low.y) * glide(t) };
      yield;
    }
    this.roll = 0;
    this.lookAt = null;
    this.facing = 1;
    this.mood = 'grin';
    this.waving = true;
    yield* this.wait(1.2);
    this.waving = false;
  }

  private *dropIn(): Script {
    yield* this.slip();
    const { x, unit, head, top } = this.world.stage();
    const side = oneOf([-1, 1] as const);
    const spot = { x: x + side * unit * 0.35, y: Math.max(top + unit * 0.3, head - unit * 0.95) };
    const above = top - unit * 1.6;
    this.front = true;
    this.place({ x: spot.x, y: above }, 1.8);
    this.roll = 180;
    this.facing = 1;
    this.mood = 'happy';
    yield* this.ride(0.75, (t) => {
      const bounce = 1 - Math.exp(-8 * t) * Math.cos(t * 8);
      this.veil = Math.min(1, t * 8);
      return { x: spot.x, y: above + (spot.y - above) * bounce };
    });
    this.goal = { ...spot };
    this.wobble = 0.25;
    yield* this.wait(0.35);
    this.mood = 'grin';
    this.squash = -0.6;
    this.waving = true;
    this.world.emote?.('surprised');
    yield* this.wait(1.4);
    this.waving = false;
    this.wobble = 1;
    const from = { ...this.pos };
    const rest = { x: x + side * unit * 0.8, y: head - unit * 0.3 };
    yield* this.ride(0.7, (t) => {
      this.roll = 180 + 180 * glide(t);
      this.depth = this.near = 1.8 - 0.8 * glide(t);
      return { x: from.x + (rest.x - from.x) * glide(t), y: from.y + (rest.y - from.y) * glide(t) - unit * 0.2 * Math.sin(Math.PI * t) };
    });
    this.roll = 0;
    this.goal = { ...this.pos };
    this.mood = 'wink';
    yield* this.wait(0.7);
  }

  *come(to: Point): Script {
    if (!this.flapping) yield* this.takeOff();
    this.front = true;
    this.mood = 'grin';
    yield* this.fly({ x: to.x, y: to.y - this.world.size * 0.35 }, { speed: 2.8 });
    yield* this.hover(1.8);
    this.mood = 'happy';
  }

  *spook(act: { open: () => void; spare: () => void }): Script {
    if (!this.flapping) yield* this.takeOff();
    const { x, unit } = this.world.stage();
    yield* this.fly(this.spot(0.95, -0.3));
    yield* this.hover(0.8);
    yield* this.fly(this.spot(0.46, 0.08), { speed: 0.75, arc: 0.1 });
    this.lookAt = x;
    act.open();
    this.mood = 'gasp';
    yield* this.wait(0.2);
    this.wobble = 0;
    this.shiver = this.world.size * 0.012;
    this.goal = { ...this.pos };
    yield* this.wait(1.25);
    act.spare();
    this.shiver = 0;
    this.wobble = 1;
    this.pull = DASH;
    yield* this.fly(this.spot(1.05, -0.35), { speed: 6 });
    this.pull = CRUISE;
    for (const glance of [2, -2, 2, -2]) {
      this.lookAt = x + glance * unit;
      yield* this.wait(0.16);
    }
    this.lookAt = x;
    yield* this.wait(0.8);
    this.lookAt = null;
    this.mood = 'happy';
    yield* this.land('right');
    yield* this.sit(7, true);
  }

  *point(stops: Array<() => Point>, act: { chosen: () => void; back: () => void }): Script {
    if (!this.flapping) yield* this.takeOff();
    this.front = true;
    const last = stops.length - 1;
    for (const [i, stop] of stops.entries()) {
      const above = () => {
        const at = stop();
        return { x: at.x, y: at.y - this.world.size * (FEET + 0.35) };
      };
      yield* this.fly(above, { speed: i ? 2.6 : 3.4, arc: i ? 0.35 : 0.12 });
      if (i < last) yield* this.wait(0.34);
    }
    const perch = () => {
      const at = stops[last]();
      return { x: at.x, y: at.y - this.world.size * SEAT };
    };
    this.wobble = 0;
    yield* this.fly(perch, { speed: 1.4, arc: 0 });
    yield* this.wait(0.1);
    this.touchDown();
    this.facing = -1;
    act.chosen();
    for (let left = 7; left > 0; left -= this.dt) {
      this.goal = perch();
      yield;
    }
    act.back();
    yield* this.takeOff();
    yield* this.fly(this.spot(0.95, -0.4), { speed: 3 });
  }
}
