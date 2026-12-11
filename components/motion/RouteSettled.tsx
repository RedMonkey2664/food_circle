'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { NAV_COUNT_KEY } from '@/components/nav/BackLink';
import { notifyRouteSettled } from '@/lib/motion/circle-transition';

/**
 * Tells a running circle transition that the new route has committed to the DOM, so the
 * browser can take the "after" snapshot.
 *
 * Signal from the effect itself, NOT from requestAnimationFrame: while a view transition is
 * waiting for its update callback the browser suppresses rendering, so rAF callbacks never
 * run and the reveal would stall until the safety timeout.
 */
export function RouteSettled(): null {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    notifyRouteSettled();
    // In-app page views this tab: BackLink only goes "back" when there is a SKOOP page to return to.
    try {
      const n = Number(window.sessionStorage.getItem(NAV_COUNT_KEY) ?? '0');
      window.sessionStorage.setItem(NAV_COUNT_KEY, String(n + 1));
    } catch {
      // Storage blocked (private mode): Back falls back to its plain link.
    }
  }, [pathname, search]);
  return null;
}
