'use client';

import { useEffect, useState, useTransition } from 'react';
import { likePlace } from '@/lib/actions/places';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import { LIKE_EVENT, toggleLike, type LikeEventDetail, type PlaceLikes } from '@/lib/domain/likes';
import { toast } from './Toast';

function Heart({ filled, size }: { filled: boolean; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 20.5s-7.5-4.6-9.6-9.2C.9 7.9 3 4.5 6.4 4.5c2.1 0 3.9 1.3 5.6 3.4 1.7-2.1 3.5-3.4 5.6-3.4 3.4 0 5.5 3.4 4 6.8-2.1 4.6-9.6 9.2-9.6 9.2Z"
        fill={filled ? '#e0245e' : 'none'}
        stroke={filled ? '#e0245e' : 'currentColor'}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Tell every heart for this place (and the double-tap) about a new like state. */
export function announceLike(placeId: string, likes: PlaceLikes) {
  window.dispatchEvent(
    new CustomEvent<LikeEventDetail>(LIKE_EVENT, { detail: { placeId, likes } }),
  );
}

/**
 * The heart: like or unlike a place, with its like count. `full` adds how many friends like it
 * (shown separately, never folded into one score).
 */
export function LikeButton({
  placeId,
  placeName,
  initial,
  full = false,
  className,
}: {
  placeId: string;
  placeName: string;
  initial: PlaceLikes;
  full?: boolean;
  className?: string;
}) {
  const [likes, setLikes] = useState(initial);
  const [pop, setPop] = useState(0);
  const [, start] = useTransition();
  const t = copy.interactive;

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<LikeEventDetail>).detail;
      if (d.placeId === placeId) setLikes(d.likes);
    };
    window.addEventListener(LIKE_EVENT, on);
    return () => window.removeEventListener(LIKE_EVENT, on);
  }, [placeId]);

  function toggle() {
    const like = !likes.mine;
    const before = likes;
    const next = toggleLike(likes, like);
    announceLike(placeId, next);
    if (like) setPop((n) => n + 1);
    navigator.vibrate?.(like ? 10 : 6);
    start(async () => {
      const r = await likePlace({ placeId, like });
      if (r.ok) announceLike(placeId, r.data);
      else {
        announceLike(placeId, before);
        toast(t.likeFailed);
      }
    });
  }

  return (
    <span className={cn('inline-flex items-center', className)}>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={likes.mine}
        aria-label={likes.mine ? t.unlike(placeName) : t.like(placeName)}
        className="text-ink flex size-11 items-center justify-center rounded-full transition-transform duration-(--dur-tap) active:scale-90"
      >
        <span key={pop} className={pop ? 'sk-like-bump' : undefined}>
          <Heart filled={likes.mine} size={25} />
        </span>
      </button>
      {likes.total > 0 ? (
        <span className="-ml-1 pr-1 text-sm font-semibold tabular-nums">
          {t.likes(likes.total)}
          {full && likes.friends > 0 ? (
            <span className="text-primary font-semibold"> · {t.likesFriends(likes.friends)}</span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
