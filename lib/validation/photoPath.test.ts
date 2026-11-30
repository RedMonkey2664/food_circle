import { describe, expect, it } from 'vitest';
import { photoPath } from './review';

const id = '00000000-0000-4000-a000-00000000000a';

describe('photoPath', () => {
  it('accepts WebP and the JPEG that iPhones upload', () => {
    expect(photoPath.safeParse(`${id}/${id}/${id}.webp`).success).toBe(true);
    expect(photoPath.safeParse(`${id}/${id}/${id}.jpg`).success).toBe(true);
  });

  it('rejects other formats and odd paths', () => {
    expect(photoPath.safeParse(`${id}/${id}/${id}.png`).success).toBe(false);
    expect(photoPath.safeParse(`${id}/${id}/${id}.heic`).success).toBe(false);
    expect(photoPath.safeParse(`../${id}/${id}.jpg`).success).toBe(false);
  });
});
