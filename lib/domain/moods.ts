import { z } from 'zod';

// Moods (2026-11-29, human request): per-user themes. One calm family; only colours change.
// "original" is SKOOP's scrapbook look (no data-mood attribute). Styles: app/globals.css.

export const MOODS = [
  {
    id: 'original',
    name: 'Original',
    vibe: 'Scrapbook paper and cherry',
    kind: 'day',
    swatch: { bg: '#f5ede0', surface: '#fffaf2', ink: '#161412', accent: '#b0141b' },
  },
  {
    id: 'coffee',
    name: 'Filter Coffee',
    vibe: 'Fresh morning',
    kind: 'day',
    swatch: { bg: '#f6f0e7', surface: '#fdf9f3', ink: '#2b2420', accent: '#8a4b24' },
  },
  {
    id: 'kulfi',
    name: 'Pista Kulfi',
    vibe: 'Chill, unhurried',
    kind: 'day',
    swatch: { bg: '#f1f5ee', surface: '#fafcf8', ink: '#23302a', accent: '#3f7d5a' },
  },
  {
    id: 'falooda',
    name: 'Rose Falooda',
    vibe: 'Sweet, date night',
    kind: 'day',
    swatch: { bg: '#fbf2f2', surface: '#fffafa', ink: '#33252a', accent: '#b8456a' },
  },
  {
    id: 'coconut',
    name: 'Coconut Shore',
    vibe: 'Relaxed, holiday',
    kind: 'day',
    swatch: { bg: '#eef5f4', surface: '#f9fcfc', ink: '#1f2f33', accent: '#1f7a80' },
  },
  {
    id: 'chai',
    name: 'Midnight Chai',
    vibe: 'Cosy, late night',
    kind: 'night',
    swatch: { bg: '#17120e', surface: '#211913', ink: '#f2e4d0', accent: '#ffb547' },
  },
  {
    id: 'monsoon',
    name: 'Monsoon Pakora',
    vibe: 'Rainy, slow',
    kind: 'night',
    swatch: { bg: '#161b20', surface: '#1e252c', ink: '#e3e9ee', accent: '#e6b450' },
  },
  {
    id: 'dusk',
    name: 'Saffron Dusk',
    vibe: 'Evening plans',
    kind: 'night',
    swatch: { bg: '#15142a', surface: '#1e1c38', ink: '#ece8f7', accent: '#ff9e5e' },
  },
  {
    id: 'kokum',
    name: 'Kokum Night',
    vibe: 'Playful, party mood',
    kind: 'night',
    swatch: { bg: '#1b1218', surface: '#251a22', ink: '#f3e4ec', accent: '#ff7aa8' },
  },
] as const;

export type MoodId = (typeof MOODS)[number]['id'];
export const MOOD_IDS = MOODS.map((m) => m.id) as [MoodId, ...MoodId[]];

export const themePrefsSchema = z.object({
  mode: z.enum(['one', 'auto']),
  mood: z.enum(MOOD_IDS),
  day: z.enum(MOOD_IDS),
  night: z.enum(MOOD_IDS),
  size: z.enum(['normal', 'large']),
});
export type ThemePrefs = z.infer<typeof themePrefsSchema>;

export const DEFAULT_THEME: ThemePrefs = {
  mode: 'one',
  mood: 'original',
  day: 'coffee',
  night: 'chai',
  size: 'normal',
};

/** Day runs 6:00 to 17:59 on the device's clock; everything else is night. */
export function isDaytime(now: Date): boolean {
  const h = now.getHours();
  return h >= 6 && h < 18;
}

/** The mood to show right now. */
export function activeMood(p: ThemePrefs, now: Date = new Date()): MoodId {
  if (p.mode === 'auto') return isDaytime(now) ? p.day : p.night;
  return p.mood;
}

/** Reads saved prefs leniently: anything unknown falls back to the defaults, field by field. */
export function parseThemePrefs(raw: unknown): ThemePrefs {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const pick = <K extends keyof ThemePrefs>(k: K): ThemePrefs[K] => {
    const r = themePrefsSchema.shape[k].safeParse(o[k]);
    return (r.success ? r.data : DEFAULT_THEME[k]) as ThemePrefs[K];
  };
  return {
    mode: pick('mode'),
    mood: pick('mood'),
    day: pick('day'),
    night: pick('night'),
    size: pick('size'),
  };
}

export const THEME_STORAGE_KEY = 'skoop_theme';

/** Paths that keep their own fixed look (sign-in, marketing, legal, shared cards). */
export const UNTHEMED_PATH = /^\/(login|welcome|privacy|terms|invite|s\/|offline|dev\/)/;

/**
 * The tiny script that runs in <head> before the first paint, so a saved mood never flashes
 * the default look. Built from the same constants as the app code.
 */
export function themeBootScript(): string {
  const ids = JSON.stringify(MOOD_IDS);
  return `(function(){try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||'null');if(!p||${UNTHEMED_PATH.toString()}.test(location.pathname))return;var h=new Date().getHours();var m=p.mode==='auto'?(h>=6&&h<18?p.day:p.night):p.mood;var d=document.documentElement;if(m&&m!=='original'&&${ids}.indexOf(m)>=0)d.setAttribute('data-mood',m);if(p.size==='large')d.setAttribute('data-size','large');}catch(e){}})();`;
}
