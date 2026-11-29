'use client';

import {
  activeMood,
  MOODS,
  THEME_STORAGE_KEY,
  UNTHEMED_PATH,
  parseThemePrefs,
  type ThemePrefs,
} from '@/lib/domain/moods';

/** Puts the right mood on <html> now (and the matching browser bar colour). */
export function applyTheme(p: ThemePrefs, now: Date = new Date()) {
  const root = document.documentElement;
  const mood = UNTHEMED_PATH.test(window.location.pathname) ? 'original' : activeMood(p, now);
  if (mood === 'original') root.removeAttribute('data-mood');
  else root.setAttribute('data-mood', mood);
  if (p.size === 'large') root.setAttribute('data-size', 'large');
  else root.removeAttribute('data-size');
  const bg = MOODS.find((m) => m.id === mood)?.swatch.bg;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta && bg) meta.content = bg;
}

/** Back to the default look (leaving the signed-in app). */
export function clearTheme() {
  document.documentElement.removeAttribute('data-mood');
  document.documentElement.removeAttribute('data-size');
}

export function saveThemeLocally(p: ThemePrefs) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* blocked storage: the look still applies for this visit */
  }
}

export function readThemeLocally(): ThemePrefs | null {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return raw ? parseThemePrefs(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
