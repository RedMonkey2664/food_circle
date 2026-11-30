import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ActionButton } from '@/components/social/ActionButton';
import { PersonRow } from '@/components/social/PersonRow';
import { RelationshipActions } from '@/components/social/RelationshipActions';
import { EmptyState } from '@/components/ui/EmptyState';
import { removeFollower, unfollowUser } from '@/lib/actions/social';
import { requireOnboardedUser } from '@/lib/auth';
import { copy } from '@/lib/copy';
import { profileByUsername } from '@/lib/data/profile';
import { friendsOf, myGraph, peopleById } from '@/lib/data/social';
import { relationshipWith } from '@/lib/domain/relationship';

/**
 * Anyone's friends list, Instagram rules (2026-11-30): public account = anyone signed in;
 * private account = its friends and approved followers only (checked in the database).
 * Each person has the usual Follow / Add friend buttons, like Instagram's lists.
 */
async function FriendsList({ username }: { username: string }) {
  const me = await requireOnboardedUser();
  const profile = await profileByUsername(decodeURIComponent(username));
  if (!profile) notFound();
  const [people, graph] = await Promise.all([friendsOf(profile.id), myGraph()]);
  const t = copy.friendList;
  const isSelf = profile.id === me.id;
  const path = `/u/${profile.username}/friends`;
  return (
    <>
      <Link href={`/u/${profile.username}`} className="text-muted text-sm hover:underline">
        ← @{profile.username}
      </Link>
      <h1 className="font-display mt-2 text-2xl font-semibold">
        {isSelf ? t.yours : t.theirs(profile.displayName)}
      </h1>
      {people === null ? (
        <div className="mt-4">
          <EmptyState title={t.privateTitle} body={t.privateBody} />
        </div>
      ) : people.length === 0 ? (
        <p className="text-muted mt-6">{t.empty}</p>
      ) : (
        <ul className="divide-line mt-2 divide-y">
          {people.map((p) => (
            <PersonRow key={p.id} person={p} meta={p.id === me.id ? t.you : undefined}>
              {p.id === me.id ? null : (
                <RelationshipActions
                  userId={p.id}
                  rel={relationshipWith(me.id, p.id, graph.friendships, graph.follows)}
                  path={path}
                />
              )}
            </PersonRow>
          ))}
        </ul>
      )}
    </>
  );
}

// Your own followers / following lists (P1-04): for managing them, reached from settings.
// Follower counts and lists are no longer shown on profiles (human decision, 2026-11-30).
async function ListContent({ params }: { params: PageProps<'/u/[username]/[list]'>['params'] }) {
  const { username, list } = await params;
  if (list === 'friends') return <FriendsList username={username} />;
  if (list !== 'followers' && list !== 'following') notFound();
  const me = await requireOnboardedUser();
  if (decodeURIComponent(username).toLowerCase() !== me.username.toLowerCase()) notFound();

  const { follows } = await myGraph();
  const rows =
    list === 'followers'
      ? follows.filter((f) => f.following_id === me.id && f.status === 'accepted')
      : follows.filter((f) => f.follower_id === me.id);
  const ids = rows.map((r) => (list === 'followers' ? r.follower_id : r.following_id));
  const people = await peopleById(ids);
  const t = copy.profile;
  const path = `/u/${me.username}/${list}`;

  return (
    <>
      <Link href={`/u/${me.username}`} className="text-muted text-sm hover:underline">
        ← @{me.username}
      </Link>
      <h1 className="font-display mt-2 text-2xl font-semibold">
        {list === 'followers' ? t.youFollow : t.youAreFollowing}
      </h1>
      {ids.length === 0 ? (
        <p className="text-muted mt-6">{t.listEmpty}</p>
      ) : (
        <ul className="divide-line mt-2 divide-y">
          {rows.map((r) => {
            const id = list === 'followers' ? r.follower_id : r.following_id;
            const p = people.get(id);
            if (!p) return null;
            return (
              <PersonRow
                key={id}
                person={p}
                meta={r.status === 'pending' ? copy.social.followRequested : undefined}
              >
                {list === 'followers' ? (
                  <ActionButton
                    action={removeFollower}
                    fields={{ userId: id, path }}
                    label={copy.social.remove}
                    variant="ghost"
                  />
                ) : (
                  <ActionButton
                    action={unfollowUser}
                    fields={{ userId: id, path }}
                    label={copy.social.following}
                    variant="ghost"
                  />
                )}
              </PersonRow>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default function FollowListPage(props: PageProps<'/u/[username]/[list]'>) {
  return (
    <main className="mx-auto w-full pt-2 lg:max-w-2xl">
      <Suspense
        fallback={
          <div
            aria-busy="true"
            className="bg-line/60 h-40 animate-pulse rounded-[var(--radius-card)]"
          />
        }
      >
        <ListContent params={props.params} />
      </Suspense>
    </main>
  );
}
