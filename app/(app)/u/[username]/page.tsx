import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Avatar } from '@/components/social/Avatar';
import { ProfileMenu } from '@/components/social/ProfileMenu';
import { RelationshipActions } from '@/components/social/RelationshipActions';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { FoodRing } from '@/components/feed/FoodRing';
import { RingPicker } from '@/components/feed/RingPicker';
import { ThemePicker } from '@/components/theme/ThemePicker';
import { PersonaliseSection } from '@/components/settings/PersonaliseSection';
import { PrivacySwitch } from '@/components/settings/PrivacySwitch';
import { myThemePrefs } from '@/lib/data/theme';
import { DEFAULT_THEME } from '@/lib/domain/moods';
import { isRing, ringFor } from '@/lib/domain/rings';
import { ProfileGrid } from '@/components/feed/ProfileGrid';
import { signOut } from '@/lib/actions/auth';
import { requireOnboardedUser } from '@/lib/auth';
import { copy } from '@/lib/copy';
import { withDetails } from '@/lib/data/details';
import { profileByUsername, profileStats, recentVisitsBy } from '@/lib/data/profile';
import { achievements, myProgress } from '@/lib/data/achievements';
import { ProgressCard } from '@/components/compete/ProgressCard';
import { InstallPrompt } from '@/components/pwa/InstallPrompt';
import { NotificationsCard } from '@/components/pwa/NotificationsCard';
import { ShareButton } from '@/components/share/ShareButton';
import { createClient } from '@/lib/supabase/server';
import { refreshMyTasteMatches } from '@/lib/data/discover';
import { myGraph } from '@/lib/data/social';
import { relationshipWith } from '@/lib/domain/relationship';

function Stat({ value, label, href }: { value: number; label: string; href?: string }) {
  const inner = (
    <>
      <span className="block text-lg leading-tight font-bold">{value}</span>
      <span className="text-ink/75 block text-xs">{label}</span>
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-[10px] py-1 text-center">
      {inner}
    </Link>
  ) : (
    <div className="py-1 text-center">{inner}</div>
  );
}

