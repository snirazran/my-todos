import { seeded } from './motion';

export type Shard = { art: HTMLCanvasElement; x: number; y: number; w: number; h: number; vx: number; vy: number; spin: number };

const ART = 1.5;

export function drawNumber(text: string, font: string) {
  const canvas = document.createElement('canvas');
  const ink = canvas.getContext('2d')!;
  const face = `900 168px ${font}`;
  ink.font = face;
  const box = ink.measureText(text);
  const width = box.width + 60;
  const base = 101 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  canvas.width = Math.ceil(width * ART);
  canvas.height = Math.ceil(210 * ART);
  ink.scale(ART, ART);
  ink.font = face;
  ink.textAlign = 'center';
  ink.lineJoin = 'round';
  ink.strokeStyle = '#6b1f0c';
  ink.lineWidth = 32;
  ink.strokeText(text, width / 2, base + 8);
  ink.strokeText(text, width / 2, base);
  const fill = ink.createLinearGradient(0, 36, 0, 168);
  fill.addColorStop(0, '#fffbe0');
  fill.addColorStop(0.42, '#ffd75e');
  fill.addColorStop(1, '#ff7d1a');
  ink.fillStyle = fill;
  ink.fillText(text, width / 2, base);
  return { canvas, width, height: 210 };
}

export function shatter({ canvas, width, height }: { canvas: HTMLCanvasElement; width: number; height: number }, across = 6, down = 5): Shard[] {
  const random = seeded(77);
  const grid = Array.from({ length: down + 1 }, (_, row) => Array.from({ length: across + 1 }, (_, column) => ({
    x: (column / across + (column % across ? (random() - 0.5) * 0.12 : 0)) * width,
    y: (row / down + (row % down ? (random() - 0.5) * 0.13 : 0)) * height,
  })));
  const pieces: Shard[] = [];
  for (let row = 0; row < down; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const [a, b, c, d] = [grid[row][column], grid[row][column + 1], grid[row + 1][column + 1], grid[row + 1][column]];
      for (const points of random() > 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
        const left = Math.min(...points.map((p) => p.x));
        const top = Math.min(...points.map((p) => p.y));
        const w = Math.max(...points.map((p) => p.x)) - left;
        const h = Math.max(...points.map((p) => p.y)) - top;
        const art = document.createElement('canvas');
        const scale = canvas.width / width;
        art.width = Math.ceil(w * scale);
        art.height = Math.ceil(h * scale);
        const ink = art.getContext('2d')!;
        ink.scale(scale, scale);
        ink.beginPath();
        points.forEach((p) => ink.lineTo(p.x - left, p.y - top));
        ink.closePath();
        ink.clip();
        ink.drawImage(canvas, -left, -top, width, height);
        const x = left + w / 2 - width / 2;
        const y = top + h / 2 - height / 2;
        const push = 260 + random() * 420;
        const angle = Math.atan2(y - 10, x) + (random() - 0.5) * 0.7;
        pieces.push({ art, x, y, w, h, vx: Math.cos(angle) * push, vy: Math.sin(angle) * push * 0.8 - 120, spin: (random() - 0.5) * 13 });
      }
    }
  }
  return pieces;
}
