import { HOP } from '@/lib/thornHop';

export type Seat = { size: number; drop: number };
type Box = { width: number; height: number; top: number; rim: number };

const ROOM = HOP.bubble - 2.8;
const SOLID = 90;
const SHELL = [[26, -2.75], [25.6, 0], [24, 6], [22.4, 12], [18.4, 18], [14.7, 21], [6.7, 24.5]]
  .map(([x, y]) => [x * HOP.hero, y * HOP.hero]);

function outline(canvas: HTMLCanvasElement, box: Box) {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height);
  const points: number[][] = [];
  const last = Math.min(height, (box.rim - box.top) / box.height * height);
  for (let row = 0; row < last; row += 2) {
    const solid = (column: number) => data[(row * width + column) * 4 + 3] > SOLID;
    let left = 0, right = width - 1;
    while (left < width && !solid(left)) left++;
    if (left === width) continue;
    while (!solid(right)) right--;
    points.push([
      Math.max(width / 2 - left, right + 1 - width / 2) / width * box.width,
      box.top + row / height * box.height,
    ]);
  }
  return points;
}

export function seatIn(points: number[][]): Seat {
  const all = [...points, ...SHELL];
  for (let size = 1; size > .4; size -= .005) {
    let low = -Infinity, high = Infinity;
    for (const [x, y] of all) {
      const room = Math.sqrt(ROOM * ROOM - (x * size) ** 2);
      low = Math.max(low, -room - y * size);
      high = Math.min(high, room - y * size);
    }
    if (low <= high) return { size, drop: Math.min(Math.max(0, low), high) };
  }
  return { size: .4, drop: 0 };
}

export function measureSeat(canvas: HTMLCanvasElement | null, box: Box): Seat | null {
  if (!canvas?.width || !canvas.height) return null;
  const points = outline(canvas, box);
  return points.length ? seatIn(points) : null;
}
