'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { placesHere, type HerePlace } from '@/lib/actions/places';
import { copy } from '@/lib/copy';
import { PLACE_TYPE_LABEL } from '@/lib/domain/place';
import type { LivePosition } from './useLiveLocation';

type Result = { state: 'loading' } | { state: 'failed' } | { state: 'done'; places: HerePlace[] };

/**
 * "Skoop here": the places within a short walk of you, nearest first. Tap one to log it, or
 * add a new place at this exact spot. Remount (change `key`) to look again from a new spot.
 */
export function HereList({ position }: { position: LivePosition }) {
  const t = copy.live;
  const [result, setResult] = useState<Result>({ state: 'loading' });
  // Wider when the phone is unsure where it is, so the right place is still in the list.
  const radiusM = Math.round(Math.min(1000, Math.max(250, position.accuracy * 1.5)));
  const { lat, lng } = position;

  useEffect(() => {
    let live = true;
    placesHere({ lat, lng, radiusM })
      .then((r) => {
        if (live) setResult(r.ok ? { state: 'done', places: r.data.places } : { state: 'failed' });
      })
      .catch(() => {
        if (live) setResult({ state: 'failed' });
      });
    return () => {
      live = false;
    };
  }, [lat, lng, radiusM]);

  return (
    <div>
      {result.state === 'loading' ? (
        <p aria-live="polite" className="text-muted py-4 text-sm">
          {t.hereLoading}
        </p>
      ) : result.state === 'failed' ? (
        <p role="alert" className="text-skip py-4 text-sm">
          {t.hereFailed}
        </p>
      ) : result.places.length === 0 ? (
        <p className="text-muted py-4 text-sm">{t.hereEmpty}</p>
      ) : (
        <ul className="divide-line divide-y">
          {result.places.map((p) => (
            <li key={p.id}>
              <Link href={`/log?place=${p.id}`} className="flex min-h-14 items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="text-muted block truncate text-xs">
                    {[PLACE_TYPE_LABEL[p.type], p.areaName].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {p.been ? (
                  <span className="border-go text-go shrink-0 rounded-full border px-2 py-0.5 text-xs font-bold">
                    ✓ {t.been}
                  </span>
                ) : null}
                <span className="text-muted shrink-0 text-xs font-semibold tabular-nums">
                  {t.distance(p.distanceM)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {result.state !== 'loading' ? (
        <Link
          href="/add-place?here=1"
          className="text-primary mt-2 flex min-h-11 items-center text-sm font-semibold"
        >
          + {t.addHere}
        </Link>
      ) : null}
    </div>
  );
}
