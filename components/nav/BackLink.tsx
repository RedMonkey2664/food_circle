'use client';

import { useRouter } from 'next/navigation';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';

/** Counts in-app page views this tab (RouteSettled bumps it), so Back never leaves SKOOP. */
export const NAV_COUNT_KEY = 'skoop:navs';

function cameFromInsideApp(): boolean {
  try {
    return Number(window.sessionStorage.getItem(NAV_COUNT_KEY) ?? '0') > 1;
  } catch {
    return false;
  }
}

/**
 * "‹ Back" for deep pages (a place opened from Explore, a feed card, search). Goes back when
 * the previous page was in SKOOP, else to `fallback`. Still a real link (works without JS).
 */
export function BackLink({ fallback, className }: { fallback: string; className?: string }) {
  const router = useRouter();
  return (
    <a
      href={fallback}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (!cameFromInsideApp()) return;
        e.preventDefault();
        router.back();
      }}
      className={cn(
        'text-muted hover:text-ink -ml-2 inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-button)] px-2 text-sm font-semibold',
        className,
      )}
    >
      <span aria-hidden className="text-lg leading-none">
        ‹
      </span>
      {copy.nav.back}
    </a>
  );
}
