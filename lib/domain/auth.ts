import { z } from 'zod';
import { USERNAME_RE } from '@/lib/validation/onboarding';

// Email + password sign-in (2026-12-08, human request), next to Google.

/** Supabase hashes with bcrypt, which only reads the first 72 bytes. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `At least ${PASSWORD_MIN} characters.`)
  .max(PASSWORD_MAX, `At most ${PASSWORD_MAX} characters.`);

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email.'));

export type Identifier = { kind: 'email'; email: string } | { kind: 'username'; username: string };

/**
 * What the person typed in "Email or username": an email, or a username (with or without the
 * leading @, any case). Null when it is neither.
 */
export function parseIdentifier(raw: string): Identifier | null {
  const v = raw.trim();
  if (v.includes('@') && !v.startsWith('@')) {
    const e = emailSchema.safeParse(v);
    return e.success ? { kind: 'email', email: e.data } : null;
  }
  const u = v.replace(/^@/, '').toLowerCase();
  return USERNAME_RE.test(u) ? { kind: 'username', username: u } : null;
}
