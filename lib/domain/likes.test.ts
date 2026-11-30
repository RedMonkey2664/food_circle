import { describe, expect, it } from 'vitest';
import { NO_LIKES, toggleLike } from './likes';

describe('toggleLike', () => {
  it('adds one when I like it', () => {
    expect(toggleLike(NO_LIKES, true)).toEqual({ total: 1, friends: 0, mine: true });
  });
  it('removes mine when I unlike it', () => {
    expect(toggleLike({ total: 5, friends: 2, mine: true }, false)).toEqual({
      total: 4,
      friends: 2,
      mine: false,
    });
  });
  it('does nothing when already in that state (double-tap twice)', () => {
    const l = { total: 3, friends: 1, mine: true };
    expect(toggleLike(l, true)).toBe(l);
  });
  it('never goes below zero', () => {
    expect(toggleLike({ total: 0, friends: 0, mine: true }, false).total).toBe(0);
  });
});
