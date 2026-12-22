import { impactBoing, impactSquash, lightSide, retractEase, tongueShape, type Pt } from '@/lib/tongueMotion';
import { drawFly, type FlyArt } from './hopPainter';

export type Tongue = { x: number; y: number; age: number; gold: boolean; points: number; stage: 0 | 1 | 2 | 3 };

export const OUT = 60;
export const GRAB = 60;
export const BACK = 150;
export const GULP = 120;
export const HOME = OUT + GRAB + BACK;
export const SHUT_AT = .7;

const FINE = .6;
const LIP = { half: 3.6, corner: -1.4, bottom: 1 };
const FLY = { normal: 33, gold: 38 };
const GRIP = 6;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

function pose(age: number) {
  if (age < OUT) {
    const u = age / OUT;
    return { reach: 1 - (1 - u) ** 2.4, stretch: (1 - u) ** .8, plump: 0, bulge: 0, push: 0, back: 0, gulp: 0 };
  }
  const since = age - OUT;
  const back = clamp((since - GRAB) / BACK);
  return {
    reach: 1 - retractEase(back),
    stretch: .7 * Math.sin(Math.PI * back) * (1 - back),
    plump: back * back,
    bulge: since < GRAB + 60 ? Math.sin(Math.PI * since / (GRAB + 60)) : 0,
    push: since < GRAB ? 6 * Math.sin(Math.PI * since / GRAB) : 0,
    back,
    gulp: clamp((age - HOME) / GULP),
  };
}

function lipPath(mouth: Pt, fit: number) {
  const path = new Path2D();
  const half = LIP.half * fit;
  const corner = mouth.y + LIP.corner * fit, bottom = mouth.y + LIP.bottom * fit, left = mouth.x - half, right = mouth.x + half;
  path.moveTo(-400, -600);
  path.lineTo(400, -600);
  path.lineTo(400, corner);
  path.lineTo(right, corner);
  path.quadraticCurveTo(mouth.x + half * .55, bottom, mouth.x, bottom);
  path.quadraticCurveTo(mouth.x - half * .55, bottom, left, corner);
  path.lineTo(-400, corner);
  path.closePath();
  return path;
}

export function drawTongue(ctx: CanvasRenderingContext2D, art: FlyArt, tongue: Tongue, mouth: Pt, target: Pt, fit = 1) {
  const fine = FINE * fit;
  const { reach, stretch, plump, bulge, push, back, gulp } = pose(tongue.age);
  const since = tongue.age - OUT;
  const size = tongue.gold ? FLY.gold : FLY.normal;
  const dx = target.x - mouth.x, dy = target.y - mouth.y;
  const far = Math.hypot(dx, dy) || 1;
  const whip = back > 0 ? Math.sin(back * Math.PI * 2.4) * (1 - back) * 9 : 0;
  const bend = (dx > 0 ? -1 : 1) * (far * .16 - whip);
  const control = {
    x: (mouth.x + target.x) / 2 - dy / far * bend,
    y: (mouth.y + target.y) / 2 + dx / far * bend,
  };
  const aim = Math.hypot(target.x - control.x, target.y - control.y) || 1;
  const contact = {
    x: target.x - (target.x - control.x) / aim * GRIP,
    y: target.y - (target.y - control.y) / aim * GRIP,
  };
  const inner = (point: Pt) => ({ x: point.x / fine, y: point.y / fine });
  const root = inner(mouth), end = inner(contact);
  const shape = tongueShape(root, inner(control), end, reach, {
    width: 7.4, bulge, push, stretch, plump, arc: since > 0 ? 1 + impactBoing(since) * 2 : 1, side: lightSide(root, end),
  });

  if (since < 0) {
    const scare = Math.max(0, tongue.age / OUT);
    drawFly(ctx, art, target.x, target.y, size * (1 + .14 * scare), tongue.age * 3, tongue.gold, Math.sin(tongue.age / 7) * .22 * scare);
  }
  if (gulp < 1 && shape.body) {
    const body = new Path2D(shape.body);
    ctx.save();
    ctx.globalAlpha = clamp((SHUT_AT - gulp) / .15);
    ctx.scale(fine, fine);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = '#7d1535';
    ctx.stroke(body);
    ctx.fillStyle = '#ff6683';
    ctx.fill(body);
    const shade = ctx.createRadialGradient(root.x, root.y, 0, root.x, root.y, 13);
    shade.addColorStop(0, 'rgba(125,21,53,.75)');
    shade.addColorStop(1, 'rgba(125,21,53,0)');
    ctx.fillStyle = shade;
    ctx.fill(body);
    if (shape.gloss) {
      ctx.lineCap = 'round';
      ctx.lineWidth = shape.glossWidth;
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.stroke(new Path2D(shape.gloss));
    }
    ctx.restore();
  }
  if (since < 0 || gulp >= SHUT_AT + .1) return;

  const squash = impactSquash(since) + (back > 0 ? -.55 * Math.sin(Math.PI * clamp(back / .7)) : 0);
  const near = smooth(clamp((back - .4) / .6));
  const small = 1 - (1 - .36 * fit) * near - .1 * gulp;
  const heading = Math.atan2(shape.dir.y, shape.dir.x);
  const hang = GRIP * small * (1 - near);
  ctx.save();
  if (gulp > 0) ctx.clip(lipPath(mouth, fit));
  ctx.globalAlpha = clamp((SHUT_AT + .1 - gulp) / .2);
  ctx.translate(shape.tip.x * fine + shape.dir.x * hang, shape.tip.y * fine + shape.dir.y * hang + 6 * gulp * gulp);
  ctx.rotate(heading + Math.sin(back * Math.PI * 2) * .3 * (1 - back));
  ctx.scale((1 - .26 * squash) * small, (1 + .2 * squash) * small);
  ctx.rotate(-heading);
  drawFly(ctx, art, 0, 0, size, back * 260, tongue.gold);
  ctx.restore();
}
