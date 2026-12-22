import { HOP } from '@/lib/thornHop';

export type Particle = {
  kind: 'drop' | 'leaf' | 'spark' | 'ring' | 'puff' | 'text';
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  spin: number;
  color: string;
  label?: string;
};

export type Tongue = { x: number; y: number; age: number; gold: boolean };

export type FlyArt = { wings: HTMLImageElement; normal: HTMLImageElement; gold: HTMLImageElement };

const INK = '#16382a';
export const TONGUE_OUT = 55;
export const TONGUE_BACK = 105;

export function loadFlyArt(): FlyArt {
  const load = (name: string) => {
    const image = new Image();
    image.src = '/thorn-hop/' + name + '.svg';
    return image;
  };
  return { wings: load('fly-wings'), normal: load('fly'), gold: load('fly-gold') };
}

export function drawFly(ctx: CanvasRenderingContext2D, art: FlyArt, x: number, y: number, size: number, time: number, gold: boolean, tilt = 0) {
  const body = gold ? art.gold : art.normal;
  if (!body.complete || !art.wings.complete || !body.naturalWidth) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  if (gold) {
    const halo = ctx.createRadialGradient(0, 0, size * .2, 0, 0, size * .95);
    halo.addColorStop(0, 'rgba(255,240,150,.75)');
    halo.addColorStop(1, 'rgba(255,220,90,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-size, -size, size * 2, size * 2);
  }
  ctx.save();
  ctx.translate(0, size * .1);
  ctx.scale(1, .72 + .34 * Math.abs(Math.sin(time * .045)));
  ctx.drawImage(art.wings, -size / 2, -size * .6, size, size);
  ctx.restore();
  ctx.drawImage(body, -size / 2, -size / 2, size, size);
  ctx.restore();
}

export function drawTongue(ctx: CanvasRenderingContext2D, art: FlyArt, tongue: Tongue, mouthX: number, mouthY: number) {
  const out = Math.min(1, tongue.age / TONGUE_OUT);
  const back = Math.max(0, Math.min(1, (tongue.age - TONGUE_OUT) / TONGUE_BACK));
  const reach = (1 - (1 - out) ** 3) * (1 - back * back);
  const x = mouthX + (tongue.x - mouthX) * reach;
  const y = mouthY + (tongue.y - mouthY) * reach;
  const bend = Math.sin(reach * Math.PI) * 5;
  if (out >= 1 || back > 0) drawFly(ctx, art, x, y, 30 * (1 - back * .5), 0, tongue.gold, back * .8);
  else drawFly(ctx, art, tongue.x, tongue.y, 30, 0, tongue.gold);
  ctx.lineCap = 'round';
  for (const [width, color] of [[8, '#661937'], [5, '#ff6380'], [1.6, '#ffb3bd']] as const) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(mouthX, mouthY);
    ctx.quadraticCurveTo((mouthX + x) / 2, (mouthY + y) / 2 - bend, x, y);
    ctx.stroke();
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[], dt: number, font: string) {
  const step = dt / 1000;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age < 0) continue;
    if (p.age >= p.life) {
      particles.splice(i, 1);
      continue;
    }
    const t = p.age / p.life;
    p.x += p.vx * step;
    p.y += p.vy * step;
    ctx.save();
    if (p.kind === 'text') {
      const grow = Math.min(1, p.age / 110);
      ctx.globalAlpha = 1 - Math.max(0, (t - .6) / .4);
      ctx.translate(p.x, p.y);
      ctx.scale(.6 + .4 * grow, .6 + .4 * grow);
      ctx.font = p.size + 'px ' + font;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = p.size * .24;
      ctx.strokeStyle = INK;
      ctx.strokeText(p.label!, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.label!, 0, 0);
    } else if (p.kind === 'ring') {
      const open = 1 - (1 - t) ** 3;
      ctx.globalAlpha = (1 - t) * .8;
      ctx.lineWidth = 2.6 * (1 - t) + .6;
      ctx.strokeStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * open, p.size * open * .26, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'puff') {
      ctx.globalAlpha = (1 - t) * .55;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (.5 + t * .9), 0, Math.PI * 2);
      ctx.fill();
    } else {
      p.vy += (p.kind === 'leaf' ? 260 : p.kind === 'drop' ? 900 : 0) * step;
      ctx.globalAlpha = 1 - t * t;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin * p.age / 160);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.kind === 'leaf') {
        ctx.scale(1, .45 + .55 * Math.abs(Math.cos(p.age / 190)));
        ctx.moveTo(-p.size * 1.3, 0);
        ctx.quadraticCurveTo(-p.size * .1, -p.size, p.size * 1.3, 0);
        ctx.quadraticCurveTo(-p.size * .1, p.size, -p.size * 1.3, 0);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#2f5d2c';
        ctx.stroke();
      } else ctx.arc(0, 0, p.size * (1 - t * .5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

const between = (low: number, high: number) => low + Math.random() * (high - low);

export function flapPuff(x: number, y: number, dir: number): Particle[] {
  return [-1, 1, 0].map((side): Particle => ({
    kind: 'puff', x: x + side * 24 - dir * 5, y: y + 16 + (side ? 0 : 14), vx: side * 26 - dir * 20, vy: between(50, 90),
    age: 0, life: between(260, 380), size: side ? 7 : 5, spin: 0, color: '#f6fff2',
  }));
}

export function looseLeaf(x: number, y: number, dir: number): Particle {
  return {
    kind: 'leaf', x: x - dir * 30, y: y - 8, vx: -dir * between(20, 60), vy: between(-60, -20),
    age: 0, life: between(700, 1000), size: between(4.4, 6), spin: between(-1, 1), color: '#b4dc4e',
  };
}

export function treeBurst(side: number, y: number): Particle[] {
  const x = side > 0 ? HOP.width - HOP.trunk : HOP.trunk;
  return Array.from({ length: 6 }, (_, i): Particle => ({
    kind: 'leaf', x: x - side * 3, y: y + between(-12, 12), vx: -side * between(40, 130), vy: between(-130, 30),
    age: 0, life: between(420, 700), size: between(3.4, 6), spin: between(-1.6, 1.6), color: i % 3 ? '#a3d145' : '#d8a35c',
  }));
}

export function sparkle(x: number, y: number, gold: boolean): Particle[] {
  const count = gold ? 12 : 6;
  return Array.from({ length: count }, (_, i): Particle => {
    const angle = i / count * Math.PI * 2;
    const speed = between(60, gold ? 150 : 100);
    return {
      kind: 'spark', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      age: 0, life: between(260, 460), size: gold ? 3.4 : 2.4, spin: 0, color: gold ? '#ffe066' : '#ffffff',
    };
  });
}

export function splash(x: number): Particle[] {
  return [
    ...[0, 1, 2].map((i): Particle => ({
      kind: 'ring', x, y: HOP.water + 8, vx: 0, vy: 0, age: -i * 130, life: 900, size: 62 + i * 26, spin: 0, color: '#eafffb',
    })),
    ...Array.from({ length: 16 }, (): Particle => ({
      kind: 'drop', x: x + between(-16, 16), y: HOP.water, vx: between(-130, 130), vy: between(-400, -170),
      age: 0, life: between(480, 760), size: between(2, 4.6), spin: 0, color: Math.random() < .5 ? '#d9fbf3' : '#8fdcd6',
    })),
  ];
}
