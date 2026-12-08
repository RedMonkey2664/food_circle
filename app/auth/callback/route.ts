import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/domain/redirect';
import { createClient } from '@/lib/supabase/server';

// OAuth return: exchange the PKCE code for a session, then go where the user was heading.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const next = safeNextPath(searchParams.get('next'));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  // Email links (password reset, sign-up confirmation) opened on another device or used twice
  // fail here too: say so plainly instead of "sign-in did not finish".
  const fromEmail = next === '/account/password' || searchParams.has('error_code');
  return NextResponse.redirect(new URL(`/login?error=${fromEmail ? 'link' : 'callback'}`, origin));
}
