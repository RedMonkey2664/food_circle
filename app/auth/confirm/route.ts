import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/domain/redirect';
import { createClient } from '@/lib/supabase/server';

const TYPES: readonly EmailOtpType[] = ['signup', 'recovery', 'email', 'email_change', 'invite'];

/**
 * Email links that carry a token hash (sign-up confirmation, password reset). Unlike the PKCE
 * /auth/callback, these work even when the email is opened on another device. Used once the
 * Supabase email templates point here (see docs/DECISIONS.md, 2026-12-08).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const fallback = type === 'recovery' ? '/account/password' : '/';
  const next = safeNextPath(searchParams.get('next') ?? fallback);

  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL('/login?error=link', origin));
}
