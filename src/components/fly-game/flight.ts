import type { SwarmFly } from '@/lib/flyChallenge';

export type Point = { x: number; y: number };
export type Target = Point & { fly: SwarmFly; tilt: number };

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

export function mouthAnchor(box: DOMRect, field: DOMRect, artboard: { width: number; height: number }) {
  const scale = Math.min(box.width / artboard.width, box.height / artboard.height);
  return {
    x: box.left - field.left + box.width / 2 + .65 * scale,
    y: box.top - field.top + box.height / 2 + 8.4 * scale,
    scale,
  };
}

export function tongueShape(from: Point & { scale: number }, aim: Point, extension: number) {
  const { x, y, scale } = from;
  const dx = (aim.x - x) * extension, dy = (aim.y - y) * extension;
  const length = Math.max(1, Math.hypot(dx, dy));
  const lift = Math.min(length * .33, 28 * scale);
  const bend = Math.min(1, Math.abs(dx) / length + (1 - extension) * .6);
  const midX = x + dx * .58, midY = y + dy * .62 - lift * bend;
  const tx = x + dx, ty = y + dy;
  const endLength = Math.max(1, Math.hypot(tx - midX, ty - midY));
  const neck = scale * 1.7, base = scale * 3.1;
  const nx = (midY - ty) * neck / endLength, ny = (tx - midX) * neck / endLength;
  const contour = [
    'M', x - base, y,
    'C', x - base, y - lift, midX - nx, midY - ny, tx - nx, ty - ny,
    'Q', tx + ny * 2, ty - nx * 2, tx + nx, ty + ny,
    'C', midX + nx, midY + ny, x + base, y - lift, x + base, y,
    'Q', x, y + scale, x - base, y, 'Z',
  ].join(' ');
  const shine = [
    'M', x - base * .4, y - lift * .12,
    'C', x - base * .4, y - lift, midX - nx * .4, midY - ny * .4, tx, ty,
  ].join(' ');
  return { contour, shine, tx, ty };
}

export function flyPositions(active: SwarmFly[], t: number, width: number, height: number, reduced: boolean) {
  const gap = Math.min(70, width / 3.1, height / 3.1);
  const margin = gap / 2;
  const targets = active.map(fly => {
    const { speed, angle, start, cell } = fly;
    const age = (t - start) / 1000;
    const phase = angle + age * speed;
    const opening = fly.id < 3;
    const swing = reduced ? 0 : opening ? Math.min(1, age * .56) : 1;
    const x = width * ((cell % 3 + .5) / 3 + swing * (.15 * Math.sin(phase) + .05 * Math.cos(phase * 1.5)));
    const y = height * ((Math.floor(cell / 3) + .5) / 3 + swing * .14 * Math.cos(phase * 1.2)
      + (opening && cell !== 4 ? .055 : 0));
    return {
      fly, x: clamp(x, margin, width - margin), y: clamp(y, margin, height - margin),
      tilt: reduced ? 0 : swing * Math.cos(phase) * Math.sign(speed) * 17,
    };
  });
  if (reduced) return targets;
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < targets.length; i++) {
      const a = targets[i];
      for (let j = 0; j < i; j++) {
        const b = targets[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance >= gap || !distance) continue;
        const correction = (gap - distance) / (2 * distance);
        a.x = clamp(a.x - dx * correction, margin, width - margin);
        a.y = clamp(a.y - dy * correction, margin, height - margin);
        b.x = clamp(b.x + dx * correction, margin, width - margin);
        b.y = clamp(b.y + dy * correction, margin, height - margin);
      }
    }
  }
  return targets;
}

export function crossedTargets(a: Point, b: Point, targets: Target[], radius: number) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  return targets.map(target => {
    const u = length ? clamp(((target.x - a.x) * dx + (target.y - a.y) * dy) / length, 0, 1) : 0;
    const d = Math.hypot(target.x - a.x - dx * u, target.y - a.y - dy * u);
    return { u, d, target };
  }).filter(({ d, target }) => d <= radius * (target.fly.kind === 'trap' ? .81 : 1))
    .sort((l, r) => l.u - r.u || l.d - r.d);
}
