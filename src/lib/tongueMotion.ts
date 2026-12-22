export interface Pt {
  x: number;
  y: number;
}

export const TONGUE_WIDTH = 8;
export const TONGUE_EDGE = '#e11d48';
export const TONGUE_EDGE_WIDTH = 1;
export const TONGUE_ROOT_SHADE = '#981b3c';
export const TONGUE_GLOSS = 'rgba(255, 255, 255, 0.5)';

const BODY_SAMPLES = 22;
const TIP_SAMPLES = 12;
const SAMPLES = BODY_SAMPLES + TIP_SAMPLES;
const ARC_STEPS = 32;
const PAD_LEN = 18;
const PAD_GROW = 48;
const BASE_CAP = 0.35;
const ROOT_LEN = 14;
const GLOSS_FROM = 0.46;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const smooth = (x: number) => x * x * (3 - 2 * x);
const r1 = (v: number) => Math.round(v * 10) / 10;

export interface TongueTiming {
  extend: number;
  hold: number;
  retract: number;
  total: number;
  hitAt: number;
  holdEnd: number;
  homeAt: number;
}

export function tongueTiming(
  distance: number,
  scale = 1,
  extendStretch = 1,
  swallow = 0,
): TongueTiming {
  const extend = clamp(170 + distance * 0.32, 210, 340) * scale * extendStretch;
  const hold = 110 * scale;
  const retract = clamp(230 + distance * 0.36, 300, 460) * scale;
  const total = extend + hold + retract + swallow;
  return {
    extend,
    hold,
    retract,
    total,
    hitAt: extend / total,
    holdEnd: (extend + hold) / total,
    homeAt: (extend + hold + retract) / total,
  };
}

export const extendEase = (x: number) => x * (1.4 - 0.4 * x);
export const followExtendEase = (x: number) => x * (1.5 - 0.5 * x);
export const retractEase = (x: number) =>
  0.45 * x * (0.3 + x * (1.5 - 0.8 * x)) + 0.55 * smooth(x);

export const archRise = (distance: number) =>
  clamp(56 + distance * 0.27, 64, 124);

export function bowSideFor(p0: Pt, p2: Pt): 1 | -1 {
  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  if (Math.abs(dx) < 1) return dy >= 0 ? -1 : 1;
  return dx > 0 ? -1 : 1;
}

export function aimControl(p0: Pt, p2: Pt, bowSide: 1 | -1): Pt {
  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  const rise = archRise(Math.hypot(dx, dy));
  const swing = Math.max(0, rise * 0.6 - Math.abs(dx) * 0.5) * bowSide;
  return {
    x: (p0.x + p2.x) / 2 + swing,
    y: Math.min(p0.y - rise, (p0.y + p2.y) / 2 - rise * 0.35),
  };
}

export const impactBoing = (sinceHitMs: number) =>
  sinceHitMs < 0
    ? 0
    : 0.08 *
      Math.exp(-sinceHitMs / 110) *
      Math.sin((2 * Math.PI * sinceHitMs) / 210);

export const hitPush = (h: number) =>
  h <= 0 || h >= 1 ? 0 : 8 * Math.sin(Math.PI * h) * (1 - h);

export const impactSquash = (sinceHitMs: number) =>
  Math.exp(-sinceHitMs / 60) * Math.cos((2 * Math.PI * sinceHitMs) / 130);

const BULGE_TAIL_MS = 70;

export interface TonguePhase {
  hitAt: number;
  holdEnd: number;
  homeAt?: number;
  total: number;
}

export interface TongueFrame {
  reach: number;
  push: number;
  arc: number;
  bulge: number;
  stretch: number;
  plump: number;
  sinceHit: number;
  retractU: number;
  swallowU: number;
}

