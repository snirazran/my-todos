const MAX_WIDTH = 5120;
const MAX_BYTES = 10 * 1024 * 1024;
const EASY_BYTES = 4 * 1024 * 1024;

export const PICTURE_TYPES = 'image/png,image/jpeg,image/webp,image/gif,image/avif';

export async function shrinkPicture(file: File): Promise<File> {
  if (!PICTURE_TYPES.split(',').includes(file.type)) {
    throw new Error('Use a PNG, JPG, WebP, AVIF or GIF picture');
  }
  if (file.type === 'image/gif') {
    if (file.size > MAX_BYTES) throw new Error('GIF pictures can be up to 10 MB');
    return file;
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('This picture could not be opened');
  try {
    if (file.size <= EASY_BYTES && bitmap.width <= MAX_WIDTH) return file;
    const scale = Math.min(1, MAX_WIDTH / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.92, 0.8, 0.65]) {
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', quality));
      if (blob && blob.size <= MAX_BYTES) return new File([blob], 'season.webp', { type: blob.type });
    }
    throw new Error('This picture is too large. Try a smaller one');
  } finally {
    bitmap.close();
  }
}
