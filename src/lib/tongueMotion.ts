export interface Pt {
  x: number;
  y: number;
}

export const TONGUE_WIDTH = 8;
export const TONGUE_EDGE = '#e11d48';
export const TONGUE_EDGE_WIDTH = 1;
export const TONGUE_ROOT_SHADE = '#090506';
export const TONGUE_GLOSS = 'rgba(255, 255, 255, 0.5)';

const BODY_SAMPLES = 22;
const TIP_SAMPLES = 12;
const SAMPLES = BODY_SAMPLES + TIP_SAMPLES;
const ARC_STEPS = 32;
const PAD_LEN = 18;
const PAD_GROW = 48;
const BASE_CAP = 0.35;
const ROOT_LEN = 14;
const REST_LENGTH = 200;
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
}

export function tongueTiming(
  distance: number,
  scale = 1,
  extendStretch = 1,
): TongueTiming {
  const extend = clamp(170 + distance * 0.32, 210, 340) * scale * extendStretch;
  const hold = 110 * scale;
  const retract = clamp(230 + distance * 0.36, 300, 460) * scale;
  const total = extend + hold + retract;
  return {
    extend,
    hold,
    retract,
    total,
    hitAt: extend / total,
    holdEnd: (extend + hold) / total,
  };
}

export const extendEase = (x: number) => 1 - Math.pow(1 - x, 2.6);
export const followExtendEase = (x: number) => x * (1.5 - 0.5 * x);
export const retractEase = (x: number) => x * (0.3 + x * (1.5 - 0.8 * x));

export const archLift = (distance: number) => clamp(distance * 0.075, 3, 23);

export function bowSideFor(p0: Pt, p2: Pt): 1 | -1 {
  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  if (Math.abs(dx) < 1) return dy >= 0 ? -1 : 1;
  return dx > 0 ? -1 : 1;
}

export function aimControl(p0: Pt, p2: Pt, bowSide: 1 | -1): Pt {
  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  const dist = Math.hypot(dx, dy) || 1;
  const bow = clamp(dist * 0.17, 8, 52) * bowSide;
  return {
    x: (p0.x + p2.x) / 2 + (-dy / dist) * bow,
    y: (p0.y + p2.y) / 2 + (dx / dist) * bow,
  };
}

export const hitWave = (sinceHitMs: number, distance: number) =>
  sinceHitMs < 0
    ? 0
    : -clamp(distance * 0.055, 6, 18) *
      Math.exp(-sinceHitMs / 150) *
      Math.sin((2 * Math.PI * sinceHitMs) / 240);

export const castSwell = (extendU: number, distance: number) =>
  extendU <= 0 || extendU >= 1
    ? 0
    : clamp(distance * 0.08, 4, 24) * extendEase(extendU) * (1 - extendU);

export const hitPush = (h: number) =>
  h <= 0 || h >= 1 ? 0 : 12 * Math.sin(Math.PI * h) * (1 - h);

export const impactSquash = (sinceHitMs: number) =>
  Math.exp(-sinceHitMs / 60) * Math.cos((2 * Math.PI * sinceHitMs) / 130);

const BULGE_TAIL_MS = 70;
const WAG_CYCLES = 1.15;
const WAG_TURNS = 1.6;

export interface TonguePhase {
  hitAt: number;
  holdEnd: number;
  total: number;
}

export interface TongueFrame {
  reach: number;
  push: number;
  wave: number;
  wag: number;
  wagPhase: number;
  bulge: number;
  stretch: number;
  sinceHit: number;
  retractU: number;
}

