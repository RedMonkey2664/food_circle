import 'server-only';
import { z } from 'zod';
import { bboxAround, pickStreetImage, type LatLng } from '@/lib/domain/streetView';

/**
 * A street-level photo near a place from Mapillary (free, CC BY-SA 4.0, credited with the
 * photographer and a link back). Used only when a place has no photos of its own.
 * Nothing is stored: Mapillary's image links are signed and expire, so we ask again at most
 * every few hours (fetch cache). Turned off when MAPILLARY_TOKEN is not set.
 */

export type StreetPhoto = {
  id: string;
  src: string;
  author: string | null;
  pageUrl: string;
};

const Point = z.object({ coordinates: z.tuple([z.number(), z.number()]) });
const Image = z.object({
  id: z.string(),
  thumb_1024_url: z.string().url().optional(),
  computed_geometry: Point.optional(),
  geometry: Point.optional(),
  compass_angle: z.number().nullish(),
  computed_compass_angle: z.number().nullish(),
  captured_at: z.coerce.number(),
  is_pano: z.boolean().nullish(),
  creator: z.object({ username: z.string().nullish() }).nullish(),
});
const Response = z.object({ data: z.array(z.unknown()) });

const FIELDS =
  'id,thumb_1024_url,computed_geometry,geometry,compass_angle,computed_compass_angle,captured_at,is_pano,creator';

export async function getStreetPhoto(place: LatLng): Promise<StreetPhoto | null> {
  const token = process.env.MAPILLARY_TOKEN;
  if (!token) return null;
  const url =
    `https://graph.mapillary.com/images?fields=${FIELDS}&limit=60` +
    `&bbox=${bboxAround(place)}&access_token=${encodeURIComponent(token)}`;
  try {
    const res = await fetch(url, {
      next: { revalidate: 6 * 3600 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const body = Response.safeParse(await res.json());
    if (!body.success) return null;
    const images = body.data.data.flatMap((raw) => {
      const r = Image.safeParse(raw);
      if (!r.success || !r.data.thumb_1024_url) return [];
      const pt = r.data.computed_geometry ?? r.data.geometry;
      if (!pt) return [];
      const [lng, lat] = pt.coordinates;
      return [
        {
          id: r.data.id,
          lat,
          lng,
          compass: r.data.computed_compass_angle ?? r.data.compass_angle ?? null,
          capturedAt: r.data.captured_at,
          isPano: r.data.is_pano ?? false,
          src: r.data.thumb_1024_url,
          author: r.data.creator?.username ?? null,
        },
      ];
    });
    const best = pickStreetImage(place, images);
    if (!best || !best.src.startsWith('https://')) return null;
    return {
      id: best.id,
      src: best.src,
      author: best.author,
      pageUrl: `https://www.mapillary.com/app/?pKey=${encodeURIComponent(best.id)}&focus=photo`,
    };
  } catch {
    // Slow or down: the place page simply shows no street photo.
    return null;
  }
}