export function tongueFrame(
  t: number,
  phase: TonguePhase,
  options: { lively?: boolean; caught?: boolean; follow?: boolean } = {},
): TongueFrame {
  const lively = options.lively ?? true;
  const caught = lively && (options.caught ?? true);
  const ease = options.follow ? followExtendEase : extendEase;
  const holdMs = (phase.holdEnd - phase.hitAt) * phase.total;
  const sinceHit = t > phase.hitAt ? (t - phase.hitAt) * phase.total : -1;
  const homeAt = phase.homeAt ?? 1;
  const retractU = clamp((t - phase.holdEnd) / (homeAt - phase.holdEnd), 0, 1);
  const swallowU = homeAt < 1 ? clamp((t - homeAt) / (1 - homeAt), 0, 1) : 0;

  let reach: number;
  let push = 0;
  let stretch = 0;
  let plump = 0;
  if (t <= phase.hitAt) {
    const u = phase.hitAt > 0 ? t / phase.hitAt : 1;
    reach = ease(u);
    if (lively) stretch = Math.pow(1 - u, 1.4);
  } else if (t <= phase.holdEnd) {
    reach = 1;
    if (caught) push = hitPush(sinceHit / Math.max(1, holdMs));
  } else {
    reach = 1 - retractEase(retractU);
    if (lively) {
      stretch = 0.5 * Math.sin(Math.PI * retractU) * (1 - retractU);
      plump = retractU * retractU;
    }
  }
  const arc = caught ? 1 + impactBoing(sinceHit) : 1;

  const bulgeMs = holdMs + BULGE_TAIL_MS;
  const bulge =
    caught && sinceHit >= 0 && sinceHit < bulgeMs
      ? Math.sin((Math.PI * sinceHit) / bulgeMs)
      : 0;

  return {
    reach,
    push,
    arc,
    bulge,
    stretch,
    plump,
    sinceHit,
    retractU,
    swallowU,
  };
}

export function lightSide(p0: Pt, p2: Pt): 1 | -1 {
  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  return dy * 0.45 - dx * 0.9 >= 0 ? 1 : -1;
}

export interface TongueShapeOptions {
  width?: number;
  bulge?: number;
  push?: number;
  arc?: number;
  stretch?: number;
  plump?: number;
  side?: 1 | -1;
  ox?: number;
  oy?: number;
}

export interface TongueShape {
  body: string;
  gloss: string;
  glossWidth: number;
  tip: Pt;
  dir: Pt;
  length: number;
}

