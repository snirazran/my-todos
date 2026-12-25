import { PACK_RATIO, PACK_TEAR, type PackTier } from './tiers';

const COLS = 28;
const BODY_ROWS = 30;
const STRIP_ROWS = 4;
const PERSPECTIVE = 700 / 235;
const MAX_TILT = (20 * Math.PI) / 180;
const LIFT = 105 / 235;
const DRIFT = 15 / 235;
const UNDERSIDE = 0.28;
const FLOATS = 5;

const VERTEX = `
attribute vec2 a_at;
attribute vec2 a_uv;
attribute float a_shade;
uniform vec2 u_size;
varying vec2 v_uv;
varying float v_shade;
void main() {
  v_uv = a_uv;
  v_shade = a_shade;
  gl_Position = vec4(a_at.x / u_size.x * 2.0 - 1.0, 1.0 - a_at.y / u_size.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
uniform sampler2D u_art;
uniform sampler2D u_foil;
uniform sampler2D u_logo;
uniform vec2 u_span;
uniform float u_tilt;
uniform float u_holo;
uniform float u_glare;
uniform float u_crumple;
uniform float u_alpha;
varying vec2 v_uv;
varying float v_shade;

const float RATIO = ${PACK_RATIO.toFixed(5)};

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float facet(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  float near = 9.0;
  float shade = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      vec2 q = cell + o;
      vec2 r = o + vec2(hash(q), hash(q + 19.7)) - f;
      float d = dot(r, r);
      if (d < near) {
        near = d;
        float a = hash(q + 7.3) * 6.2832;
        shade = 0.55 * dot(r, vec2(cos(a), sin(a))) + (hash(q + 3.1) - 0.5) * 0.5;
      }
    }
  }
  return shade;
}

void main() {
  vec4 art = texture2D(u_art, vec2(v_uv.x, (v_uv.y - u_span.x) / (u_span.y - u_span.x)));
  if (art.a < 0.004) discard;
  vec3 base = art.rgb / art.a;
  vec2 at = vec2(v_uv.x - 0.5, (v_uv.y - 0.5) * RATIO);
  float logo = texture2D(u_logo, v_uv).r;
  float strength = (0.5 + 0.4 * abs(u_tilt)) * u_holo * mix(1.0, 0.15, logo);

  vec2 slide = vec2(u_tilt * 0.55, u_tilt * 0.25 * RATIO);
  vec3 foil = texture2D(u_foil, 0.5 + (at - slide) * 0.45).rgb;
  vec3 tint = base * foil / max(0.62, max(foil.r, max(foil.g, foil.b)) * 0.9);
  vec3 over = mix(2.0 * base * foil, 1.0 - 2.0 * (1.0 - base) * (1.0 - foil), step(0.5, base));
  vec3 screen = 1.0 - (1.0 - base) * (1.0 - foil);
  vec3 color = mix(base, tint * 0.55 + over * 0.25 + screen * 0.2, strength);

  float band = at.x + 0.55 * at.y - u_tilt * 0.9;
  float wide = exp(-pow(abs(band + 0.02) / 0.15, 2.0));
  float slim = exp(-pow(abs(band - 0.3) / 0.036, 2.0));
  float glare = (wide * 0.45 + slim * 0.25) * u_glare * mix(1.0, 0.3, logo);
  color += glare * (0.5 + base * 0.7);

  if (u_crumple > 0.001) {
    vec2 p = at * 5.2 + 0.35 * sin(at.yx * 9.0) + 3.7;
    float fold = 0.0;
    fold += facet(p);
    fold += facet(p + vec2(0.11, 0.05));
    fold += facet(p + vec2(-0.06, 0.1));
    fold += 0.6 * facet(p * 2.1 + 5.0);
    color *= 1.0 + clamp(fold * 0.24, -0.3, 0.22) * u_crumple;
  }

  color = clamp(color * (1.0 - v_shade), 0.0, 1.0);
  gl_FragColor = vec4(color * art.a, art.a) * u_alpha;
}`;

