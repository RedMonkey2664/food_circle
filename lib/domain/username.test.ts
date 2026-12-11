import { describe, expect, it } from 'vitest';
import { nameFromEmail, slugUsername, usernameCandidates, usernameSeed } from './username';

describe('slugUsername', () => {
  it('makes a dotted lowercase handle', () => {
    expect(slugUsername('Somya Soni')).toBe('somya.soni');
    expect(slugUsername('Zoë  D’Souza')).toBe('zoe.d.souza');
  });
  it('is empty when too short', () => {
    expect(slugUsername('A')).toBe('');
  });
});

describe('usernameSeed', () => {
  it('uses a real name first', () => {
    expect(usernameSeed('Asha Rao', 'x@y.com')).toBe('asha.rao');
  });
  it('falls back to the email for the placeholder name', () => {
    expect(usernameSeed('New user', 'somya.soni+skoop@gmail.com')).toBe('somya.soni');
  });
  it('is empty when nothing usable', () => {
    expect(usernameSeed('New user', null)).toBe('');
  });
});

describe('nameFromEmail', () => {
  it('turns the email into a name', () => {
    expect(nameFromEmail('somya.soni_99@gmail.com')).toBe('Somya Soni');
  });
  it('gives nothing for number-only emails', () => {
    expect(nameFromEmail('12345@x.com')).toBe('');
  });
});

describe('usernameCandidates', () => {
  it('tries the seed then numbered versions', () => {
    expect(usernameCandidates('asha', [12, 345])).toEqual(['asha', 'asha12', 'asha345']);
    expect(usernameCandidates('', [7])).toEqual(['skooper', 'skooper7']);
  });
});
