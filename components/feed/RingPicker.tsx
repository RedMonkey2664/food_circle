'use client';

import { useState, useTransition } from 'react';
import { toast } from '@/components/interactive/Toast';
import { Avatar } from '@/components/social/Avatar';
import { setStoryRing } from '@/lib/actions/profile';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import { RING_LABEL, RINGS, ringFor, type Ring } from '@/lib/domain/rings';
import { FoodRing } from './FoodRing';

const t = copy.rings;

/**
 * Settings: pick the food drawn around your photo in stories and posts, or let SKOOP pick
 * one for you. Saves on tap (optimistic; reverts if it fails).
 */
export function RingPicker({
  userId,
  initial,
  me,
}: {
  userId: string;
  initial: Ring | null;
  me: { displayName: string; avatarUrl: string | null };
}) {
  const [choice, setChoice] = useState<Ring | null>(initial);
  const [pending, start] = useTransition();
  const auto = ringFor(userId, null);

  function pick(next: Ring | null) {
    const prev = choice;
    setChoice(next);
    navigator.vibrate?.(8);
    start(async () => {
      const r = await setStoryRing(next);
      if (!r.ok) {
        setChoice(prev);
        toast(t.failed);
      } else toast(next ? t.saved(RING_LABEL[next]) : t.savedAuto);
    });
  }

  const options: { value: Ring | null; kind: Ring; label: string }[] = [
    { value: null, kind: auto, label: t.auto(RING_LABEL[auto]) },
    ...RINGS.map((r) => ({ value: r, kind: r, label: RING_LABEL[r] })),
  ];

  return (
    <fieldset disabled={pending}>
      <legend className="font-semibold">{t.title}</legend>
      <p className="text-muted text-sm">{t.hint}</p>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
        {options.map((o) => {
          const on = choice === o.value;
          return (
            <label
              key={o.value ?? 'auto'}
              className={cn(
                'flex cursor-pointer flex-col items-center gap-1.5 rounded-[14px] border-2 px-1 py-2.5 text-center transition-colors duration-(--dur-quick)',
                on ? 'border-ink bg-surface' : 'hover:border-line border-transparent',
              )}
            >
              <input
                type="radio"
                name="story-ring"
                className="sr-only"
                checked={on}
                onChange={() => pick(o.value)}
              />
              <FoodRing kind={o.kind} size={40} ring={4} gap={2}>
                <Avatar name={me.displayName} url={me.avatarUrl} size={40} />
              </FoodRing>
              <span className="text-xs leading-tight">{o.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
