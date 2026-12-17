import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { searchPeople } from '@/lib/data/social';
import { createClient } from '@/lib/supabase/server';

// Letters, digits, spaces and . _ - @ only: anything else could change the filter's meaning.
const querySchema = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .regex(/^[\p{L}\p{N} ._@-]+$/u);

/** People suggestions for the Ctrl+K search box. Signed-in users only; RLS applies. */
export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse(request.nextUrl.searchParams.get('q') ?? '');
  if (!parsed.success) return NextResponse.json({ results: [] });
  const supabase = await createClient();
  // getClaims checks the signed session locally (no round trip to Auth); RLS still applies.
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const people = await searchPeople(parsed.data, userId);
  return NextResponse.json(
    {
      results: people.slice(0, 6).map((p) => ({
        username: p.username,
        displayName: p.displayName,
        avatarUrl: p.avatarUrl,
      })),
    },
    { headers: { 'Cache-Control': 'private, max-age=60' } },
  );
}
