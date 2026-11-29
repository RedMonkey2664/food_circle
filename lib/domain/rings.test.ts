import { describe, expect, it } from 'vitest';
import { isRing, ringFor, RINGS } from './rings';

describe('ringFor', () => {
  it('uses the chosen ring when it is a known food', () => {
    expect(ringFor('any-id', 'jalebi')).toBe('jalebi');
  });

  it('falls back to a stable automatic ring for unknown or empty choices', () => {
    const a = ringFor('00000000-0000-4000-a000-00000000000a', null);
    expect(RINGS).toContain(a);
    expect(ringFor('00000000-0000-4000-a000-00000000000a', 'burnt_toast')).toBe(a);
    expect(ringFor('00000000-0000-4000-a000-00000000000a')).toBe(a);
  });

  it('spreads different people across different foods', () => {
    const ids = Array.from({ length: 40 }, (_, i) => `user-${i}-${i * 7}`);
    expect(new Set(ids.map((id) => ringFor(id))).size).toBeGreaterThan(4);
  });
});

describe('isRing', () => {
  it('only accepts the listed foods', () => {
    expect(isRing('pizza')).toBe(true);
    expect(isRing('Pizza')).toBe(false);
    expect(isRing(3)).toBe(false);
  });
});
