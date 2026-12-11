import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { copy } from '@/lib/copy';
import { safeNextPath } from '@/lib/domain/redirect';
import { createClient } from '@/lib/supabase/server';
import { OnboardingForm, type AreaGroup } from './OnboardingForm';
import { Brand } from '@/components/brand/Logo';
import {
  PLACEHOLDER_NAME,
  nameFromEmail,
  usernameCandidates,
  usernameSeed,
} from '@/lib/domain/username';

export const metadata = { title: 'Set up your profile' };

/** A username suggestion that is actually free (checked against the database). */
async function freeUsername(seed: string): Promise<string> {
  const supabase = await createClient();
  const randoms = Array.from({ length: 5 }, () => 10 + Math.floor(Math.random() * 990));
  for (const candidate of usernameCandidates(seed, randoms)) {
    const { data } = await supabase.rpc('username_available', { p_username: candidate });
    if (data) return candidate;
  }
  return '';
}

async function loadAreas(): Promise<AreaGroup[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('areas')
    .select('id, name, kind, parent_id')
    .in('kind', ['suburb', 'region'])
    .order('name');
  const rows = data ?? [];
  const regions = rows.filter((r) => r.kind === 'region');
  const suburbs = rows.filter((r) => r.kind === 'suburb');
  const groups: AreaGroup[] = regions.map((r) => ({
    label: r.name,
    areas: suburbs.filter((s) => s.parent_id === r.id).map((s) => ({ id: s.id, name: s.name })),
  }));
  const other = suburbs.filter((s) => !regions.some((r) => r.id === s.parent_id));
  if (other.length)
    groups.push({ label: 'Other', areas: other.map((s) => ({ id: s.id, name: s.name })) });
  return groups.filter((g) => g.areas.length > 0);
}

async function Onboarding({
  searchParams,
}: {
  searchParams: PageProps<'/onboarding'>['searchParams'];
}) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(typeof next === 'string' ? next : null);
  const user = await requireUser();
  if (user.onboarded) redirect(nextPath);
  const keepUsername = !user.username.startsWith('user_');
  // Email sign-ups start as "New user": suggest from their email instead (a free handle).
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = typeof claims?.claims.email === 'string' ? claims.claims.email : null;
  const [areas, username] = await Promise.all([
    loadAreas(),
    keepUsername ? user.username : freeUsername(usernameSeed(user.displayName, email)),
  ]);
  return (
    <OnboardingForm
      next={nextPath}
      areas={areas}
      initial={{
        username,
        displayName:
          user.displayName === PLACEHOLDER_NAME ? nameFromEmail(email) : user.displayName,
      }}
    />
  );
}

export default function OnboardingPage(props: PageProps<'/onboarding'>) {
  return (
    <main className="mx-auto min-h-dvh max-w-[480px] px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-10">
      <p className="text-xl">
        <Brand />
      </p>
      <h1 className="font-display mt-4 text-2xl font-semibold">{copy.onboarding.title}</h1>
      <p className="text-muted mt-2">{copy.onboarding.intro}</p>
      <Suspense
        fallback={
          <div aria-busy="true" className="mt-8 space-y-4">
            <div className="bg-line h-12 animate-pulse rounded-[var(--radius-button)]" />
            <div className="bg-line h-12 animate-pulse rounded-[var(--radius-button)]" />
          </div>
        }
      >
        <Onboarding searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
