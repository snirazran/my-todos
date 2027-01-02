import { drawBeams, drawGuide, drawTear, GUIDE_SECONDS, guideReach } from '@/components/ui/packs/packFx';
import { playPackLand, playPackRise, playPackSnap, playPackTear } from '@/lib/catchSounds';
import { hapticImpact, hapticTick } from '@/lib/haptics';
import { createPackPainter, loadPackImages, placePackPoint, stripRest, tearPoint, type PackPainter, type PackPose, type StripPose, type TearSide } from '@/lib/packs/packRenderer';
import { PACK_RATIO, PACK_TEAR, PACK_TIERS, type PackTier } from '@/lib/packs/tiers';
import { clamp, follow, lerp, RAD, shockwave, smooth, swing } from '../worlds/motion';
import type { Touch } from '../worlds/World';
import { leaving, type Show } from './show';

const TIER: PackTier = 'amazing';
const FALL = 0.42;
const READY = 1.15;
const AUTO = 3.4;
const PATIENCE = 2.5;

export type PackMouth = { x: number; y: number; opened: number };

export class StoryPack {
  private painter: PackPainter | null = null;
  private alive = true;
  private failed = false;
  private size = { w: 0, h: 0 };
  private tear = 0;
  private aim = 0;
  private grain = 0;
  private crinkle = 0;
  private side: TearSide = 1;
  private hold: { x: number } | null = null;
  private auto = false;
  private began = -1;
  private opened = 0;
  private strip = { x: 0, y: 0 };
  private unit = 1;

  constructor(private canvas: () => HTMLCanvasElement | null) {}

  load() {
    void loadPackImages(TIER).then((art) => {
      const canvas = this.canvas();
      if (!this.alive || !canvas) return;
      this.painter = createPackPainter(canvas, art);
      this.size = { w: 0, h: 0 };
    }).catch(() => { this.failed = true; });
  }

  reset() {
    this.tear = this.aim = this.grain = this.crinkle = this.opened = 0;
    this.began = -1;
    this.side = 1;
    this.hold = null;
    this.auto = false;
  }

  hide() {
    this.painter?.paint({ pack: null, strip: null, holo: { shine: 0, strength: 0 } });
    if (this.canvas()) this.canvas()!.style.visibility = 'hidden';
  }

  stop() {
    this.alive = false;
    this.painter?.dispose();
    this.painter = null;
    const canvas = this.canvas();
    if (canvas) canvas.width = canvas.height = 0;
  }

  down({ x }: Touch) {
    if (!this.opened) this.hold = { x };
  }

  move({ x }: Touch) {
    if (!this.hold || this.auto || this.opened) return;
    const travel = x - this.hold.x;
    if (Math.abs(travel) < 8) return;
    if (this.tear < 0.03) this.side = travel > 0 ? 1 : -1;
    this.aim = clamp((travel * this.side) / (150 * this.unit));
  }

  up(_: Touch, tapped: boolean) {
    if (!this.hold) return;
    this.hold = null;
    if (tapped || this.aim > 0.4) this.auto = true;
    else this.aim = 0;
  }

