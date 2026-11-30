'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { toast } from '@/components/interactive/Toast';
import { setAccountPrivate } from '@/lib/actions/profile';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';

/** Settings: public or private account, with what each means, in plain words. */
export function PrivacySwitch({ initial, username }: { initial: boolean; username: string }) {
  const t = copy.privacy;
  const [isPrivate, setIsPrivate] = useState(initial);
  const [pending, start] = useTransition();

  function set(next: boolean) {
    if (next === isPrivate) return;
    const prev = isPrivate;
    setIsPrivate(next);
    start(async () => {
      const r = await setAccountPrivate(next);
      if (!r.ok) {
        setIsPrivate(prev);
        toast(t.failed);
      } else toast(next ? t.nowPrivate : t.nowPublic);
    });
  }

  return (
    <fieldset disabled={pending} className="space-y-3">
      <legend className="font-semibold">{t.title}</legend>
      <div
        role="radiogroup"
        aria-label={t.title}
        className="bg-bg grid grid-cols-2 gap-1 rounded-full p-1"
      >
        {([false, true] as const).map((priv) => (
          <label
            key={String(priv)}
            className={cn(
              'flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition-colors duration-(--dur-quick)',
              isPrivate === priv ? 'bg-ink text-bg' : 'text-muted',
            )}
          >
            <input
              type="radio"
              name="account-privacy"
              className="sr-only"
              checked={isPrivate === priv}
              onChange={() => set(priv)}
            />
            <span aria-hidden>{priv ? '🔒' : '🌐'}</span>
            {priv ? t.private : t.public}
          </label>
        ))}
      </div>
      <p className="text-muted text-sm">{isPrivate ? t.privateHint : t.publicHint}</p>
      <Link
        href={`/u/${username}/followers`}
        className="text-primary inline-flex min-h-11 items-center text-sm font-semibold"
      >
        {t.manageFollowers} ›
      </Link>
    </fieldset>
  );
}