export type PackPose = {
  x: number;
  y: number;
  width: number;
  tilt: number;
  rotate: number;
  scaleX: number;
  scaleY: number;
  squeeze: number;
  crumple: number;
  alpha: number;
};

export type TearSide = 1 | -1;

export type StripPose = {
  tear: number;
  side?: TearSide;
  flying: null | { x: number; y: number; rotate: number; flip: number; alpha: number };
};

export type HoloLook = { shine: number; strength: number; glare?: number };

export type PackScene = {
  pack: PackPose | null;
  strip: StripPose | null;
  holo: HoloLook;
};

export type PackPainter = {
  resize: (width: number, height: number) => void;
  paint: (scene: PackScene) => void;
  dress: (art: PackImages) => void;
  dispose: () => void;
};

export type PackImages = {
  body: HTMLImageElement;
  strip: HTMLImageElement;
  foil: HTMLImageElement;
  logo: HTMLImageElement;
};

const images = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string) {
  const known = images.get(src);
  if (known) return known;
  const request = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => {
      images.delete(src);
      reject(new Error(`Could not load ${src}`));
    };
    image.src = src;
  });
  images.set(src, request);
  return request;
}

export async function loadPackImages(tier: PackTier): Promise<PackImages> {
  const [body, strip, foil, logo] = await Promise.all([
    loadImage(`/packs/pack-${tier}-body.webp`),
    loadImage(`/packs/pack-${tier}-strip.webp`),
    loadImage('/packs/holo-foil.webp'),
    loadImage('/packs/logo-mask.webp'),
  ]);
  return { body, strip, foil, logo };
}

export function warmPacks() {
  for (const tier of ['simple', 'fancy', 'amazing'] as const) {
    void loadPackImages(tier).catch(() => {});
  }
}

type Point = { x: number; y: number };

export function placePackPoint(pose: PackPose, u: number, v: number, lift = 0, drift = 0): Point {
  const { width } = pose;
  const height = width * PACK_RATIO;
  let x = (u - 0.5) * width;
  let y = (v - 0.5) * height;

  if (pose.squeeze) {
    const waist = Math.sin(Math.PI * Math.min(1, Math.max(0, (v - PACK_TEAR) / (1 - PACK_TEAR)) * 0.94 + 0.03));
    x *= 1 - 0.15 * pose.squeeze * waist;
  }
  if (pose.crumple) {
    const c = pose.crumple * width;
    x += c * 0.021 * (Math.sin(v * 9 + 1) + Math.sin(v * 5.3 + u * 4));
    y += c * 0.024 * (Math.sin(u * 7 + 2) + Math.sin(u * 4.1 - v * 5));
    const fold = Math.abs(u - 0.5) * 2;
    x *= 1 - 0.16 * pose.crumple * fold * (0.6 + 0.4 * Math.sin(v * 8 + 0.6));
    y *= 1 - 0.1 * pose.crumple * (0.5 + 0.5 * Math.sin(u * 5 + 1.4));
  }

  x += drift * width;
  y -= lift * width;

  const angle = pose.tilt * MAX_TILT;
  if (angle) {
    const depth = PERSPECTIVE * width;
    const zoom = depth / (depth + x * Math.sin(angle));
    x = x * Math.cos(angle) * zoom;
    y *= zoom;
  }
  x *= pose.scaleX;
  y *= pose.scaleY;
  const cos = Math.cos(pose.rotate);
  const sin = Math.sin(pose.rotate);
  return { x: pose.x + x * cos - y * sin, y: pose.y + x * sin + y * cos };
}

export const tearPoint = (tear: number, side: TearSide) => (side > 0 ? tear : 1 - tear);

function curl(u: number, tear: number, side: TearSide = 1) {
  const d = Math.max(0, tear - tearPoint(u, side));
  return { d, lift: d ** 1.5 * LIFT, drift: d * d * DRIFT * side };
}

