/**
 * "Picture" QR codes: a data module keeps only a small centre dot (ink or white) and a picture
 * shows through the space around it. Scanners read module centres, so the code still works.
 * The squares scanners use to find and line up the code stay solid. Pure pixel maths, so the
 * same function runs in the browser canvas and in the scan test.
 */
import qrcode from 'qrcode-generator';

export type Rgb = readonly [number, number, number];

export type QrMatrix = {
  version: number;
  /** Modules per side. */
  size: number;
  isDark: (row: number, col: number) => boolean;
};

/** White border around the code, in modules (the QR standard asks for 4). */
export const QUIET = 4;
/** Centre dot width as a share of a module. Smaller shows more picture but scans worse. */
export const DOT = 0.45;
/** Where there is no picture, dark dots are bigger so the white stays clean yet readable. */
const BLANK_DOT = 0.65;
/** Around a data dot the picture is held on the dot's side of this brightness. */
const MID = 140;

export function qrMatrix(text: string): QrMatrix {
  // Highest error correction: the picture costs some readability.
  const qr = qrcode(0, 'H');
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  return { version: (size - 17) / 4, size, isDark: (r, c) => qr.isDark(r, c) };
}

export function alignmentCentres(version: number): number[] {
  if (version < 2) return [];
  const size = 17 + 4 * version;
  const count = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
  const out = [6];
  for (let pos = size - 7; out.length < count; pos -= step) out.splice(1, 0, pos);
  return out;
}

/** True for modules that are part of the code's structure and must be drawn solid. */
export function isStructural(version: number, row: number, col: number): boolean {
  const size = 17 + 4 * version;
  // Finder squares with their separators and format strips.
  if (row <= 8 && (col <= 8 || col >= size - 8)) return true;
  if (row >= size - 8 && col <= 8) return true;
  // Timing lines.
  if (row === 6 || col === 6) return true;
  // Version blocks.
  if (version >= 7) {
    if (row < 6 && col >= size - 11) return true;
    if (col < 6 && row >= size - 11) return true;
  }
  const centres = alignmentCentres(version);
  const last = size - 7;
  return centres.some((y) =>
    centres.some((x) => {
      const onFinder = (x === 6 && (y === 6 || y === last)) || (x === last && y === 6);
      return !onFinder && Math.abs(row - y) <= 2 && Math.abs(col - x) <= 2;
    }),
  );
}

/** Pixel width of the whole image for a given module size. */
export function imageSide(matrix: QrMatrix, modulePx: number): number {
  return (matrix.size + QUIET * 2) * modulePx;
}

/** Darken (for a dark module) or lift (for a light one) a picture pixel only if it needs it. */
function towards(rgb: Rgb, dark: boolean): Rgb {
  const [r, g, b] = rgb;
  const light = 0.299 * r + 0.587 * g + 0.114 * b;
  if (dark && light > MID) return [(r * MID) / light, (g * MID) / light, (b * MID) / light];
  if (!dark && light < MID) {
    const t = (MID - light) / (255 - light);
    return [r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t];
  }
  return rgb;
}

/**
 * Paint the code over `art` (RGBA, side × side, already on white). Returns new RGBA pixels.
 */
export function paintQr(
  matrix: QrMatrix,
  art: Uint8ClampedArray,
  modulePx: number,
  ink: Rgb,
): Uint8ClampedArray<ArrayBuffer> {
  const side = imageSide(matrix, modulePx);
  const out = new Uint8ClampedArray(side * side * 4);
  const margin = (share: number) => Math.floor((modulePx * (1 - share)) / 2);
  const dot = margin(DOT);
  const blankDot = margin(BLANK_DOT);
  const white: Rgb = [255, 255, 255];
  const within = (inX: number, inY: number, edge: number) =>
    inX >= edge && inX < modulePx - edge && inY >= edge && inY < modulePx - edge;

  for (let y = 0; y < side; y++) {
    const row = Math.floor(y / modulePx) - QUIET;
    const inY = y % modulePx;
    for (let x = 0; x < side; x++) {
      const col = Math.floor(x / modulePx) - QUIET;
      const inX = x % modulePx;
      const i = (y * side + x) * 4;
      let colour = white;
      if (row >= 0 && col >= 0 && row < matrix.size && col < matrix.size) {
        const dark = matrix.isDark(row, col);
        const picture: Rgb = [art[i] ?? 255, art[i + 1] ?? 255, art[i + 2] ?? 255];
        const blank = Math.min(...picture) > 244;
        if (isStructural(matrix.version, row, col) || within(inX, inY, dot)) {
          colour = dark ? ink : white;
        } else if (blank) {
          colour = dark && within(inX, inY, blankDot) ? ink : white;
        } else {
          colour = towards(picture, dark);
        }
      }
      out.set(colour, i);
      out[i + 3] = 255;
    }
  }
  return out;
}
