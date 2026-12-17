'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as MlMap, Marker, Popup } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { preconnect } from 'react-dom';
import { MAP_TILE_ORIGIN, MUMBAI_CENTER } from '@/lib/config';
import { cn } from '@/lib/cn';
import { loadMapLibrary, loadMapStyle } from './mapWarm';
import { DUR_MS, motionOK } from '@/components/motion/tokens';
import type { MapCard } from '@/lib/domain/mapCard';
import { copy } from '@/lib/copy';

export type MapPin = {
  id: string;
  lat: number;
  lng: number;
  /** been = ✓, want = ★, explore = + (a place you haven't tried). */
  kind: 'been' | 'want' | 'explore';
  name: string;
  subtitle?: string;
  href: string;
  /** Full details for the hover (PC) / tap (touch) card. */
  card?: MapCard;
};

export type MapViewport = {
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
  zoom: number;
};

const VERDICT_COLOR = {
  go: 'var(--c-go)',
  skip: 'var(--c-skip)',
  only_for: 'var(--c-onlyfor)',
} as const;

const PIN_STYLE: Record<
  MapPin['kind'],
  { bg: string; fg: string; border: string; glyph: string; label: string; size: number }
> = {
  been: { bg: 'var(--c-primary)', fg: '#fff', border: '#fff', glyph: '✓', label: 'Been', size: 32 },
  want: {
    bg: 'var(--c-following-fg)',
    fg: '#fff',
    border: '#fff',
    glyph: '★',
    label: 'Want to go',
    size: 32,
  },
  explore: {
    bg: 'var(--c-surface)',
    fg: 'var(--c-ink)',
    border: 'var(--c-muted)',
    glyph: '?',
    label: 'To explore',
    size: 28,
  },
};

/** A been pin shows how it went: ✓ Go, ✕ Skip, ◎ Only for (shape and colour, never colour alone). */
const VERDICT_PIN = {
  go: { bg: 'var(--c-go)', glyph: '✓' },
  skip: { bg: 'var(--c-skip)', glyph: '✕' },
  only_for: { bg: 'var(--c-onlyfor)', glyph: '◎' },
} as const;

/** The card's DOM, built with textContent only (place names are user content: no innerHTML). */
function cardElement(pin: MapPin, onSave?: (pin: MapPin) => void, close?: () => void): HTMLElement {
  const s = PIN_STYLE[pin.kind];
  const root = document.createElement('div');
  root.className = 'fc-map-card';
  const badge = document.createElement('span');
  badge.className = `fc-map-badge fc-map-badge-${pin.kind}`;
  badge.textContent = `${s.glyph} ${pin.card?.badge ?? s.label}`;
  const title = document.createElement('p');
  title.className = 'fc-map-title';
  title.textContent = pin.card?.title ?? pin.name;
  root.append(badge, title);
  if (pin.card?.verdict) {
    const v = document.createElement('p');
    v.className = 'fc-map-verdict';
    v.style.color = VERDICT_COLOR[pin.card.verdict.tone];
    v.textContent = pin.card.verdict.text;
    root.append(v);
  }
  for (const line of pin.card?.lines ?? (pin.subtitle ? [pin.subtitle] : [])) {
    const p = document.createElement('p');
    p.className = 'fc-map-line';
    p.textContent = line;
    root.append(p);
  }
  const actions = document.createElement('div');
  actions.className = 'fc-map-actions';
  if (pin.kind === 'explore' && onSave) {
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'fc-map-save';
    save.textContent = '★ Save to Want to go';
    save.addEventListener('click', (e) => {
      e.stopPropagation();
      onSave(pin);
      close?.();
    });
    actions.append(save);
  }
  const link = document.createElement('a');
  link.className = 'fc-map-link';
  link.href = pin.href;
  link.textContent = 'Open place ›';
  actions.append(link);
  root.append(actions);
  return root;
}

