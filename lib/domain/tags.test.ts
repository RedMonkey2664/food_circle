import { describe, expect, it } from 'vitest';
import { withNames } from './tags';

describe('withNames', () => {
  it('reads naturally for one, two, three and more', () => {
    expect(withNames([])).toBe('');
    expect(withNames(['Bilal'])).toBe('with Bilal');
    expect(withNames(['Bilal', 'Priya'])).toBe('with Bilal and Priya');
    expect(withNames(['Bilal', 'Priya', 'Sam'])).toBe('with Bilal, Priya and Sam');
    expect(withNames(['Bilal', 'Priya', 'Sam', 'Chitra'])).toBe('with Bilal, Priya and 2 more');
  });
});
