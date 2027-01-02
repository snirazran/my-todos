type Turn = [w: number, x: number, y: number, z: number];

export type Lean = { x: number; y: number };

const RAD = Math.PI / 180;
export const TILT_LIMIT = 20;
const ARRIVE_MS = 400;
const ARRIVE_S = 0.12;
const MOVING_S = 7;
const STILL_S = 1;
const STILL_SPEED = 5;
const MOVING_SPEED = 14;
const CALM_IN_S = 0.6;
const CALM_OUT_S = 0.06;

const toward = (seconds: number, constant: number) => 1 - Math.exp(-seconds / constant);
const clamp = (value: number) => Math.max(-1, Math.min(1, value));

function turnOf(alpha: number, beta: number, gamma: number): Turn {
  const [a, b, c] = [alpha, beta, gamma].map((angle) => (angle * RAD) / 2);
  const [ca, cb, cc] = [Math.cos(a), Math.cos(b), Math.cos(c)];
  const [sa, sb, sc] = [Math.sin(a), Math.sin(b), Math.sin(c)];
  return [cb * cc * ca - sb * sc * sa, sb * cc * ca - cb * sc * sa, cb * sc * ca + sb * cc * sa, cb * cc * sa + sb * sc * ca];
}

function between([w, x, y, z]: Turn, [bw, bx, by, bz]: Turn): [number, number, number] {
  const real = w * bw + x * bx + y * by + z * bz;
  const parts = [
    w * bx - x * bw - y * bz + z * by,
    w * by + x * bz - y * bw - z * bx,
    w * bz - x * by + y * bx - z * bw,
  ];
  const size = Math.hypot(...parts);
  if (size < 1e-9) return [0, 0, 0];
  const angle = (2 * Math.atan2(size, Math.abs(real))) / RAD;
  const scale = ((real < 0 ? -1 : 1) * angle) / size;
  return [parts[0] * scale, parts[1] * scale, parts[2] * scale];
}

function blend(from: Turn, to: Turn, amount: number): Turn {
  const sign = from.reduce((sum, part, i) => sum + part * to[i], 0) < 0 ? -1 : 1;
  const mixed = from.map((part, i) => part + (to[i] * sign - part) * amount);
  const size = Math.hypot(...mixed);
  return mixed.map((part) => part / size) as Turn;
}

const soften = (angle: number) => {
  const part = clamp(angle / TILT_LIMIT);
  return part * (1.5 - 0.5 * part * part);
};

export function createPhoneTilt() {
  let rest: Turn | null = null;
  let last: Turn | null = null;
  let since = 0;
  let at = 0;
  let speed = 0;
  let calm = 0;
  const lean: Lean = { x: 0, y: 0 };

  return {
    lean,
    calm: () => calm,
    known: () => rest !== null,
    feed(alpha: number, beta: number, gamma: number, now: number, screenAngle = 0) {
      const turn = turnOf(alpha, beta, gamma);
      if (!rest || !last || now - at > 1000) {
        rest = turn;
        last = turn;
        since = now;
        at = now;
        speed = 0;
        calm = 0;
        return;
      }
      const step = (now - at) / 1000;
      if (step <= 0) return;
      const [dx, dy] = between(last, turn);
      speed += (Math.hypot(dx, dy) / step - speed) * toward(step, 0.08);
      last = turn;
      at = now;
      const quiet = 1 - clamp(Math.max(0, speed - STILL_SPEED) / (MOVING_SPEED - STILL_SPEED));
      calm += (quiet - calm) * toward(step, quiet > calm ? CALM_IN_S : CALM_OUT_S);
      const pull = now - since < ARRIVE_MS ? toward(step, ARRIVE_S) : toward(step, MOVING_S) + (toward(step, STILL_S) - toward(step, MOVING_S)) * calm ** 2;
      rest = blend(rest, turn, pull);
      let [x, y] = between(rest, turn);
      const far = Math.hypot(x, y);
      if (far > TILT_LIMIT) {
        rest = blend(rest, turn, 1 - TILT_LIMIT / far);
        x *= TILT_LIMIT / far;
        y *= TILT_LIMIT / far;
      }
      const spin = screenAngle * RAD;
      lean.x = -soften(x * Math.sin(spin) + y * Math.cos(spin));
      lean.y = -soften(x * Math.cos(spin) - y * Math.sin(spin));
    },
  };
}
