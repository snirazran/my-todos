import { HOP } from '@/lib/thornHop';

export type Particle = {
  kind: 'drop' | 'leaf' | 'spark' | 'ring' | 'puff' | 'text' | 'burst';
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

export type FlyArt = { wings: HTMLImageElement; normal: HTMLImageElement; gold: HTMLImageElement };

const INK = '#16382a';
const ZONE = HOP.reach - HOP.bubble;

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

export function drawZone(ctx: CanvasRenderingContext2D, x: number, y: number, near: number, time: number, gold: boolean, open: number) {
  const radius = ZONE * (1.35 - .35 * open) - near * 3;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = open * (.1 + .16 * near);
  ctx.fillStyle = gold ? '#ffe066' : '#fffbea';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(time / 2600);
  ctx.globalAlpha = open * (.6 + .4 * near);
  ctx.lineCap = 'round';
  ctx.setLineDash([radius * Math.PI / 12, radius * Math.PI / 12]);
  for (const [width, color] of [[4.4 + near, 'rgba(22,56,42,.35)'], [2.2 + near, gold ? '#ffe066' : '#fffbea']] as const) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, font: string, open: number) {
  ctx.save();
  ctx.font = '15px ' + font;
  const width = ctx.measureText(label).width + 20;
  ctx.translate(Math.max(HOP.trunk + 34 + width / 2, Math.min(HOP.width - HOP.trunk - 34 - width / 2, x)), y + 25);
  ctx.scale(open, open);
  ctx.beginPath();
  ctx.arc(11.5 - width / 2, 11.5, 11.5, Math.PI / 2, Math.PI * 1.5);
  ctx.lineTo(-6, 0);
  ctx.lineTo(0, -6);
  ctx.lineTo(6, 0);
  ctx.arc(width / 2 - 11.5, 11.5, 11.5, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = '#ffd75e';
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 17);
  ctx.restore();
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
    } else if (p.kind === 'burst') {
      const open = 1 - (1 - t) ** 3;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.lineCap = 'round';
      for (const [width, color] of [[p.size * .24, INK], [p.size * .13, p.color]] as const) {
        ctx.lineWidth = width * (1 - t);
        ctx.strokeStyle = color;
        ctx.beginPath();
        for (let ray = 0; ray < 8; ray++) {
          const angle = ray * Math.PI / 4, long = ray % 2 ? .8 : 1;
          ctx.moveTo(Math.cos(angle) * p.size * (.55 + .5 * open), Math.sin(angle) * p.size * (.55 + .5 * open));
          ctx.lineTo(Math.cos(angle) * p.size * (.75 + .75 * open) * long, Math.sin(angle) * p.size * (.75 + .75 * open) * long);
        }
        ctx.stroke();
      }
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

export function bubbleBurst(x: number, y: number, at: readonly [number, number]): Particle[] {
  return [
    { kind: 'burst', x: at[0], y: at[1], vx: 0, vy: 0, age: 0, life: 300, size: 34, spin: Math.random(), color: '#ffffff' },
    ...Array.from({ length: 14 }, (_, i): Particle => {
      const angle = i / 14 * Math.PI * 2, speed = between(70, 170);
      return {
        kind: i % 2 ? 'spark' : 'drop', x: x + Math.cos(angle) * HOP.bubble, y: y + Math.sin(angle) * HOP.bubble,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        age: -80, life: between(300, 520), size: between(2, 3.6), spin: 0, color: i % 4 ? '#ffffff' : '#bff3f5',
      };
    }),
  ];
}

export function sparkle(x: number, y: number, gold: boolean): Particle[] {
  const count = gold ? 12 : 6;
  return Array.from({ length: count }, (_, i): Particle => {
    const angle = i / count * Math.PI * 2;
    const speed = between(60, gold ? 150 : 100);
    return {
      kind: 'spark', x: x + Math.cos(angle) * 19, y: y + Math.sin(angle) * 15, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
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
