// Review layer rules (PHASES.md Phase 4, DATABASE.md reviews). Pure: unit-tested.

export const OCCASIONS = [
  'family_dinner',
  'date',
  'group_of_10',
  'late_night',
  'post_exam',
  'pure_veg_family',
] as const;
export type Occasion = (typeof OCCASIONS)[number];

export const OCCASION_LABEL: Record<Occasion, string> = {
  family_dinner: 'Family dinner',
  date: 'Date',
  group_of_10: 'Group of 10',
  late_night: 'Late night',
  post_exam: 'Post-exam',
  pure_veg_family: 'Pure-veg family',
};

/** Price per head slider (whole INR). */
export const PRICE = { min: 50, max: 3000, step: 50 } as const;

export type PriceBand = 'budget' | 'mid' | 'splurge';
export const PRICE_BAND_LABEL: Record<PriceBand, string> = {
  budget: 'Budget',
  mid: 'Mid',
  splurge: 'Splurge',
};

/** Mumbai-ish bands per head: up to 300 budget, up to 800 mid, above that splurge. */
export function priceBand(inr: number): PriceBand {
  if (inr <= 300) return 'budget';
  if (inr <= 800) return 'mid';
  return 'splurge';
}

/** "₹450 per head · Mid", "₹3000+ per head · Splurge" at the top of the slider. */
export function priceLabel(inr: number): string {
  const amount = inr >= PRICE.max ? `₹${PRICE.max}+` : `₹${inr}`;
  return `${amount} per head · ${PRICE_BAND_LABEL[priceBand(inr)]}`;
}

export const MAX_DISHES = 10;
export const MAX_PHOTOS = 6;
export const NOTE_MAX = 2000;
export const DISH_NAME_MAX = 60;

/** Photo targets (PHASES.md P4-03): WebP, long edge <= 1280 px, under 300 KB. */
export const PHOTO = { maxEdge: 1280, targetBytes: 300_000 } as const;

/** Scale (w, h) so the long edge is at most `max`, keeping the aspect ratio. Never upscales. */
export function fitWithin(w: number, h: number, max: number): { width: number; height: number } {
  const long = Math.max(w, h);
  if (long <= max) return { width: w, height: h };
  const k = max / long;
  return { width: Math.round(w * k), height: Math.round(h * k) };
}

/** Add a dish chip: trims, collapses spaces, ignores duplicates (case-insensitive). */
export function addDish(list: readonly string[], raw: string): string[] {
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, DISH_NAME_MAX);
  if (!name || list.length >= MAX_DISHES) return [...list];
  if (list.some((d) => d.toLowerCase() === name.toLowerCase())) return [...list];
  return [...list, name];
}

/**
 * "Only for" is a short list of dishes (2026-11-30, human request). The verdict label holds at
 * most `max` characters, so as many dishes as fit are named and the rest counted: "the misal,
 * chai +2". The full list is still saved as dishes.
 */
export function onlyForLabel(dishes: readonly string[], max = 60): string {
  const names = dishes.map((d) => d.replace(/\s+/g, ' ').trim()).filter(Boolean);
  let shown = 0;
  let label = '';
  for (const name of names) {
    const next = label ? `${label}, ${name}` : name;
    const rest = names.length - (shown + 1);
    if ((rest > 0 ? `${next} +${rest}` : next).length > max) break;
    label = next;
    shown++;
  }
  if (shown === 0) return (names[0] ?? '').slice(0, max);
  const rest = names.length - shown;
  return rest > 0 ? `${label} +${rest}` : label;
}

/**
 * The dishes a post should call out, by verdict (2026-12-01): "try" (worth it) and "skip".
 * An Only for post with no saved dishes (older posts) reads them back from its label.
 */
export function postDishes(
  verdict: 'go' | 'skip' | 'only_for',
  dishes: readonly { name: string; verdict: 'go' | 'skip' }[],
  onlyForText?: string | null,
): { tryThese: string[]; skipThese: string[] } {
  const tryThese = dishes.filter((d) => d.verdict === 'go').map((d) => d.name);
  const skipThese = dishes.filter((d) => d.verdict === 'skip').map((d) => d.name);
  if (verdict === 'only_for' && tryThese.length === 0 && onlyForText?.trim()) {
    const fromLabel = onlyForText
      .replace(/\s*\+\d+\s*$/, '')
      .split(/,|\band\b|&/i)
      .map((s) => s.replace(/^\s*the\s+/i, '').trim())
      .filter(Boolean);
    return { tryThese: fromLabel, skipThese };
  }
  return { tryThese, skipThese };
}