export function tongueFrame(
  t: number,
  phase: TonguePhase,
  distance: number,
  options: { lively?: boolean; caught?: boolean; follow?: boolean } = {},
): TongueFrame {
  const lively = options.lively ?? true;
  const caught = lively && (options.caught ?? true);
  const ease = options.follow ? followExtendEase : extendEase;
  const holdMs = (phase.holdEnd - phase.hitAt) * phase.total;
  const sinceHit = t > phase.hitAt ? (t - phase.hitAt) * phase.total : -1;
  const retractU =
    t > phase.holdEnd ? (t - phase.holdEnd) / (1 - phase.holdEnd) : 0;

  let reach: number;
  let push = 0;
  let wave = 0;
  let wag = 0;
  let stretch = 0;
  if (t <= phase.hitAt) {
    const u = phase.hitAt > 0 ? t / phase.hitAt : 1;
    reach = ease(u);
    if (lively) {
      wave = castSwell(u, distance);
      stretch = Math.pow(1 - u, 1.4);
    }
  } else if (t <= phase.holdEnd) {
    reach = 1;
    if (caught) push = hitPush(sinceHit / Math.max(1, holdMs));
  } else {
    reach = 1 - retractEase(retractU);
    if (lively) {
      wag =
        clamp(distance * 0.022, 2.5, 6) *
        Math.sin(Math.PI * Math.min(1, retractU * 1.15)) *
        (1 - 0.5 * retractU);
      stretch = 0.5 * Math.sin(Math.PI * retractU);
    }
  }
  if (caught) wave += hitWave(sinceHit, distance);

  const bulgeMs = holdMs + BULGE_TAIL_MS;
  const bulge =
    caught && sinceHit >= 0 && sinceHit < bulgeMs
      ? Math.sin((Math.PI * sinceHit) / bulgeMs)
      : 0;

  return {
    reach,
    push,
    wave,
    wag,
    wagPhase: retractU * WAG_TURNS,
    bulge,
    stretch,
    sinceHit,
    retractU,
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
  wave?: number;
  wag?: number;
  wagPhase?: number;
  stretch?: number;
  lift?: number;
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

const lobe = (s: number) => 11.54 * s * s * (1 - s) * (1 - (2 / 3) * s);
const sway = (s: number) => 16 * s * s * (1 - s) * (1 - s);
const lobeSlope = (s: number) => 11.54 * s * (2 - 5 * s + (8 / 3) * s * s);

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
  const wave = options.wave ?? 0;
  const wag = options.wag ?? 0;
  const wagPhase = options.wagPhase ?? 0;
  const stretch = options.stretch ?? 0;
  const side = options.side ?? 1;
  const ox = options.ox ?? 0;
  const oy = options.oy ?? 0;

  const chordX = p2.x - p0.x;
  const chordY = p2.y - p0.y;
  const chordLen = Math.hypot(chordX, chordY) || 1;
  let normX = -chordY / chordLen;
  let normY = chordX / chordLen;
  if (normX * (c.x - p0.x) + normY * (c.y - p0.y) < 0) {
    normX = -normX;
    normY = -normY;
  }
  const lift = options.lift ?? archLift(chordLen);

  const curveX = (q: number) =>
    (1 - q) * (1 - q) * p0.x +
    2 * q * (1 - q) * c.x +
    q * q * p2.x +
    normX * lift * lobe(q);
  const curveY = (q: number) =>
    (1 - q) * (1 - q) * p0.y +
    2 * q * (1 - q) * c.y +
    q * q * p2.y +
    normY * lift * lobe(q);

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

  let dirX =
    2 * (1 - u) * (c.x - p0.x) +
    2 * u * (p2.x - c.x) +
    normX * lift * lobeSlope(u);
  let dirY =
    2 * (1 - u) * (c.y - p0.y) +
    2 * u * (p2.y - c.y) +
    normY * lift * lobeSlope(u);
  if (Math.hypot(dirX, dirY) < 0.01) {
    dirX = c.x - p0.x;
    dirY = c.y - p0.y;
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
    let k = 0;
    if (i > 0 && i < SAMPLES && wave !== 0) k += wave * sway(s);
    if (i > 0 && wag !== 0) {
      k += wag * s * s * Math.sin(2 * Math.PI * (WAG_CYCLES * s - wagPhase));
    }
    const slide =
      push !== 0 && i > BODY_SAMPLES
        ? push * smooth((i - BODY_SAMPLES) / TIP_SAMPLES)
        : 0;
    xs[i] = curveX(s * u) + normX * k + dirX * slide - ox;
    ys[i] = curveY(s * u) + normY * k + dirY * slide - oy;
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

  const thick =
    (width - TONGUE_EDGE_WIDTH) *
    clamp(Math.sqrt(REST_LENGTH / Math.max(length, 1)), 0.88, 1);
  const padR =
    thick * 0.8 * smooth(clamp(length / PAD_GROW, 0, 1)) * (1 + 0.45 * bulge);
  const lean = 1 - 0.16 * clamp(stretch, 0, 1);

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
    const base = (thick / 2) * (1 - 0.14 * s) * root * lean;
    const fromTip = (1 - s) * length;
    const pad = fromTip < PAD_LEN ? smooth(1 - fromTip / PAD_LEN) : 0;
    hw[i] =
      (base + Math.max(0, padR - base) * pad) * (1 + 0.4 * bulge * s * s);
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
