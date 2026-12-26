'use client';

import { useSyncExternalStore } from 'react';
import { buttonClass } from '@/components/ui/Button';
import { copy } from '@/lib/copy';
import { bookingLink, deviceFrom, type Device } from '@/lib/domain/bookTable';

const noChanges = () => () => {};
const readDevice = (): Device => deviceFrom(navigator.userAgent, navigator.maxTouchPoints);
const onServer = (): Device => 'desktop';

/** Buttons to see offers and book on Swiggy Dineout or District: the app on phones, else the website. */
export function BookTable({ placeName }: { placeName: string }) {
  const device = useSyncExternalStore(noChanges, readDevice, onServer);
  const t = copy.booking;
  return (
    <section
      aria-labelledby="book-table"
      className="border-line bg-surface mt-4 rounded-[var(--radius-card)] border p-3"
    >
      <h2 id="book-table" className="text-sm font-bold">
        {t.title}
      </h2>
      <p className="text-muted mt-0.5 text-sm">{t.body}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {(['swiggy', 'district'] as const).map((app) => {
          const { href, store } = bookingLink(app, placeName, device);
          // A new tab only for websites: app links must open from this one.
          const newTab = device === 'desktop' ? { target: '_blank' } : {};
          return (
            <div key={app} className="min-w-0 text-center">
              <a
                href={href}
                rel="noopener noreferrer"
                {...newTab}
                className={buttonClass({
                  variant: 'secondary',
                  fullWidth: true,
                  className: 'text-sm',
                })}
              >
                {t.apps[app]} ↗
              </a>
              {store ? (
                <a
                  href={store}
                  rel="noopener noreferrer"
                  aria-label={t.getAppLabel(t.apps[app])}
                  className="text-muted inline-flex min-h-11 items-center text-sm underline"
                >
                  {t.getApp}
                </a>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