function pinElement(pin: MapPin): HTMLButtonElement {
  const base = PIN_STYLE[pin.kind];
  const verdict =
    pin.kind === 'been' && pin.card?.verdict ? VERDICT_PIN[pin.card.verdict.tone] : null;
  const s = verdict ? { ...base, bg: verdict.bg, glyph: verdict.glyph } : base;
  // A button (not a link): hover/focus previews the card, a tap pins it open. The card has
  // the link, so touch screens (no hover) still see the details before leaving the map.
  const el = document.createElement('button');
  el.type = 'button';
  el.setAttribute('aria-label', `${s.label}: ${pin.name}. Show details`);
  // The button is only the hit area that MapLibre positions; the visible dot is an inner span,
  // so growing it (selection) never moves the pin (CSS scale on the marker itself would scale
  // MapLibre's positioning transform too).
  el.style.cssText = `display:flex;align-items:center;justify-content:center;width:${s.size}px;height:${s.size}px;background:none;border:0;cursor:pointer;padding:0;outline-offset:3px;border-radius:9999px`;
  const dot = document.createElement('span');
  dot.className = 'sk-pin-dot';
  // Glyph + colour + size, so the kinds never rely on colour alone.
  dot.style.cssText = `display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:9999px;background:${s.bg};color:${s.fg};font:800 ${s.size > 28 ? 15 : 16}px/1 system-ui;border:2px solid ${s.border};box-shadow:0 2px 6px rgb(0 0 0/.3)`;
  dot.textContent = s.glyph;
  el.append(dot);
  // Interactive element: PIN DROP (see .sk-pin in globals.css).
  el.classList.add('sk-pin');
  el.dataset.kind = pin.kind;
  el.style.zIndex = baseZ(el);
  el.style.animationDelay = `${Math.round(Math.random() * 350)}ms`;
  return el;
}

/** Your own ✓/★ pins sit above "?" explore pins. */
const baseZ = (el: HTMLElement) => (el.dataset.kind === 'explore' ? '' : '1');

/** A pin is redrawn only when where it is or how it looks changes. */
const pinKey = (p: MapPin) =>
  `${p.kind}|${p.lat}|${p.lng}|${p.name}|${p.card?.verdict?.tone ?? ''}`;

/** Grow the chosen pin and lift it above its neighbours. */
function markSelected(pins: Map<string, { el: HTMLElement }>, selectedId: string | null) {
  for (const [id, { el }] of pins) {
    const on = id === selectedId;
    el.classList.toggle('is-selected', on);
    // The pin itself is the positioned marker; raise it above its neighbours.
    el.style.zIndex = on ? '5' : baseZ(el);
  }
}

type Props = {
  pins?: MapPin[];
  /** Pin-drop mode: a draggable marker; tapping the map moves it. */
  pick?: { lat: number; lng: number } | null;
  onPick?: (p: { lat: number; lng: number }) => void;
  /** Called after the map stops moving (and once when it loads); `byUser` = they moved it. */
  onViewChange?: (v: MapViewport, byUser: boolean) => void;
  /** Shown as "Save to Want to go" on explore pins. */
  onSave?: (pin: MapPin) => void;
  /** Fly here (a picked city or "near me"). A new `key` re-flies to the same spot. */
  focus?: { lat: number; lng: number; zoom: number; key: number } | null;
  /**
   * Card mode (the diary map): tapping a pin selects it instead of opening a popup, the chosen
   * pin grows, and the camera glides to it, leaving room for cards along the bottom.
   */
  selectedId?: string | null;
  onSelect?: (pin: MapPin | null) => void;
  /** Space (px) kept clear at the bottom when gliding to a selected pin. */
  bottomInset?: number;
  /** Fit these points (a new `key` re-fits). */
  fit?: { key: number; points: { lat: number; lng: number }[] } | null;
  /** Soft glow around places you've been: "explored territory". */
  glow?: { lat: number; lng: number }[];
  /** One-finger panning (a full-screen map). Default: two fingers, so the page can scroll. */
  oneFinger?: boolean;
  /** Live location (only after the person switched it on): a blue dot and accuracy ring. */
  me?: { lat: number; lng: number; accuracy: number } | null;
  /** Keep the camera on `me` as it moves. Dragging the map calls `onDragStart`. */
  follow?: boolean;
  onDragStart?: () => void;
  className?: string;
  ariaLabel: string;
};

/** A circle of `radiusM` metres around a point, as a GeoJSON polygon (the accuracy ring). */
function circlePolygon(lat: number, lng: number, radiusM: number) {
  const coords: [number, number][] = [];
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    coords.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'Polygon' as const, coordinates: [coords] },
  };
}

function meElement(label: string): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'sk-me';
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', label);
  const pulse = document.createElement('span');
  pulse.className = 'sk-me-pulse';
  const dot = document.createElement('span');
  dot.className = 'sk-me-dot';
  el.append(pulse, dot);
  return el;
}

