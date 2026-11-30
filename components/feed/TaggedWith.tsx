import Link from 'next/link';
import { Avatar } from '@/components/social/Avatar';
import { copy } from '@/lib/copy';
import { withNames, type VisitTag } from '@/lib/domain/tags';

/** "with Bilal and Priya": the friends tagged on a post, with a ✓ for those who reposted it. */
export function TaggedWith({ tags }: { tags: VisitTag[] }) {
  const reposted = tags.filter((t) => t.reposted).length;
  const first = tags[0];
  if (!first) return null;
  return (
    <p className="flex items-center gap-2 text-sm">
      <span className="flex shrink-0 -space-x-2">
        {tags.slice(0, 3).map((t) => (
          <span
            key={t.userId}
            className="rounded-full ring-2 ring-[var(--c-bg)] md:ring-[var(--c-surface)]"
          >
            <Avatar name={t.displayName} url={t.avatarUrl} size={24} />
          </span>
        ))}
      </span>
      <Link href={`/u/${first.username}`} className="min-w-0 truncate font-medium">
        {withNames(tags.map((t) => t.displayName))}
      </Link>
      {reposted ? (
        <span className="text-go shrink-0 text-xs font-bold">
          ✓ {reposted} {copy.companions.reposted}
        </span>
      ) : null}
    </p>
  );
}
