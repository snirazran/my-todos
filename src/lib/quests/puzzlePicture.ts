import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { PIECE_MARGIN, PIECE_PATHS, PIECE_VIEW, PIECE_VIEWBOX } from './puzzleShape';

const SIZE = 1440;
const PIECE = 720;
const UNIT = 5;
const FROG_WIDTH = 0.925;
const FROG_DROP = 0.03;

export type PuzzlePictureFiles = { scene: Buffer; pieces: Buffer[] };

const bursts = [
  { x: 60, y: 60, r: 47, rays: 20, color: '#ffd25e', core: '#fff3c2' },
  { x: 150, y: 30, r: 30, rays: 18, color: '#7fdcff', core: '#e4f8ff' },
  { x: 235, y: 47, r: 40, rays: 18, color: '#ff8db4', core: '#ffe1ec' },
  { x: 35, y: 145, r: 25, rays: 16, color: '#c4f088', core: '#f2ffdc' },
  { x: 264, y: 126, r: 27, rays: 16, color: '#ffd25e', core: '#fff3c2' },
];

type Burst = (typeof bursts)[number];

function burst({ x, y, r, rays, color, core }: Burst) {
  const lines = Array.from({ length: rays }, (_, i) => {
    const angle = (i * 2 * Math.PI) / rays;
    const reach = i % 2 ? r * 0.8 : r;
    const at = (d: number) => `${(x + Math.cos(angle) * d).toFixed(2)} ${(y + Math.sin(angle) * d).toFixed(2)}`;
    const [cx, cy] = at(reach).split(' ');
    return `<path d="M${at(r * 0.34)}L${at(reach)}" stroke-width="${(r * 0.055).toFixed(2)}"/>
      <circle cx="${cx}" cy="${cy}" r="${(r * 0.072).toFixed(2)}" fill="${i % 2 ? core : color}" stroke="none"/>`;
  }).join('');
  const sparks = Array.from({ length: rays / 2 }, (_, i) => {
    const angle = ((i + 0.25) * 4 * Math.PI) / rays;
    return `<circle cx="${(x + Math.cos(angle) * r * 0.2).toFixed(2)}" cy="${(y + Math.sin(angle) * r * 0.2).toFixed(2)}" r="${(r * 0.028).toFixed(2)}" fill="${core}"/>`;
  }).join('');
  return `<circle cx="${x}" cy="${y}" r="${r * 1.25}" fill="${color}" opacity=".13" filter="url(#soft)"/>
    <g stroke="${color}" stroke-linecap="round">${lines}</g>${sparks}`;
}

const star = (x: number, y: number, s: number, fill = '#fff3c9') =>
  `<path transform="translate(${x} ${y}) scale(${s})" fill="${fill}" d="M0-5Q.8-.8 5 0Q.8.8 0 5Q-.8.8-5 0Q-.8-.8 0-5Z"/>`;
const dots = [[14, 18], [108, 14], [193, 13], [286, 14], [109, 76], [119, 96], [159, 73], [214, 88], [291, 88], [10, 86], [18, 112], [66, 122], [282, 165], [13, 190], [289, 196], [84, 112]]
  .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 0.9 : 1.35}" fill="#fff3c9"/>`).join('');

const SKY = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 300 300">
  <defs>
    <linearGradient id="night" x2="0" y2="1"><stop stop-color="#0c3233"/><stop offset=".5" stop-color="#17603f"/><stop offset="1" stop-color="#3f9143"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="#ffdf9e" stop-opacity=".8"/><stop offset=".55" stop-color="#d8ef8e" stop-opacity=".3"/><stop offset="1" stop-color="#8fd06a" stop-opacity="0"/></radialGradient>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
  </defs>
  <path fill="url(#night)" d="M0 0h300v300H0Z"/>
  <ellipse cx="150" cy="190" rx="165" ry="130" fill="url(#glow)"/>
  ${dots}${bursts.map(burst).join('')}
  ${star(120, 60, 0.9)}${star(182, 74, 0.75)}${star(90, 128, 0.8)}${star(278, 180, 0.8)}
</svg>`;

export async function composeScene(frog: Buffer, bleed = 0) {
  const { width, height } = await sharp(frog).metadata();
  const frogWidth = Math.round(SIZE * FROG_WIDTH * (1 + 2 * bleed));
  const frogHeight = Math.round((frogWidth * height!) / width!);
  const left = Math.round((SIZE - frogWidth) / 2);
  const top = SIZE - frogHeight + Math.round(SIZE * FROG_DROP);
  const visible = { left: Math.max(0, -left), top: Math.max(0, -top) };
  const input = await sharp(await sharp(frog).resize(frogWidth, frogHeight, { fit: 'fill' }).png().toBuffer())
    .extract({ ...visible, width: Math.min(SIZE, frogWidth), height: SIZE - Math.max(0, top) })
    .png().toBuffer();
  return sharp(Buffer.from(SKY))
    .composite([{ input, left: Math.max(0, left), top: Math.max(0, top) }])
    .png().toBuffer();
}

export const squareScene = (picture: Buffer) =>
  sharp(picture).rotate().resize(SIZE, SIZE, { fit: 'cover' }).flatten({ background: '#12402f' }).png().toBuffer();

const outline = (path: string, inner: string) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${PIECE}" height="${PIECE}" viewBox="${PIECE_VIEWBOX}">
    <clipPath id="cut"><path d="${path}"/></clipPath>
    <g clip-path="url(#cut)" stroke-linejoin="round">${inner}</g>
  </svg>`);

export async function cutPuzzle(scene: Buffer): Promise<PuzzlePictureFiles> {
  const margin = PIECE_MARGIN * UNIT;
  const sheet = await sharp(await sharp(scene).resize(300 * UNIT, 300 * UNIT).png({ compressionLevel: 1 }).toBuffer())
    .extend({ top: margin, bottom: margin, left: margin, right: margin, background: '#0000' })
    .png({ compressionLevel: 1 }).toBuffer();
  const pieces = await Promise.all(PIECE_PATHS.map(async (path, tile) => {
    const area = {
      left: (tile % 3) * 100 * UNIT, top: Math.floor(tile / 3) * 100 * UNIT,
      width: PIECE_VIEW * UNIT, height: PIECE_VIEW * UNIT,
    };
    const part = await sharp(sheet).extract(area).resize(PIECE, PIECE).png({ compressionLevel: 1 }).toBuffer();
    return sharp(part)
      .composite([
        { input: outline(path, `<path d="${path}" fill="#fff"/>`), blend: 'dest-in' },
        { input: outline(path, `<path d="${path}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="5"/>
          <path d="${path}" fill="none" stroke="#12391b" stroke-width="1.8"/>`) },
      ])
      .webp({ quality: 88, alphaQuality: 100, effort: 4 }).toBuffer();
  }));
  return { scene: await sharp(scene).webp({ quality: 90, effort: 4 }).toBuffer(), pieces };
}

export const pictureId = (...parts: Buffer[]) =>
  parts.reduce((hash, part) => hash.update(part), createHash('sha256')).digest('hex').slice(0, 16);

export const pictureStoragePath = (id: string, file: string) => `puzzle-events/${id}/${file}.webp`;
