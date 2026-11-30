'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { likePlace, setWantToGo } from '@/lib/actions/places';
import { copy } from '@/lib/copy';
import { SAVED_EVENT, type SavedEventDetail } from '@/lib/domain/likes';
import { announceLike } from './LikeButton';
import { toast } from './Toast';

/** Taps closer together than this count as one gesture. */
const TAP_GAP_MS = 260;

/**
 * Interactive element: TAP GESTURES on a card (2026-12-01, human request).
 *  - Double-tap: like the place (a heart pops where you tapped, like Instagram).
 *  - Triple-tap: a small "Save to Want to go" option appears where you tapped.
 * Taps on links and buttons inside the card still work normally. Waiting one short beat after
 * the second tap is what lets a third tap become "save" instead of "like".
 */
export function PlaceTaps({
  placeId,
  placeName = '',
  fromVisit,
  children,
}: {
  /** No place (cards on a place's own page): taps do nothing. */
  placeId?: string;
  placeName?: string;
  fromVisit?: string;
  children: ReactNode;
}) {
  const taps = useRef({ count: 0, timer: 0, x: 0, y: 0 });
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const saveRef = useRef<HTMLButtonElement>(null);

  useEffect(() => () => window.clearTimeout(taps.current.timer), []);
  useEffect(() => {
    if (menu) saveRef.current?.focus();
  }, [menu]);

  function like(x: number, y: number) {
    if (!placeId) return;
    const id = Date.now();
    setHearts((h) => [...h, { id, x, y }]);
    window.setTimeout(() => setHearts((h) => h.filter((s) => s.id !== id)), 900);
    navigator.vibrate?.(12);
    void likePlace({ placeId, like: true }).then((r) => {
      if (r.ok) announceLike(placeId, r.data);
      else toast(copy.interactive.likeFailed);
    });
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!placeId || menu) return;
    if ((e.target as HTMLElement).closest('a, button, input, textarea, select, summary')) return;
    const box = e.currentTarget.getBoundingClientRect();
    const t = taps.current;
    t.count += 1;
    t.x = e.clientX - box.left;
    t.y = e.clientY - box.top;
    window.clearTimeout(t.timer);
    if (t.count >= 3) {
      t.count = 0;
      navigator.vibrate?.([8, 40, 8]);
      setMenu({ x: t.x, y: t.y });
      return;
    }
    t.timer = window.setTimeout(() => {
      const n = t.count;
      t.count = 0;
      if (n === 2) like(t.x, t.y);
    }, TAP_GAP_MS);
  }

  async function save() {
    if (!placeId) return;
    setMenu(null);
    navigator.vibrate?.(12);
    const r = await setWantToGo({ placeId, save: true, fromVisit });
    if (r.ok) {
      window.dispatchEvent(new CustomEvent<SavedEventDetail>(SAVED_EVENT, { detail: { placeId } }));
    }
    toast(r.ok ? copy.interactive.savedToast : copy.interactive.saveFailed);
  }

  return (
    <div className="relative touch-manipulation select-none" onPointerUp={onPointerUp}>
      {children}
      {hearts.map((s) => (
        <span
          key={s.id}
          aria-hidden
          className="sk-star-pop pointer-events-none absolute z-10 text-6xl text-[#e0245e] drop-shadow-[0_4px_8px_rgb(0_0_0/0.3)]"
          style={{ left: s.x, top: s.y }}
        >
          ♥
        </span>
      ))}
      {menu ? (
        <>
          <button
            type="button"
            aria-label={copy.interactive.close}
            onClick={() => setMenu(null)}
            className="absolute inset-0 z-10 cursor-default bg-black/10"
          />
          <div
            role="dialog"
            aria-label={copy.interactive.saveMenu}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setMenu(null);
            }}
            className="bg-surface border-line absolute z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border p-1 shadow-[0_12px_28px_-10px_rgb(0_0_0/0.55)]"
            style={{
              left: `clamp(110px, ${menu.x}px, calc(100% - 110px))`,
              top: `clamp(32px, ${menu.y}px, calc(100% - 32px))`,
            }}
          >
            <button
              ref={saveRef}
              type="button"
              onClick={() => void save()}
              className="bg-ink text-bg flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold whitespace-nowrap"
            >
              <span aria-hidden className="text-[#f6b500]">
                ★
              </span>
              {copy.interactive.saveToWant}
              {placeName ? <span className="sr-only">: {placeName}</span> : null}
            </button>
            <button
              type="button"
              onClick={() => setMenu(null)}
              aria-label={copy.interactive.close}
              className="text-muted flex size-11 items-center justify-center rounded-full"
            >
              <span aria-hidden>✕</span>
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
