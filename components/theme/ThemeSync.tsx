'use client';

import { useEffect } from 'react';
import type { ThemePrefs } from '@/lib/domain/moods';
import { applyTheme, clearTheme, readThemeLocally, saveThemeLocally } from './applyTheme';

/**
 * Keeps the page in the user's mood. The account's saved look (from the database) wins and is
 * copied to this device, so the next visit paints in the right mood straight away. In "match
 * the time of day" mode it re-checks the clock every few minutes and when you come back to the
 * tab. Leaving the signed-in app puts the default look back.
 */
export function ThemeSync({ saved }: { saved: ThemePrefs | null }) {
  useEffect(() => {
    const prefs = saved ?? readThemeLocally();
    if (!prefs) return;
    if (saved) saveThemeLocally(saved);
    applyTheme(prefs);
    if (prefs.mode !== 'auto') return clearTheme;
    const tick = () => applyTheme(readThemeLocally() ?? prefs);
    const timer = window.setInterval(tick, 5 * 60 * 1000);
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      clearTheme();
    };
  }, [saved]);
  return null;
}
