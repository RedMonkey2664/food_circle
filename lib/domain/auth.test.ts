import { describe, expect, it } from 'vitest';
import { parseIdentifier, passwordSchema } from './auth';

describe('parseIdentifier', () => {
  it('reads emails, lowercased', () => {
    expect(parseIdentifier(' Riya@Example.com ')).toEqual({
      kind: 'email',
      email: 'riya@example.com',
    });
  });
  it('reads usernames, with or without @, any case', () => {
    expect(parseIdentifier('riya.eats')).toEqual({ kind: 'username', username: 'riya.eats' });
    expect(parseIdentifier('@Riya_Eats')).toEqual({ kind: 'username', username: 'riya_eats' });
  });
  it('rejects anything else', () => {
    expect(parseIdentifier('')).toBeNull();
    expect(parseIdentifier('ab')).toBeNull();
    expect(parseIdentifier('not an email@')).toBeNull();
    expect(parseIdentifier('drop table;')).toBeNull();
  });
});

describe('passwordSchema', () => {
  it('needs 8 to 72 characters', () => {
    expect(passwordSchema.safeParse('short').success).toBe(false);
    expect(passwordSchema.safeParse('long enough').success).toBe(true);
    expect(passwordSchema.safeParse('x'.repeat(73)).success).toBe(false);
  });
});
