import { describe, expect, it } from 'vitest';
import { formatDistance } from './distance';

describe('formatDistance', () => {
  it('rounds short walks to 5 m, never below 5', () => {
    expect(formatDistance(0)).toBe('5 m');
    expect(formatDistance(42)).toBe('40 m');
    expect(formatDistance(348)).toBe('350 m');
  });
  it('switches to km from 1 km', () => {
    expect(formatDistance(1000)).toBe('1.0 km');
    expect(formatDistance(1260)).toBe('1.3 km');
  });
  it('is empty for nonsense', () => {
    expect(formatDistance(Number.NaN)).toBe('');
    expect(formatDistance(-3)).toBe('');
  });
});
