// Which food sticker stands in for a place that has no photo. Chosen from what the place is
// (its name, kind and cuisines) so a cafe never gets a pizza; a stable hash picks within the
// fitting stickers, so the same place always gets the same one, on server and client.
import type { PlaceType } from './place';

export const FOOD_STICKERS = [
  'croissant',
  'pizza',
  'fries',
  'burger',
  'cheesecake',
  'toast',
  'dessert',
  'pancakes',
  'iced-coffee',
] as const;
export type FoodSticker = (typeof FOOD_STICKERS)[number];

/** Name or cuisine words, checked in order (the first match wins). */
const BY_WORD: Array<[RegExp, readonly FoodSticker[]]> = [
  [/pizz|italian/i, ['pizza']],
  [/burger|american|grill/i, ['burger']],
  [/pancake|waffle|breakfast|brunch/i, ['pancakes', 'toast']],
  [/ice ?cream|gelato|kulfi|dessert|falooda|sundae/i, ['dessert']],
  [/cake|patisser|pastry|bake|bread|\bbuns?\b/i, ['croissant', 'cheesecake']],
  [/sweet|mithai|halwai/i, ['dessert', 'cheesecake']],
  [/coffee|cafe|café|\bchai|\btea\b|irani|espresso|roast/i, ['iced-coffee', 'toast', 'croissant']],
  [/vada|\bpav\b|chaat|fast ?food|snack|frankie|\brolls?\b|sandwich|street/i, ['fries', 'burger', 'toast']],
];

/** Kind of place, when the words say nothing. */
const BY_TYPE: Partial<Record<PlaceType, readonly FoodSticker[]>> = {
  cafe: ['iced-coffee', 'toast', 'croissant'],
  bakery: ['croissant', 'cheesecake', 'pancakes'],
  sweet_shop: ['dessert', 'cheesecake'],
  street_stall: ['fries', 'burger', 'toast'],
  bar: ['fries', 'burger', 'pizza'],
  // No drinks or desserts for a sit-down meal (we have no thali sticker yet).
  restaurant: ['toast', 'fries', 'burger', 'pancakes'],
};

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function foodStickerFor(place: {
  name: string;
  type?: PlaceType | null;
  cuisineTags?: readonly string[] | null;
}): FoodSticker {
  const words = [place.name, ...(place.cuisineTags ?? [])].join(' ').replace(/_/g, ' ');
  const fits =
    BY_WORD.find(([re]) => re.test(words))?.[1] ??
    (place.type ? BY_TYPE[place.type] : undefined) ??
    FOOD_STICKERS;
  return fits[hash(place.name) % fits.length] ?? 'croissant';
}
