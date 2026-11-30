'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ExplorePlace } from '@/app/api/places/in-view/route';
import { toast } from '@/components/interactive/Toast';
import { motionOK } from '@/components/motion/tokens';
import { HereList } from '@/components/location/HereList';
import { useLiveLocation, type LivePosition } from '@/components/location/useLiveLocation';
import { CityPicker, NEAR_EVENT, type NearEvent } from '@/components/place/CityPicker';
import { setWantToGo } from '@/lib/actions/places';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import type { Near } from '@/lib/domain/cities';
import { mapCard } from '@/lib/domain/mapCard';
import { PLACE_TYPE_LABEL, type PlaceType } from '@/lib/domain/place';
import { MapView, type MapPin, type MapViewport } from './MapView';

type Mode = 'mine' | 'want' | 'explore';
const EXPLORE_TYPES: PlaceType[] = [
  'cafe',
  'restaurant',
  'street_stall',
  'bakery',
  'sweet_shop',
  'bar',
];
/** Matches the server's limit: bigger views ask you to zoom in instead of loading the city. */
const MAX_SPAN = 0.25;
const MAX_CARDS = 40;
/** Room kept for the cards when the camera glides to a pin. */
const CARDS_HEIGHT = 176;

function explorePin(p: ExplorePlace): MapPin {
  return {
    id: `explore-${p.id}`,
    lat: p.lat,
    lng: p.lng,
    kind: 'explore',
    name: p.name,
    href: `/place/${p.id}`,
    card: mapCard({
      kind: 'explore',
      name: p.name,
      areaName: p.areaName,
      type: p.type,
      cuisineTags: p.cuisineTags,
      dietFlags: p.dietFlags,
      verdict: null,
      onlyForText: null,
      visits: 0,
      lastVisited: null,
      savedAt: null,
    }),
  };
}

/** A random item (used only when someone taps the dice). */
function pickRandom<T>(items: readonly T[]): T | undefined {
  return items[Math.floor(Math.random() * items.length)];
}

const dist2 = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  (a.lat - b.lat) ** 2 + ((a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180)) ** 2;

const GLYPH = { been: '✓', want: '★', explore: '?' } as const;
const VERDICT_TONE = { go: 'text-go', skip: 'text-skip', only_for: 'text-onlyfor' } as const;

/**
 * The diary map, built like a little exploration game (2026-11-29, human request: "simple,
 * interactive, fun to explore, especially on phones").
 *  - Full-screen map, one finger to move it.
 *  - Swipeable cards along the bottom, joined to the pins: swipe a card and the map glides to
 *    its pin; tap a pin and its card slides into view. The chosen pin grows.
 *  - Game touches: a HUD with your level and counts, a glow over "explored territory" (places
 *    you've logged, never your live location), "?" mystery pins for places you haven't tried,
 *    and a dice that sends you on a side quest to one of them.
 */
