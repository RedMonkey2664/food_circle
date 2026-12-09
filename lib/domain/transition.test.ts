import { describe, expect, it } from 'vitest';
import { shouldWave, type WaveClick } from './transition';

const base: WaveClick = {
  href: 'https://skoop.app/explore',
  current: 'https://skoop.app/',
  button: 0,
  modified: false,
  target: null,
  download: false,
  optOut: false,
};

describe('shouldWave', () => {
  it('plays for a plain click to another in-app page', () => {
    expect(shouldWave(base)).toBe(true);
  });
  it('plays when only the query changes', () => {
    expect(shouldWave({ ...base, href: 'https://skoop.app/?tab=friends' })).toBe(true);
  });
  it('skips the same page and in-page hash jumps', () => {
    expect(shouldWave({ ...base, href: 'https://skoop.app/' })).toBe(false);
    expect(shouldWave({ ...base, href: 'https://skoop.app/#top' })).toBe(false);
  });
  it('skips other sites, new tabs, modified clicks, downloads and opt-outs', () => {
    expect(shouldWave({ ...base, href: 'https://www.zomato.com/x' })).toBe(false);
    expect(shouldWave({ ...base, target: '_blank' })).toBe(false);
    expect(shouldWave({ ...base, modified: true })).toBe(false);
    expect(shouldWave({ ...base, button: 1 })).toBe(false);
    expect(shouldWave({ ...base, download: true })).toBe(false);
    expect(shouldWave({ ...base, optOut: true })).toBe(false);
  });
  it('skips auth and api routes and non-web links', () => {
    expect(shouldWave({ ...base, href: 'https://skoop.app/auth/signout' })).toBe(false);
    expect(shouldWave({ ...base, href: 'https://skoop.app/api/x' })).toBe(false);
    expect(shouldWave({ ...base, href: 'mailto:a@b.c' })).toBe(false);
  });
});
