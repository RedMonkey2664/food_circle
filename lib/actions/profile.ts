'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { fail, fromDbError, type ActionResult } from '@/lib/domain/errors';
import { safeNextPath } from '@/lib/domain/redirect';
import { onboardingFromForm, onboardingInput, usernameSchema } from '@/lib/validation/onboarding';
import { themePrefsSchema } from '@/lib/domain/moods';
import { RINGS } from '@/lib/domain/rings';
import { createClient } from '@/lib/supabase/server';

/** Live availability check for the username field. */
export async function checkUsername(raw: string): Promise<{ available: boolean; reason?: string }> {
  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) return { available: false, reason: parsed.error.issues[0]?.message };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('username_available', { p_username: parsed.data });
  if (error) return { available: false };
  return data ? { available: true } : { available: false, reason: 'That username is taken.' };
}

export type OnboardingState = ActionResult | null;

export async function completeOnboarding(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const parsed = onboardingInput.safeParse(onboardingFromForm(formData));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ...fail('invalid_input', String(issue?.path[0] ?? '')),
      message: issue?.message ?? 'Check the form.',
    };
  }
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc('complete_onboarding', {
    p_username: v.username,
    p_display_name: v.displayName,
    // generated types mark nullable uuid args as string; null is accepted by the function
    p_home_area: v.homeAreaId as string,
    p_diet_prefs: v.dietPrefs,
    p_is_private: v.isPrivate,
    p_default_visibility: v.defaultVisibility,
  });
  if (error) return { ok: false, ...fromDbError(error) };
  const next = formData.get('next');
  // P2-06: suggest people to follow before landing (that page skips itself if there's nobody).
  const nextPath = safeNextPath(typeof next === 'string' ? next : null);
  redirect(`/onboarding/follow?next=${encodeURIComponent(nextPath)}`);
}

const ringInput = z.enum(RINGS).nullable();

/** Pick your story ring (a food), or null to go back to automatic. Only your own row (RLS). */
export async function setStoryRing(raw: unknown): Promise<ActionResult<null>> {
  const parsed = ringInput.safeParse(raw);
  if (!parsed.success) return fail('invalid_input');
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return fail('not_authenticated');
  const { error } = await supabase
    .from('profiles')
    .update({ story_ring: parsed.data })
    .eq('id', uid);
  if (error) return { ok: false, ...fromDbError(error) };
  revalidatePath('/', 'layout');
  return { ok: true, data: null };
}

/** Save my look (mood and text size). Only my own row (RLS). */
export async function setThemePrefs(raw: unknown): Promise<ActionResult<null>> {
  const parsed = themePrefsSchema.safeParse(raw);
  if (!parsed.success) return fail('invalid_input');
  const p = parsed.data;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return fail('not_authenticated');
  const { error } = await supabase
    .from('profiles')
    // ui_mode stays 'one': day/night switching was removed (2026-12-01); the columns remain.
    .update({ ui_mode: 'one', ui_mood: p.mood, ui_size: p.size })
    .eq('id', uid);
  if (error) return { ok: false, ...fromDbError(error) };
  return { ok: true, data: null };
}

/**
 * Public or private account (only your own, RLS + column grant). Going public approves anyone
 * still waiting on a follow request, like Instagram (database trigger
 * profiles_accept_pending_when_public).
 */
export async function setAccountPrivate(raw: unknown): Promise<ActionResult<null>> {
  const parsed = z.boolean().safeParse(raw);
  if (!parsed.success) return fail('invalid_input');
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return fail('not_authenticated');
  const { error } = await supabase
    .from('profiles')
    .update({ is_private: parsed.data })
    .eq('id', uid);
  if (error) return { ok: false, ...fromDbError(error) };
  revalidatePath('/', 'layout');
  return { ok: true, data: null };
}
