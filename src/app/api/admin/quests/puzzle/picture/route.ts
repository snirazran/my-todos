import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { requireAdminUserId } from '@/lib/adminAuth';
import { getAdminStorage } from '@/lib/firebaseAdmin';
import { PICTURE_ID, PUZZLE_FROG_BLEED } from '@/lib/quests/puzzleEvent';
import { composeScene, cutPuzzle, pictureId, pictureStoragePath, squareScene } from '@/lib/quests/puzzlePicture';

export const maxDuration = 60;

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']);

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function readPicture(value: FormDataEntryValue | null) {
  if (!(value instanceof File)) return null;
  if (!TYPES.has(value.type)) throw new Error('Use a PNG, JPG, WebP, AVIF or GIF picture');
  if (value.size > MAX_BYTES) throw new Error('Pictures can be up to 10 MB');
  return Buffer.from(await value.arrayBuffer());
}

export async function POST(req: NextRequest) {
  try {
    await requireAdminUserId();
  } catch {
    return fail('Unauthorized', 401);
  }
  try {
    const form = await req.formData();
    const drawing = await readPicture(form.get('frog'));
    if (!drawing) return fail('The frog picture is missing');
    const upload = await readPicture(form.get('scene'));
    const keep = String(form.get('keep') ?? '');
    const bucket = getAdminStorage();

    const frog = await sharp(drawing).webp({ quality: 90, alphaQuality: 100 }).toBuffer();
    const scene = upload
      ? await squareScene(upload)
      : PICTURE_ID.test(keep)
        ? await squareScene((await bucket.file(pictureStoragePath(keep, 'scene')).download())[0])
        : await composeScene(frog, PUZZLE_FROG_BLEED);
    const cut = await cutPuzzle(scene);
    const id = pictureId(frog, cut.scene);
    const files: [string, Buffer][] = [
      ['scene', cut.scene],
      ['frog', frog],
      ...cut.pieces.map((piece, tile): [string, Buffer] => [`piece-${tile}`, piece]),
    ];
    await Promise.all(files.map(([name, bytes]) =>
      bucket.file(pictureStoragePath(id, name)).save(bytes, {
        metadata: { contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' },
      })));
    return NextResponse.json({ id });
  } catch (error) {
    console.error('Puzzle picture failed:', error);
    return fail(error instanceof Error ? error.message : 'The picture could not be made');
  }
}
