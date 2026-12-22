import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PIECE_PATHS, PIECE_VIEW, PIECE_VIEWBOX } from '../src/lib/quests/puzzleShape.ts';

const DIR = fileURLToPath(new URL('../public/gala/', import.meta.url));
const SIZE = 1440;
const PIECE = 720;

const bursts = [
  { x: 60, y: 60, r: 47, rays: 20, color: '#ffd25e', core: '#fff3c2' },
  { x: 150, y: 30, r: 30, rays: 18, color: '#7fdcff', core: '#e4f8ff' },
  { x: 235, y: 47, r: 40, rays: 18, color: '#ff8db4', core: '#ffe1ec' },
  { x: 35, y: 145, r: 25, rays: 16, color: '#b9a2ff', core: '#eee7ff' },
  { x: 264, y: 126, r: 27, rays: 16, color: '#ffd25e', core: '#fff3c2' },
];

function burst({ x, y, r, rays, color, core }) {
  const lines = Array.from({ length: rays }, (_, i) => {
    const angle = (i * 2 * Math.PI) / rays;
    const reach = i % 2 ? r * 0.8 : r;
    const at = d => `${(x + Math.cos(angle) * d).toFixed(2)} ${(y + Math.sin(angle) * d).toFixed(2)}`;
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

const star = (x, y, s, fill = '#fff3c9') =>
  `<path transform="translate(${x} ${y}) scale(${s})" fill="${fill}" d="M0-5Q.8-.8 5 0Q.8.8 0 5Q-.8.8-5 0Q-.8-.8 0-5Z"/>`;
const dots = [[14, 18], [108, 14], [193, 13], [286, 14], [109, 76], [119, 96], [159, 73], [214, 88], [291, 88], [10, 86], [18, 112], [66, 122], [282, 165], [13, 190], [289, 196], [84, 112]]
  .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 0.9 : 1.35}" fill="#fff3c9"/>`).join('');

const frog = await readFile(`${DIR}frog.webp`);
const { width, height } = await sharp(frog).metadata();
const frogWidth = Math.round(SIZE * 0.925);
const frogImage = await sharp(frog).resize(frogWidth).toBuffer();
const frogTop = SIZE - Math.round((frogWidth * height) / width) + Math.round(SIZE * 0.03);

const sky = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 300 300">
  <defs>
    <linearGradient id="night" x2="0" y2="1"><stop stop-color="#1c1f5c"/><stop offset=".5" stop-color="#46308f"/><stop offset="1" stop-color="#7a45b4"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="#ffdf9e" stop-opacity=".8"/><stop offset=".55" stop-color="#f3a6c4" stop-opacity=".32"/><stop offset="1" stop-color="#b877dd" stop-opacity="0"/></radialGradient>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
  </defs>
  <path fill="url(#night)" d="M0 0h300v300H0Z"/>
  <ellipse cx="150" cy="190" rx="165" ry="130" fill="url(#glow)"/>
  ${dots}${bursts.map(burst).join('')}
  ${star(120, 60, 0.9)}${star(182, 74, 0.75)}${star(90, 128, 0.8)}${star(278, 180, 0.8)}
</svg>`;

const scene = await sharp(Buffer.from(sky))
  .composite([{
    input: await sharp(frogImage)
      .extract({ left: 0, top: 0, width: frogWidth, height: SIZE - frogTop }).png().toBuffer(),
    left: Math.round((SIZE - frogWidth) / 2), top: frogTop,
  }])
  .png().toBuffer();
await writeFile(`${DIR}scene.webp`, await sharp(scene).webp({ quality: 90, effort: 6 }).toBuffer());

await Promise.all(PIECE_PATHS.map(async (path, tile) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PIECE}" height="${PIECE}" viewBox="${PIECE_VIEWBOX}">
    <clipPath id="cut"><path d="${path}"/></clipPath>
    <g clip-path="url(#cut)">
      <image href="data:image/png;base64,${scene.toString('base64')}" x="${-(tile % 3) * 100}" y="${-Math.floor(tile / 3) * 100}" width="300" height="300"/>
      <path d="${path}" transform="translate(0 1.3)" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.6"/>
      <path d="${path}" transform="translate(0 -1)" fill="none" stroke="#150c3a" stroke-opacity=".34" stroke-width="2.4"/>
      <path d="${path}" fill="none" stroke="#1b1244" stroke-width="1.5"/>
    </g>
  </svg>`;
  await sharp(Buffer.from(svg), { unlimited: true }).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(`${DIR}piece-${tile}.webp`);
}));
console.log(`Cut ${PIECE_PATHS.length} pieces at ${PIECE}px (${Math.round((PIECE * 100) / PIECE_VIEW)}px per cell).`);