const FLAT: PackPose = {
  x: 0, y: 0, width: 1, tilt: 0, rotate: 0, scaleX: 1, scaleY: 1, squeeze: 0, crumple: 0, alpha: 1,
};

export function placeStripPoint(pose: PackPose, strip: StripPose, u: number, v: number): Point {
  const side = strip.side ?? 1;
  const { lift, drift } = curl(u, strip.tear, side);
  const { flying } = strip;
  if (!flying) return placePackPoint(pose, u, v, lift, drift);
  const middle = { x: 0.06 * strip.tear * side, y: (PACK_TEAR / 2 - 0.5) * PACK_RATIO - 0.18 * strip.tear };
  const at = placePackPoint(FLAT, u, v, lift, drift);
  const x = (at.x - middle.x) * pose.width * flying.flip;
  const y = (at.y - middle.y) * pose.width;
  const cos = Math.cos(flying.rotate);
  const sin = Math.sin(flying.rotate);
  return { x: flying.x + x * cos - y * sin, y: flying.y + x * sin + y * cos };
}

export function stripRest(pose: PackPose, tear: number, side: TearSide = 1): Point {
  return placePackPoint(pose, 0.5 + 0.06 * tear * side, PACK_TEAR / 2, 0.18 * tear, 0);
}

function gridIndices(rows: number) {
  const out: number[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const a = row * (COLS + 1) + col;
      const b = a + COLS + 1;
      out.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return new Uint16Array(out);
}

function fillBody(out: Float32Array, pose: PackPose) {
  let i = 0;
  for (let row = 0; row <= BODY_ROWS; row += 1) {
    const v = PACK_TEAR + (1 - PACK_TEAR) * (row / BODY_ROWS);
    for (let col = 0; col <= COLS; col += 1) {
      const u = col / COLS;
      const at = placePackPoint(pose, u, v);
      out[i++] = at.x;
      out[i++] = at.y;
      out[i++] = u;
      out[i++] = v;
      out[i++] = 0;
    }
  }
}

function fillStrip(out: Float32Array, pose: PackPose, strip: StripPose) {
  let i = 0;
  for (let row = 0; row <= STRIP_ROWS; row += 1) {
    const v = PACK_TEAR * (row / STRIP_ROWS);
    for (let col = 0; col <= COLS; col += 1) {
      const u = col / COLS;
      const at = placeStripPoint(pose, strip, u, v);
      out[i++] = at.x;
      out[i++] = at.y;
      out[i++] = u;
      out[i++] = v;
      out[i++] = Math.min(1, curl(u, strip.tear, strip.side).d * 1.15) * UNDERSIDE;
    }
  }
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

function glPainter(canvas: HTMLCanvasElement, art: PackImages): PackPainter | null {
  const options = { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false };
  const modern = canvas.getContext('webgl2', options) as WebGL2RenderingContext | null;
  const gl = (modern ?? canvas.getContext('webgl', options)) as WebGLRenderingContext | null;
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const handles: (WebGLTexture | null)[] = [];
  const texture = (image: HTMLImageElement, unit: number, repeat: boolean) => {
    handles[unit] ??= gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, handles[unit]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    const mip = !!modern || repeat;
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  };
  texture(art.body, 0, false);
  texture(art.strip, 1, false);
  texture(art.foil, 2, true);
  texture(art.logo, 3, false);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const at = {
    size: uniform('u_size'),
    art: uniform('u_art'),
    span: uniform('u_span'),
    tilt: uniform('u_tilt'),
    holo: uniform('u_holo'),
    glare: uniform('u_glare'),
    crumple: uniform('u_crumple'),
    alpha: uniform('u_alpha'),
  };
  gl.uniform1i(uniform('u_foil'), 2);
  gl.uniform1i(uniform('u_logo'), 3);

  const mesh = (rows: number) => {
    const data = new Float32Array((rows + 1) * (COLS + 1) * FLOATS);
    const indices = gridIndices(rows);
    const vertices = gl.createBuffer();
    const order = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    return { data, vertices, order, count: indices.length };
  };
  const body = mesh(BODY_ROWS);
  const strip = mesh(STRIP_ROWS);
  const slots = (['a_at', 'a_uv', 'a_shade'] as const).map((name) => gl.getAttribLocation(program, name));
  const sizes = [2, 2, 1];

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const draw = (part: typeof body, unit: number, from: number, to: number, crumple: number, alpha: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, part.vertices);
    gl.bufferData(gl.ARRAY_BUFFER, part.data, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.order);
    let offset = 0;
    slots.forEach((slot, index) => {
      if (slot >= 0) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, sizes[index], gl.FLOAT, false, FLOATS * 4, offset);
      }
      offset += sizes[index] * 4;
    });
    gl.uniform1i(at.art, unit);
    gl.uniform2f(at.span, from, to);
    gl.uniform1f(at.crumple, crumple);
    gl.uniform1f(at.alpha, alpha);
    gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_SHORT, 0);
  };

  return {
    resize(width, height) {
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const across = Math.round(width * dpr);
      const down = Math.round(height * dpr);
      if (canvas.width !== across) canvas.width = across;
      if (canvas.height !== down) canvas.height = down;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at.size, width, height);
    },
    paint({ pack, strip: top, holo }) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!pack) return;
      gl.uniform1f(at.tilt, holo.shine);
      gl.uniform1f(at.holo, holo.strength);
      gl.uniform1f(at.glare, holo.glare ?? 1);
      if (pack.alpha > 0) {
        fillBody(body.data, pack);
        draw(body, 0, PACK_TEAR, 1, Math.min(1, pack.crumple + pack.squeeze * 0.14), pack.alpha);
      }
      if (top) {
        fillStrip(strip.data, pack, top);
        draw(strip, 1, 0, PACK_TEAR, 0, top.flying?.alpha ?? pack.alpha);
      }
    },
    dress(next) {
      texture(next.body, 0, false);
      texture(next.strip, 1, false);
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

function flatPainter(canvas: HTMLCanvasElement, first: PackImages): PackPainter {
  let art = first;
  const ctx = canvas.getContext('2d');
  let dpr = 1;
  return {
    resize(width, height) {
      dpr = Math.min(2.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    },
    paint({ pack, strip }) {
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!pack) return;
      const height = pack.width * PACK_RATIO;
      const place = (x: number, y: number, rotate: number, sx: number, sy: number) => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.translate(x, y);
        ctx.rotate(rotate);
        ctx.scale(sx, sy);
      };
      const turn = Math.cos(pack.tilt * MAX_TILT);
      ctx.globalAlpha = Math.max(0, pack.alpha);
      place(pack.x, pack.y, pack.rotate, pack.scaleX * turn, pack.scaleY);
      ctx.drawImage(art.body, -pack.width / 2, (PACK_TEAR - 0.5) * height, pack.width, (1 - PACK_TEAR) * height);
      if (!strip) return;
      const stripHeight = PACK_TEAR * height;
      if (strip.flying) {
        const { flying } = strip;
        ctx.globalAlpha = Math.max(0, flying.alpha);
        place(flying.x, flying.y, flying.rotate, flying.flip, 1);
        ctx.drawImage(art.strip, -pack.width / 2, -stripHeight / 2, pack.width, stripHeight);
        return;
      }
      const side = strip.side ?? 1;
      ctx.translate((side * pack.width) / 2, -height / 2 + stripHeight);
      ctx.rotate(side * 0.5 * strip.tear ** 1.3);
      ctx.drawImage(art.strip, side > 0 ? -pack.width : 0, -stripHeight, pack.width, stripHeight);
    },
    dress(next) {
      art = next;
    },
    dispose() {},
  };
}

export function createHoloPainter(canvas: HTMLCanvasElement, art: PackImages): PackPainter | null {
  try {
    return glPainter(canvas, art);
  } catch {
    return null;
  }
}

export function createPackPainter(canvas: HTMLCanvasElement, art: PackImages): PackPainter {
  return createHoloPainter(canvas, art) ?? flatPainter(canvas, art);
}
