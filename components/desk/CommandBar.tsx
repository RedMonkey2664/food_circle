'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '@/components/social/Avatar';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';

const t = copy.desk;
export const OPEN_COMMAND_BAR = 'skoop:command-bar';

type Item =
  | { kind: 'page'; key: string; label: string; href: string; hint: string }
  | { kind: 'place'; key: string; label: string; href: string; hint: string }
  | {
      kind: 'person';
      key: string;
      label: string;
      href: string;
      hint: string;
      avatarUrl: string | null;
    };

const PAGES: { label: string; href: string; words: string }[] = [
  { label: copy.nav.home, href: '/', words: 'home feed' },
  { label: copy.nav.explore, href: '/explore', words: 'explore restaurants cafes browse' },
  { label: copy.nav.log, href: '/log', words: 'log add verdict new' },
  { label: copy.nav.discover, href: '/discover', words: 'discover people places' },
  { label: copy.nav.diary, href: '/diary', words: 'diary memories map logbook' },
  { label: copy.achieve.title, href: '/achievements', words: 'achievements badges' },
  { label: copy.friends.title, href: '/friends', words: 'friends requests' },
  { label: copy.groups.title, href: '/groups', words: 'groups' },
  { label: copy.nav.me, href: '/me', words: 'me profile account settings' },
  { label: copy.recap.open, href: '/recap', words: 'recap year wrapped' },
];

/**
 * Ctrl+K (Cmd+K) search box for laptops and desktops: jump to any page, place or person
 * without leaving the keyboard. Opens from the side menu's search button too.
 */
export function CommandBar() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener(OPEN_COMMAND_BAR, onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(OPEN_COMMAND_BAR, onOpen);
    };
  }, []);
  return open ? <Palette onClose={() => setOpen(false)} /> : null;
}

function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [places, setPlaces] = useState<Item[]>([]);
  const [people, setPeople] = useState<Item[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    opener.current = document.activeElement;
    input.current?.focus();
    const body = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = body;
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, []);

  const term = q.trim();
  // Places and people, fetched as you type (stale requests are aborted).
  useEffect(() => {
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      const get = async (url: string) => {
        try {
          const r = await fetch(url, { signal: ctrl.signal });
          return r.ok ? (((await r.json()) as { results?: unknown[] }).results ?? []) : [];
        } catch {
          return [];
        }
      };
      const [pl, pe] = await Promise.all([
        get(`/api/places/suggest?q=${encodeURIComponent(term)}`),
        get(`/api/people/suggest?q=${encodeURIComponent(term)}`),
      ]);
      if (ctrl.signal.aborted) return;
      setPlaces(
        (pl as { id: string; name: string; areaName: string | null }[]).slice(0, 6).map((p) => ({
          kind: 'place',
          key: `pl-${p.id}`,
          label: p.name,
          href: `/place/${p.id}`,
          hint: p.areaName ?? t.place,
        })),
      );
      setPeople(
        (pe as { username: string; displayName: string; avatarUrl: string | null }[]).map((p) => ({
          kind: 'person',
          key: `pe-${p.username}`,
          label: p.displayName,
          href: `/u/${p.username}`,
          hint: `@${p.username}`,
          avatarUrl: p.avatarUrl,
        })),
      );
      setActive(0);
    }, 160);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [term]);

  const pages: Item[] = useMemo(() => {
    const n = term.toLowerCase();
    return PAGES.filter((p) => !n || p.label.toLowerCase().includes(n) || p.words.includes(n))
      .slice(0, n ? 4 : PAGES.length)
      .map((p) => ({ kind: 'page', key: p.href, label: p.label, href: p.href, hint: t.page }));
  }, [term]);
  const searching = term.length >= 2;
  const items = [...pages, ...(searching ? places : []), ...(searching ? people : [])];
  const current = Math.min(active, Math.max(items.length - 1, 0));

  const go = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    router.push(item.href);
  };

  const groups: { title: string; list: Item[] }[] = [
    { title: t.pages, list: pages },
    { title: t.places, list: searching ? places : [] },
    { title: t.people, list: searching ? people : [] },
  ];
  let index = -1;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]">
      <button
        type="button"
        aria-label={t.close}
        onClick={onClose}
        className="sk-fade-in absolute inset-0 bg-[#141210]/45 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.title}
        className="sk-palette-in bg-surface border-line relative w-full max-w-[560px] overflow-hidden rounded-[18px] border shadow-[0_30px_80px_-30px_rgb(20_10_5/0.7)]"
      >
        <div className="border-line flex items-center gap-3 border-b px-4">
          <span aria-hidden className="text-muted text-lg">
            ⌕
          </span>
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, items.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                go(items[current]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={items[current] ? `${listId}-${current}` : undefined}
            placeholder={t.placeholder}
            className="placeholder:text-muted min-h-14 flex-1 bg-transparent text-lg outline-none"
          />
          <kbd className="border-line text-muted rounded-md border px-1.5 py-0.5 text-xs">Esc</kbd>
        </div>
        <ul
          id={listId}
          role="listbox"
          aria-label={t.title}
          className="max-h-[52vh] overflow-y-auto p-2"
        >
          {groups.map((g) =>
            g.list.length ? (
              <li key={g.title} role="presentation">
                <p className="text-muted px-3 pt-2 pb-1 text-xs font-bold tracking-[0.12em] uppercase">
                  {g.title}
                </p>
                <ul role="presentation">
                  {g.list.map((item) => {
                    index += 1;
                    const i = index;
                    return (
                      <li
                        key={item.key}
                        id={`${listId}-${i}`}
                        role="option"
                        aria-selected={i === current}
                        onMouseMove={() => setActive(i)}
                        onClick={() => go(item)}
                        className={cn(
                          'flex min-h-12 cursor-pointer items-center gap-3 rounded-[12px] px-3',
                          i === current ? 'bg-primary-soft' : '',
                        )}
                      >
                        {item.kind === 'person' ? (
                          <Avatar name={item.label} url={item.avatarUrl} size={30} />
                        ) : (
                          <span
                            aria-hidden
                            className={cn(
                              'flex size-[30px] items-center justify-center rounded-full text-sm',
                              item.kind === 'place' ? 'bg-sun/30' : 'bg-line/70',
                            )}
                          >
                            {item.kind === 'place' ? '📍' : '↗'}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{item.label}</span>
                          <span className="text-muted block truncate text-xs">{item.hint}</span>
                        </span>
                        {i === current ? (
                          <kbd aria-hidden className="text-muted text-xs">
                            ↵
                          </kbd>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ) : null,
          )}
          {items.length === 0 ? (
            <li className="text-muted px-3 py-6 text-center text-sm">{t.nothing}</li>
          ) : null}
        </ul>
        <p className="border-line text-muted flex flex-wrap gap-x-4 border-t px-4 py-2 text-xs">
          <span>↑↓ {t.move}</span>
          <span>↵ {t.open}</span>
          <span>? {t.shortcuts}</span>
        </p>
      </div>
    </div>,
    document.body,
  );
}
