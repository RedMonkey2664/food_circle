'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { toast } from '@/components/interactive/Toast';
import { motionOK } from '@/components/motion/tokens';
import { Avatar } from '@/components/social/Avatar';
import { PlusIcon } from '@/components/ui/icons';
import { RelationshipTag } from '@/components/verdict/RelationshipTag';
import { VerdictLabel } from '@/components/verdict/VerdictLabel';
import { setWantToGo } from '@/lib/actions/places';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import type { Story } from '@/lib/domain/stories';
import { visitAge } from '@/lib/domain/time';
import type { Ring } from '@/lib/domain/rings';
import { FoodRing } from './FoodRing';
import { Poster } from './Poster';

const t = copy.feed;
const SLIDE_MS = 5000;
const SEEN_KEY = 'skoop_seen_stories_v1';

// Seen stories live in this device's storage only, read through a tiny external store.
const SEEN_EVENT = 'skoop:seen';
function seenRaw(): string {
  try {
    return window.localStorage.getItem(SEEN_KEY) ?? '[]';
  } catch {
    return '[]';
  }
}
function subscribeSeen(change: () => void) {
  window.addEventListener(SEEN_EVENT, change);
  window.addEventListener('storage', change);
  return () => {
    window.removeEventListener(SEEN_EVENT, change);
    window.removeEventListener('storage', change);
  };
}
function parseSeen(raw: string): Set<string> {
  try {
    const v: unknown = JSON.parse(raw);
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}
function addSeen(visitId: string) {
  const seen = parseSeen(seenRaw());
  if (seen.has(visitId)) return;
  seen.add(visitId);
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-600)));
  } catch {
    /* private mode or blocked storage: rings just stay unseen */
  }
  window.dispatchEvent(new Event(SEEN_EVENT));
}

/**
 * Stories: the row of rings above the feed (Instagram-style). A ring is bright until you have
 * seen every verdict in it (remembered on this device only). Tap to open the viewer.
 */
