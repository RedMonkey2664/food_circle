// Story rings (2026-11-29): the food drawn around a person's photo. Stored as
// profiles.story_ring; null means "automatic", picked from the user id so friends differ.

export const RINGS = [
  'donut',
  'pizza',
  'watermelon',
  'orange',
  'cookie',
  'sushi',
  'kiwi',
  'jalebi',
] as const;
export type Ring = (typeof RINGS)[number];

export const RING_LABEL: Record<Ring, string> = {
  donut: 'Sprinkle donut',
  pizza: 'Pepperoni pizza',
  watermelon: 'Watermelon',
  orange: 'Orange slice',
  cookie: 'Choco-chip cookie',
  sushi: 'Sushi roll',
  kiwi: 'Kiwi',
  jalebi: 'Jalebi',
};

export function isRing(v: unknown): v is Ring {
  return typeof v === 'string' && (RINGS as readonly string[]).includes(v);
}

/** The ring someone picked, or a stable automatic one from their id. */
export function ringFor(userId: string, chosen?: string | null): Ring {
  if (isRing(chosen)) return chosen;
  let h = 7;
  for (const ch of userId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return RINGS[h % RINGS.length] ?? 'donut';
}
