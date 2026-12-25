import { argbFromHex } from '@material/material-color-utilities';
import sharp from 'sharp';
import QuestSeasonModel, {
  type QuestSeasonSizeKey,
} from '@/lib/models/QuestSeason';
import { getAdminStorage } from '@/lib/firebaseAdmin';
import {
  SEASON_PALETTE_SAMPLE_SIZE,
  SEASON_PALETTE_VERSION,
  paletteFromPixels,
  paletteFromSeed,
  readSeasonPalette,
  type SeasonPalette,
} from '@/lib/seasonPaletteCore';

const SEED_HEX = /^#[0-9a-f]{6}$/i;

export function readSeasonSeed(value: unknown): string | null {
  return typeof value === 'string' && SEED_HEX.test(value) ? value.toLowerCase() : null;
}

export function paletteFromSeedHex(seed: string): SeasonPalette {
  return paletteFromSeed(argbFromHex(seed));
}

const SOURCE_ORDER: QuestSeasonSizeKey[] = ['mobile', 'tablet', 'web', 'webLarge'];
const pending = new Map<string, Promise<SeasonPalette | null>>();

export async function paletteFromImageBytes(bytes: Buffer): Promise<SeasonPalette> {
  const { data } = await sharp(bytes)
    .resize(SEASON_PALETTE_SAMPLE_SIZE, SEASON_PALETTE_SAMPLE_SIZE, { fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return paletteFromPixels(data);
}

export async function ensureSeasonPalette(season: any): Promise<SeasonPalette | null> {
  if (!season) return null;
  const existing = readSeasonPalette(season.palette);
  if (existing && season.paletteVersion === SEASON_PALETTE_VERSION) return existing;
  const size = SOURCE_ORDER.find((key) => season.imageFiles?.[key]?.storagePath);
  if (!size) return null;
  const storagePath: string = season.imageFiles[size].storagePath;
  const key = `${season.seasonId}:${storagePath}:${season.paletteSeed ?? ''}:${SEASON_PALETTE_VERSION}`;
  let job = pending.get(key);
  if (!job) {
    job = (async () => {
      try {
        const seed = readSeasonSeed(season.paletteSeed);
        const palette = seed
          ? paletteFromSeedHex(seed)
          : await paletteFromImageBytes((await getAdminStorage().file(storagePath).download())[0]);
        await QuestSeasonModel.updateOne(
          { seasonId: season.seasonId },
          { $set: { palette, paletteVersion: SEASON_PALETTE_VERSION } },
        );
        return palette;
      } catch {
        return null;
      } finally {
        pending.delete(key);
      }
    })();
    pending.set(key, job);
  }
  const palette = await job;
  if (palette) {
    season.palette = palette;
    season.paletteVersion = SEASON_PALETTE_VERSION;
  }
  return palette;
}
