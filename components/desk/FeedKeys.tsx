'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motionOK } from '@/components/motion/tokens';
import { copy } from '@/lib/copy';
import { OPEN_COMMAND_BAR } from './CommandBar';

const t = copy.desk;

const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/**
 * Keyboard shortcuts for laptops and desktops (Gmail / X style):
 *   J / K  next / previous post     S  save the place      O or Enter  open the place
 *   L      log a place              /  search (Ctrl+K)      ?  this list
 * Posts are found by [data-post]; the focused one gets a ring and keyboard focus, so screen
 * readers follow along. Ignored while typing or when a dialog is open.
 */
export function FeedKeys() {
  const router = useRouter();
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const posts = () => [...document.querySelectorAll<HTMLElement>('[data-post]')];
    const current = () => posts().findIndex((p) => p.classList.contains('is-focused'));
    const focus = (i: number) => {
      const list = posts();
      const next = list[Math.max(0, Math.min(i, list.length - 1))];
      if (!next) return;
      list.forEach((p) => p.classList.remove('is-focused'));
      next.classList.add('is-focused');
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'center', behavior: motionOK() ? 'smooth' : 'auto' });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const k = e.key;
      const i = current();
      const post = posts()[i];
      if (k === 'j' || k === 'J') focus(i + 1);
      else if (k === 'k' || k === 'K') focus(i < 0 ? 0 : i - 1);
      else if ((k === 's' || k === 'S') && post) {
        post.querySelector<HTMLButtonElement>('[data-save]')?.click();
      } else if ((k === 'o' || k === 'O' || (k === 'Enter' && e.target === post)) && post) {
        post.querySelector<HTMLAnchorElement>('[data-open-place]')?.click();
      } else if (k === 'l' || k === 'L') router.push('/log');
      else if (k === '/') window.dispatchEvent(new Event(OPEN_COMMAND_BAR));
      else if (k === '?') setHelp((h) => !h);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);

  useEffect(() => {
    if (!help) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setHelp(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [help]);

  if (!help) return null;
  const rows: [string, string][] = [
    ['J / K', t.keys.move],
    ['S', t.keys.save],
    ['O', t.keys.open],
    ['L', t.keys.log],
    ['/ or Ctrl K', t.keys.search],
    ['?', t.keys.help],
  ];
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center px-4">
      <button
        type="button"
        aria-label={t.close}
        onClick={() => setHelp(false)}
        className="absolute inset-0 bg-[#141210]/45"
      />
      <div
        role="dialog"
        aria-modal="false"
        aria-label={t.shortcuts}
        className="sk-palette-in sk-ink-card relative w-full max-w-sm rounded-[18px] p-6 text-[#fbf3e6]"
      >
        <h2 className="font-display text-sun text-2xl font-semibold">{t.shortcuts}</h2>
        <dl className="mt-4 space-y-2.5">
          {rows.map(([key, what]) => (
            <div key={key} className="flex items-center justify-between gap-4">
              <dt>
                <kbd className="rounded-md bg-white/10 px-2 py-1 font-mono text-sm">{key}</kbd>
              </dt>
              <dd className="text-sm text-white/85">{what}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>,
    document.body,
  );
}
