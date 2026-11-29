import { describe, expect, it } from 'vitest';
import {
  activeMood,
  DEFAULT_THEME,
  MOODS,
  parseThemePrefs,
  themeBootScript,
  UNTHEMED_PATH,
} from './moods';

const at = (h: number) => new Date(2026, 10, 29, h, 30);

describe('activeMood', () => {
  it('shows the one chosen mood', () => {
    expect(activeMood({ ...DEFAULT_THEME, mood: 'kokum' }, at(3))).toBe('kokum');
  });

  it('follows the clock in auto mode', () => {
    const p = {
      ...DEFAULT_THEME,
      mode: 'auto' as const,
      day: 'kulfi' as const,
      night: 'dusk' as const,
    };
    expect(activeMood(p, at(5))).toBe('dusk');
    expect(activeMood(p, at(6))).toBe('kulfi');
    expect(activeMood(p, at(17))).toBe('kulfi');
    expect(activeMood(p, at(18))).toBe('dusk');
  });
});

describe('parseThemePrefs', () => {
  it('keeps valid fields and replaces bad ones with defaults', () => {
    expect(
      parseThemePrefs({ mode: 'auto', mood: 'neon', day: 'coffee', night: 7, size: 'large' }),
    ).toEqual({
      mode: 'auto',
      mood: DEFAULT_THEME.mood,
      day: 'coffee',
      night: DEFAULT_THEME.night,
      size: 'large',
    });
    expect(parseThemePrefs(null)).toEqual(DEFAULT_THEME);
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
