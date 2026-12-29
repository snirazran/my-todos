import { NextResponse } from 'next/server';
import { getAdminStorage } from '@/lib/firebaseAdmin';
import { PICTURE_FILES, PICTURE_ID } from '@/lib/quests/puzzleEvent';
import { pictureStoragePath } from '@/lib/quests/puzzlePicture';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await params;
  if (!PICTURE_ID.test(id) || !PICTURE_FILES.test(file)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const stored = getAdminStorage().file(pictureStoragePath(id, file));
  const [exists] = await stored.exists();
  if (!exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const [bytes] = await stored.download();
  return new NextResponse(new Uint8Array(bytes), {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}
