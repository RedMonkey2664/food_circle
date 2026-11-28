'use client';

import { useRef, useState } from 'react';
import { copy } from '@/lib/copy';

/** A post's photos, swiped sideways (scroll-snap), with Instagram-style dots and a counter. */
export function PhotoSwipe({ urls, place }: { urls: string[]; place: string }) {
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  return (
    <div className="relative size-full">
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setI(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)));
        }}
        className="flex size-full snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto"
      >
        {urls.map((u, n) => (
          // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URLs
          <img
            key={u}
            src={u}
            alt={copy.feed.photoOf(place, n + 1, urls.length)}
            loading={n === 0 ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            className="size-full shrink-0 snap-center object-cover"
          />
        ))}
      </div>
      {urls.length > 1 ? (
        <>
          <span className="absolute top-3 right-3 rounded-full bg-black/55 px-2 py-0.5 text-xs font-semibold text-white">
            {i + 1}/{urls.length}
          </span>
          <span aria-hidden className="absolute inset-x-0 bottom-3 flex justify-center gap-1">
            {urls.map((u, n) => (
              <span
                key={u}
                className={`size-1.5 rounded-full transition-colors duration-(--dur-quick) ${n === i ? 'bg-white' : 'bg-white/50'}`}
              />
            ))}
          </span>
        </>
      ) : null}
    </div>
  );
}
