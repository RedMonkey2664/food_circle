// Client-side photo compression (P4-03): WebP, long edge <= 1280 px, aim for < 300 KB.
// iPhones (Safari) cannot encode WebP from a canvas, so they get JPEG at the same limits.
// Redrawing onto a canvas drops all metadata, so EXIF (including GPS) never leaves the phone
// (SECURITY_PRIVACY.md section 5).
import { PHOTO, fitWithin } from '@/lib/domain/review';

export type CompressedPhoto = {
  blob: Blob;
  width: number;
  height: number;
  /** What the browser could make: WebP, or JPEG where WebP encoding isn't supported (iPhone). */
  type: 'image/webp' | 'image/jpeg';
  ext: 'webp' | 'jpg';
};

/** Which step failed, so a bug report can say more than "it didn't work". */
export class PhotoError extends Error {
  constructor(readonly step: 'open' | 'shrink') {
    super(step);
  }
}

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Opens the picked file as something we can draw, upright.
 * 1. createImageBitmap with EXIF rotation (Chrome, Firefox, new Safari).
 * 2. An <img>: older iOS rejects the rotation option and can't make bitmaps from HEIC
 *    (the iPhone camera's format), but its <img> decodes HEIC and draws it upright.
 * 3. A plain createImageBitmap as a last resort.
 */
async function decode(file: File): Promise<Decoded> {
  try {
    const b = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { source: b, width: b.width, height: b.height, close: () => b.close() };
  } catch {
    // fall through
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      return {
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        close: () => URL.revokeObjectURL(url),
      };
    }
  } catch {
    // fall through
  }
  URL.revokeObjectURL(url);
  try {
    const b = await createImageBitmap(file);
    return { source: b, width: b.width, height: b.height, close: () => b.close() };
  } catch {
    throw new PhotoError('open');
  }
}

export async function compressPhoto(file: File): Promise<CompressedPhoto> {
  const image = await decode(file);
  let { width, height } = fitWithin(image.width, image.height, PHOTO.maxEdge);
  try {
    // Try a few quality steps; if still too big, shrink the image and try again.
    for (let attempt = 0; attempt < 4; attempt++) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new PhotoError('shrink');
      ctx.drawImage(image.source, 0, 0, width, height);
      for (const q of [0.82, 0.72, 0.62, 0.52]) {
        // Safari silently returns a PNG when asked for WebP; fall back to JPEG then.
        let blob = await toBlob(canvas, 'image/webp', q);
        if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', q);
        if (!blob || (blob.type !== 'image/webp' && blob.type !== 'image/jpeg')) {
          throw new PhotoError('shrink');
        }
        if (blob.size <= PHOTO.targetBytes) {
          const webp = blob.type === 'image/webp';
          return {
            blob,
            width,
            height,
            type: webp ? 'image/webp' : 'image/jpeg',
            ext: webp ? 'webp' : 'jpg',
          };
        }
      }
      ({ width, height } = fitWithin(width, height, Math.round(Math.max(width, height) * 0.8)));
    }
    throw new PhotoError('shrink');
  } finally {
    image.close();
  }
}
