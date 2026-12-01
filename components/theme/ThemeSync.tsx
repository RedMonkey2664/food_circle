'use client';

import { useEffect } from 'react';
import type { ThemePrefs } from '@/lib/domain/moods';
import { applyTheme, clearTheme, readThemeLocally, saveThemeLocally } from './applyTheme';

/**
 * Keeps the page in the user's mood. The account's saved look (from the database) wins and is
 * copied to this device, so the next visit paints in the right mood straight away. Leaving the
 * signed-in app puts the default look back.
 */
export function ThemeSync({ saved }: { saved: ThemePrefs | null }) {
  useEffect(() => {
    const prefs = saved ?? readThemeLocally();
    if (!prefs) return;
    if (saved) saveThemeLocally(saved);
    applyTheme(prefs);
    return clearTheme;
  }, [saved]);
  return null;
}
