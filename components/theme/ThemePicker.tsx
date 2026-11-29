'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from '@/components/interactive/Toast';
import { setThemePrefs } from '@/lib/actions/profile';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import { activeMood, MOODS, type MoodId, type ThemePrefs } from '@/lib/domain/moods';
import { applyTheme, readThemeLocally, saveThemeLocally } from './applyTheme';

const t = copy.theme;
type Mood = (typeof MOODS)[number];

/** A mood as a tiny screen: its page colour, a card, a line of text and its accent. */
function MoodTile({
  mood,
  on,
  name,
  onPick,
}: {
  mood: Mood;
  on: boolean;
  name: string;
  onPick: () => void;
}) {
  const s = mood.swatch;
  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col gap-2 rounded-[16px] border-2 p-2 transition-colors duration-(--dur-quick)',
        on ? 'border-ink' : 'hover:border-line border-transparent',
      )}
    >
      <input type="radio" name={name} className="sr-only" checked={on} onChange={onPick} />
      <span
        aria-hidden
        className="relative block h-16 overflow-hidden rounded-[12px] border border-black/10"
        style={{ background: s.bg }}
      >
        <span
          className="absolute inset-x-2 top-2 bottom-3 rounded-[8px]"
          style={{ background: s.surface }}
        />
        <span
          className="absolute top-4 left-4 h-1.5 w-10 rounded-full opacity-80"
          style={{ background: s.ink }}
        />
        <span
          className="absolute top-7 left-4 h-1.5 w-6 rounded-full opacity-40"
          style={{ background: s.ink }}
        />
        <span
          className="absolute right-4 bottom-5 size-4 rounded-full"
          style={{ background: s.accent }}
        />
      </span>
      <span className="px-0.5 leading-tight">
        <span className="block text-sm font-semibold">{mood.name}</span>
        <span className="text-muted block text-xs">{mood.vibe}</span>
      </span>
    </label>
  );
}

/**
 * Settings: "Your look". Pick one mood, or let SKOOP switch between a day mood and a night
 * mood with the clock; and choose larger text. Every change shows at once and is saved to
 * the account (so it follows you to other devices).
 */
export function ThemePicker({ initial }: { initial: ThemePrefs }) {
  const [p, setP] = useState<ThemePrefs>(() => readThemeLocally() ?? initial);
  const timer = useRef(0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    applyTheme(p);
    saveThemeLocally(p);
    // Save once the person stops tapping around.
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void setThemePrefs(p).then((r) => toast(r.ok ? t.saved : t.failed));
    }, 700);
    return () => window.clearTimeout(timer.current);
  }, [p]);

  const set = (patch: Partial<ThemePrefs>) => setP((prev) => ({ ...prev, ...patch }));
  const grid = (ids: readonly MoodId[], field: 'mood' | 'day' | 'night') => (
    <div role="radiogroup" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
      {MOODS.filter((m) => ids.includes(m.id)).map((m) => (
        <MoodTile
          key={m.id}
          mood={m}
          name={`theme-${field}`}
          on={p[field] === m.id}
          onPick={() => set({ [field]: m.id })}
        />
      ))}
    </div>
  );
  const all = MOODS.map((m) => m.id);
  const now = MOODS.find((m) => m.id === activeMood(p));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-semibold">{t.title}</h2>
        <p className="text-muted text-sm">{t.hint}</p>
        {now ? <p className="text-muted mt-1 text-sm">{t.showing(now.name)}</p> : null}
      </div>

      <div
        role="radiogroup"
        aria-label={t.modeLabel}
        className="bg-bg grid grid-cols-2 gap-1 rounded-full p-1"
      >
        {(['one', 'auto'] as const).map((mode) => (
          <label
            key={mode}
            className={cn(
              'flex min-h-11 cursor-pointer items-center justify-center rounded-full px-3 text-center text-sm font-semibold transition-colors duration-(--dur-quick)',
              p.mode === mode ? 'bg-ink text-bg' : 'text-muted',
            )}
          >
            <input
              type="radio"
              name="theme-mode"
              className="sr-only"
              checked={p.mode === mode}
              onChange={() => set({ mode })}
            />
            {mode === 'one' ? t.one : t.auto}
          </label>
        ))}
      </div>

      {p.mode === 'one' ? (
        grid(all, 'mood')
      ) : (
        <div className="space-y-4">
          <section>
            <h3 className="mb-1.5 text-sm font-semibold">{t.day}</h3>
            {grid(all, 'day')}
          </section>
          <section>
            <h3 className="mb-1.5 text-sm font-semibold">{t.night}</h3>
            {grid(all, 'night')}
          </section>
          <p className="text-muted text-xs">{t.autoHint}</p>
        </div>
      )}

      <div>
        <h3 className="mb-1.5 text-sm font-semibold">{t.size}</h3>
        <div role="radiogroup" aria-label={t.size} className="flex gap-2">
          {(['normal', 'large'] as const).map((size) => (
            <label
              key={size}
              className={cn(
                'flex min-h-11 cursor-pointer items-center rounded-full border-2 px-4 font-semibold',
                p.size === size ? 'border-ink' : 'border-line',
                size === 'large' ? 'text-lg' : 'text-sm',
              )}
            >
              <input
                type="radio"
                name="theme-size"
                className="sr-only"
                checked={p.size === size}
                onChange={() => set({ size })}
              />
              {size === 'normal' ? t.normal : t.large}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
