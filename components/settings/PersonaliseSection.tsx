'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { copy } from '@/lib/copy';

/** Links that point at something inside this section open it first. */
const INSIDE = new Set(['#look', '#story-ring', '#personalise']);

/**
 * One collapsed "Personalise" dropdown for everything that is about how SKOOP looks to you
 * (2026-12-01, human request: the profile felt cluttered): your mood theme, text size, and
 * story ring. Closed by default; opens by itself when a link such as the avatar's
 * "change ring" points inside it.
 */
export function PersonaliseSection({ children }: { children: ReactNode }) {
  const t = copy.personalise;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const go = () => {
      if (!INSIDE.has(window.location.hash)) return;
      setOpen(true);
      // Wait a beat so the section has expanded before scrolling to the part asked for.
      window.setTimeout(() => {
        const target =
          document.getElementById(window.location.hash.slice(1)) ?? box.current ?? null;
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, []);

  return (
    <details
      ref={box}
      id="personalise"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="group border-line bg-surface mt-4 scroll-mt-20 rounded-[var(--radius-card)] border px-4"
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="text-xl">
          🎨
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{t.title}</span>
          <span className="text-muted block truncate text-xs">{t.hint}</span>
        </span>
        <span
          aria-hidden
          className="text-muted transition-transform duration-(--dur-quick) group-open:rotate-180"
        >
          ⌄
        </span>
      </summary>
      <div className="divide-line divide-y pb-4">{children}</div>
    </details>
  );
}