async function ProfileContent({ params }: { params: PageProps<'/u/[username]'>['params'] }) {
  const { username } = await params;
  const [me, profile] = await Promise.all([
    requireOnboardedUser(),
    profileByUsername(decodeURIComponent(username)),
  ]);
  if (!profile) notFound();

  const isSelf = profile.id === me.id;
  // Lazy taste-match refresh on profile view (P2-03).
  if (!isSelf) await refreshMyTasteMatches();
  const [stats, graph, visits, badges, progress, theme] = await Promise.all([
    profileStats(profile.id),
    myGraph(),
    recentVisitsBy(profile.id, 30).then(withDetails),
    achievements(profile.id),
    isSelf ? myProgress() : Promise.resolve(null),
    isSelf ? myThemePrefs(me.id) : Promise.resolve(null),
  ]);
  const earned = badges.filter((b) => b.earnedAt !== null);
  // Settings for your own profile only: push needs both VAPID keys configured.
  const pushKey =
    isSelf && process.env.VAPID_PRIVATE_KEY
      ? (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null)
      : null;
  let notifyVerdicts = false;
  if (pushKey) {
    const supabase = await createClient();
    const { data } = await supabase
      .from('profiles')
      .select('notify_friend_verdicts')
      .eq('id', me.id)
      .maybeSingle();
    notifyVerdicts = Boolean(data?.notify_friend_verdicts);
  }
  const pinned = earned
    .filter((b) => b.showcased !== null)
    .sort((a, b) => (a.showcased ?? 0) - (b.showcased ?? 0));
  const rel = relationshipWith(me.id, profile.id, graph.friendships, graph.follows);
  const canSeeEntries =
    isSelf || !profile.isPrivate || rel.friend === 'friends' || rel.follow === 'following';
  const t = copy.profile;
  const listBase = `/u/${profile.username}`;

  return (
    <>
      {/* Instagram-style header: photo, counts, then who they are. */}
      <header className="flex items-center gap-5 pt-2">
        {isSelf ? (
          <a href="#story-ring" aria-label={copy.rings.change} className="shrink-0">
            <FoodRing kind={ringFor(profile.id, profile.storyRing)} size={80} ring={7} gap={4}>
              <Avatar name={profile.displayName} url={profile.avatarUrl} size={80} />
            </FoodRing>
          </a>
        ) : (
          <FoodRing kind={ringFor(profile.id, profile.storyRing)} size={80} ring={7} gap={4}>
            <Avatar name={profile.displayName} url={profile.avatarUrl} size={80} />
          </FoodRing>
        )}
        <div className="grid min-w-0 flex-1 grid-cols-3 gap-1">
          <Stat value={stats.placesVisible} label={t.stats.places} />
          <Stat
            value={stats.friends}
            label={t.stats.friends}
            href={canSeeEntries ? `${listBase}/friends` : undefined}
          />
          <Stat value={earned.length} label={t.stats.badges} />
        </div>
      </header>

      <div className="mt-3">
        <h1 className="font-display text-xl leading-tight font-semibold">{profile.displayName}</h1>
        <p className="text-muted text-sm">
          @{profile.username}
          {profile.homeArea ? `, ${profile.homeArea}` : ''}
          {stats.areasVisible ? ` · ${stats.areasVisible} ${t.stats.areas}` : ''}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {progress ? (
            <span className="bg-ink text-bg rounded-[var(--radius-pill)] px-2 py-0.5 text-xs font-semibold">
              {copy.achieve.level(progress.level)}
            </span>
          ) : null}
          {rel.friend === 'friends' ? (
            <span className="bg-primary text-on-primary rounded-[var(--radius-pill)] px-2 py-0.5 text-xs font-bold">
              {t.friendsBadge}
            </span>
          ) : null}
          {stats.matchRate !== null ? (
            <span className="bg-go-soft text-go rounded-[var(--radius-pill)] px-2 py-0.5 text-xs font-semibold">
              {t.match(stats.matchRate, stats.sharedPlaces ?? 0)}
            </span>
          ) : null}
          {rel.followsYou ? (
            <span className="bg-following-bg text-following-fg rounded-[var(--radius-pill)] px-2 py-0.5 text-xs font-semibold">
              {t.followsYou}
            </span>
          ) : null}
        </div>
        {profile.bio ? <p className="mt-2 text-[15px] whitespace-pre-wrap">{profile.bio}</p> : null}
      </div>

      <div className="mt-4 flex items-start gap-2">
        {isSelf ? (
          <>
            <Link
              href="/friends"
              className="bg-line/70 hover:bg-line flex min-h-11 flex-1 items-center justify-center rounded-[10px] text-sm font-semibold"
            >
              {copy.friends.title}
            </Link>
            <Link
              href="/achievements"
              className="bg-line/70 hover:bg-line flex min-h-11 flex-1 items-center justify-center rounded-[10px] text-sm font-semibold"
            >
              {copy.achieve.title}
            </Link>
          </>
        ) : (
          <>
            <div className="flex flex-1 flex-wrap justify-start gap-2">
              <RelationshipActions userId={profile.id} rel={rel} path={listBase} />
            </div>
            <ProfileMenu
              userId={profile.id}
              displayName={profile.displayName}
              isFriend={rel.friend === 'friends'}
              followsYou={rel.followsYou}
            />
          </>
        )}
      </div>

      {/* Badges as Instagram-style highlights: pinned ones first. */}
      {earned.length ? (
        <ul
          aria-label={copy.achieve.title}
          className="-mx-4 mt-5 flex [scrollbar-width:none] gap-4 overflow-x-auto px-4 pb-1"
        >
          {[...pinned, ...earned.filter((b) => b.showcased === null)].slice(0, 12).map((b) => (
            <li key={b.slug} className="w-[68px] shrink-0 text-center" title={b.description}>
              <span className="border-line bg-surface mx-auto flex size-[62px] items-center justify-center rounded-full border-2 text-[28px]">
                <span aria-hidden>{b.icon}</span>
              </span>
              <span className="mt-1 block truncate text-xs">{b.name}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {progress ? (
        <div className="mt-5">
          <ProgressCard progress={progress} link={false} />
        </div>
      ) : null}

      <section className="mt-6" aria-label={t.recent}>
        <div className="border-line -mx-4 mb-[2px] flex justify-center border-t md:mx-0">
          <span className="border-ink -mt-px flex min-h-11 items-center gap-1.5 border-t-2 px-4 text-xs font-bold tracking-[0.14em] uppercase">
            <span aria-hidden>▦</span> {t.grid}
          </span>
        </div>
        {!canSeeEntries ? (
          <div className="mt-3">
            <EmptyState title={t.privateTitle} body={t.privateBody} />
          </div>
        ) : visits.length === 0 ? (
          <p className="text-muted mt-6 text-center">{isSelf ? t.emptySelf : t.emptyOther}</p>
        ) : (
          <ProfileGrid visits={visits} own={isSelf} />
        )}
      </section>

      {isSelf ? (
        <section className="border-line bg-surface mt-8 rounded-[var(--radius-card)] border p-4">
          <PrivacySwitch initial={profile.isPrivate} username={profile.username} />
        </section>
      ) : null}

      {isSelf ? (
        // Everything about how SKOOP looks to you, in one collapsed dropdown.
        <PersonaliseSection>
          <section id="look" className="scroll-mt-20 py-4 first:pt-1">
            <ThemePicker initial={theme ?? DEFAULT_THEME} />
          </section>
          <section id="story-ring" className="scroll-mt-20 pt-5">
            <RingPicker
              userId={profile.id}
              initial={isRing(profile.storyRing) ? profile.storyRing : null}
              me={{ displayName: profile.displayName, avatarUrl: profile.avatarUrl }}
            />
          </section>
        </PersonaliseSection>
      ) : null}

      {isSelf ? (
        <details className="group border-line mt-4 rounded-[var(--radius-card)] border px-4">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
            {t.more}
            <span
              aria-hidden
              className="transition-transform duration-(--dur-quick) group-open:rotate-180"
            >
              ⌄
            </span>
          </summary>
          <div className="space-y-3 pb-4">
            <div className="flex flex-wrap items-center gap-x-5">
              <Link
                href="/recap"
                className="text-primary inline-flex min-h-11 items-center text-sm font-semibold"
              >
                🗓️ {copy.recap.open} ›
              </Link>
              <ShareButton target={{ kind: 'journey' }} text={copy.share.journeyText} />
              <Link
                href="/import"
                className="text-primary inline-flex min-h-11 items-center text-sm font-semibold"
              >
                ⬇ {copy.takeout.entry} ›
              </Link>
            </div>
            <Link
              href="/account/password"
              className="text-primary inline-flex min-h-11 items-center text-sm font-semibold"
            >
              🔑 {copy.authPassword.settingsLink} ›
            </Link>
            <InstallPrompt />
            {pushKey ? (
              <NotificationsCard publicKey={pushKey} friendVerdicts={notifyVerdicts} />
            ) : null}
            <form action={signOut}>
              <Button type="submit" variant="ghost">
                {copy.auth.signOut}
              </Button>
            </form>
          </div>
        </details>
      ) : null}
    </>
  );
}

export async function generateMetadata(props: PageProps<'/u/[username]'>) {
  const { username } = await props.params;
  return { title: `@${decodeURIComponent(username)}` };
}

export default function ProfilePage(props: PageProps<'/u/[username]'>) {
  return (
    <main className="mx-auto w-full lg:max-w-2xl">
      <Suspense
        fallback={
          <div aria-busy="true" className="space-y-3 pt-2">
            <div className="flex items-center gap-4">
              <div className="bg-line size-[72px] animate-pulse rounded-full" />
              <div className="bg-line h-6 w-40 animate-pulse rounded-md" />
            </div>
            <div className="bg-line/60 h-16 animate-pulse rounded-[var(--radius-card)]" />
          </div>
        }
      >
        <ProfileContent params={props.params} />
      </Suspense>
    </main>
  );
}
