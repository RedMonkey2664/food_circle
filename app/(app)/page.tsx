import Link from 'next/link';
import { Suspense } from 'react';
import { Logo } from '@/components/brand/Logo';
import { FeedKeys } from '@/components/desk/FeedKeys';
import { FeedPost } from '@/components/feed/FeedPost';
import { Stories } from '@/components/feed/Stories';
import { CompanionPrompts } from '@/components/home/CompanionPrompts';
import { HomeAside } from '@/components/home/HomeAside';
import { RequestsHeart, RequestsHeartFallback } from '@/components/home/RequestsHeart';
import { NavPill } from '@/components/motion/NavPill';
import { buttonClass } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Footer } from '@/components/ui/Footer';
import { CompassIcon, UsersIcon } from '@/components/ui/icons';
import { requireOnboardedUser } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import { homeFeed, type FeedTab } from '@/lib/data/feed';
import { myGroups, type MyGroup } from '@/lib/data/groups';
import { istDate } from '@/lib/date';
import { buildStories } from '@/lib/domain/stories';
import { ringsFor } from '@/lib/data/rings';

function tabHref(tab: FeedTab): string {
  if (tab === 'friends') return '/';
  if (tab === 'following') return '/?tab=following';
  return `/?group=${tab.slice('group:'.length)}`;
}

