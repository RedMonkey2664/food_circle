import Link from 'next/link';
import type { VerdictCardData } from '@/components/verdict/VerdictCard';
import { VERDICT_LABEL } from '@/lib/domain/verdict';
import { Poster } from './Poster';

/**
 * A profile's verdicts as an Instagram-style grid of square tiles: their photo, or a mini
 * scrapbook poster with the place name. Your own tiles open the visit (to add more);
 * someone else's open the place.
 */
export function ProfileGrid({ visits, own }: { visits: VerdictCardData[]; own: boolean }) {
  return (
    <ul className="-mx-4 grid grid-cols-3 gap-[2px] md:mx-0 md:gap-1.5">
      {visits.map((v) => {
        if (!v.place) return null;
        const photo = v.details?.photos[0]?.url;
        const label = `${v.place.name}: ${VERDICT_LABEL[v.verdict]}${v.onlyForText ? ` ${v.onlyForText}` : ''}`;
        return (
          <li key={v.visitId}>
            <Link
              href={own ? `/visit/${v.visitId}` : `/place/${v.place.id}`}
              aria-label={label}
              data-reveal="pop"
              className="group relative block aspect-square overflow-hidden md:rounded-[10px]"
            >
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL
                <img
                  src={photo}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover transition-[scale] duration-(--dur-enter) ease-(--ease-out) group-hover:scale-105"
                />
              ) : (
                <Poster verdict={v.verdict} placeName={v.place.name} size="tile" />
              )}
              {/* Mouse screens: hovering shows the verdict big, like Instagram's web grid. */}
              <span
                aria-hidden
                className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-[#141210]/55 text-white opacity-0 transition-opacity duration-(--dur-quick) group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                <span className="rounded-[8px] border-2 border-white px-2 py-0.5 text-sm font-black tracking-[0.12em] uppercase">
                  {VERDICT_LABEL[v.verdict]}
                </span>
                {v.place.areaName ? <span className="text-xs">{v.place.areaName}</span> : null}
              </span>
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/60 to-transparent px-1.5 pt-4 pb-1 text-[11px] font-semibold text-white"
              >
                {v.place.name}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
