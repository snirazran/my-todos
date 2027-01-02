import sharp from 'sharp';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOM_DIR = fileURLToPath(new URL('../public/room', import.meta.url));
const OUT_DIR = join(ROOM_DIR, 'shop');
const SHADOWED_SPOTS = ['window', 'wall-decor', 'door', 'dresser', 'lamp', 'floor-item', 'bed'];
const FLOOR_SHADOWED_SPOTS = new Set(['dresser', 'bed']);
const FLOOR_SHADOW_ALPHA = 57;
const MAX_ART = 768;
const ART_SHARE = 0.78;
const SHADOW = { color: { r: 15, g: 23, b: 42 }, alpha: 0.18, offset: 0.031, blur: 0.031 };

async function withoutFloorShadow(path) {
  const gain = 255 / (255 - FLOOR_SHADOW_ALPHA);
  return sharp(join(ROOM_DIR, path))
    .ensureAlpha()
    .linear([1, 1, 1, gain], [0, 0, 0, -FLOOR_SHADOW_ALPHA * gain])
    .png()
    .toBuffer();
}

async function bake(path, spot) {
  const source = FLOOR_SHADOWED_SPOTS.has(spot) ? await withoutFloorShadow(path) : join(ROOM_DIR, path);
  const art = await sharp(source)
    .resize({ width: MAX_ART, height: MAX_ART, fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .png()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = art.info;
  const canvasWidth = Math.round(width / ART_SHARE);
  const canvasHeight = Math.round(height / ART_SHARE);
  const left = Math.round((canvasWidth - width) / 2);
  const top = Math.round((canvasHeight - height) / 2);
  const extent = Math.max(width, height);
  const offset = Math.round(extent * SHADOW.offset);

  const placed = await sharp({
    create: { width: canvasWidth, height: canvasHeight, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: art.data, left, top: top + offset }])
    .png()
    .toBuffer();
  const silhouette = await sharp(placed).extractChannel('alpha').png().toBuffer();
  const mask = await sharp(silhouette)
    .blur(extent * SHADOW.blur)
    .linear(SHADOW.alpha, 0)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const shadow = await sharp({
    create: { width: canvasWidth, height: canvasHeight, channels: 3, background: SHADOW.color },
  })
    .joinChannel(mask, { raw: { width: canvasWidth, height: canvasHeight, channels: 1 } })
    .png()
    .toBuffer();

  const out = join(OUT_DIR, path);
  await mkdir(dirname(out), { recursive: true });
  await sharp(shadow)
    .composite([{ input: art.data, left, top }])
    .webp({ quality: 86, alphaQuality: 90, effort: 6 })
    .toFile(out);
}

const { themes } = JSON.parse(await readFile(join(ROOM_DIR, 'catalog.json'), 'utf8'));
const paths = new Map();
for (const theme of themes) {
  for (const spot of SHADOWED_SPOTS) {
    const item = theme.items[spot];
    if (!item) continue;
    paths.set(item.image, spot);
    for (const path of Object.values(item.colours ?? {})) paths.set(path, spot);
  }
}

await rm(OUT_DIR, { recursive: true, force: true });
await Promise.all([...paths].map(([path, spot]) => bake(path, spot)));
console.log(`furniture shop art: ${paths.size} images`);
