export const RAD = Math.PI / 180;
export const TAU = Math.PI * 2;

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (k: number) => clamp(k) ** 2 * (3 - 2 * clamp(k));
export const easeOut = (k: number) => 1 - (1 - clamp(k)) ** 3;
export const spring = (t: number, damp: number, pace: number) => (t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(pace * t));
export const wobble = (t: number, damp: number, pace: number) => (t <= 0 ? 0 : Math.exp(-damp * t) * Math.cos(pace * t));
export const swing = (t: number, damp: number, pace: number) => (t <= 0 ? 0 : Math.exp(-damp * t) * Math.sin(pace * t));
export const follow = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

export function place(node: HTMLElement | null, x: number, y: number, rotate = 0, scaleX = 1, scaleY = scaleX) {
  if (!node) return;
  node.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${rotate.toFixed(2)}deg) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;
}

export const glowOf = (color: string) => {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ink = canvas.getContext('2d')!;
  const fill = ink.createRadialGradient(64, 64, 0, 64, 64, 64);
  fill.addColorStop(0, color);
  fill.addColorStop(0.35, `${color}7a`);
  fill.addColorStop(1, `${color}00`);
  ink.fillStyle = fill;
  ink.fillRect(0, 0, 128, 128);
  return canvas;
};

export function stamp(ink: CanvasRenderingContext2D, art: CanvasImageSource, x: number, y: number, width: number, height = width, alpha = 1) {
  ink.globalAlpha = clamp(alpha);
  ink.drawImage(art, x - width / 2, y - height / 2, width, height);
  ink.globalAlpha = 1;
}

export function shockwave(ink: CanvasRenderingContext2D, x: number, y: number, reach: number, age: number, life: number, color = '#fff', from = 0) {
  if (age <= 0 || age >= life) return;
  const k = age / life;
  ink.globalAlpha = (1 - k) ** 1.5;
  ink.strokeStyle = color;
  ink.lineWidth = Math.max(0.5, reach * 0.11 * (1 - k));
  ink.beginPath();
  ink.arc(x, y, lerp(from, reach, easeOut(k)), 0, TAU);
  ink.stroke();
  ink.globalAlpha = 1;
}
