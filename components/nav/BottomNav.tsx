'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CircleOpenLink } from '@/components/motion/CircleLink';
import { Avatar } from '@/components/social/Avatar';
import { BookIcon, HomeIcon, PersonIcon, PlusIcon, SearchIcon } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';

// Instagram-style (2026-11-29): Home, Explore, + Log, Diary, your photo. Since the 2026-12-11
// walkthrough each icon also has a small word under it (first-time users could not tell the
// magnifier meant Explore). Discover and Friends live in the Home top bar.
export type NavMe = { displayName: string; avatarUrl: string | null } | null;

/** Live nav: highlights the current section. Must sit inside <Suspense> (reads the URL). */
export function BottomNav({ me = null }: { me?: NavMe }) {
  return <BottomNavView pathname={usePathname()} me={me} />;
}

/** Static nav for the prerendered shell (no active state until the URL is known). */
export function BottomNavStatic() {
  return <BottomNavView pathname={null} me={null} />;
}

const isExplore = (p: string) =>
  p.startsWith('/explore') || p.startsWith('/search') || p.startsWith('/discover');
const isMe = (p: string) => p.startsWith('/me') || p.startsWith('/u/');

function BottomNavView({ pathname, me }: { pathname: string | null; me: NavMe }) {
  // The log screen is a full-screen takeover with its own close button.
  if (pathname?.startsWith('/log')) return null;
  const p = pathname ?? '';
  return (
    <nav
      aria-label="Main"
      className="border-line fixed inset-x-0 bottom-0 z-20 border-t bg-[var(--c-bg)]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto grid h-[60px] max-w-[480px] grid-cols-5 items-center px-2">
        <NavItem href="/" label={copy.nav.home} Icon={HomeIcon} active={p === '/'} />
        <NavItem href="/explore" label={copy.nav.explore} Icon={SearchIcon} active={isExplore(p)} />
        <li className="flex justify-center">
          <CircleOpenLink
            href="/log"
            aria-label={copy.nav.log}
            className="group flex min-h-12 flex-col items-center justify-center gap-0.5"
          >
            <span className="bg-primary text-on-primary flex h-8 w-11 items-center justify-center rounded-[11px] shadow-[0_3px_0_var(--c-edge)] transition-[translate,box-shadow] duration-(--dur-tap) group-active:translate-y-[2px] group-active:shadow-[0_1px_0_var(--c-edge)]">
              <PlusIcon size={20} strokeWidth={2.8} />
            </span>
            <NavWord>{copy.nav.logShort}</NavWord>
          </CircleOpenLink>
        </li>
        <NavItem
          href="/diary"
          label={copy.nav.diary}
          Icon={BookIcon}
          active={p.startsWith('/diary')}
        />
        <li className="flex justify-center">
          <Link
            href="/me"
            aria-label={copy.nav.me}
            aria-current={isMe(p) ? 'page' : undefined}
            className={cn(
              'flex min-h-12 w-14 flex-col items-center justify-center gap-0.5',
              isMe(p) ? 'text-ink' : 'text-ink/60',
            )}
          >
            {me ? (
              <span
                className={cn(
                  'rounded-full p-[2px] transition-colors duration-(--dur-quick)',
                  isMe(p) ? 'bg-ink' : 'bg-transparent',
                )}
              >
                <span className="block rounded-full bg-[var(--c-bg)] p-[1px]">
                  <Avatar name={me.displayName} url={me.avatarUrl} size={22} />
                </span>
              </span>
            ) : (
              <PersonIcon size={24} strokeWidth={isMe(p) ? 2.6 : 2} />
            )}
            <NavWord active={isMe(p)}>{copy.nav.me}</NavWord>
          </Link>
        </li>
      </ul>
    </nav>
  );
}

function NavItem({
  href,
  label,
  Icon,
  active,
}: {
  href: string;
  label: string;
  Icon: typeof HomeIcon;
  active: boolean;
}) {
  return (
    <li className="flex justify-center">
      <Link
        href={href}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex min-h-12 w-14 flex-col items-center justify-center gap-0.5 transition-[color,scale] duration-(--dur-quick) active:scale-90',
          active ? 'text-ink' : 'text-ink/60',
        )}
      >
        <Icon size={24} strokeWidth={active ? 2.7 : 1.9} />
        <NavWord active={active}>{label}</NavWord>
        {active ? <span className="sr-only">(current)</span> : null}
      </Link>
    </li>
  );
}

/** The small word under a nav icon (hidden from screen readers: the link already has a name). */
function NavWord({ children, active = false }: { children: string; active?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'text-[10.5px] leading-none tracking-wide',
        active ? 'font-bold' : 'font-medium',
      )}
    >
      {children}
    </span>
  );
}
