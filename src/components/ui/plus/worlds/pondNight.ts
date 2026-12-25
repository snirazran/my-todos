import { shapes, type ShapeName } from '@/components/ui/companion/tricks';
import type { Point } from '@/lib/companion/flight';
import type { Stage } from './World';

export const POND = { src: '/plus/pond-night.webp', width: 393, height: 701.7, middle: 194.9, frog: 347, shore: -92, floor: 150, cast: 228 };
export const FROG = { width: 205, height: 230.6, y: 37.3, wide: 149, head: 28.3, floor: 110.6, belly: 44 };
export const HUG = { grow: 1.14, tip: 152, half: 154, tall: 284 };
export const POINTS = 110;
const DRAW = FROG.wide * 0.0059;

export function pondView(stage: Stage): Stage {
  const floor = stage.bottom - 20;
  const unit = Math.min(
    Math.max(stage.width / POND.width, floor / (POND.frog + POND.floor), (stage.height - floor) / (POND.height - POND.frog - POND.floor)),
    Math.max(0.5, (stage.room - 20) / POND.cast),
  );
  return { ...stage, unit, x: stage.width / 2, y: floor - POND.floor * unit };
}

export function layPond(art: HTMLImageElement | null, { unit, x, y, width }: Stage) {
  if (!art) return;
  art.toggleAttribute('data-small', POND.width * unit < width - 1);
  art.style.width = `${POND.width * unit + 2}px`;
  art.style.height = `${POND.height * unit + 2}px`;
  art.style.transform = `translate3d(${x - POND.middle * unit - 1}px, ${y - POND.frog * unit - 1}px, 0)`;
}

export function tracePath(d: string): Point[] {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  const length = path.getTotalLength();
  return Array.from({ length: POINTS + 1 }, (_, i) => {
    const { x, y } = path.getPointAtLength((i / POINTS) * length);
    return { x, y };
  });
}

export function outline(name: ShapeName, grow = 0): Point[] {
  return tracePath(shapes[name].around)
    .map((point) => ({ x: (point.x - 220) * DRAW, y: FROG.floor + (point.y - 211) * DRAW }))
    .map(({ x, y }, _, all) => (grow ? { x: x * grow, y: HUG.tip + (y - Math.max(...all.map((point) => point.y))) * grow } : { x, y }));
}
