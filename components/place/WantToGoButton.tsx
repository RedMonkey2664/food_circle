'use client';

import { useEffect, useState, useTransition } from 'react';
import { SAVED_EVENT, type SavedEventDetail } from '@/lib/domain/likes';
import { setWantToGo } from '@/lib/actions/places';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';

/** P5-11: save a place to Want to go (private). Optimistic toggle; reverts on error. */
export function WantToGoButton({
  placeId,
  initialSaved,
  fromVisit,
  compact = false,
  variant = 'button',
}: {
  placeId: string;
  initialSaved: boolean;
  fromVisit?: string;
  compact?: boolean;
  /** 'icon': a bare star for a post's action row (labelled for screen readers). */
  variant?: 'button' | 'icon';
}) {
  const [saved, setSaved] = useState(initialSaved);
  // Saved by a triple-tap on the card: show the filled star here too.
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<SavedEventDetail>).detail.placeId === placeId) setSaved(true);
    };
    window.addEventListener(SAVED_EVENT, on);
    return () => window.removeEventListener(SAVED_EVENT, on);
  }, [placeId]);
  const [pending, start] = useTransition();
  const [tapped, setTapped] = useState(false);
  const t = copy.placeExtra;

  function toggle() {
    const next = !saved;
    setSaved(next);
    setTapped(true);
    start(async () => {
      const r = await setWantToGo({ placeId, save: next, ...(fromVisit ? { fromVisit } : {}) });
      if (!r.ok) setSaved(!next);
    });
  }

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={saved}
        aria-label={saved ? t.saved : t.wantToGo}
        data-save=""
        disabled={pending}
        className={cn(
          'flex size-11 items-center justify-center rounded-full text-[26px] leading-none transition-transform duration-(--dur-tap) active:scale-90',
          saved ? 'text-sun' : 'text-ink',
        )}
      >
        <span
          aria-hidden
          key={saved ? 'on' : 'off'}
          className={cn('inline-block', saved && tapped && 'sk-pop')}
        >
          {saved ? '★' : '☆'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      disabled={pending}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-button)] border font-semibold transition-colors duration-(--dur-tap)',
        compact ? 'min-h-9 px-2.5 text-xs' : 'min-h-11 w-full px-4 text-sm',
        saved
          ? 'border-following-fg bg-following-bg text-following-fg'
          : 'border-line bg-surface text-ink hover:border-muted',
      )}
    >
      <span
        aria-hidden
        key={saved ? 'on' : 'off'}
        className={cn('inline-block', saved && tapped && 'sk-pop')}
      >
        {saved ? '★' : '☆'}
      </span>
      {saved ? t.saved : compact ? t.save : t.wantToGo}
    </button>
  );
}
