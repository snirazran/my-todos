import { normalizeHeader, parseCsv } from '@/lib/skins/catalogCsv';
import type { Rarity } from '@/lib/skins/catalog';
import {
  FURNITURE_COLLECTIONS,
  furnitureAssetPath,
  isFurnitureSpot,
  type FurnitureCollection,
  type FurnitureItem,
} from '@/lib/room/furniture';

const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export const FURNITURE_CSV_HEADERS = [
  'id',
  'name',
  'spot',
  'theme',
  'colour',
  'rarity',
  'price',
  'collection',
  'hidden',
  'image',
] as const;

function parseBool(value: string) {
  const v = value.trim().toLowerCase();
  return v === 'true' || v === 'yes' || v === '1';
}

export function csvToFurniture(text: string): FurnitureItem[] {
  const rows = parseCsv(text);
  if (rows.length < 2) {
    throw new Error('CSV must include a header row and at least one item row');
  }
  const headers = rows[0].map(normalizeHeader);
  const required = ['id', 'name', 'spot', 'theme', 'rarity', 'price', 'collection'];
  const missing = required.filter((header) => headers.indexOf(header) === -1);
  if (missing.length > 0) {
    throw new Error(`Missing required column(s): ${missing.join(', ')}`);
  }

  const seen = new Set<string>();
  return rows.slice(1).map((row, index) => {
    const rowNumber = index + 2;
    const cell = (header: string) => {
      const at = headers.indexOf(header);
      return at === -1 ? '' : (row[at] ?? '').trim();
    };
    const id = cell('id');
    const name = cell('name');
    const spot = cell('spot').toLowerCase();
    const theme = cell('theme').toLowerCase();
    const colour = cell('colour').toLowerCase() || cell('color').toLowerCase() || null;
    const rarity = cell('rarity').toLowerCase() as Rarity;
    const priceText = cell('price');
    const collection = cell('collection').toLowerCase() as FurnitureCollection;
    const image = cell('image') || null;

    if (!id) throw new Error(`Row ${rowNumber}: id is required`);
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      throw new Error(`Row ${rowNumber}: id can only contain letters, numbers, underscores, and hyphens`);
    }
    if (seen.has(id)) throw new Error(`Row ${rowNumber}: duplicate id "${id}"`);
    seen.add(id);
    if (!name) throw new Error(`Row ${rowNumber}: name is required`);
    if (!isFurnitureSpot(spot)) {
      throw new Error(`Row ${rowNumber}: spot must be one of bed, wallpaper, window, wall-decor, door, dresser, lamp, floor-item, floor, doormat`);
    }
    if (RARITIES.indexOf(rarity) === -1) throw new Error(`Row ${rowNumber}: rarity is invalid`);
    if (!/^\d+$/.test(priceText)) throw new Error(`Row ${rowNumber}: price must be a whole number (0 = free for everyone)`);
    if ((FURNITURE_COLLECTIONS as readonly string[]).indexOf(collection) === -1) {
      throw new Error(`Row ${rowNumber}: collection must be everyday or special`);
    }
    if (!image && !furnitureAssetPath(spot, theme, colour)) {
      throw new Error(
        `Row ${rowNumber}: no art for spot "${spot}", theme "${theme}"${colour ? `, colour "${colour}"` : ''} in public/room/catalog.json (floor and doormat use theme "basics")`,
      );
    }
    if (image && !/^[a-zA-Z0-9_./-]+\.webp$/.test(image)) {
      throw new Error(`Row ${rowNumber}: image must be a .webp path inside public/room, like themes/stargazer/bed.webp`);
    }

    return {
      id,
      name,
      spot,
      theme,
      colour,
      rarity,
      priceFlies: Number(priceText),
      collection,
      hidden: parseBool(cell('hidden')),
      image,
    };
  });
}

export function furnitureToCsv(items: FurnitureItem[]) {
  const escape = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const lines = [FURNITURE_CSV_HEADERS.join(',')];
  items.forEach((item) => {
    lines.push(
      [
        item.id,
        item.name,
        item.spot,
        item.theme,
        item.colour ?? '',
        item.rarity,
        String(item.priceFlies),
        item.collection,
        item.hidden ? 'true' : 'false',
        item.image ?? '',
      ]
        .map(escape)
        .join(','),
    );
  });
  return `${lines.join('\n')}\n`;
}
