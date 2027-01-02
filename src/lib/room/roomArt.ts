import { decodeImage, type FileAsset, type ImageAsset } from '@rive-app/react-canvas-lite';
import { themeById } from '@/lib/room/catalog';

type ThemeImage = { asset: ImageAsset; bytes: Uint8Array };

const images = new Map<string, ThemeImage[]>();
const loads = new Map<string, Promise<void>>();

export function beginRoomFile() {
  images.clear();
  loads.clear();
}

export function roomAssetLoader(asset: FileAsset, bytes: Uint8Array) {
  const theme = asset.name.split('_')[0];
  if (!asset.isImage || !bytes.length || !themeById(theme)) return false;
  images.set(theme, [
    ...(images.get(theme) ?? []),
    { asset: asset as ImageAsset, bytes: bytes.slice() },
  ]);
  return true;
}

export function ensureRoomTheme(theme: string) {
  const loading =
    loads.get(theme) ??
    Promise.all(
      (images.get(theme) ?? []).map(async ({ asset, bytes }) => {
        const image = await decodeImage(bytes);
        asset.setRenderImage(image);
        image.unref();
      }),
    ).then(() => undefined);
  loads.set(theme, loading);
  return loading;
}
