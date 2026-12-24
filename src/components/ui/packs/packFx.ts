import { PACK_PALETTE, type PackTier } from '@/lib/packs/tiers';

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  size: number;
  spin: number;
  turn: number;
  color: string;
  age: number;
  life: number;
  hold: number;
  star: boolean;
};

const STAR = 0.17;

export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, turn = 0) {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const point = (px: number, py: number): [number, number] => [x + px * cos - py * sin, y + px * sin + py * cos];
  const inner = size * STAR;
  ctx.beginPath();
  ctx.moveTo(...point(0, -size));
  ctx.quadraticCurveTo(...point(inner * 0.35, -inner * 0.35), ...point(size, 0));
  ctx.quadraticCurveTo(...point(inner * 0.35, inner * 0.35), ...point(0, size));
  ctx.quadraticCurveTo(...point(-inner * 0.35, inner * 0.35), ...point(-size, 0));
  ctx.quadraticCurveTo(...point(-inner * 0.35, -inner * 0.35), ...point(0, -size));
  ctx.fill();
}

export class PackParticles {
  private list: Particle[] = [];

  get busy() {
    return this.list.length > 0;
  }

  flakes(x: number, y: number, count: number, tier: PackTier, unit: number) {
    const colors = PACK_PALETTE[tier];
    for (let i = 0; i < count; i += 1) {
      this.list.push({
        x, y,
        vx: (Math.random() * 150 - 40) * unit,
        vy: (-60 - Math.random() * 190) * unit,
        drag: 1.4,
        gravity: 620 * unit,
        size: (1.6 + Math.random() * 2.6) * unit,
        spin: Math.random() * 14 - 7,
        turn: Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        age: 0,
        life: 0.55 + Math.random() * 0.35,
        hold: 0.5,
        star: false,
      });
    }
  }

  sparks(x: number, y: number, unit: number) {
    this.list.push({
      x, y,
      vx: (Math.random() * 60 - 30) * unit,
      vy: (-40 - Math.random() * 90) * unit,
      drag: 0.8,
      gravity: 0,
      size: (3.5 + Math.random() * 5) * unit,
      spin: Math.random() * 4 - 2,
      turn: Math.random(),
      color: Math.random() < 0.7 ? '#FFD75E' : '#FFF6D0',
      age: 0,
      life: 0.45 + Math.random() * 0.35,
      hold: 0.3,
      star: true,
    });
  }

  confetti(x: number, y: number, tints: string[], unit: number) {
    const colors = ['#FFD44A', '#FFFFFF', '#FFE58F', ...tints, ...tints];
    for (let i = 0; i < 44; i += 1) {
      const angle = (i / 44) * Math.PI * 2 + Math.random() * 0.3;
      const speed = (330 + Math.random() * 470) * unit;
      this.list.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90 * unit,
        drag: 2.3,
        gravity: 330 * unit,
        size: (4.5 + Math.random() * 7.5) * unit,
        spin: Math.random() * 0.5 - 0.25,
        turn: Math.random() * 0.3 - 0.15,
        color: colors[i % colors.length],
        age: 0,
        life: 1.05 + Math.random() * 0.4,
        hold: 0.55,
        star: true,
      });
    }
  }

  step(ctx: CanvasRenderingContext2D, dt: number) {
    this.list = this.list.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) return false;
      const slow = Math.exp(-p.drag * dt);
      p.vx *= slow;
      p.vy = p.vy * slow + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
      const k = p.age / p.life;
      ctx.globalAlpha = k < p.hold ? 1 : 1 - (k - p.hold) / (1 - p.hold);
      ctx.fillStyle = p.color;
      if (p.star) {
        drawStar(ctx, p.x, p.y, p.size * Math.min(1, p.age * 14), p.turn);
      } else {
        const wide = p.size * Math.abs(Math.cos(p.turn * 1.7)) + 0.6;
        ctx.setTransform(ctx.getTransform().translate(p.x, p.y).rotate((p.turn * 180) / Math.PI));
        ctx.fillRect(-wide, -p.size * 0.6, wide * 2, p.size * 1.2);
        ctx.setTransform(ctx.canvas.width / ctx.canvas.clientWidth, 0, 0, ctx.canvas.height / ctx.canvas.clientHeight, 0, 0);
      }
      return true;
    });
    ctx.globalAlpha = 1;
  }
}

const BEAMS = [-0.52, -0.3, -0.1, 0.1, 0.3, 0.52];

