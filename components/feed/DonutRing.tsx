import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * SKOOP's story ring: a doughnut around a photo. Fresh (unseen) it is pink frosting with
 * sprinkles on a baked-dough rim; once seen it is plain dough, as if the doughnut was eaten.
 * Sizes are explicit and the photo is centred with grid, so the ring is always concentric
 * (no inline line-box gap under the photo).
 */
export function DonutRing({
  size,
  ring = 5,
  gap = 3,
  state = 'fresh',
  gapClass = 'bg-[var(--c-bg)]',
  className,
  children,
}: {
  /** The photo's size in px. */
  size: number;
  /** Doughnut thickness in px. */
  ring?: number;
  /** Space between the doughnut and the photo in px. */
  gap?: number;
  /** fresh = frosted with sprinkles; eaten = plain dough; plain = a thin neutral line. */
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
        'sk-donut grid shrink-0 place-items-center rounded-full',
        state === 'eaten' && 'is-eaten',
        state === 'plain' && 'is-plain',
        className,
      )}
      style={{ width: outer, height: outer } as CSSProperties}
    >
      <span
        className={cn('grid place-items-center rounded-full', gapClass)}
        style={{ width: inner, height: inner }}
      >
        {children}
      </span>
    </span>
  );
}
