import { describe, expect, it } from 'vitest';
import { FOOD_STICKERS, foodStickerFor } from './foodSticker';

describe('foodStickerFor', () => {
  it('matches what the place is called', () => {
    expect(foodStickerFor({ name: "Joey's Pizza" })).toBe('pizza');
    expect(foodStickerFor({ name: 'Burger Barn' })).toBe('burger');
    expect(foodStickerFor({ name: 'Naturals Ice Cream' })).toBe('dessert');
  });

  it('gives cafes a cafe sticker, never a pizza', () => {
    for (const name of ['Kyani & Co.', 'Cafe Madras', 'Dev Irani Cafe', 'Blue Tokai']) {
      expect(['iced-coffee', 'toast', 'croissant']).toContain(
        foodStickerFor({ name, type: 'cafe' }),
      );
    }
  });

  it('uses cuisines before the kind of place', () => {
    expect(foodStickerFor({ name: 'Somewhere', type: 'restaurant', cuisineTags: ['italian'] })).toBe(
      'pizza',
    );
  });

  it('is stable for the same place', () => {
    const p = { name: 'Masala Kitchen', type: 'restaurant' as const };
    expect(foodStickerFor(p)).toBe(foodStickerFor(p));
    expect(FOOD_STICKERS).toContain(foodStickerFor(p));
  });
});

describe('restaurants', () => {
  it('never get a drink or a dessert', () => {
    for (const name of ['Masala Kitchen', 'Dev Seafood Shack', 'Forest Hill', 'Hotel Roti']) {
      expect(['toast', 'fries', 'burger', 'pancakes']).toContain(
        foodStickerFor({ name, type: 'restaurant' }),
      );
    }
  });
});
