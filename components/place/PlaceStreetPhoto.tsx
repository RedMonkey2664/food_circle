import Image from 'next/image';
import { copy } from '@/lib/copy';
import { getStreetPhoto } from '@/lib/data/streetView';
import type { LatLng } from '@/lib/domain/streetView';

/**
 * A street-level photo from Mapillary for places with no photos yet. Streamed in its own
 * Suspense boundary so a slow Mapillary never holds up the place page. Always credited and
 * always marked as "from the street nearby" so nobody mistakes it for a member's photo.
 */
export async function PlaceStreetPhoto({ at, name }: { at: LatLng; name: string }) {
  const photo = await getStreetPhoto(at);
  if (!photo) return null;
  const t = copy.placeAbout;
  return (
    <figure className="mt-4" data-reveal="pop">
      <div className="relative">
        <Image
          src={photo.src}
          alt={t.streetAlt(name)}
          width={1024}
          height={768}
          unoptimized
          data-torn="first"
          className="bg-line aspect-[16/9] w-full rounded-[var(--radius-button)] object-cover"
        />
        <span className="bg-surface/90 text-ink absolute top-2 left-2 rounded-full px-2.5 py-1 text-[11px] font-bold">
          {t.streetLabel}
        </span>
      </div>
      <figcaption className="text-muted mt-1 text-[11px] leading-snug">
        {t.streetNote}{' '}
        <a
          href={photo.pageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          {t.streetBy(photo.author)}
        </a>
      </figcaption>
    </figure>
  );
}
