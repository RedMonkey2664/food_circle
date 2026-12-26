import jsQR from 'jsqr';
import { describe, expect, it } from 'vitest';
import { alignmentCentres, imageSide, isStructural, paintQr, qrMatrix, type Rgb } from './qrArt';

const URL = 'https://skoop.example.com/invite/AbC123xyZ789qrst';
const INKS: Rgb[] = [
  [22, 20, 18],
  [140, 12, 18],
  [28, 48, 120],
  [8, 70, 36],
];

type Art = (x: number, y: number) => Rgb;

function scan(art: Art, ink: Rgb): string | null {
  const matrix = qrMatrix(URL);
  const modulePx = 12;
  const side = imageSide(matrix, modulePx);
  const pixels = new Uint8ClampedArray(side * side * 4);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) pixels.set([...art(x, y), 255], (y * side + x) * 4);
  }
  return jsQR(paintQr(matrix, pixels, modulePx, ink), side, side)?.data ?? null;
}

describe('picture QR codes', () => {
  it('knows where the alignment squares are', () => {
    expect(alignmentCentres(1)).toEqual([]);
    expect(alignmentCentres(2)).toEqual([6, 18]);
    expect(alignmentCentres(7)).toEqual([6, 22, 38]);
  });

  it('keeps finder, timing and alignment modules solid', () => {
    expect(isStructural(5, 0, 0)).toBe(true);
    expect(isStructural(5, 6, 20)).toBe(true);
    expect(isStructural(5, 30, 30)).toBe(true);
    expect(isStructural(5, 20, 20)).toBe(false);
  });

  // Big flat shapes and colour blocks, like the stickers and photos people pick.
  const arts: Record<string, Art> = {
    white: () => [255, 255, 255],
    midGrey: () => [128, 128, 128],
    warm: () => [230, 150, 60],
    dark: () => [70, 45, 30],
    blocks: (x, y) =>
      (Math.floor(x / 90) + Math.floor(y / 90)) % 2 ? [40, 30, 20] : [250, 220, 90],
    blob: (x, y) => ((x - 290) ** 2 + (y - 290) ** 2 < 200 ** 2 ? [120, 60, 30] : [255, 255, 255]),
  };

  for (const [name, art] of Object.entries(arts)) {
    it(`scans over ${name} art in every ink`, () => {
      for (const ink of INKS) expect(scan(art, ink)).toBe(URL);
    });
  }
});