export function drawBeams(
  ctx: CanvasRenderingContext2D,
  { x, y, width, reach, power, tint, time }: {
    x: number; y: number; width: number; reach: number; power: number; tint: string; time: number;
  },
) {
  if (power <= 0.002) return;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, width * 0.72);
  glow.addColorStop(0, tint);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = Math.min(1, power * 0.55);
  ctx.fillStyle = glow;
  ctx.save();
  ctx.translate(0, y);
  ctx.scale(1, 0.6);
  ctx.translate(0, -y);
  ctx.fillRect(x - width, y - width, width * 2, width * 2);
  ctx.restore();

  const fade = ctx.createLinearGradient(0, y, 0, y - reach);
  fade.addColorStop(0, tint);
  fade.addColorStop(0.55, tint);
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  BEAMS.forEach((at, index) => {
    const sway = Math.sin(time * 1.9 + index * 1.7) * 0.035;
    const flicker = 0.75 + 0.25 * Math.sin(time * 3.1 + index * 2.3);
    const foot = x + at * width * 0.82;
    const head = x + (at * 1.55 + sway) * width;
    for (const [spread, alpha] of [[1, 0.1], [0.72, 0.12], [0.42, 0.14]]) {
      ctx.globalAlpha = Math.min(1, power * alpha * flicker);
      ctx.beginPath();
      ctx.moveTo(foot - width * 0.035 * spread, y + 4);
      ctx.lineTo(foot + width * 0.035 * spread, y + 4);
      ctx.lineTo(head + width * 0.085 * spread, y - reach);
      ctx.lineTo(head - width * 0.085 * spread, y - reach);
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
}

const RAYS = 16;

export function drawRays(
  ctx: CanvasRenderingContext2D,
  { x, y, reach, turn, color, power }: { x: number; y: number; reach: number; turn: number; color: string; power: number },
) {
  if (power <= 0.002) return;
  const step = (Math.PI * 2) / RAYS;
  ctx.fillStyle = color;
  for (const wide of [0.94, 1, 1.06]) {
    ctx.globalAlpha = power / 3;
    ctx.beginPath();
    for (let i = 0; i < RAYS; i += 1) {
      const middle = turn + i * step - Math.PI / 2;
      const half = (step / 4) * wide;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(middle - half) * reach, y + Math.sin(middle - half) * reach);
      ctx.lineTo(x + Math.cos(middle + half) * reach, y + Math.sin(middle + half) * reach);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const TWINKLES = Array.from({ length: 18 }, (_, i) => {
  const spread = (n: number) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1;
  return { side: i % 4, at: spread(1), out: spread(2), size: 3.4 + spread(3) * 5.4, phase: spread(4) * 6.28, pace: 2 + spread(5) * 1.6 };
});

export function drawTwinkles(
  ctx: CanvasRenderingContext2D,
  { box, unit, time, power }: { box: { x: number; y: number; width: number; height: number }; unit: number; time: number; power: number },
) {
  ctx.fillStyle = '#FFD85C';
  for (const { side, at, out, size, phase, pace } of TWINKLES) {
    const glow = Math.max(0, Math.sin(time * pace + phase)) ** 1.6 * power;
    if (glow < 0.02) continue;
    const gap = (10 + out * 34) * unit;
    const x = side === 0 ? box.x - gap : side === 1 ? box.x + box.width + gap : box.x + (at * 1.1 - 0.05) * box.width;
    const y = side === 2 ? box.y - gap : side === 3 ? box.y + box.height + gap * 0.5 : box.y + at * box.height;
    ctx.globalAlpha = Math.min(1, glow);
    drawStar(ctx, x, y, size * unit * (0.6 + 0.4 * glow));
  }
  ctx.globalAlpha = 1;
}

export function drawTear(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number }[],
  power: number,
  unit: number,
) {
  if (power <= 0.01 || points.length < 2) return;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, alpha, color] of [[13, 0.1, '#ffe9b0'], [6.5, 0.24, '#fff1c9'], [1.8, 0.95, '#ffffff']] as const) {
    ctx.globalAlpha = alpha * power;
    ctx.lineWidth = width * unit;
    ctx.strokeStyle = color;
    ctx.beginPath();
    points.forEach((point, index) => (index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)));
    ctx.stroke();
  }
  const tip = points[points.length - 1];
  const glow = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 24 * unit);
  glow.addColorStop(0, 'rgba(255,255,255,.95)');
  glow.addColorStop(0.25, 'rgba(255,240,190,.45)');
  glow.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.globalAlpha = power;
  ctx.fillStyle = glow;
  ctx.fillRect(tip.x - 24 * unit, tip.y - 24 * unit, 48 * unit, 48 * unit);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}
