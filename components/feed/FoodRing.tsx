import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { Ring } from '@/lib/domain/rings';

/**
 * A story ring drawn as a food (donut, pizza, watermelon...; app/globals.css .sk-ring-*).
 * Fresh = the food in full colour; eaten (all seen) = the same food faded; plain = a thin
 * neutral line. The photo is centred with grid and explicit sizes, so the ring is always
 * concentric. Decorative: the person's name is always next to it in text.
 */
export function FoodRing({
  kind,
  size,
  ring = 5,
  gap = 3,
  state = 'fresh',
  gapClass = 'bg-[var(--c-bg)]',
  className,
  children,
}: {
  kind: Ring;
  /** The photo's size in px. */
  size: number;
  /** Ring thickness in px. */
  ring?: number;
  /** Space between the ring and the photo in px. */
  gap?: number;
  state?: 'fresh' | 'eaten' | 'plain';
  /** Background of the gap (matches whatever the ring sits on). */
  gapClass?: string;
  className?: string;
  children: ReactNode;
}) {
  const inner = size + gap * 2;
  const outer = inner + ring * 2;
  return (
    <span
      className={cn(
        'sk-ring relative grid shrink-0 place-items-center rounded-full',
        state === 'plain' ? 'is-plain' : `sk-ring-${kind}`,
        state === 'eaten' && 'is-eaten',
        className,
      )}
      style={{ width: outer, height: outer } as CSSProperties}
    >
      <span
        className={cn('relative z-[1] grid place-items-center rounded-full', gapClass)}
        style={{ width: inner, height: inner }}
      >
        {children}
      </span>
    </span>
  );
}
