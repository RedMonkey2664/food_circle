/**
 * Picking a street-level photo (Mapillary) for a place that has no photos of its own.
 * Pure functions so the choice is tested; the fetch lives in lib/data/streetView.ts.
 */

export type LatLng = { lat: number; lng: number };

export type StreetImage = {
  id: string;
  lat: number;
  lng: number;
  /** Direction the camera faced, degrees clockwise from north; null when unknown. */
  compass: number | null;
  /** Milliseconds since epoch. */
  capturedAt: number;
  isPano: boolean;
};

/** Photos further than this from the place are of somewhere else. */
export const MAX_STREET_DISTANCE_M = 60;

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Compass bearing from a to b, 0–360. */
export function bearing(a: LatLng, b: LatLng): number {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Smallest angle between two compass directions, 0–180. */
export function angleBetween(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** Search box around a place, as Mapillary's bbox (west,south,east,north). */
export function bboxAround(p: LatLng, radiusM = MAX_STREET_DISTANCE_M): string {
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.cos(rad(p.lat)));
  const f = (n: number) => n.toFixed(6);
  return [f(p.lng - dLng), f(p.lat - dLat), f(p.lng + dLng), f(p.lat + dLat)].join(',');
}

/**
 * Lower is better. A flat photo looking towards the place, taken close by and recently,
 * wins. Panoramas are a last resort (a flat crop of one looks odd), as are photos whose
 * camera faced away from the place.
 */
export function streetScore(place: LatLng, img: StreetImage, now = Date.now()): number | null {
  const dist = distanceM(place, img);
  if (dist > MAX_STREET_DISTANCE_M) return null;
  // Standing right on top of the pin, any direction can show it.
  const facing =
    img.compass === null || dist < 8 ? 45 : angleBetween(img.compass, bearing(img, place));
  if (facing > 100) return null;
  const years = Math.max(0, (now - img.capturedAt) / (365.25 * 24 * 3600 * 1000));
  return dist + facing * 0.6 + years * 6 + (img.isPano ? 40 : 0);
}

export function pickStreetImage<T extends StreetImage>(
  place: LatLng,
  images: T[],
  now = Date.now(),
): T | null {
  let best: T | null = null;
  let bestScore = Infinity;
  for (const img of images) {
    const s = streetScore(place, img, now);
    if (s !== null && s < bestScore) {
      best = img;
      bestScore = s;
    }
  }
  return best;
}
