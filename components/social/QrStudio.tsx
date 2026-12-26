'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { APP_NAME } from '@/lib/config';
import { copy } from '@/lib/copy';
import { imageSide, paintQr, QUIET, qrMatrix, type Rgb } from '@/lib/domain/qrArt';

const MODULE_PX = 18;
const STICKERS = ['pizza', 'iced-coffee', 'burger', 'croissant', 'cat', 'sunflower'] as const;
type Ink = { id: keyof typeof copy.invite.qr.inks; rgb: Rgb; swatch: string };
const BLACK: Ink = { id: 'black', rgb: [22, 20, 18], swatch: '#161412' };
const INKS: Ink[] = [
  BLACK,
  { id: 'red', rgb: [140, 12, 18], swatch: '#8c0c12' },
  { id: 'blue', rgb: [28, 48, 120], swatch: '#1c3078' },
  { id: 'green', rgb: [8, 70, 36], swatch: '#084624' },
];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });
}

/**
 * The invite link as a picture QR code: pick a sticker or your own photo and a colour, then
 * save or share it. Everything is drawn on the phone; a chosen photo is never uploaded.
 */
export default function QrStudio({ link }: { link: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [art, setArt] = useState<string>(`/stickers/${STICKERS[0]}.webp`);
  const [photo, setPhoto] = useState<string | null>(null);
  const [ink, setInk] = useState(BLACK);
  const [error, setError] = useState<string | null>(null);
  const t = copy.invite.qr;

  // Object URLs hold the chosen file in memory until revoked.
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo)), [photo]);

  useEffect(() => {
    let stale = false;
    loadImage(art)
      .then((img) => {
        const el = canvas.current;
        const ctx = el?.getContext('2d', { willReadFrequently: true });
        if (stale || !el || !ctx) return;
        const matrix = qrMatrix(link);
        const side = imageSide(matrix, MODULE_PX);
        el.width = el.height = side;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, side, side);
        // Fill the code area, cropping the longer edge of the picture.
        const inner = matrix.size * MODULE_PX;
        const crop = Math.min(img.naturalWidth, img.naturalHeight);
        ctx.drawImage(
          img,
          (img.naturalWidth - crop) / 2,
          (img.naturalHeight - crop) / 2,
          crop,
          crop,
          QUIET * MODULE_PX,
          QUIET * MODULE_PX,
          inner,
          inner,
        );
        const painted = paintQr(
          matrix,
          ctx.getImageData(0, 0, side, side).data,
          MODULE_PX,
          ink.rgb,
        );
        ctx.putImageData(new ImageData(painted, side, side), 0, 0);
        setError(null);
      })
      .catch(() => {
        if (!stale) setError(t.imageFailed);
      });
    return () => {
      stale = true;
    };
  }, [art, ink, link, t.imageFailed]);

  function choosePhoto(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPhoto(url);
    setArt(url);
  }

  function save(share: boolean) {
    canvas.current?.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `${APP_NAME.toLowerCase()}-invite.png`, { type: 'image/png' });
      if (share && navigator.canShare?.({ files: [file] })) {
        // A rejected share is usually the person closing the sheet.
        await navigator.share({ files: [file], text: copy.invite.shareText(link) }).catch(() => {});
        return;
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  }

  const tile = (active: boolean) =>
    cn(
      'bg-bg flex h-14 w-14 shrink-0 items-center justify-center rounded-[var(--radius-button)] border-2',
      active ? 'border-primary' : 'border-line',
    );

  return (
    <div className="mt-3">
      <canvas
        ref={canvas}
        role="img"
        aria-label={t.alt}
        className="border-line mx-auto aspect-square w-full max-w-xs rounded-[var(--radius-card)] border bg-white"
      />
      <fieldset className="mt-3">
        <legend className="text-sm font-semibold">{t.picture}</legend>
        <div className="mt-1.5 flex gap-2 overflow-x-auto pb-1">
          {STICKERS.map((name) => {
            const src = `/stickers/${name}.webp`;
            return (
              <button
                key={name}
                type="button"
                aria-label={t.stickers[name]}
                aria-pressed={art === src}
                onClick={() => setArt(src)}
                className={tile(art === src)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-10 w-10 object-contain" loading="lazy" />
              </button>
            );
          })}
          <label
            className={cn(
              tile(art === photo),
              'focus-within:outline-focus w-auto cursor-pointer px-3 text-sm font-medium whitespace-nowrap focus-within:outline-2',
            )}
          >
            {t.yourPhoto}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => choosePhoto(e.target.files?.[0])}
            />
          </label>
        </div>
      </fieldset>
      <fieldset className="mt-2">
        <legend className="text-sm font-semibold">{t.colour}</legend>
        <div className="mt-1.5 flex gap-2">
          {INKS.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={ink.id === c.id}
              onClick={() => setInk(c)}
              className={cn(
                'flex min-h-11 items-center gap-1.5 rounded-[var(--radius-pill)] border-2 px-2.5 text-sm',
                ink.id === c.id ? 'border-primary font-semibold' : 'border-line',
              )}
            >
              <span
                aria-hidden
                className="h-3.5 w-3.5 rounded-full"
                style={{ background: c.swatch }}
              />
              {t.inks[c.id]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="primary" onClick={() => save(true)}>
          {t.share}
        </Button>
        <Button variant="secondary" onClick={() => save(false)}>
          {t.download}
        </Button>
      </div>
      <p className="text-muted mt-2 text-xs">{t.note}</p>
      {error ? (
        <p role="alert" className="text-skip mt-2 text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
