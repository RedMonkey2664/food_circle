import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, MOODS, parseThemePrefs, themeBootScript, UNTHEMED_PATH } from './moods';

describe('moods', () => {
  it('offers exactly six themes', () => {
    expect(MOODS.map((m) => m.id)).toEqual([
      'original',
      'coffee',
      'kulfi',
      'chai',
      'monsoon',
      'dusk',
    ]);
  });
});

describe('parseThemePrefs', () => {
  it('keeps valid fields and replaces bad ones with defaults', () => {
    expect(parseThemePrefs({ mood: 'kulfi', size: 'large' })).toEqual({
      mood: 'kulfi',
      size: 'large',
    });
    expect(parseThemePrefs({ mood: 'neon', size: 7 })).toEqual(DEFAULT_THEME);
    expect(parseThemePrefs(null)).toEqual(DEFAULT_THEME);
  });

  it('falls back to Original for a retired theme, and ignores the old day/night fields', () => {
    expect(parseThemePrefs({ mood: 'kokum', size: 'normal' }).mood).toBe('original');
    expect(
      parseThemePrefs({ mode: 'auto', mood: 'chai', day: 'coffee', night: 'dusk', size: 'normal' }),
    ).toEqual({ mood: 'chai', size: 'normal' });
  });
});

describe('themeBootScript', () => {
  it('is valid JavaScript that knows every mood', () => {
    const src = themeBootScript();
    expect(() => new Function(src)).not.toThrow();
    for (const m of MOODS) expect(src).toContain(m.id);
  });

  it('leaves sign-in and marketing pages alone', () => {
    expect(UNTHEMED_PATH.test('/login')).toBe(true);
    expect(UNTHEMED_PATH.test('/welcome')).toBe(true);
    expect(UNTHEMED_PATH.test('/s/abc')).toBe(true);
    expect(UNTHEMED_PATH.test('/')).toBe(false);
    expect(UNTHEMED_PATH.test('/diary')).toBe(false);
  });
});