export function DiaryMap({
  pins,
  near = null,
  level = null,
}: {
  pins: MapPin[];
  near?: Near | null;
  level?: number | null;
}) {
  const t = copy.diary;
  const g = copy.mapGame;
  const [mode, setMode] = useState<Mode>('mine');
  const [types, setTypes] = useState<PlaceType[]>([]);
  const [veg, setVeg] = useState(false);
  const [view, setView] = useState<MapViewport | null>(null);
  const [explore, setExplore] = useState<MapPin[]>([]);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState<MapPin[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [fit, setFit] = useState<{ key: number; points: { lat: number; lng: number }[] } | null>(
    null,
  );
  const [focus, setFocus] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    key: number;
  } | null>(
    near ? { lat: near.lat, lng: near.lng, zoom: near.slug === 'me' ? 14 : 12, key: 0 } : null,
  );
  const cards = useRef<HTMLUListElement>(null);
  const fromMap = useRef(0); // when the map picked a card, ignore the scroll it causes
  const live = useLiveLocation();
  const L = copy.live;
  const [follow, setFollow] = useState(true);
  // "Skoop here": a snapshot of where you were when you tapped it.
  const [here, setHere] = useState<{ key: number; position: LivePosition } | null>(null);
  const liveOn = live.status === 'on' || live.status === 'finding';
  // Looking at a chosen place or all your places pauses following; the 📍 button resumes it.
  const following = liveOn && follow && !selected;

  useEffect(() => {
    const onNear = (e: Event) => {
      const d = (e as NearEvent).detail;
      setFocus({ lat: d.lat, lng: d.lng, zoom: d.zoom, key: Date.now() });
    };
    window.addEventListener(NEAR_EVENT, onNear);
    return () => window.removeEventListener(NEAR_EVENT, onNear);
  }, []);

  const tooWide = view
    ? view.maxLat - view.minLat > MAX_SPAN || view.maxLng - view.minLng > MAX_SPAN
    : true;

  // Places to explore in the part of the map the person is looking at.
  useEffect(() => {
    if (mode !== 'explore' || !view || tooWide) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const qs = new URLSearchParams({
        minLat: view.minLat.toFixed(5),
        minLng: view.minLng.toFixed(5),
        maxLat: view.maxLat.toFixed(5),
        maxLng: view.maxLng.toFixed(5),
        types: (types.length ? types : EXPLORE_TYPES).join(','),
        ...(veg ? { veg: '1' } : {}),
      });
      try {
        const res = await fetch(`/api/places/in-view?${qs}`, { signal: controller.signal });
        if (!res.ok) return;
        const body = (await res.json()) as { places?: ExplorePlace[] };
        const center = {
          lat: (view.minLat + view.maxLat) / 2,
          lng: (view.minLng + view.maxLng) / 2,
        };
        setExplore(
          (body.places ?? []).map(explorePin).sort((a, b) => dist2(a, center) - dist2(b, center)),
        );
      } catch {
        // aborted by a newer pan or filter change
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [mode, view, tooWide, types, veg]);

  const allOwn = useMemo(() => {
    const fromServer = new Set(pins.map((p) => p.href));
    return [...pins, ...saved.filter((p) => !fromServer.has(p.href))];
  }, [pins, saved]);
  const ownHrefs = useMemo(() => new Set(allOwn.map((p) => p.href)), [allOwn]);
  // Stable lists: rebuilding them on every render redrew every pin (and dropped the highlight).
  const been = useMemo(() => allOwn.filter((p) => p.kind === 'been'), [allOwn]);
  const want = useMemo(() => allOwn.filter((p) => p.kind === 'want'), [allOwn]);

  // What the map shows, and the cards that go with it.
  const { shown, list } = useMemo(() => {
    if (mode === 'want') return { shown: want, list: want };
    if (mode === 'explore') {
      const fresh = explore.filter((p) => !ownHrefs.has(p.href)).slice(0, MAX_CARDS);
      return { shown: [...fresh, ...allOwn], list: fresh };
    }
    return { shown: allOwn, list: allOwn };
  }, [mode, want, explore, ownHrefs, allOwn]);

  const glow = useMemo(() => been.map((p) => ({ lat: p.lat, lng: p.lng })), [been]);

  // Picking from the map: select and slide its card into view.
  const pickFromMap = useCallback((pin: MapPin | null) => {
    setSelected(pin?.id ?? null);
    if (!pin) return;
    navigator.vibrate?.(8);
    fromMap.current = Date.now();
    const el = cards.current?.querySelector<HTMLElement>(`[data-pin="${CSS.escape(pin.id)}"]`);
    el?.scrollIntoView({
      behavior: motionOK() ? 'smooth' : 'auto',
      inline: 'center',
      block: 'nearest',
    });
  }, []);

  // Swiping the cards: the card that settles in the middle becomes the selected pin.
  useEffect(() => {
    const root = cards.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (Date.now() - fromMap.current < 700) return;
        const best = entries
          .filter((e) => e.isIntersecting && e.intersectionRatio > 0.75)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const id = best?.target.getAttribute('data-pin');
        if (id) setSelected(id);
      },
      { root, threshold: [0.75, 1] },
    );
    root.querySelectorAll('[data-pin]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [list]);

  const switchMode = (m: Mode) => {
    setMode(m);
    setFollow(false);
    setSelected(null);
    cards.current?.scrollTo({ left: 0 });
    if (m !== 'explore') {
      const pts = (m === 'want' ? want : allOwn).map((p) => ({ lat: p.lat, lng: p.lng }));
      if (pts.length) setFit((prev) => ({ key: (prev?.key ?? 0) + 1, points: pts }));
    }
  };

  const onSave = useCallback(
    async (pin: MapPin) => {
      const placeId = pin.href.replace('/place/', '');
      const asWant: MapPin = {
        ...pin,
        id: `want-${placeId}`,
        kind: 'want',
        card: pin.card ? { ...pin.card, badge: 'Want to go', lines: pin.card.lines } : undefined,
      };
      setSaved((s) => [...s, asWant]);
      navigator.vibrate?.(12);
      const r = await setWantToGo({ placeId, save: true });
      if (!r.ok) {
        setSaved((s) => s.filter((p) => p.id !== asWant.id));
        toast(t.saveFailed);
      } else toast(g.saved(pin.name));
    },
    [t.saveFailed, g],
  );

  // Side quest: a random place you haven't tried (or one from Want to go).
  const sideQuest = () => {
    const pool = mode === 'explore' ? list : want.length ? want : list;
    if (!pool.length) {
      if (mode !== 'explore') {
        switchMode('explore');
        toast(g.questExplore);
      } else toast(tooWide ? t.exploreZoom : t.exploreNone);
      return;
    }
    const pick = pickRandom(pool);
    if (!pick) return;
    pickFromMap(pick);
    toast(g.quest(pick.name));
  };

  const liveMsg =
    live.status === 'finding'
      ? L.finding
      : live.status === 'denied'
        ? L.denied
        : live.status === 'unavailable'
          ? L.unavailable
          : live.status === 'unsupported'
            ? L.unsupported
            : null;

  // 📍: off -> start following you; on but looking elsewhere -> follow again; following -> off.
  const onLocate = () => {
    navigator.vibrate?.(8);
    if (!liveOn) {
      setSelected(null);
      setFollow(true);
      live.start();
    } else if (!following) {
      setSelected(null);
      setFollow(true);
    } else live.stop();
  };
  const locateLabel = !liveOn ? L.start : following ? L.stop : L.recenter;

  const status = liveMsg
    ? liveMsg
    : mode !== 'explore'
      ? null
      : tooWide
        ? t.exploreZoom
        : loading
          ? t.exploreLoading
          : explore.length === 0
            ? t.exploreNone
            : null;

  const modeBtn = (m: Mode, label: string, glyph: string) => (
    <button
      key={m}
      type="button"
      role="radio"
      aria-checked={mode === m}
      onClick={() => switchMode(m)}
      className={cn(
        'flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors duration-(--dur-quick)',
        mode === m ? 'bg-ink text-bg' : 'text-ink',
      )}
    >
      <span aria-hidden>{glyph}</span>
      {label}
    </button>
  );

  const floating =
    'bg-surface/95 border-line pointer-events-auto border shadow-[0_8px_20px_-12px_rgb(0_0_0/0.5)] backdrop-blur';

  return (
    <div>
      <div className="relative -mx-4 h-[calc(100dvh-14.5rem)] min-h-[440px] overflow-hidden md:mx-0 md:h-[72vh] md:rounded-[var(--radius-card)]">
        <MapView
          pins={shown}
          focus={focus}
          fit={fit}
          glow={glow}
          me={live.position}
          follow={following}
          onDragStart={() => setFollow(false)}
          selectedId={selected}
          onSelect={pickFromMap}
          bottomInset={list.length ? CARDS_HEIGHT : 0}
          onViewChange={(v, byUser) => {
            if (byUser) setView(v);
          }}
          oneFinger
          ariaLabel={t.mapLabel}
          className="absolute inset-0"
        />

        {/* Top: the game HUD and the three ways to look at the map. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] flex flex-col gap-2 p-3">
          <div className="flex items-start justify-between gap-2">
            <p className={cn(floating, 'rounded-full px-3 py-1.5 text-xs font-bold')}>
              {level ? <span className="text-primary">{g.level(level)} · </span> : null}
              <span aria-label={g.beenCount(been.length)}>✓ {been.length}</span>
              <span className="text-muted"> · </span>
              <span aria-label={g.wantCount(want.length)}>★ {want.length}</span>
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label={t.mapLabel}
            className={cn(floating, 'flex self-start rounded-full p-1')}
          >
            {modeBtn('mine', g.mine, '✓')}
            {modeBtn('want', g.want, '★')}
            {modeBtn('explore', g.explore, '?')}
          </div>
          {mode === 'explore' ? (
            <div className="pointer-events-auto -mx-3 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-3 pb-1">
              {EXPLORE_TYPES.map((ty) => {
                const on = types.includes(ty);
                return (
                  <button
                    key={ty}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setTypes(on ? types.filter((x) => x !== ty) : [...types, ty])}
                    className={cn(
                      'min-h-9 shrink-0 rounded-full border px-3 text-xs font-semibold shadow-sm',
                      on ? 'border-ink bg-ink text-bg' : 'border-line bg-surface/95 text-ink',
                    )}
                  >
                    {PLACE_TYPE_LABEL[ty]}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={veg}
                onClick={() => setVeg((v) => !v)}
                className={cn(
                  'min-h-9 shrink-0 rounded-full border px-3 text-xs font-semibold shadow-sm',
                  veg ? 'border-veg bg-go-soft text-veg' : 'border-line bg-surface/95 text-ink',
                )}
              >
                {t.pureVeg}
              </button>
            </div>
          ) : null}
          {status ? (
            <p
              aria-live="polite"
              className={cn(floating, 'self-center rounded-full px-3 py-1.5 text-xs font-semibold')}
            >
              {status}
            </p>
          ) : null}
        </div>

        {/* Right side: show all my places, and the side-quest dice. */}
        <div
          className="pointer-events-none absolute right-3 z-[2] flex flex-col gap-2"
          style={{ bottom: (list.length ? CARDS_HEIGHT : 0) + 16 }}
        >
          <button
            type="button"
            onClick={onLocate}
            aria-label={locateLabel}
            aria-pressed={liveOn}
            className={cn(
              floating,
              'flex size-12 items-center justify-center rounded-full text-xl transition-transform duration-(--dur-tap) active:scale-90',
              following && 'border-[#1a73e8] ring-2 ring-[#1a73e8]',
            )}
          >
            <span aria-hidden className={cn(liveOn && !following && 'opacity-60')}>
              📍
            </span>
          </button>
          <button
            type="button"
            onClick={sideQuest}
            aria-label={g.questButton}
            className={cn(
              floating,
              'flex size-12 items-center justify-center rounded-full text-2xl transition-transform duration-(--dur-tap) active:scale-90',
            )}
          >
            <span aria-hidden>🎲</span>
          </button>
          {allOwn.length ? (
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setFollow(false);
                setFit({
                  key: Date.now(),
                  points: allOwn.map((p) => ({ lat: p.lat, lng: p.lng })),
                });
              }}
              aria-label={g.fitAll}
              className={cn(
                floating,
                'flex size-12 items-center justify-center rounded-full text-lg font-bold transition-transform duration-(--dur-tap) active:scale-90',
              )}
            >
              <span aria-hidden>⤢</span>
            </button>
          ) : null}
        </div>

        {live.status === 'on' && live.position ? (
          <button
            type="button"
            onClick={() => {
              if (!live.position) return;
              navigator.vibrate?.(10);
              setHere({ key: Date.now(), position: live.position });
            }}
            className="bg-primary text-on-primary absolute left-3 z-[2] flex min-h-12 items-center gap-2 rounded-full px-4 text-sm font-bold shadow-[0_10px_24px_-10px_rgb(0_0_0/0.6)] transition-transform duration-(--dur-tap) active:scale-95"
            style={{ bottom: (list.length ? CARDS_HEIGHT : 0) + 16 }}
          >
            <span aria-hidden>📍</span>
            {L.skoopHere}
          </button>
        ) : null}

        {here ? (
          <div className="absolute inset-0 z-[3] flex flex-col justify-end">
            <button
              type="button"
              aria-label={L.close}
              onClick={() => setHere(null)}
              className="absolute inset-0 bg-black/35"
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="skoop-here-title"
              onKeyDown={(e) => {
                if (e.key === 'Escape') setHere(null);
              }}
              className="bg-surface relative max-h-[75%] overflow-y-auto rounded-t-[22px] p-4 pb-6 shadow-[0_-12px_30px_-12px_rgb(0_0_0/0.5)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="skoop-here-title" className="font-display text-xl font-semibold">
                    {L.hereTitle}
                  </h2>
                  <p className="text-muted text-xs">{L.hereHint}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setHere(null)}
                  aria-label={L.close}
                  className="border-line flex size-11 shrink-0 items-center justify-center rounded-full border text-lg"
                >
                  <span aria-hidden>✕</span>
                </button>
              </div>
              <HereList key={here.key} position={here.position} />
            </div>
          </div>
        ) : null}

        {/* Bottom: swipeable cards, joined to the pins. */}
        {list.length ? (
          <ul
            ref={cards}
            aria-label={g.cards}
            className="absolute inset-x-0 bottom-0 z-[2] flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto px-[9%] pt-2 pb-3"
            style={{ height: CARDS_HEIGHT }}
          >
            {list.map((p) => {
              const on = p.id === selected;
              const c = p.card;
              return (
                <li
                  key={p.id}
                  data-pin={p.id}
                  className="w-[82%] max-w-[320px] shrink-0 snap-center"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    aria-pressed={on}
                    onClick={() => setSelected(p.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelected(p.id);
                      }
                    }}
                    className={cn(
                      'bg-surface flex h-full cursor-pointer flex-col rounded-[18px] border p-3 shadow-[0_14px_30px_-16px_rgb(0_0_0/0.55)] transition-[translate,border-color] duration-(--dur-quick)',
                      on ? 'border-ink -translate-y-1' : 'border-line',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-label={c?.badge ?? p.kind}
                        className={cn(
                          'flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold',
                          p.kind === 'been'
                            ? 'bg-primary text-on-primary'
                            : p.kind === 'want'
                              ? 'bg-following-fg text-white'
                              : 'border-muted border-2',
                        )}
                      >
                        {GLYPH[p.kind]}
                      </span>
                      <p className="font-display min-w-0 truncate text-lg leading-snug font-semibold">
                        {c?.title ?? p.name}
                      </p>
                    </div>
                    {c?.verdict ? (
                      <p
                        className={cn(
                          'mt-1 truncate text-sm leading-snug font-bold',
                          VERDICT_TONE[c.verdict.tone],
                        )}
                      >
                        {c.verdict.text}
                      </p>
                    ) : null}
                    <p className="text-muted mt-0.5 truncate text-xs leading-snug">
                      {c?.lines[0] ?? p.subtitle}
                    </p>
                    <div className="mt-auto flex items-center gap-2 pt-2">
                      <Link
                        href={p.href}
                        onClick={(e) => e.stopPropagation()}
                        className="bg-ink text-bg flex min-h-10 flex-1 items-center justify-center rounded-full text-sm font-bold"
                      >
                        {g.open}
                      </Link>
                      {p.kind === 'explore' ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onSave(p);
                          }}
                          className="border-line flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm font-bold"
                        >
                          <span aria-hidden className="text-sun">
                            ★
                          </span>
                          {g.save}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : mode !== 'explore' ? (
          <div className="absolute inset-x-3 bottom-3 z-[2]">
            <div className={cn(floating, 'rounded-[18px] p-4')}>
              <p className="font-semibold">{mode === 'want' ? g.emptyWant : g.emptyMine}</p>
              <button
                type="button"
                onClick={() => switchMode('explore')}
                className="bg-ink text-bg mt-2 min-h-10 rounded-full px-4 text-sm font-bold"
              >
                {g.startExploring}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <CityPicker initial={near} className="mt-3" />
      <p className="text-muted mt-2 text-xs">{g.privacy}</p>
    </div>
  );
}
