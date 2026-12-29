import { requestFrogStamp, type FrogStampIndices } from '@/lib/frogStampEngine';
import { PUZZLE_FROG_BLEED } from '@/lib/quests/puzzleEvent';

const SHEET = 175;
const FROG = { left: 23.9, width: 127.2, bottom: 153.8 };
const FROG_PX = 1400;
const SCENE_PX = 1600;
const TIMEOUT_MS = 20_000;

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob>((done, fail) =>
    canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('The picture could not be drawn'))), type, quality));

function topRow(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const { data } = ctx.getImageData(0, 0, width, height);
  for (let index = 3; index < data.length; index += 4) {
    if (data[index] > 8) return Math.floor(index / 4 / width);
  }
  return 0;
}

export async function drawPuzzleFrog(look: FrogStampIndices): Promise<Blob> {
  const scale = FROG_PX / FROG.width;
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = Math.round(SHEET * scale);
  await new Promise<void>((done, fail) => {
    const cancel = requestFrogStamp(sheet, look, () => {
      window.clearTimeout(timer);
      done();
    }, sheet.width);
    const timer = window.setTimeout(() => {
      cancel();
      fail(new Error('The frog could not be drawn'));
    }, TIMEOUT_MS);
  });
  const top = topRow(sheet.getContext('2d')!, sheet.width, sheet.height);
  const frog = document.createElement('canvas');
  frog.width = Math.round(FROG_PX * (1 + 2 * PUZZLE_FROG_BLEED));
  frog.height = Math.round(FROG.bottom * scale) - top;
  frog.getContext('2d')!.drawImage(sheet, Math.round(FROG_PX * PUZZLE_FROG_BLEED - FROG.left * scale), -top);
  return toBlob(frog, 'image/webp', 0.92);
}

export async function squarePicture(file: File): Promise<Blob> {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) throw new Error('This picture could not be opened');
  const side = Math.min(picture.width, picture.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(SCENE_PX, side);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#12402f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  picture.close();
  return toBlob(canvas, 'image/jpeg', 0.92);
}
