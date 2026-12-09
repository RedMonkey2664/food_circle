'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { shouldWave } from '@/lib/domain/transition';

type Phase = 'idle' | 'cover' | 'reveal';

const COVER_MS = 420; // soft band + brand band sweep in (see .wave-* in globals.css)
const REVEAL_MS = 560; // brand band sweeps on, soft band trails behind
const MAX_WAIT_MS = 2500; // never hold the cover longer than this, even if the route stalls

/**
 * Page transition: on an in-app link tap, a curved brand-coloured band (with a soft band
 * trailing it) sweeps diagonally over the screen, holds while the next page loads, then sweeps
 * off to reveal it. Pure CSS transforms, no library. Off for reduced motion. Circle-transition
 * links and anything with data-no-wave opt out.
 */
export function WaveTransition() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [phase, setPhase] = useState<Phase>('idle');
  const coverDone = useRef(false);
  const routeDone = useRef(false);
  const timers = useRef<number[]>([]);

  const revealRef = useRef<() => void>(() => {});

  // Listen for link taps (bubble phase on window, so it runs after the link's own handlers).
  useEffect(() => {
    const clearTimers = () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
    revealRef.current = () => {
      clearTimers();
      setPhase('reveal');
      timers.current.push(window.setTimeout(() => setPhase('idle'), REVEAL_MS));
    };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onClick = (e: MouseEvent) => {
      if (reduce.matches) return;
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!(a instanceof HTMLAnchorElement)) return;
      const ok = shouldWave({
        href: a.href,
        current: window.location.href,
        button: e.button,
        modified: e.metaKey || e.ctrlKey || e.shiftKey || e.altKey,
        target: a.getAttribute('target'),
        download: a.hasAttribute('download'),
        optOut: a.closest('[data-no-wave]') !== null || a.hasAttribute('data-circle-link'),
      });
      if (!ok) return;
      clearTimers();
      coverDone.current = false;
      routeDone.current = false;
      setPhase('cover');
      timers.current.push(
        window.setTimeout(() => {
          coverDone.current = true;
          if (routeDone.current) revealRef.current();
        }, COVER_MS),
        window.setTimeout(() => revealRef.current(), MAX_WAIT_MS),
      );
    };
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('click', onClick);
      clearTimers();
    };
  }, []);

  // The new route has committed: reveal as soon as the cover has fully closed.
  useEffect(() => {
    routeDone.current = true;
    if (coverDone.current) revealRef.current();
  }, [pathname, search]);

  if (phase === 'idle') return null;
  return (
    <div aria-hidden data-phase={phase} className="wave-transition">
      <span className="wave-band wave-band-soft" />
      <span className="wave-band wave-band-main" />
    </div>
  );
}
