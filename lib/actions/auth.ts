'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { safeNextPath } from '@/lib/domain/redirect';
import { publicEnv } from '@/lib/env';
import { siteOrigin } from '@/lib/site';
import { copy } from '@/lib/copy';
import { PASSWORD_MAX, emailSchema, parseIdentifier, passwordSchema } from '@/lib/domain/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const signInInput = z.object({ next: z.string().max(512).optional() });

const authSettings = z.object({ external: z.object({ google: z.boolean() }) });

/** Asks Supabase Auth whether the Google provider is switched on (public settings endpoint). */
async function googleEnabled(): Promise<boolean> {
  const env = publicEnv();
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
      cache: 'no-store',
    });
    const parsed = authSettings.safeParse(await res.json());
    return parsed.success && parsed.data.external.google;
  } catch {
    return true; // can't tell: let Supabase handle it rather than block sign-in
  }
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  const parsed = signInInput.safeParse({ next: formData.get('next') ?? undefined });
  const next = safeNextPath(parsed.success ? parsed.data.next : undefined);

  // Without this, a disabled provider sends the user to a raw JSON error page.
  if (!(await googleEnabled())) redirect('/login?error=provider');

  const supabase = await createClient();
  const callback = new URL('/auth/callback', await siteOrigin());
  callback.searchParams.set('next', next);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: callback.toString() },
  });
  if (error || !data.url) redirect('/login?error=oauth');
  redirect(data.url);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

// ---------------------------------------------------------------------------------------------
// Email or username + password (2026-12-08, human request). Next to Google, not instead of it.
// ---------------------------------------------------------------------------------------------

/** What the password forms show: an error, or a notice such as "check your email". */
export type AuthFormState = { error?: string; notice?: string } | null;

const a = () => copy.authPassword;

/**
 * The account email for a username. Server only, with the secret key: the email is never sent
 * to the browser, so a username can't be used to look someone's email up.
 */
async function emailForUsername(username: string): Promise<string | null> {
  try {
    const db = createAdminClient();
    const { data: profile } = await db
      .from('profiles')
      .select('id')
      .eq('username', username)
      .maybeSingle();
    if (!profile) return null;
    const { data } = await db.auth.admin.getUserById(profile.id);
    return data.user?.email ?? null;
  } catch {
    return null; // no secret key on this server: sign in with email instead
  }
}

export async function signInWithPassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const who = parseIdentifier(String(formData.get('identifier') ?? ''));
  const password = String(formData.get('password') ?? '');
  const next = safeNextPath(String(formData.get('next') ?? '') || undefined);
  // Same message for an unknown account and a wrong password, so neither can be probed.
  if (!who || !password || password.length > PASSWORD_MAX) return { error: a().wrong };
  const email = who.kind === 'email' ? who.email : await emailForUsername(who.username);
  if (!email) return { error: a().wrong };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/not confirmed/i.test(error.message)) return { error: a().unconfirmed };
    if (error.status === 429) return { error: a().tooMany };
    return { error: a().wrong };
  }
  redirect(next);
}

const signUpInput = z.object({ email: emailSchema, password: passwordSchema });

export async function signUpWithPassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpInput.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? a().invalid };

  const supabase = await createClient();
  const confirm = new URL('/auth/callback', await siteOrigin());
  confirm.searchParams.set('next', '/');
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: confirm.toString() },
  });
  if (error) {
    if (/already registered|already exists/i.test(error.message)) return { error: a().exists };
    if (error.status === 429) return { error: a().tooMany };
    if (error.code === 'email_address_invalid') return { error: a().badEmail };
    if (/password/i.test(error.message)) return { error: a().weak };
    return { error: a().signUpFailed };
  }
  // With email confirmation on, an address that already has an account comes back with no
  // identities (Supabase hides that it exists); tell them to sign in instead.
  if (data.user && data.user.identities?.length === 0) return { error: a().exists };
  // Confirmation off: signed in straight away; onboarding asks for the username next.
  if (data.session) redirect('/onboarding');
  return { notice: a().checkEmail(parsed.data.email) };
}

export async function sendPasswordReset(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const who = parseIdentifier(String(formData.get('identifier') ?? ''));
  const email = !who
    ? null
    : who.kind === 'email'
      ? who.email
      : await emailForUsername(who.username);
  if (email) {
    const supabase = await createClient();
    const back = new URL('/auth/callback', await siteOrigin());
    back.searchParams.set('next', '/account/password');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: back.toString(),
    });
    if (error?.status === 429) return { error: a().tooMany };
  }
  // Same answer whether or not the account exists.
  return { notice: a().resetSent };
}

/** Set or change the password of the signed-in account (after a reset link, or from settings). */
export async function setNewPassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const password = passwordSchema.safeParse(formData.get('password'));
  if (!password.success) return { error: password.error.issues[0]?.message ?? a().invalid };
  if (formData.get('confirm') !== password.data) return { error: a().mismatch };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) {
    if (/same|different from the old/i.test(error.message)) return { error: a().samePassword };
    if (/reauthentic|recent/i.test(error.message)) return { error: a().reauth };
    return { error: a().weak };
  }
  return { notice: a().passwordSaved };
}
