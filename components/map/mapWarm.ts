'use client';

import type { StyleSpecification } from 'maplibre-gl';
import { MAP_STYLE_URL } from '@/lib/config';

/**
 * Speeds up the first map paint. Left to itself MapLibre works in a chain: download the
 * library, then fetch the style, then the tile index it names, then the tiles. Here the style
 * and the tile index are fetched while the library downloads, and the tile index is written
 * into the style, so MapLibre can ask for tiles as soon as it starts. Everything is fetched
 * once per page load and shared by every map. Any failure falls back to the plain style URL.
 */

type TileJson = {
  tiles?: string[];
  minzoom?: number;
  maxzoom?: number;
  bounds?: [number, number, number, number];
  attribution?: string;
};

const importLibrary = () => import('maplibre-gl');
let library: ReturnType<typeof importLibrary> | null = null;
let style: Promise<StyleSpecification | string> | null = null;

export function loadMapLibrary() {
  library ??= importLibrary();
  // A failed download (flaky network) can be retried next time.
  library.catch(() => {
    library = null;
  });
  return library;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!res.ok) throw new Error(`map ${res.status}`);
  return (await res.json()) as T;
}

async function buildStyle(): Promise<StyleSpecification | string> {
  try {
    const s = await fetchJson<StyleSpecification>(MAP_STYLE_URL);
    // Inline each vector source's tile index (same data MapLibre would fetch itself).
    await Promise.all(
      Object.entries(s.sources).map(async ([id, src]) => {
        if (src.type !== 'vector' || !('url' in src) || !src.url) return;
        const tj = await fetchJson<TileJson>(src.url);
        if (!tj.tiles?.length) return;
        const rest: Record<string, unknown> = { ...src };
        delete rest.url;
        s.sources[id] = {
          ...(rest as Omit<typeof src, 'url'>),
          type: 'vector',
          tiles: tj.tiles,
          ...(tj.minzoom !== undefined ? { minzoom: tj.minzoom } : {}),
          ...(tj.maxzoom !== undefined ? { maxzoom: tj.maxzoom } : {}),
          ...(tj.bounds ? { bounds: tj.bounds } : {}),
          ...(tj.attribution ? { attribution: tj.attribution } : {}),
        };
      }),
    );
    return s;
  } catch {
    style = null; // try the fast path again next time
    return MAP_STYLE_URL;
  }
}

/** The map style, ready to hand to MapLibre (an object, or the URL if prefetching failed). */
export function loadMapStyle() {
  style ??= buildStyle();
  return style;
}

/** Start everything the map needs, without drawing anything. Safe to call many times. */
export function warmMap() {
  if (typeof window === 'undefined') return;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (c?.saveData) return; // Data Saver: wait until a map is really opened
  void loadMapLibrary().catch(() => undefined);
  void loadMapStyle();
}