export function tongueShape(
  p0: Pt,
  c: Pt,
  p2: Pt,
  reach: number,
  options: TongueShapeOptions = {},
): TongueShape {
  const width = options.width ?? TONGUE_WIDTH;
  const bulge = options.bulge ?? 0;
  const push = options.push ?? 0;
  const arc = options.arc ?? 1;
  const stretch = clamp(options.stretch ?? 0, 0, 1);
  const plump = clamp(options.plump ?? 0, 0, 1);
  const side = options.side ?? 1;
  const ox = options.ox ?? 0;
  const oy = options.oy ?? 0;

  const midX = (p0.x + p2.x) / 2;
  const midY = (p0.y + p2.y) / 2;
  const cx = midX + (c.x - midX) * arc;
  const cy = midY + (c.y - midY) * arc;

  const curveX = (q: number) =>
    (1 - q) * (1 - q) * p0.x + 2 * q * (1 - q) * cx + q * q * p2.x;
  const curveY = (q: number) =>
    (1 - q) * (1 - q) * p0.y + 2 * q * (1 - q) * cy + q * q * p2.y;

  let u = clamp(reach, 0, 1);
  const lens = new Float32Array(ARC_STEPS + 1);
  let px = p0.x;
  let py = p0.y;
  for (let i = 1; i <= ARC_STEPS; i++) {
    const x = curveX(i / ARC_STEPS);
    const y = curveY(i / ARC_STEPS);
    lens[i] = lens[i - 1] + Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  const want = lens[ARC_STEPS] * u;
  const tipSpan = want > 1 ? Math.min(0.5, (PAD_LEN * 1.3) / want) : 0.5;
  if (u > 0 && u < 1) {
    for (let i = 1; i <= ARC_STEPS; i++) {
      if (lens[i] >= want) {
        const span = lens[i] - lens[i - 1] || 1;
        u = (i - 1 + (want - lens[i - 1]) / span) / ARC_STEPS;
        break;
      }
    }
  }

  let dirX = 2 * (1 - u) * (cx - p0.x) + 2 * u * (p2.x - cx);
  let dirY = 2 * (1 - u) * (cy - p0.y) + 2 * u * (p2.y - cy);
  if (Math.hypot(dirX, dirY) < 0.01) {
    dirX = cx - p0.x;
    dirY = cy - p0.y;
  }
  const dirLen = Math.hypot(dirX, dirY) || 1;
  dirX /= dirLen;
  dirY /= dirLen;

  const ss = new Float32Array(SAMPLES + 1);
  const xs = new Float32Array(SAMPLES + 1);
  const ys = new Float32Array(SAMPLES + 1);
  for (let i = 0; i <= SAMPLES; i++) {
    const s =
      i <= BODY_SAMPLES
        ? (i / BODY_SAMPLES) * (1 - tipSpan)
        : 1 - tipSpan + ((i - BODY_SAMPLES) / TIP_SAMPLES) * tipSpan;
    ss[i] = s;
    const slide =
      push !== 0 && i > BODY_SAMPLES
        ? push * smooth((i - BODY_SAMPLES) / TIP_SAMPLES)
        : 0;
    xs[i] = curveX(s * u) + dirX * slide - ox;
    ys[i] = curveY(s * u) + dirY * slide - oy;
  }

  let length = 0;
  for (let i = 1; i <= SAMPLES; i++) {
    length += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
  }

  const tip = { x: xs[SAMPLES], y: ys[SAMPLES] };
  const dir = { x: dirX, y: dirY };

  if (length < 0.5) {
    return { body: '', gloss: '', glossWidth: 0, tip, dir, length };
  }

  const thick = width - TONGUE_EDGE_WIDTH;
  const padR =
    thick *
    0.8 *
    smooth(clamp(length / PAD_GROW, 0, 1)) *
    (1 + 0.26 * bulge + 0.2 * stretch);
  const girth = 1 - 0.16 * stretch + 0.18 * plump;

  const nx = new Float32Array(SAMPLES + 1);
  const ny = new Float32Array(SAMPLES + 1);
  const hw = new Float32Array(SAMPLES + 1);
  let lastTx = dirX;
  let lastTy = dirY;
  for (let i = 0; i <= SAMPLES; i++) {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(SAMPLES, i + 1);
    let tx = xs[i1] - xs[i0];
    let ty = ys[i1] - ys[i0];
    const tl = Math.hypot(tx, ty);
    if (tl < 0.001) {
      tx = lastTx;
      ty = lastTy;
    } else {
      tx /= tl;
      ty /= tl;
    }
    lastTx = tx;
    lastTy = ty;
    nx[i] = -ty;
    ny[i] = tx;

    const s = ss[i];
    const root = 0.78 + 0.22 * smooth(Math.min(1, (s * length) / ROOT_LEN));
    const base = (thick / 2) * (1 - 0.1 * s) * root * girth;
    const fromTip = (1 - s) * length;
    const pad = fromTip < PAD_LEN ? smooth(1 - fromTip / PAD_LEN) : 0;
    hw[i] =
      (base + Math.max(0, padR - base) * pad) * (1 + 0.12 * bulge * s * s);
  }

  const parts: string[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    parts.push(
      `${i === 0 ? 'M' : 'L'}${r1(xs[i] + nx[i] * hw[i])} ${r1(
        ys[i] + ny[i] * hw[i],
      )}`,
    );
  }
  const tipTx = ny[SAMPLES];
  const tipTy = -nx[SAMPLES];
  for (let k = 1; k <= 10; k++) {
    const a = (k * Math.PI) / 11;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    parts.push(
      `L${r1(
        xs[SAMPLES] + (nx[SAMPLES] * cos + tipTx * sin) * hw[SAMPLES],
      )} ${r1(ys[SAMPLES] + (ny[SAMPLES] * cos + tipTy * sin) * hw[SAMPLES])}`,
    );
  }
  for (let i = SAMPLES; i >= 0; i--) {
    parts.push(`L${r1(xs[i] - nx[i] * hw[i])} ${r1(ys[i] - ny[i] * hw[i])}`);
  }
  const baseTx = ny[0];
  const baseTy = -nx[0];
  for (let k = 1; k <= 6; k++) {
    const a = (k * Math.PI) / 7;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    parts.push(
      `L${r1(xs[0] - (nx[0] * cos + baseTx * sin * BASE_CAP) * hw[0])} ${r1(
        ys[0] - (ny[0] * cos + baseTy * sin * BASE_CAP) * hw[0],
      )}`,
    );
  }
  parts.push('Z');

  let gloss = '';
  if (length > 28) {
    const g: string[] = [];
    for (let i = 0; i <= SAMPLES; i++) {
      if (ss[i] < GLOSS_FROM || (1 - ss[i]) * length < PAD_LEN) continue;
      g.push(
        `${g.length === 0 ? 'M' : 'L'}${r1(
          xs[i] + nx[i] * side * hw[i] * 0.4,
        )} ${r1(ys[i] + ny[i] * side * hw[i] * 0.4)}`,
      );
    }
    if (g.length > 1) gloss = g.join('');
    const r = hw[SAMPLES];
    gloss += `M${r1(
      xs[SAMPLES] + (nx[SAMPLES] * side * 0.42 - tipTx * 0.12) * r,
    )} ${r1(
      ys[SAMPLES] + (ny[SAMPLES] * side * 0.42 - tipTy * 0.12) * r,
    )}h0.01`;
  }

  return {
    body: parts.join(''),
    gloss,
    glossWidth: Math.max(1.5, thick * 0.26),
    tip,
    dir,
    length,
  };
}