  frame(play: Show, { x, y, wide, unit, kicks, fold, heat, tint }: {
    x: number; y: number; wide: number; unit: number; kicks: number[]; fold: number; heat: number; tint: string;
  }): PackMouth {
    const { stage, dt, clock, t } = play;
    const { front } = stage;
    const { deep } = play;
    this.unit = unit;
    const { painter } = this;
    if (play.still) return { x, y, opened: -99 };
    if (painter && (this.size.w !== stage.width || this.size.h !== stage.height)) {
      this.size = { w: stage.width, h: stage.height };
      painter.resize(stage.width, stage.height);
    }
    if (this.began < 0) {
      if (!painter && !this.failed && t < PATIENCE) return { x, y, opened: 0 };
      this.began = t;
      if (!painter) this.opened = t + 0.01;
    }
    const age = t - this.began;
    const tall = wide * PACK_RATIO;
    const pose: PackPose = { x, y, width: wide * leaving(play), tilt: 0.6 * Math.sin(clock * 1.7), rotate: 0, scaleX: 1, scaleY: 1, squeeze: 0, crumple: 0, alpha: 1 };
    let line = 0;
    let guide = 0;

    if (age < FALL) {
      const k = age / FALL;
      pose.y = lerp(-tall, y, k * k);
      pose.scaleX = lerp(1, 0.9, Math.min(1, k * 3));
      pose.scaleY = lerp(1, 1.13, Math.min(1, k * 3));
    } else {
      const since = age - FALL;
      play.at('packland', this.began + FALL, () => { hapticImpact(); playPackLand(); });
      const v = 0.17 * swing(since + 0.06, 6, 15);
      const settle = lerp(1, 0, clamp(since / 0.09));
      pose.scaleX = 1 + v - 0.1 * settle;
      pose.scaleY = 1 - v + 0.13 * settle;
      pose.y += (tall * v) / 2 - 16 * unit * Math.abs(swing(since, 5, 11));
      pose.rotate = -5 * RAD * swing(since, 3.5, 9);
      shockwave(deep, x, y + tall * 0.42, 330 * unit, since, 0.6, '#ffe9a0');
      play.at('packready', this.began + READY, () => { if (!this.auto && !this.hold) play.cue.hint('Swipe to rip!'); });
    }

    if (!this.opened && age > READY) {
      pose.y += 5 * unit * Math.sin(clock * 2.6) * (1 - clamp(this.tear * 8));
      const pulled = this.auto || this.aim > 0;
      if (this.auto) this.aim = Math.min(1, this.aim + dt / 0.42);
      if (!pulled && this.tear < 0.02 && !this.hold) {
        const cycle = (age - READY) % (GUIDE_SECONDS + 0.5);
        if (cycle < GUIDE_SECONDS) guide = Math.max(0.001, cycle);
        if (age > AUTO) this.auto = true;
      }
      const before = this.tear;
      this.tear += (this.aim - this.tear) * follow(this.aim ? 28 : 14, dt);
      const gain = Math.max(0, this.tear - before);
      this.crinkle += (clamp(gain / Math.max(dt, 0.001) / 2.2) - this.crinkle) * follow(14, dt);
      const pull = Math.sin(clamp(this.tear) * Math.PI);
      pose.tilt *= 1 - clamp(this.tear * 6);
      pose.rotate += this.side * 4 * RAD * pull;
      pose.crumple = 0.08 * this.crinkle + 0.03 * pull;
      line = clamp(this.tear * 6);
      const tip = placePackPoint(pose, tearPoint(this.tear, this.side), PACK_TEAR);
      if (gain > 0.0005 && Math.random() < gain * 70) play.sparks.flakes(tip.x, tip.y, 1, TIER, unit, this.side);
      if (this.tear < this.grain - 0.1) this.grain = this.tear;
      if (this.tear - this.grain > 0.055) {
        if (!this.grain) play.cue.hint(null);
        this.grain = this.tear;
        hapticTick();
        playPackTear(this.tear);
      }
      if (this.tear > 0.94) {
        this.tear = 1;
        this.opened = t;
        this.strip = stripRest(pose, 1, this.side);
        play.sparks.flakes(tip.x, tip.y, 18, TIER, unit, this.side);
        play.cue.hint(null);
        hapticImpact();
        playPackSnap();
      }
    }

    let ribbon: StripPose | null = { tear: this.tear, side: this.side, flying: null };
    let beam = 0;
    if (this.opened && painter) {
      const since = t - this.opened;
      play.at('packrise', this.opened + 0.14, playPackRise);
      const recoil = 0.12 * swing(since, 6, 17);
      pose.scaleY *= 1 + recoil;
      pose.scaleX /= 1 + recoil;
      pose.tilt *= clamp((since - 0.5) / 0.6);
      beam = clamp((since - 0.05) / 0.35) * (0.85 + 0.15 * Math.sin(clock * 7));
      line = 1 - clamp(since / 0.35);
      ribbon = since < 1 ? {
        tear: 1, side: this.side,
        flying: {
          x: this.strip.x + this.side * 260 * unit * since, y: this.strip.y - 350 * unit * since + 375 * unit * since * since,
          rotate: this.side * 200 * RAD * since, flip: Math.cos(9 * since), alpha: 1 - clamp((since - 0.7) / 0.3),
        },
      } : null;
      pose.squeeze = heat * heat;
      pose.scaleX *= 1 - 0.07 * heat * heat;
      pose.scaleY *= 1 + 0.04 * heat * heat;
      pose.rotate += Math.sin(clock * 60) * 5 * RAD * heat * heat;
      if (heat > 0 && Math.random() < dt * 60 * (0.4 + heat)) {
        const edge = placePackPoint(pose, Math.random() < 0.5 ? -0.05 - Math.random() * 0.12 : 1.05 + Math.random() * 0.12, 0.1 + Math.random() * 0.8);
        play.sparks.sparks(edge.x, edge.y, unit);
      }
      for (const kick of kicks) {
        pose.scaleX *= 1 + 0.12 * swing(kick, 7, 18);
        pose.scaleY *= 1 - 0.16 * swing(kick, 7, 18);
        pose.y += 26 * unit * swing(kick, 6, 14);
      }
      if (fold > 0) {
        const press = smooth(clamp((fold - 0.12) / 0.38));
        const fall = Math.max(0, fold - 0.16);
        pose.crumple = press * 0.95;
        pose.scaleX *= lerp(1, 0.6, press);
        pose.scaleY *= lerp(1, 0.6, press);
        pose.y += 620 * unit * fall * fall;
        pose.rotate += 150 * RAD * clamp((fold - 0.3) / 1.2) ** 1.8;
        beam *= 1 - clamp(fold / 0.28);
      }
    }
    const mouth = placePackPoint(pose, 0.5, PACK_TEAR);
    const shown = !!painter && play.out < 1 && pose.y - tall < stage.height;
    if (beam > 0) {
      drawBeams(deep, { x: mouth.x, y: mouth.y, width: wide, reach: 190 * unit * (1 + heat * 0.4), power: beam * (1 + heat * 1.1) * leaving(play), tint, time: clock });
    }
    const canvas = this.canvas();
    if (canvas) canvas.style.visibility = shown ? 'visible' : 'hidden';
    painter?.paint({ pack: shown ? pose : null, strip: shown ? ribbon : null, holo: { shine: pose.tilt, strength: PACK_TIERS[TIER].holo } });
    if (shown && line > 0 && this.tear > 0.01) {
      drawTear(front, Array.from({ length: 14 }, (_, i) => placePackPoint(pose, tearPoint((this.tear * i) / 13, this.side), PACK_TEAR)), line, unit);
    }
    if (shown && guide && !play.out) drawGuide(front, { at: (along, above) => placePackPoint(pose, tearPoint(lerp(-0.04, 1.04, along), 1), PACK_TEAR, above), tier: TIER, time: guide, unit });
    return { x: mouth.x, y: mouth.y, opened: this.opened };
  }
}
