import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const RIV = join(ROOT, 'public/frog_idle.riv');
const SOURCES = join(ROOT, 'src/lib/skins/itemArtSources.json');
const OUT_DIR = join(ROOT, 'public/items');
const MANIFEST = join(ROOT, 'src/lib/skins/itemArt.generated.ts');
const CANVAS = 384;
const LARGE_CANVAS = 768;
const OPTICAL_SIZE = 0.52;
const MAX_EXTENT = 0.8;
const FLOOR = 0.74;

const SKIN_TEXTURE = /-(Body|L-Hand|R-Hand|R-HAND)$|\s(L-Hand|R-Hand)( v\d+)?$/;
const NOT_ITEMS = new Set([
  'heart',
  'question-mark',
  'Sea-Symbol - Hat',
  'Green Adventure Backpack',
  'Pink Adventure Backpack',
  'Candy Cane Stripes Body v3',
  'Gingerbread Body v3',
  'Snowy Frost Body v3',
  'Confetti Pop Body',
  'Midnight Sky Body',
  'Gold Glitter Body v2',
]);

const assetName = (name) => name && name.replace(/ WEBP$/, '');

const isPrintable = (b) => b >= 0x20 && b <= 0x7e;

function nameBefore(buf, offset) {
  const start = Math.max(0, offset - 200);
  let end = offset;
  while (end > start) {
    while (end > start && !isPrintable(buf[end - 1])) end -= 1;
    let runStart = end;
    while (runStart > start && isPrintable(buf[runStart - 1])) runStart -= 1;
    let best = null;
    for (let e = end; e - runStart >= 3; e -= 1) {
      for (let k = runStart; e - k >= 3; k += 1) {
        if (buf[k - 1] === e - k && (!best || e - k > best.length)) {
          best = buf.toString('latin1', k, e);
        }
      }
    }
    if (best) return best;
    end = runStart;
  }
  return null;
}

function embeddedImages(buf) {
  const images = [];
  let i = 0;
  while ((i = buf.indexOf('RIFF', i, 'latin1')) >= 0) {
    if (buf.toString('latin1', i + 8, i + 12) !== 'WEBP') {
      i += 4;
      continue;
    }
    const size = buf.readUInt32LE(i + 4) + 8;
    images.push({ name: assetName(nameBefore(buf, i)), bytes: buf.subarray(i, i + size) });
    i += size;
  }
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  i = 0;
  while ((i = buf.indexOf(PNG, i)) >= 0) {
    const iend = buf.indexOf('IEND', i, 'latin1');
    if (iend < 0) break;
    images.push({ name: assetName(nameBefore(buf, i)), bytes: buf.subarray(i, iend + 8) });
    i = iend + 8;
  }
  return images;
}

async function drawItem({ data: trimmed, info }, canvas) {
  const aspect = info.width / info.height;
  const wideBoost = 1 + 0.15 * Math.min(Math.max(aspect - 1, 0), 1.2);
  const scale = Math.min(
    (OPTICAL_SIZE * canvas * wideBoost) / Math.sqrt(info.width * info.height),
    (MAX_EXTENT * canvas) / info.width,
    (MAX_EXTENT * canvas) / info.height,
  );
  const width = Math.max(1, Math.round(info.width * scale));
  const height = Math.max(1, Math.round(info.height * scale));
  const shadowDrop = Math.round(canvas * 0.028);
  const shadowShift = Math.round(canvas * 0.005);
  const shadowBlur = canvas * 0.004;
  const pad = Math.ceil(shadowBlur * 3) + 1;
  const left = Math.floor((canvas - width) / 2);
  const top = Math.max(
    Math.floor((canvas - height - shadowDrop) / 2),
    Math.floor(FLOOR * canvas - height),
  );
  const item = await sharp(trimmed).resize(width, height, { fit: 'fill' }).png().toBuffer();
  const silhouette = await sharp({
    create: { width, height, channels: 4, background: { r: 28, g: 30, b: 70, alpha: 0.26 } },
  })
    .composite([{ input: item, blend: 'dest-in' }])
    .png()
    .toBuffer();
  const shadow = await sharp(silhouette)
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .blur(shadowBlur)
    .png()
    .toBuffer();
  const drop = (top + (height + shadowDrop) / 2) / canvas - 0.5;
  const bytes = await sharp({
    create: { width: canvas, height: canvas, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      { input: shadow, left: left - pad + shadowShift, top: top - pad + shadowDrop },
      { input: item, left, top },
    ])
    .webp({ quality: 82, effort: 4 })
    .toBuffer();
  return { bytes, drop };
}

const riv = await readFile(RIV);
const sources = JSON.parse(await readFile(SOURCES, 'utf8'));
const images = embeddedImages(riv);
const byName = new Map(images.filter((img) => img.name).map((img) => [img.name, img]));

await mkdir(OUT_DIR, { recursive: true });
const manifest = {};
const drops = {};
const missing = [];
const keep = new Set();

for (const [key, assetName] of Object.entries(sources)) {
  const image = byName.get(assetName);
  if (!image) {
    missing.push(`${key} → "${assetName}"`);
    continue;
  }
  const file = `${key.replace(':', '-')}.webp`;
  const trimmed = await sharp(image.bytes).trim().png().toBuffer({ resolveWithObject: true });
  const [out, large] = await Promise.all([drawItem(trimmed, CANVAS), drawItem(trimmed, LARGE_CANVAS)]);
  const largeFile = file.replace('.webp', '-large.webp');
  await Promise.all([writeFile(join(OUT_DIR, file), out.bytes), writeFile(join(OUT_DIR, largeFile), large.bytes)]);
  keep.add(file);
  keep.add(largeFile);
  const hash = createHash('sha1').update(out.bytes).digest('hex').slice(0, 8);
  manifest[key] = `/items/${file}?v=${hash}`;
  if (Math.abs(out.drop) >= 0.01) drops[key] = Math.round(out.drop * 1000) / 10;
}

for (const file of await readdir(OUT_DIR)) {
  if (!keep.has(file)) await rm(join(OUT_DIR, file));
}

const mapped = new Set(Object.values(sources));
const unmapped = [...byName.keys()].filter(
  (name) => !mapped.has(name) && !NOT_ITEMS.has(name) && !SKIN_TEXTURE.test(name),
);
const unnamed = images.filter((img) => !img.name).length;

const byKey = ([a], [b]) => a.localeCompare(b, undefined, { numeric: true });
const lines = Object.entries(manifest).sort(byKey).map(([key, url]) => `  '${key}': '${url}',`);
const dropLines = Object.entries(drops).sort(byKey).map(([key, drop]) => `  '${key}': ${drop},`);
await writeFile(
  MANIFEST,
  `// Generated by scripts/extract-item-art.mjs — do not edit.\nexport const ITEM_ART: Record<string, string> = {\n${lines.join('\n')}\n};\n\nexport const ITEM_ART_DROP: Record<string, number> = {\n${dropLines.join('\n')}\n};\n`,
);

console.log(`Wrote ${keep.size} item images to public/items (${images.length} embedded images found).`);
if (missing.length) console.warn(`\nMapped names not found in the .riv:\n  ${missing.join('\n  ')}`);
if (unmapped.length) console.warn(`\nEmbedded images with no catalog mapping (add them to itemArtSources.json):\n  ${unmapped.join('\n  ')}`);
if (unnamed) console.warn(`\n${unnamed} embedded image(s) had no readable name.`);