/**
 * MapLibre map with OSM-based tiles (no paid key). The library loads only when this
 * component mounts, so pages without a map never download it (CLAUDE.md rule 6).
 */
export function MapView({
  pins = [],
  pick = null,
  onPick,
  onViewChange,
  onSave,
  focus = null,
  selectedId = null,
  onSelect,
  bottomInset = 0,
  fit = null,
  glow,
  oneFinger = false,
  me = null,
  follow = false,
  onDragStart,
  className,
  ariaLabel,
}: Props) {
  const meMarker = useRef<Marker | null>(null);
  const meSeen = useRef(false);
  const onDragRef = useRef(onDragStart);
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; key: string }>());
  const popup = useRef<Popup | null>(null);
  const pinnedId = useRef<string | null>(null);
  const picker = useRef<Marker | null>(null);
  const fitted = useRef(false);
  const onPickRef = useRef(onPick);
  const onViewRef = useRef(onViewChange);
  const onSaveRef = useRef(onSave);
  const onSelectRef = useRef(onSelect);
  const pinEls = useRef(new Map<string, { el: HTMLElement; pin: MapPin }>());
  const insetRef = useRef(bottomInset);
  const selectedRef = useRef(selectedId);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // Open the connection to the tile server while the page is still rendering.
  preconnect(MAP_TILE_ORIGIN, { crossOrigin: 'anonymous' });

  useEffect(() => {
    onPickRef.current = onPick;
    onViewRef.current = onViewChange;
    onSaveRef.current = onSave;
    onSelectRef.current = onSelect;
    insetRef.current = bottomInset;
    selectedRef.current = selectedId;
    onDragRef.current = onDragStart;
  }, [onPick, onViewChange, onSave, onSelect, bottomInset, selectedId, onDragStart]);

  // Fly to a newly chosen city / "near me".
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !focus) return;
    fitted.current = true;
    const still = !motionOK();
    m.flyTo({
      center: [focus.lng, focus.lat],
      zoom: focus.zoom,
      essential: false,
      duration: still ? 0 : 1600,
    });
  }, [ready, focus]);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    const markerMap = markers.current;
    const pinMap = pinEls.current;
    void Promise.all([loadMapLibrary(), loadMapStyle()])
      .then(([{ default: ml }, style]) => {
        if (cancelled || !box.current) return;
        const start = pick ?? focus ?? pins[0] ?? MUMBAI_CENTER;
        // A chosen city wins over fitting the diary's pins on first load.
        if (focus && !pick) fitted.current = true;
        const m = new ml.Map({
          container: box.current,
          style,
          // Phones with 3x screens draw 9x the pixels; 2x looks the same and renders faster.
          pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
          center: [start.lng, start.lat],
          zoom: pick ? 16 : focus ? focus.zoom : pins.length ? 12 : 11,
          attributionControl: { compact: true },
          cooperativeGestures: !onPickRef.current && !oneFinger,
        });
        m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
        m.on('click', (e) => {
          onPickRef.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng });
          onSelectRef.current?.(null);
        });
        m.on('dragstart', () => onDragRef.current?.());
        const report = (byUser = true) => {
          const b = m.getBounds();
          onViewRef.current?.(
            {
              minLat: b.getSouth(),
              minLng: b.getWest(),
              maxLat: b.getNorth(),
              maxLng: b.getEast(),
              zoom: m.getZoom(),
            },
            byUser,
          );
        };
        // Moves we start ourselves (gliding to a selected pin) don't count as the person's.
        m.on('moveend', (e) => report(Boolean((e as { originalEvent?: unknown }).originalEvent)));
        m.on('load', () => {
          setReady(true);
          report(true);
        });
        map.current = m;
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      // Markers and the card belonged to that map; a new map starts clean.
      markerMap.clear();
      pinMap.clear();
      popup.current = null;
      pinnedId.current = null;
      picker.current = null;
      meMarker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- create once; pins/pick sync below
  }, []);

  // Sync the pins. Pins already on the map stay put (no re-drop while panning); only new
  // ones drop in and gone ones are removed.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    let cancelled = false;
    void loadMapLibrary().then(({ default: ml }) => {
      if (cancelled) return;
      // One shared card. Hover/focus shows it; click/tap pins it until the map is tapped.
      if (!popup.current) {
        const card: Popup = new ml.Popup({
          closeButton: false,
          closeOnClick: true,
          focusAfterOpen: false, // hovering must not steal keyboard focus
          offset: 20,
          maxWidth: '280px',
          className: 'fc-map-popup',
        });
        card.on('close', () => {
          pinnedId.current = null;
        });
        popup.current = card;
      }
      const card = popup.current;
      const show = (id: string) => {
        const p = pinEls.current.get(id)?.pin;
        if (!p) return;
        card
          .setLngLat([p.lng, p.lat])
          .setDOMContent(cardElement(p, onSaveRef.current, () => card.remove()))
          .addTo(m);
      };

      const next = new Map(pins.map((p) => [p.id, p]));
      for (const [id, mk] of markers.current) {
        const p = next.get(id);
        if (p && pinKey(p) === mk.key) continue;
        mk.marker.remove();
        markers.current.delete(id);
        pinEls.current.delete(id);
        if (pinnedId.current === id) card.remove();
      }
      for (const p of pins) {
        const had = pinEls.current.get(p.id);
        if (had) {
          had.pin = p; // same spot and look; newest details for the card
          continue;
        }
        const el = pinElement(p);
        pinEls.current.set(p.id, { el, pin: p });
        const id = p.id;
        if (onSelectRef.current) {
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            const latest = pinEls.current.get(id)?.pin;
            if (latest) onSelectRef.current?.(latest);
          });
        } else {
          el.addEventListener('mouseenter', () => {
            if (!pinnedId.current) show(id);
          });
          el.addEventListener('mouseleave', () => {
            if (!pinnedId.current) card.remove();
          });
          el.addEventListener('focus', () => show(id));
          el.addEventListener('click', (e) => {
            e.stopPropagation(); // don't let the map's click close it straight away
            show(id);
            pinnedId.current = id;
          });
        }
        const marker = new ml.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m);
        markers.current.set(id, { marker, key: pinKey(p) });
      }
      // Fit to your own pins once; never jump around while exploring.
      const own = pins.filter((p) => p.kind !== 'explore');
      // Pins were redrawn: keep the chosen one highlighted.
      markSelected(pinEls.current, selectedRef.current);
      if (!fitted.current && own.length > 1) {
        const b = new ml.LngLatBounds();
        for (const p of own) b.extend([p.lng, p.lat]);
        // Card mode keeps pins clear of the floating controls and the cards.
        const padding = onSelectRef.current
          ? { top: 150, bottom: insetRef.current + 30, left: 50, right: 70 }
          : 48;
        m.fitBounds(b, { padding, maxZoom: 15, duration: 0 });
      }
      if (own.length > 0) fitted.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, [pins, ready]);

  // Card mode: grow the chosen pin and glide to it, keeping it above the cards.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    markSelected(pinEls.current, selectedId);
    const chosen = selectedId ? pinEls.current.get(selectedId)?.pin : null;
    if (!chosen) return;
    // Aim for the middle of the open space between the top controls and the cards. MapLibre
    // keeps padding from earlier moves, so clear it and use an explicit offset instead.
    const top = 140;
    const bottom = insetRef.current + 24;
    const height = m.getContainer().clientHeight;
    m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    m.easeTo({
      center: [chosen.lng, chosen.lat],
      zoom: Math.max(m.getZoom(), 13.5),
      offset: [0, Math.round((top + (height - bottom)) / 2 - height / 2)],
      duration: motionOK() ? DUR_MS.scene : 0,
    });
  }, [selectedId, ready, pins]);

  // Fit a set of points (e.g. "show all my places").
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !fit || fit.points.length === 0) return;
    let cancelled = false;
    void loadMapLibrary().then(({ default: ml }) => {
      if (cancelled) return;
      if (fit.points.length === 1) {
        const [only] = fit.points;
        if (only)
          m.easeTo({
            center: [only.lng, only.lat],
            zoom: 14,
            duration: motionOK() ? DUR_MS.scene : 0,
          });
        return;
      }
      const b = new ml.LngLatBounds();
      for (const p of fit.points) b.extend([p.lng, p.lat]);
      m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
      m.fitBounds(b, {
        padding: { top: 150, bottom: insetRef.current + 30, left: 50, right: 70 },
        maxZoom: 15,
        duration: motionOK() ? DUR_MS.scene : 0,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [fit, ready]);

  // Explored territory: a soft glow around every place you've been, like clearing the fog in
  // an exploration game. Drawn from your logged places only (never from tracking where you are).
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !glow) return;
    const data = {
      type: 'FeatureCollection' as const,
      features: glow.map((g) => ({
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'Point' as const, coordinates: [g.lng, g.lat] },
      })),
    };
    const source = m.getSource('sk-explored') as { setData?: (d: unknown) => void } | undefined;
    if (source?.setData) {
      source.setData(data);
      return;
    }
    const tint =
      getComputedStyle(document.documentElement).getPropertyValue('--c-primary').trim() ||
      '#b0141b';
    m.addSource('sk-explored', { type: 'geojson', data });
    m.addLayer({
      id: 'sk-explored',
      type: 'circle',
      source: 'sk-explored',
      paint: {
        'circle-color': tint,
        'circle-opacity': 0.22,
        'circle-blur': 0.85,
        // About 400 m across at street level, still visible when zoomed out.
        'circle-radius': [
          'interpolate',
          ['exponential', 2],
          ['zoom'],
          9,
          10,
          12,
          26,
          15,
          120,
          17,
          420,
        ],
      },
    });
  }, [glow, ready]);

  // Live location: the blue dot, its accuracy ring, and (when following) the camera.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    let cancelled = false;
    const RING = 'sk-me-accuracy';
    if (!me) {
      meMarker.current?.remove();
      meMarker.current = null;
      meSeen.current = false;
      if (m.getLayer(RING)) m.removeLayer(RING);
      if (m.getSource(RING)) m.removeSource(RING);
      return;
    }
    const ring = circlePolygon(me.lat, me.lng, Math.min(me.accuracy, 2000));
    const source = m.getSource(RING) as { setData?: (d: unknown) => void } | undefined;
    if (source?.setData) source.setData(ring);
    else {
      m.addSource(RING, { type: 'geojson', data: ring });
      m.addLayer({
        id: RING,
        type: 'fill',
        source: RING,
        paint: { 'fill-color': '#1a73e8', 'fill-opacity': 0.12 },
      });
    }
    void loadMapLibrary().then(({ default: ml }) => {
      if (cancelled) return;
      if (!meMarker.current) {
        meMarker.current = new ml.Marker({ element: meElement(copy.live.you) })
          .setLngLat([me.lng, me.lat])
          .addTo(m);
      } else meMarker.current.setLngLat([me.lng, me.lat]);
      if (!follow) return;
      const first = !meSeen.current;
      meSeen.current = true;
      m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
      // First fix: fly in to street level. After that, glide along without changing the zoom.
      m.easeTo({
        center: [me.lng, me.lat],
        zoom: first ? Math.max(m.getZoom(), 16) : m.getZoom(),
        offset: [0, -Math.round(insetRef.current / 2)],
        duration: motionOK() ? (first ? DUR_MS.scene : 600) : 0,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [me, follow, ready]);

  // Sync the draggable pick marker.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    let cancelled = false;
    void loadMapLibrary().then(({ default: ml }) => {
      if (cancelled) return;
      if (!pick) {
        picker.current?.remove();
        picker.current = null;
        return;
      }
      if (!picker.current) {
        picker.current = new ml.Marker({ color: '#b0141b', draggable: true })
          .setLngLat([pick.lng, pick.lat])
          .addTo(m);
        picker.current.on('dragend', () => {
          const ll = picker.current?.getLngLat();
          if (ll) onPickRef.current?.({ lat: ll.lat, lng: ll.lng });
        });
      } else {
        picker.current.setLngLat([pick.lng, pick.lat]);
      }
      // Zoom to street level so the pin can be placed precisely (never zoom back out).
      m.easeTo({
        center: [pick.lng, pick.lat],
        zoom: Math.max(m.getZoom(), 16),
        duration: DUR_MS.enter,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [pick, ready]);

  return (
    <div className={className}>
      <div className="relative size-full">
        <div
          ref={box}
          role="region"
          aria-label={ariaLabel}
          aria-busy={!ready && !failed}
          className="bg-line/40 relative size-full overflow-hidden rounded-[var(--radius-card)]"
        />
        {/* Until the style is in: a soft street-grid placeholder, then the map fades in over it. */}
        <div
          aria-hidden
          className={cn(
            'sk-map-wait pointer-events-none absolute inset-0 rounded-[var(--radius-card)] transition-opacity duration-(--dur-enter)',
            ready || failed ? 'opacity-0' : 'opacity-100',
          )}
        />
      </div>
      {failed ? (
        <p role="alert" className="text-skip mt-2 text-sm">
          The map could not load. Check your connection.
        </p>
      ) : null}
    </div>
  );
}
