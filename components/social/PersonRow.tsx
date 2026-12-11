import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Person } from '@/lib/data/social';
import { Avatar } from './Avatar';

/** Avatar, name, @username and a slot for relationship buttons (UI_UX.md §3). */
export function PersonRow({
  person,
  meta,
  children,
}: {
  person: Person;
  meta?: string;
  children?: ReactNode;
}) {
  return (
    // Wraps instead of truncating: on a narrow phone the buttons drop under the name, so the
    // name stays readable ("Bilal Q..." was cut to "Bilal ..." next to two buttons).
    <li className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 py-2">
      <Link
        href={`/u/${person.username}`}
        className="flex min-w-[min(100%,11rem)] flex-1 items-center gap-3"
      >
        <Avatar name={person.displayName} url={person.avatarUrl} />
        <span className="min-w-0">
          <span className="block truncate font-semibold">{person.displayName}</span>
          <span className="text-muted block truncate text-sm">
            @{person.username}
            {person.isPrivate ? ' · private' : ''}
          </span>
          {/* The "why" (match, mutuals, places) gets its own line so it never truncates away. */}
          {meta ? <span className="text-primary block text-xs font-medium">{meta}</span> : null}
        </span>
      </Link>
      {children ? (
        <div className="ml-auto flex shrink-0 flex-wrap items-start justify-end gap-2">
          {children}
        </div>
      ) : null}
    </li>
  );
}
