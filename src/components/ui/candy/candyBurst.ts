import { CANDY_COLORS } from '@/lib/bonus/candyColor';
import { candySrc } from './Candy';

type Bit = { x: number; y: number; vx: number; vy: number; turn: number; spin: number; size: number; art: HTMLImageElement };

const GRAVITY = 2100;

export function createCandyBurst(canvas: HTMLCanvasElement) {
  const art = CANDY_COLORS.map((_, index) => {
    const image = new Image();
    image.src = candySrc(index);
    return image;
  });
  const context = canvas.getContext('2d');
  const density = Math.min(2, window.devicePixelRatio || 1);
  let bits: Bit[] = [];
  let frame = 0;
  let last = 0;

  const draw = (now: number) => {
    if (!context) return;
    const step = Math.min(0.034, (now - last) / 1000);
    last = now;
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    bits = bits.filter((bit) => bit.y < window.innerHeight + bit.size);
    for (const bit of bits) {
      bit.vy += GRAVITY * step;
      bit.x += bit.vx * step;
      bit.y += bit.vy * step;
      bit.turn += bit.spin * step;
      if (!bit.art.complete || !bit.art.naturalWidth) continue;
      context.save();
      context.translate(bit.x, bit.y);
      context.rotate(bit.turn);
      context.drawImage(bit.art, -bit.size / 2, -bit.size / 2, bit.size, bit.size);
      context.restore();
    }
    frame = bits.length ? requestAnimationFrame(draw) : 0;
  };

  return {
    throw(x: number, y: number, count: number, power: number) {
      canvas.width = window.innerWidth * density;
      canvas.height = window.innerHeight * density;
      for (let index = 0; index < count; index += 1) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
        const speed = power * (0.55 + Math.random() * 0.6);
        bits.push({
          x: x + (Math.random() - 0.5) * 60,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          turn: Math.random() * 6,
          spin: (Math.random() - 0.5) * 12,
          size: 44 + Math.random() * 44,
          art: art[Math.floor(Math.random() * art.length)],
        });
      }
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    },
    stop() {
      cancelAnimationFrame(frame);
      bits = [];
    },
  };
}
