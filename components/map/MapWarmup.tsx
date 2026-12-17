'use client';

import { useEffect } from 'react';
import { warmMap } from './mapWarm';

/**
 * Put on pages one tap away from a map (the diary). Once the page is idle it downloads the map
 * library and style, so opening the map is near-instant. Draws nothing; skipped on Data Saver.
 */
export function MapWarmup() {
  useEffect(() => {
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(warmMap, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(warmMap, 1200);
    return () => window.clearTimeout(t);
  }, []);
  return null;
}