export function Stories({
  stories,
  me,
  rings,
}: {
  stories: Story[];
  me: { displayName: string; avatarUrl: string | null; ring: Ring };
  /** Each author's food ring, by user id. */
  rings: Record<string, Ring>;
}) {
  const raw = useSyncExternalStore(subscribeSeen, seenRaw, () => '[]');
  const seen = useMemo(() => parseSeen(raw), [raw]);
  const [open, setOpen] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  const markSeen = useCallback((visitId: string) => addSeen(visitId), []);

  const allSeen = (s: Story) => s.slides.every((x) => seen.has(x.visitId));
  // Unseen stories first, keeping the tier order inside each group.
  const order = stories
    .map((s, i) => ({ s, i }))
    .sort((a, b) => Number(allSeen(a.s)) - Number(allSeen(b.s)));

  return (
    <>
      <ul
        aria-label={t.stories}
        className="-mx-4 flex [scrollbar-width:none] gap-3.5 overflow-x-auto px-4 pt-1 pb-3"
      >
        <li className="shrink-0">
          <Link href="/log" className="flex w-[72px] flex-col items-center gap-1.5">
            <span className="relative">
              <FoodRing kind={me.ring} size={54}>
                <Avatar name={me.displayName} url={me.avatarUrl} size={54} />
              </FoodRing>
              <span className="bg-primary absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full border-2 border-[var(--c-bg)] text-white">
                <PlusIcon size={14} strokeWidth={3} />
              </span>
            </span>
            <span className="text-ink/80 w-full truncate text-center text-xs">{t.yourStory}</span>
          </Link>
        </li>
        {order.map(({ s, i }) => {
          const done = allSeen(s);
          return (
            <li key={s.author.id} className="shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  opener.current = e.currentTarget;
                  setOpen(i);
                }}
                aria-label={`${t.openStory(s.author.displayName, s.slides.length)}${done ? `, ${t.seen}` : ''}`}
                className="flex w-[72px] flex-col items-center gap-1.5"
              >
                <FoodRing
                  kind={rings[s.author.id] ?? 'donut'}
                  size={54}
                  state={done ? 'eaten' : 'fresh'}
                >
                  <Avatar name={s.author.displayName} url={s.author.avatarUrl} size={54} />
                </FoodRing>
                <span
                  className={cn(
                    'w-full truncate text-center text-xs',
                    done ? 'text-muted' : 'text-ink font-medium',
                  )}
                >
                  {s.author.displayName.split(' ')[0]}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {open !== null ? (
        <StoryViewer
          stories={stories}
          start={open}
          onSeen={markSeen}
          onClose={() => {
            setOpen(null);
            opener.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}

/** Full-screen viewer: tap right / left, hold to pause, swipe down or Esc to close. */
function StoryViewer({
  stories,
  start,
  onSeen,
  onClose,
}: {
  stories: Story[];
  start: number;
  onSeen: (visitId: string) => void;
  onClose: () => void;
}) {
  const [pos, setPos] = useState({ story: start, slide: 0 });
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const bar = useRef<HTMLSpanElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const story = stories[pos.story];
  const slide = story?.slides[pos.slide];
  const auto = motionOK();

  const next = useCallback(() => {
    setPos((p) => {
      const s = stories[p.story];
      if (s && p.slide < s.slides.length - 1) return { story: p.story, slide: p.slide + 1 };
      if (p.story < stories.length - 1) return { story: p.story + 1, slide: 0 };
      queueMicrotask(onClose);
      return p;
    });
  }, [stories, onClose]);
  const prev = useCallback(() => {
    setPos((p) => {
      if (p.slide > 0) return { story: p.story, slide: p.slide - 1 };
      if (p.story > 0) {
        const s = stories[p.story - 1];
        return { story: p.story - 1, slide: Math.max(0, (s?.slides.length ?? 1) - 1) };
      }
      return p;
    });
  }, [stories]);

  // Lock the page behind, focus the close button, keys.
  useEffect(() => {
    const body = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((x) => !x);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = body;
      window.removeEventListener('keydown', onKey);
    };
  }, [next, prev, onClose]);

  useEffect(() => {
    if (slide) onSeen(slide.visitId);
  }, [slide, onSeen]);

  // The progress bar for the current slide; advances on its own unless paused or still.
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    el.style.transform = auto ? 'scaleX(0)' : 'scaleX(1)';
    if (!auto) return;
    let elapsed = 0;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const hidden = document.visibilityState === 'hidden';
      if (!pausedRef.current && !hidden) elapsed += now - last;
      last = now;
      el.style.transform = `scaleX(${Math.min(1, elapsed / SLIDE_MS)})`;
      if (elapsed >= SLIDE_MS) return next();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [pos, auto, next]);

  // Tap left third = back, elsewhere = forward; hold = pause; drag down = close.
  const press = useRef<{ x: number; y: number; at: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('a, button')) return;
    press.current = { x: e.clientX, y: e.clientY, at: performance.now() };
    const hold = window.setTimeout(() => press.current && setPaused(true), 220);
    const up = (ev: PointerEvent) => {
      window.clearTimeout(hold);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const p = press.current;
      press.current = null;
      if (stage.current) stage.current.style.transform = '';
      if (!p) return;
      const dy = ev.clientY - p.y;
      const long = performance.now() - p.at > 220;
      setPaused(false);
      if (dy > 90) return onClose();
      if (long || Math.abs(ev.clientX - p.x) > 30) return;
      if (ev.clientX < window.innerWidth / 3) prev();
      else next();
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p || !stage.current) return;
    const dy = Math.max(0, e.clientY - p.y);
    stage.current.style.transform = dy ? `translateY(${dy * 0.6}px) scale(${1 - dy / 2000})` : '';
  };

  if (!story || !slide) return null;
  const isSaved = saved[slide.place.id] ?? slide.saved;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.openStory(story.author.displayName, story.slides.length)}
      className="fixed inset-0 z-[60] bg-[#0d0b0a]"
    >
      <div
        ref={stage}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        className="sk-story-in relative mx-auto flex h-dvh max-w-[480px] touch-none flex-col overflow-hidden select-none md:my-4 md:h-[calc(100dvh-2rem)] md:rounded-[18px]"
      >
        {/* The picture: a member's photo, or the scrapbook poster. */}
        <div key={slide.visitId} className="sk-story-slide absolute inset-0">
          {slide.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL
            <img src={slide.photoUrl} alt="" className="size-full object-cover" draggable={false} />
          ) : (
            <Poster
              verdict={slide.verdict}
              onlyForText={slide.onlyForText}
              placeName={slide.place.name}
              areaName={slide.place.areaName}
              size="story"
            />
          )}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/55 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

        {/* Progress, author, close */}
        <div className="relative px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex gap-1" aria-hidden>
            {story.slides.map((s, i) => (
              <span
                key={s.visitId}
                className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35"
              >
                <span
                  ref={i === pos.slide ? bar : undefined}
                  className="block h-full origin-left rounded-full bg-white"
                  style={{ transform: `scaleX(${i < pos.slide ? 1 : 0})` }}
                />
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2.5 text-white">
            <Link
              href={`/u/${story.author.username}`}
              className="flex min-w-0 items-center gap-2"
              onClick={onClose}
            >
              <Avatar name={story.author.displayName} url={story.author.avatarUrl} size={34} />
              <span className="truncate text-sm font-semibold">{story.author.displayName}</span>
            </Link>
            {story.tier ? <RelationshipTag tier={story.tier} /> : null}
            <span className="text-sm text-white/70">{visitAge(slide.visitedOn)}</span>
            {paused ? <span className="text-xs text-white/70">{t.paused}</span> : null}
            <button
              ref={closeBtn}
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="ml-auto flex size-11 items-center justify-center rounded-full text-2xl leading-none text-white"
            >
              ×
            </button>
          </div>
        </div>

        {/* What they said, and what you can do with it */}
        <div className="relative mt-auto px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white">
          <p className="font-display text-2xl leading-tight font-semibold">{slide.place.name}</p>
          {slide.place.areaName ? (
            <p className="text-sm text-white/75">{slide.place.areaName}</p>
          ) : null}
          <p className="mt-2 inline-flex rounded-full bg-white px-3 py-1 text-sm">
            <VerdictLabel verdict={slide.verdict} onlyForText={slide.onlyForText} stamped />
          </p>
          {slide.note ? (
            <p className="mt-2 line-clamp-3 text-[15px] text-white/90">“{slide.note}”</p>
          ) : null}
          <div className="mt-4 flex gap-2">
            <Link
              href={`/place/${slide.place.id}`}
              onClick={onClose}
              className="text-ink flex min-h-11 flex-1 items-center justify-center rounded-full bg-white font-bold"
            >
              {t.openPlace}
            </Link>
            <button
              type="button"
              aria-pressed={isSaved}
              aria-label={isSaved ? t.saved : t.save}
              onClick={() => {
                if (isSaved) return;
                setSaved((m) => ({ ...m, [slide.place.id]: true }));
                navigator.vibrate?.(10);
                void setWantToGo({
                  placeId: slide.place.id,
                  save: true,
                  fromVisit: slide.visitId,
                }).then((r) => {
                  toast(r.ok ? copy.interactive.savedToast : copy.interactive.saveFailed);
                  if (!r.ok) setSaved((m) => ({ ...m, [slide.place.id]: false }));
                });
              }}
              className={cn(
                'flex size-11 items-center justify-center rounded-full border-2 text-xl',
                isSaved ? 'border-sun bg-sun text-[#161412]' : 'border-white/70 text-white',
              )}
            >
              <span aria-hidden className={isSaved ? 'sk-pop inline-block' : undefined}>
                {isSaved ? '★' : '☆'}
              </span>
            </button>
          </div>
          {/* Buttons for keyboard and screen-reader users; taps work anywhere on the picture. */}
          <div className="sr-only">
            <button type="button" onClick={prev}>
              {t.prev}
            </button>
            <button type="button" onClick={next}>
              {t.next}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