/** Friends and Following, then one tab per group (P3-05). Tiers stay separate feeds. */
function Tabs({ active, groups }: { active: FeedTab; groups: MyGroup[] }) {
  const tabs: { tab: FeedTab; label: string }[] = [
    { tab: 'friends', label: copy.home.tabs.friends },
    { tab: 'following', label: copy.home.tabs.following },
    ...groups.map((g) => ({ tab: `group:${g.id}` as FeedTab, label: g.name })),
  ];
  return (
    <nav
      aria-label={copy.home.feedLabel}
      className="border-line relative -mx-4 flex [scrollbar-width:none] overflow-x-auto border-b px-4"
    >
      <NavPill fit="underline" className="bg-primary rounded-full" />
      {tabs.map(({ tab, label }) => (
        <Link
          key={tab}
          href={tabHref(tab)}
          aria-current={active === tab ? 'page' : undefined}
          className={cn(
            'flex min-h-11 shrink-0 grow basis-0 items-center justify-center border-b-2 px-3 font-medium whitespace-nowrap',
            active === tab ? 'text-primary border-transparent' : 'text-muted border-transparent',
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Feed({ searchParams }: { searchParams: PageProps<'/'>['searchParams'] }) {
  const sp = await searchParams;
  const cursor = typeof sp.cursor === 'string' ? sp.cursor : undefined;
  const me = await requireOnboardedUser();
  const wantGroup = typeof sp.group === 'string' && UUID_RE.test(sp.group) ? sp.group : null;
  const plainTab: FeedTab = sp.tab === 'following' ? 'following' : 'friends';
  // Friends/Following: load the group tabs and the feed in parallel. A group tab must first
  // be checked against my groups (the feed RPC rejects groups I'm not in).
  const [groups, plainPage] = wantGroup
    ? [await myGroups(), null]
    : await Promise.all([myGroups(), homeFeed(plainTab, cursor)]);
  const groupId = wantGroup && groups.some((g) => g.id === wantGroup) ? wantGroup : null;
  const tab: FeedTab = groupId ? `group:${groupId}` : plainTab;
  const page = plainPage ?? (await homeFeed(tab, cursor));
  const t = copy.home;

  // Stories come from the first page of both feeds (only what the viewer may already see).
  const stories = cursor
    ? []
    : buildStories(
        (
          await Promise.all([
            tab === 'friends' ? page : homeFeed('friends'),
            tab === 'following' ? page : homeFeed('following'),
          ])
        ).flatMap((p) => p.items),
        istDate(new Date()),
      );

  // Everyone's food ring (theirs and mine) in one query.
  const rings = await ringsFor([
    me.id,
    ...page.items.flatMap((i) => (i.author?.id ? [i.author.id] : [])),
    ...stories.map((s) => s.author.id),
  ]);

  return (
    <>
      {!cursor ? (
        <Stories
          stories={stories}
          rings={rings}
          me={{
            displayName: me.displayName,
            avatarUrl: me.avatarUrl,
            ring: rings[me.id] ?? 'donut',
          }}
        />
      ) : null}
      {!cursor ? <CompanionPrompts /> : null}
      <Tabs active={tab} groups={groups} />
      {page.items.length === 0 && !cursor ? (
        <div className="mt-6">
          {groupId ? (
            <EmptyState
              title={t.emptyGroupTitle}
              body={t.emptyGroupBody}
              action={
                <Link href={`/groups/${groupId}`} className={buttonClass({ variant: 'secondary' })}>
                  {copy.groups.manage}
                </Link>
              }
            />
          ) : tab === 'friends' ? (
            <EmptyState
              title={t.emptyTitle}
              body={t.emptyFriendsBody}
              action={
                <div className="flex flex-wrap gap-2">
                  <Link href="/friends?tab=find" className={buttonClass()}>
                    {t.findFriends}
                  </Link>
                  <Link href="/log" className={buttonClass({ variant: 'secondary' })}>
                    {t.logFirst}
                  </Link>
                </div>
              }
            />
          ) : (
            <EmptyState
              title={t.emptyFollowingTitle}
              body={t.emptyFollowingBody}
              action={
                <Link href="/friends?tab=find" className={buttonClass()}>
                  {t.findPeople}
                </Link>
              }
            />
          )}
        </div>
      ) : (
        <ul className="mt-3 space-y-4 md:space-y-5">
          {page.items.map((item) => (
            <li key={item.visitId}>
              <FeedPost data={item} ring={item.author?.id ? rings[item.author.id] : undefined} />
            </li>
          ))}
        </ul>
      )}
      {page.nextCursor ? (
        <Link
          href={`/?${new URLSearchParams({
            ...(tab === 'following' ? { tab } : {}),
            ...(groupId ? { group: groupId } : {}),
            cursor: page.nextCursor,
          })}`}
          className={buttonClass({ variant: 'ghost', fullWidth: true, className: 'mt-4' })}
        >
          {t.older}
        </Link>
      ) : page.items.length ? (
        // An honest end to the feed: no endless scroll of filler.
        <div className="mt-8 flex flex-col items-center text-center">
          <span
            aria-hidden
            className="border-go text-go flex size-14 items-center justify-center rounded-full border-2 text-2xl"
          >
            ✓
          </span>
          <p className="font-display mt-3 text-xl font-semibold">{copy.feed.allCaughtUp}</p>
          <p className="text-muted mt-1 text-sm">{copy.feed.allCaughtUpBody}</p>
          <Link href="/log" className={buttonClass({ variant: 'secondary', className: 'mt-4' })}>
            {copy.feed.logSomething}
          </Link>
        </div>
      ) : null}
    </>
  );
}

/** Phones: an Instagram-style top bar (wordmark left, people and discover right). */
function TopBar() {
  const icon =
    'text-ink flex size-11 items-center justify-center rounded-full transition-transform duration-(--dur-tap) active:scale-90';
  return (
    <header className="sticky top-0 z-30 -mx-4 mb-1 flex items-center justify-between bg-[var(--c-bg)]/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md md:static md:mx-0 md:bg-transparent md:px-0 md:pt-0 md:backdrop-blur-none">
      <h1 className="font-display flex items-center gap-2 py-1.5 text-[26px] font-bold tracking-tight md:sr-only">
        <Logo size={34} />
        {copy.app.name}
      </h1>
      <div className="flex items-center md:hidden">
        <Suspense fallback={<RequestsHeartFallback />}>
          <RequestsHeart />
        </Suspense>
        <Link href="/discover" aria-label={copy.nav.discover} className={icon}>
          <CompassIcon size={25} />
        </Link>
        <Link href="/friends" aria-label={copy.friends.title} className={icon}>
          <UsersIcon size={25} />
        </Link>
      </div>
    </header>
  );
}

export default function HomePage(props: PageProps<'/'>) {
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,600px)_300px] lg:items-start lg:justify-center lg:gap-12">
      <FeedKeys />
      <main className="min-w-0">
        <TopBar />
        <Suspense
          fallback={
            <div aria-busy="true" className="mt-2 space-y-4">
              <div className="flex gap-3.5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="bg-line/60 size-[66px] animate-pulse rounded-full" />
                ))}
              </div>
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="bg-line/60 aspect-square animate-pulse rounded-[var(--radius-card)]"
                />
              ))}
            </div>
          }
        >
          <Feed searchParams={props.searchParams} />
        </Suspense>
        <Footer className="mt-10" />
      </main>
      <aside className="sticky top-8 hidden space-y-4 lg:block">
        <p className="border-line text-muted rounded-[var(--radius-card)] border border-dashed px-4 py-3 text-sm">
          {copy.desk.hint}
        </p>
        <Suspense
          fallback={
            <div
              aria-busy="true"
              className="bg-line/60 h-64 animate-pulse rounded-[var(--radius-card)]"
            />
          }
        >
          <HomeAside />
        </Suspense>
      </aside>
    </div>
  );
}
