import { describe, expect, it } from 'vitest';
import { addDish, fitWithin, onlyForLabel, postDishes, priceBand, priceLabel } from './review';

describe('price', () => {
  it('bands per head', () => {
    expect(priceBand(150)).toBe('budget');
    expect(priceBand(300)).toBe('budget');
    expect(priceBand(301)).toBe('mid');
    expect(priceBand(800)).toBe('mid');
    expect(priceBand(1200)).toBe('splurge');
  });
  it('labels the top of the slider as open-ended', () => {
    expect(priceLabel(450)).toBe('₹450 per head · Mid');
    expect(priceLabel(3000)).toBe('₹3000+ per head · Splurge');
  });
});

describe('fitWithin', () => {
  it('shrinks the long edge to the limit and keeps the ratio', () => {
    expect(fitWithin(4032, 3024, 1280)).toEqual({ width: 1280, height: 960 });
    expect(fitWithin(3024, 4032, 1280)).toEqual({ width: 960, height: 1280 });
  });
  it('never upscales', () => {
    expect(fitWithin(800, 600, 1280)).toEqual({ width: 800, height: 600 });
  });
});

describe('addDish', () => {
  it('tidies names and skips duplicates', () => {
    expect(addDish([], '  Bun   maska ')).toEqual(['Bun maska']);
    expect(addDish(['Bun maska'], 'BUN MASKA')).toEqual(['Bun maska']);
    expect(addDish(['Bun maska'], '   ')).toEqual(['Bun maska']);
  });
  it('stops at ten dishes', () => {
    const ten = Array.from({ length: 10 }, (_, i) => `Dish ${i}`);
    expect(addDish(ten, 'One more')).toHaveLength(10);
  });
});

describe('onlyForLabel', () => {
  it('joins the dishes', () => {
    expect(onlyForLabel(['Misal', 'Chai'])).toBe('Misal, Chai');
  });
  it('counts the ones that do not fit', () => {
    const label = onlyForLabel(['Kheema pav', 'Bun maska', 'Irani chai', 'Mawa cake'], 30);
    expect(label).toBe('Kheema pav, Bun maska +2');
    expect(label.length).toBeLessThanOrEqual(30);
  });
  it('always fits, even with one very long dish', () => {
    expect(onlyForLabel(['x'.repeat(80)]).length).toBe(60);
  });
  it('is empty with no dishes', () => {
    expect(onlyForLabel([' ', ''])).toBe('');
  });
});

describe('postDishes', () => {
  it('splits dishes into try and skip', () => {
    expect(
      postDishes('go', [
        { name: 'Kheema pav', verdict: 'go' },
        { name: 'Coffee', verdict: 'skip' },
      ]),
    ).toEqual({ tryThese: ['Kheema pav'], skipThese: ['Coffee'] });
  });
  it('reads an older Only for label back into dishes', () => {
    expect(postDishes('only_for', [], 'the bun maska and chai +2')).toEqual({
      tryThese: ['bun maska', 'chai'],
      skipThese: [],
    });
  });
  it('prefers saved dishes over the label', () => {
    expect(
      postDishes('only_for', [{ name: 'Misal', verdict: 'go' }], 'misal pav').tryThese,
    ).toEqual(['Misal']);
  });
});
