import { decodeImage, type FileAsset, type ImageAsset } from '@rive-app/react-canvas-lite';
import { FROG_ART, FROG_VERSION } from '@/lib/generated/frogArt';

export type FrogIndices = Partial<Record<'skin' | 'mood' | 'hat' | 'body' | 'hand_item', number>>;

export const OUTFIT_CACHE_KEY = 'frog-wardrobe-indices';
const ART_SLOTS = ['skin', 'hat', 'body', 'hand_item'] as const;

const ownedImages = new Set(
  Object.values(FROG_ART).flatMap((entry) => entry.filter((_, i) => i % 2 === 1)),
);
const packSize = Object.values(FROG_ART).reduce(
  (total, entry) => total + entry.reduce((sum, value, i) => (i && i % 2 === 0 ? sum + value : sum), 0),
  0,
);

let assets: (ImageAsset | undefined)[] = [];
let imagesSeen = 0;
let markParsed = () => {};
const parsed = new Promise<void>((resolve) => {
  markParsed = resolve;
});

const settled = new Set<string>();
const loads = new Map<string, Promise<void>>();
let pack: Uint8Array | null = null;
let packLoad: Promise<void> | null = null;

export function beginFrogFile() {
  assets = [];
  imagesSeen = 0;
}

export function frogAssetLoader(asset: FileAsset) {
  if (!asset.isImage) return false;
  const image = imagesSeen;
  imagesSeen += 1;
  if (!ownedImages.has(image)) return false;
  assets[image] = asset as ImageAsset;
  return true;
}

export const frogFileParsed = () => markParsed();

function itemsOf(indices: FrogIndices) {
  return ART_SLOTS.map((slot) => `${slot}:${indices[slot] ?? 0}`).filter((item) => item in FROG_ART);
}

async function artBytes(item: string) {
  const [offset, ...rest] = FROG_ART[item];
  const length = rest.reduce((sum, value, i) => (i % 2 ? sum + value : sum), 0);
  if (pack) return pack.subarray(offset, offset + length);
  const response = await fetch(`/frog/art/${item.replace(':', '-')}.bin?v=${FROG_VERSION}`);
  if (!response.ok) throw new Error(`Failed to load ${item}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length !== length) throw new Error(`Unexpected size for ${item}`);
  return bytes;
}

async function loadItem(item: string) {
  const [bytes] = await Promise.all([artBytes(item), parsed]);
  const [, ...rest] = FROG_ART[item];
  let from = 0;
  await Promise.all(
    rest.flatMap((image, i) => {
      if (i % 2) return [];
      const part = bytes.subarray(from, from + rest[i + 1]);
      from += rest[i + 1];
      return [
        decodeImage(part).then((decoded) => {
          assets[image]?.setRenderImage(decoded);
          decoded.unref();
        }),
      ];
    }),
  );
}

export function frogArtReady(indices: FrogIndices) {
  return itemsOf(indices).every((item) => settled.has(item));
}

export async function ensureFrogArt(indices: FrogIndices) {
  await Promise.all(
    itemsOf(indices).map((item) => {
      const loading =
        loads.get(item) ??
        loadItem(item)
          .catch((error) => {
            console.error(error);
            loads.delete(item);
          })
          .finally(() => settled.add(item));
      loads.set(item, loading);
      return loading;
    }),
  );
}

export function warmLastOutfit() {
  try {
    const raw = localStorage.getItem(OUTFIT_CACHE_KEY);
    if (raw) void ensureFrogArt(JSON.parse(raw) as FrogIndices);
  } catch {}
}

export function warmFrogArtPack() {
  if (!packSize) return Promise.resolve();
  packLoad ??= fetch(`/frog/art.bin?v=${FROG_VERSION}`, { priority: 'low' })
    .then((response) => {
      if (!response.ok) throw new Error('Failed to load the frog outfits');
      return response.arrayBuffer();
    })
    .then((buffer) => {
      if (buffer.byteLength === packSize) pack = new Uint8Array(buffer);
    })
    .catch(() => {
      packLoad = null;
    });
  return packLoad;
}
