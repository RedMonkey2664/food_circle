import 'server-only';
import { parseThemePrefs, type ThemePrefs } from '@/lib/domain/moods';
import { createClient } from '@/lib/supabase/server';

/**
 * The signed-in user's saved look. Null when it can't be read (signed out, or a database
 * that doesn't have the theme columns yet); the device's saved copy is used then.
 */
export async function myThemePrefs(userId: string): Promise<ThemePrefs | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('ui_mode, ui_mood, ui_day, ui_night, ui_size')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) return null;
  return parseThemePrefs({
    mode: data.ui_mode,
    mood: data.ui_mood,
    day: data.ui_day,
    night: data.ui_night,
    size: data.ui_size,
  });
}
