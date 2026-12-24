export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
export const out = (x: number) => 1 - (1 - x) ** 3;
export const back = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2);
export const lerp = (a: number, b: number, x: number) => a + (b - a) * x;

export function wavy(y: number, phase: number, amp: number, width: number) {
  let d = `M-10 ${y}`;
  for (let x = -10, i = 0; x <= width + 10; x += 40, i += 1) d += `Q${x + 20} ${y + (i % 2 ? amp : -amp) * Math.cos(phase)} ${x + 40} ${y}`;
  return d;
}
