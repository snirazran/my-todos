import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOM_DIR = fileURLToPath(new URL('../public/room/', import.meta.url));
const TARGET = `${ROOM_DIR}frogress_room.riv`;
const KEPT_THEMES = new Set(['rainy-day', 'seashell-cove', 'wizard-school', 'stargazer', 'neonpunk']);

const source = process.argv[2];
if (!source) {
  console.error('Usage: pnpm room:riv <path to the frogress_room.riv from the handoff>');
  process.exit(1);
}

function lengthPrefix(value) {
  const bytes = [];
  let rest = value;
  do {
    bytes.push((rest & 0x7f) | (rest > 0x7f ? 0x80 : 0));
    rest >>>= 7;
  } while (rest);
  return Buffer.from(bytes);
}

const riv = readFileSync(source);
const catalog = JSON.parse(readFileSync(`${ROOM_DIR}catalog.json`, 'utf8'));
const items = new Map(
  catalog.themes.flatMap((theme) =>
    Object.keys(theme.items).map((item) => [`${theme.id}_${item}`, theme.id]),
  ),
);

const parts = [];
const found = new Set();
let cursor = 0;
let from = 0;
while ((from = riv.indexOf('RIFF', from, 'latin1')) >= 0) {
  if (riv.toString('latin1', from + 8, from + 12) !== 'WEBP') {
    from += 4;
    continue;
  }
  const end = from + riv.readUInt32LE(from + 4) + 8;
  const header = riv.toString('latin1', Math.max(cursor, from - 200), from);
  const name = header.match(/[a-z]+(?:-[a-z]+)*_[a-z]+(?:-[a-z]+)*/g)?.at(-1);
  const theme = items.get(name);
  if (theme) found.add(name);
  if (theme && !KEPT_THEMES.has(theme)) {
    const prefix = lengthPrefix(end - from);
    const prefixStart = from - prefix.length;
    if (!riv.subarray(prefixStart, from).equals(prefix)) {
      throw new Error(`Could not read the size of ${name}`);
    }
    parts.push(riv.subarray(cursor, prefixStart), Buffer.from([0]));
    cursor = end;
  }
  from = end;
}
parts.push(riv.subarray(cursor));

const missing = [...items.keys()].filter((name) => !found.has(name));
if (missing.length) throw new Error(`Images missing from the room file: ${missing.join(', ')}`);

const trimmed = Buffer.concat(parts);
writeFileSync(TARGET, trimmed);
console.log(`Room file: ${Math.round(riv.length / 1024)}KB to ${Math.round(trimmed.length / 1024)}KB, ${found.size} images checked.`);
