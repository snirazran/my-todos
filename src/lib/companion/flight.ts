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
export type CompanionMood = 'happy' | 'grin' | 'gasp' | 'sleep';
export type TrickPath = { seconds: number; at: (progress: number) => Point };

type Aim = Point | (() => Point);
type Script = Generator<void, void, void>;

export interface CompanionWorld {
  size: number;
  stage: () => Stage;
  surface: (x: number) => number | null;
  calm: () => boolean;
  talking: () => boolean;
  ready: () => boolean;
}

const FEET = 0.35;
const CRUISE = 46;
const DASH = 210;
const BUMP = 0.1;
const SURFACE_CHECK_S = 0.12;
const MAX_STEP_S = 1 / 40;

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
  depth = 1;
  trailing = -1;
  mood: CompanionMood = 'happy';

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
    this.depth = 1;
    this.mood = 'happy';
    this.script = script;
  }

  settle() {
    const { x, head } = this.world.stage();
    const at = this.world.surface(x) ?? head;
    this.pos = { x, y: at - this.world.size * FEET };
    this.goal = { ...this.pos };
    this.vel = { x: 0, y: 0 };
    this.flapping = false;
    this.front = true;
    this.facing = 1;
    this.turn = 1;
    this.tilt = 0;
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
    if (this.lookAt !== null) this.facing = this.lookAt > this.pos.x ? -1 : 1;
    else if (Math.abs(speed) > 0.7) this.facing = speed > 0 ? -1 : 1;
    this.turn += (this.facing - this.turn) * Math.min(1, dt * 14);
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

  private *land(x: number): Script {
    const { size } = this.world;
    const spot = () => {
      const stage = this.world.stage();
      return stage.x + x * stage.unit;
    };
    const { head, unit } = this.world.stage();
    let ground = this.world.surface(spot()) ?? head;
    yield* this.fly(() => ({ x: spot(), y: ground - size * FEET - unit * 0.24 }), { speed: 1.5 });
    yield* this.wait(0.15);
    ground = this.world.surface(spot()) ?? ground;
    this.wobble = 0;
    yield* this.fly(() => ({ x: spot(), y: ground - size * FEET }), { speed: 0.9, arc: 0 });
    yield* this.wait(0.12);
    this.touchDown();
  }

  private touchDown() {
    this.flapping = false;
    this.wobble = 1;
    this.squash = 1;
  }

  private *sit(seconds: number, still = false): Script {
    const { size } = this.world;
    const { unit } = this.world.stage();
    let ground = this.goal.y + size * FEET;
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
      this.goal.y += (ground - size * FEET - this.goal.y) * Math.min(1, this.dt * 12);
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
      this.depth = 1 + near * 0.1;
      this.goal = { x: stage.x + Math.cos(angle) * wide, y: middle + near * deep };
      yield;
    }
    this.front = true;
    this.depth = 1;
    this.pull = CRUISE;
  }

  private *passBehind(): Script {
    const { x } = this.world.stage();
    const side = this.pos.x < x ? -1 : 1;
    yield* this.fly(this.spot(side * 0.95, 0.12));
    this.front = false;
    this.depth = 0.9;
    yield* this.fly(this.spot(-side * 0.95, 0.05), { speed: 1.5, arc: 0.06 });
    yield* this.wait(0.15);
    this.front = true;
    this.depth = 1;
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
        yield* this.land(oneOf([-0.26, 0.26]));
        yield* this.sit(between(40, 80), true);
        continue;
      }
      const { x } = this.world.stage();
      const side = this.pos.x < x ? -1 : 1;
      yield* this.fly(this.spot(side * between(0.7, 1.05), between(-0.75, 0)), { speed: between(1.1, 1.9) });
      yield* this.hover(between(1.2, 3));
      const mood = Math.random();
      if (tour === 0 || mood < 0.42) {
        yield* this.land(this.world.talking() ? oneOf([-0.44, 0.44]) : oneOf([-0.28, 0, 0.28, -0.44, 0.44]));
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
    yield* this.land(0.44);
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
      return { x: at.x, y: at.y - this.world.size * FEET };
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
